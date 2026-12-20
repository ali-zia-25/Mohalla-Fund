"""Phase 6: Disputes + Utility-conflict checks.

Matches src/services/rest/client.ts ENDPOINTS and the `disputes` /
`utilities` interfaces in src/services/contracts/index.ts.

Dispute flow: a resident or vendor submits a dispute on a project (the
project is flagged 'disputed', remembering its prior status in
previousStatusBeforeDispute) -> a Guardian routes it to a Captain
(status 'under_review') -> a Captain resolves it (status 'resolved'),
at which point, if no other open disputes remain on the project, the
project reverts to whatever status it had before the dispute.

Utility checks: a captain records/updates whether sewerage/gas/water/
electricity work is pending in a project's block (to avoid repeating
the original infrastructure damage), and can record a reason to proceed
anyway despite an unresolved utility conflict.
"""
from typing import List, Optional

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from ..converters import dispute_out, project_out, utility_check_out
from ..database import get_db
from ..models_db import AuditEventDB, DisputeDB, ProjectDB, UserDB, UtilityCheckDB, now_iso
from ..routers.projects import can_transition_project
from ..schemas import (
    DisputeOut,
    ProjectOut,
    RecordProceedReasonIn,
    ResolveDisputeIn,
    RouteDisputeIn,
    SubmitDisputeIn,
    UpdateUtilityCheckIn,
    UtilityCheckOut,
)
from ..security import require_role, require_user

router = APIRouter(tags=["disputes", "utilities"])


def _get_project_or_404(db: Session, project_id: str) -> ProjectDB:
    p = db.get(ProjectDB, project_id)
    if not p:
        raise HTTPException(status_code=404, detail="The requested record could not be found.")
    return p


def _get_dispute_or_404(db: Session, dispute_id: str) -> DisputeDB:
    d = db.get(DisputeDB, dispute_id)
    if not d:
        raise HTTPException(status_code=404, detail="The requested record could not be found.")
    return d


def _next_reference(db: Session, model, prefix: str) -> str:
    n = db.query(model).count() + 1
    return f"{prefix}-{n:04d}"


# =============================================================== Disputes

@router.get("/disputes", response_model=List[DisputeOut])
def list_all_disputes(db: Session = Depends(get_db), _user: UserDB = Depends(require_user)):
    rows = db.query(DisputeDB).order_by(DisputeDB.created_at.desc()).all()
    return [dispute_out(r) for r in rows]


@router.get("/projects/{project_id}/disputes", response_model=List[DisputeOut])
def list_project_disputes(project_id: str, db: Session = Depends(get_db), _user: UserDB = Depends(require_user)):
    rows = (
        db.query(DisputeDB)
        .filter(DisputeDB.project_id == project_id)
        .order_by(DisputeDB.created_at.desc())
        .all()
    )
    return [dispute_out(r) for r in rows]


@router.post("/projects/{project_id}/disputes", response_model=DisputeOut, status_code=201)
def submit_dispute(
    project_id: str, body: SubmitDisputeIn, db: Session = Depends(get_db), user: UserDB = Depends(require_user)
):
    project = _get_project_or_404(db, project_id)
    if user.role not in ("resident", "vendor") or user.verification_status != "verified":
        raise HTTPException(status_code=403, detail="Only verified residents or vendors can submit disputes.")

    row = DisputeDB(
        reference=_next_reference(db, DisputeDB, "DSP"),
        project_id=project_id,
        submitted_by_id=user.id,
        category=body.category,
        reason=body.reason,
        description=body.description,
        supporting_note=body.supporting_note,
        status="open",
    )
    db.add(row)

    if project.status != "disputed" and can_transition_project(project.status, "disputed"):
        project.previous_status_before_dispute = project.status
        project.status = "disputed"
        project.updated_at = now_iso()

    db.add(
        AuditEventDB(
            actor_id=user.id, actor_role=user.role, action="submit_dispute",
            entity_type="project", entity_id=project_id,
            summary=f"Submitted a '{body.category}' dispute on project '{project.reference}'",
            reason=body.reason,
        )
    )
    db.commit()
    db.refresh(row)
    return dispute_out(row)


@router.post("/disputes/{dispute_id}/route", response_model=DisputeOut)
def route_dispute_by_guardian(
    dispute_id: str, body: RouteDisputeIn, db: Session = Depends(get_db), user: UserDB = Depends(require_role("guardian"))
):
    dispute = _get_dispute_or_404(db, dispute_id)
    if dispute.status != "open":
        raise HTTPException(status_code=409, detail=f"Dispute must be open to route it (currently '{dispute.status}').")

    dispute.status = "under_review"
    dispute.routed_by_guardian_id = user.id
    dispute.routed_note = body.note
    dispute.updated_at = now_iso()

    db.add(
        AuditEventDB(
            actor_id=user.id, actor_role=user.role, action="route_dispute",
            entity_type="dispute", entity_id=dispute_id,
            summary=f"Routed dispute '{dispute.reference}' for Captain review",
            reason=body.note,
        )
    )
    db.commit()
    db.refresh(dispute)
    return dispute_out(dispute)


@router.post("/disputes/{dispute_id}/resolve", response_model=DisputeOut)
def resolve_dispute_by_captain(
    dispute_id: str, body: ResolveDisputeIn, db: Session = Depends(get_db), user: UserDB = Depends(require_role("captain"))
):
    dispute = _get_dispute_or_404(db, dispute_id)
    project = _get_project_or_404(db, dispute.project_id)

    if user.verification_status != "verified" or not user.block_id:
        raise HTTPException(status_code=403, detail="Captain account must be verified and assigned to a block.")
    # Anti-capture: a captain from the disputed project's own block should
    # not be the one resolving a dispute that may concern their own block.
    if user.block_id == project.block_id:
        raise HTTPException(
            status_code=403,
            detail=f"Conflict of interest: a Captain from Block {project.block_id} cannot resolve a dispute on a Block {project.block_id} project.",
        )
    if dispute.status != "under_review":
        raise HTTPException(
            status_code=409, detail=f"Dispute must be routed for review before it can be resolved (currently '{dispute.status}')."
        )

    dispute.status = "resolved"
    dispute.resolved_by_captain_id = user.id
    dispute.resolution_note = body.resolution_note
    dispute.resolved_at = now_iso()
    dispute.updated_at = now_iso()

    remaining_open = (
        db.query(DisputeDB)
        .filter(
            DisputeDB.project_id == project.id,
            DisputeDB.id != dispute.id,
            DisputeDB.status.in_(["open", "under_review"]),
        )
        .count()
    )
    if remaining_open == 0 and project.status == "disputed" and project.previous_status_before_dispute:
        restored = project.previous_status_before_dispute
        if can_transition_project("disputed", restored):
            project.status = restored
            project.previous_status_before_dispute = None
            project.updated_at = now_iso()

    db.add(
        AuditEventDB(
            actor_id=user.id, actor_role=user.role, action="resolve_dispute",
            entity_type="dispute", entity_id=dispute_id,
            summary=f"Resolved dispute '{dispute.reference}'",
            reason=body.resolution_note,
        )
    )
    db.commit()
    db.refresh(dispute)
    return dispute_out(dispute)


# ============================================================= Utilities

@router.get("/utility-checks", response_model=List[UtilityCheckOut])
def list_all_utility_checks(db: Session = Depends(get_db), _user: UserDB = Depends(require_user)):
    rows = db.query(UtilityCheckDB).order_by(UtilityCheckDB.updated_at.desc()).all()
    return [utility_check_out(r) for r in rows]


@router.get("/projects/{project_id}/utility-checks", response_model=List[UtilityCheckOut])
def list_project_utility_checks(project_id: str, db: Session = Depends(get_db), _user: UserDB = Depends(require_user)):
    rows = db.query(UtilityCheckDB).filter(UtilityCheckDB.project_id == project_id).all()
    return [utility_check_out(r) for r in rows]


@router.put("/projects/{project_id}/utility-checks", response_model=UtilityCheckOut)
def update_utility_check(
    project_id: str, body: UpdateUtilityCheckIn, db: Session = Depends(get_db), user: UserDB = Depends(require_role("captain"))
):
    _get_project_or_404(db, project_id)
    if user.verification_status != "verified":
        raise HTTPException(status_code=403, detail="Captain account must be verified.")

    row = (
        db.query(UtilityCheckDB)
        .filter(UtilityCheckDB.project_id == project_id, UtilityCheckDB.utility == body.utility)
        .first()
    )
    if row:
        row.status = body.status
        row.source = body.source
        row.confirmed_date = body.confirmed_date
        row.notes = body.notes
        row.recorded_by = user.id
        row.updated_at = now_iso()
    else:
        row = UtilityCheckDB(
            project_id=project_id,
            utility=body.utility,
            status=body.status,
            source=body.source,
            confirmed_date=body.confirmed_date,
            notes=body.notes,
            recorded_by=user.id,
        )
        db.add(row)

    db.add(
        AuditEventDB(
            actor_id=user.id, actor_role=user.role, action="update_utility_check",
            entity_type="project", entity_id=project_id,
            summary=f"Set {body.utility} utility status to '{body.status}' for project {project_id}",
        )
    )
    db.commit()
    db.refresh(row)
    return utility_check_out(row)


@router.post("/projects/{project_id}/utility-proceed", response_model=ProjectOut)
def record_proceed_reason(
    project_id: str, body: RecordProceedReasonIn, db: Session = Depends(get_db), user: UserDB = Depends(require_role("captain"))
):
    project = _get_project_or_404(db, project_id)
    if user.verification_status != "verified":
        raise HTTPException(status_code=403, detail="Captain account must be verified.")

    project.utility_override_reason = body.reason
    project.updated_at = now_iso()
    db.add(
        AuditEventDB(
            actor_id=user.id, actor_role=user.role, action="record_utility_proceed_reason",
            entity_type="project", entity_id=project_id,
            summary=f"Recorded reason to proceed despite utility conflict for project '{project.reference}'",
            reason=body.reason,
        )
    )
    db.commit()
    db.refresh(project)
    return project_out(project)
