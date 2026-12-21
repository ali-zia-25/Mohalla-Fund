"""Phase 5: Milestones, Evidence, and simulated Fund Disbursement.

See MilestoneDB's docstring in models_db.py for the "one milestone per
project" simplification this pilot uses. Matches
src/services/rest/client.ts ENDPOINTS and the `milestones` interface in
src/services/contracts/index.ts.
"""
from typing import List, Optional

from fastapi import APIRouter, Depends, Header, HTTPException
from sqlalchemy.orm import Session

from ..converters import approval_out, evidence_out, ledger_entry_out, milestone_out, project_out
from ..database import get_db
from ..models_db import (
    ApprovalDB,
    AuditEventDB,
    EvidenceDB,
    GovernancePolicyDB,
    LedgerEntryDB,
    MilestoneDB,
    ProjectDB,
    UserDB,
    now_iso,
)
from ..routers.projects import can_transition_project
from ..schemas import (
    ApproveReleaseIn,
    ApproveReleaseResultOut,
    EvidenceOut,
    MarkPrivacyReviewedIn,
    MilestoneOut,
    RecordDisbursementIn,
    RecordDisbursementResultOut,
    ReviewEvidenceIn,
    ReviewEvidenceResultOut,
    UploadEvidenceIn,
)
from ..security import require_role, require_user

router = APIRouter(tags=["milestones"])

EVIDENCE_TYPES_REQUIRED = {"before", "during", "after"}


def _get_milestone_or_404(db: Session, milestone_id: str) -> MilestoneDB:
    m = db.get(MilestoneDB, milestone_id)
    if not m:
        raise HTTPException(status_code=404, detail="The requested record could not be found.")
    return m


def _get_project_or_404(db: Session, project_id: str) -> ProjectDB:
    p = db.get(ProjectDB, project_id)
    if not p:
        raise HTTPException(status_code=404, detail="The requested record could not be found.")
    return p


def _policy(db: Session) -> GovernancePolicyDB:
    p = db.get(GovernancePolicyDB, 1)
    if not p:
        raise HTTPException(status_code=500, detail="Governance policy not seeded.")
    return p


# ============================================================ Milestones

@router.get("/projects/{project_id}/milestones", response_model=List[MilestoneOut])
def list_project_milestones(project_id: str, db: Session = Depends(get_db), _user: UserDB = Depends(require_user)):
    rows = (
        db.query(MilestoneDB)
        .filter(MilestoneDB.project_id == project_id)
        .order_by(MilestoneDB.sequence)
        .all()
    )
    return [milestone_out(r) for r in rows]


@router.get("/milestones", response_model=List[MilestoneOut])
def list_all_milestones(db: Session = Depends(get_db), _user: UserDB = Depends(require_user)):
    rows = db.query(MilestoneDB).order_by(MilestoneDB.created_at).all()
    return [milestone_out(r) for r in rows]


# ============================================================== Evidence

@router.get("/milestones/{milestone_id}/evidence", response_model=List[EvidenceOut])
def list_milestone_evidence(milestone_id: str, db: Session = Depends(get_db), _user: UserDB = Depends(require_user)):
    rows = (
        db.query(EvidenceDB)
        .filter(EvidenceDB.milestone_id == milestone_id)
        .order_by(EvidenceDB.created_at)
        .all()
    )
    return [evidence_out(r) for r in rows]


@router.get("/evidence", response_model=List[EvidenceOut])
def list_all_evidence(db: Session = Depends(get_db), _user: UserDB = Depends(require_user)):
    rows = db.query(EvidenceDB).order_by(EvidenceDB.created_at).all()
    return [evidence_out(r) for r in rows]


@router.post("/milestones/{milestone_id}/evidence", response_model=EvidenceOut, status_code=201)
def upload_evidence(
    milestone_id: str,
    body: UploadEvidenceIn,
    db: Session = Depends(get_db),
    user: UserDB = Depends(require_role("vendor")),
):
    milestone = _get_milestone_or_404(db, milestone_id)
    project = _get_project_or_404(db, milestone.project_id)
    if user.verification_status != "verified":
        raise HTTPException(status_code=403, detail="Vendor account must be verified.")
    if project.selected_vendor_id != user.id:
        raise HTTPException(status_code=403, detail="Only the selected vendor for this project can upload evidence.")
    # Uploads are allowed while evidence is still being gathered (including
    # adding more evidence types after the first upload, while still
    # 'evidence_submitted'), and again after a captain rejects it — but not
    # once evidence has been approved or release/disbursement has moved on.
    if milestone.status not in ("pending_evidence", "evidence_rejected", "evidence_submitted"):
        raise HTTPException(
            status_code=409, detail=f"Cannot upload evidence for a milestone in status '{milestone.status}'."
        )

    count = db.query(EvidenceDB).filter(EvidenceDB.milestone_id == milestone_id).count()
    row = EvidenceDB(
        milestone_id=milestone_id,
        project_id=project.id,
        vendor_id=user.id,
        type=body.type,
        image_data_url=body.image_data_url,
        description=body.description,
        capture_date=body.capture_date,
        capture_location=body.capture_location,
        revision=count + 1,
        privacy_reviewed=False,
    )
    db.add(row)

    milestone.status = "evidence_submitted"
    milestone.updated_at = now_iso()
    if project.status == "in_progress" and can_transition_project("in_progress", "evidence_submitted"):
        project.status = "evidence_submitted"
        project.updated_at = now_iso()

    db.commit()
    db.refresh(row)
    return evidence_out(row)


@router.patch("/evidence/{evidence_id}/privacy-review", response_model=EvidenceOut)
def mark_evidence_privacy_reviewed(
    evidence_id: str,
    body: MarkPrivacyReviewedIn,
    db: Session = Depends(get_db),
    user: UserDB = Depends(require_role("captain")),
):
    row = db.get(EvidenceDB, evidence_id)
    if not row:
        raise HTTPException(status_code=404, detail="The requested record could not be found.")
    row.privacy_reviewed = body.reviewed
    db.commit()
    db.refresh(row)
    return evidence_out(row)


# =========================================================== Evidence review

@router.post("/milestones/{milestone_id}/reviews", response_model=ReviewEvidenceResultOut, status_code=201)
def review_evidence(
    milestone_id: str,
    body: ReviewEvidenceIn,
    db: Session = Depends(get_db),
    user: UserDB = Depends(require_role("captain")),
):
    milestone = _get_milestone_or_404(db, milestone_id)
    project = _get_project_or_404(db, milestone.project_id)
    if user.verification_status != "verified":
        raise HTTPException(status_code=403, detail="Captain account must be verified.")
    if milestone.status != "evidence_submitted":
        raise HTTPException(
            status_code=409, detail=f"Milestone must have submitted evidence to review (currently '{milestone.status}')."
        )

    policy = _policy(db)
    if body.decision == "approve":
        if policy.require_all_three_evidence_types:
            types_present = {
                e.type for e in db.query(EvidenceDB).filter(EvidenceDB.milestone_id == milestone_id).all()
            }
            if not EVIDENCE_TYPES_REQUIRED.issubset(types_present):
                missing = EVIDENCE_TYPES_REQUIRED - types_present
                raise HTTPException(
                    status_code=422,
                    detail=f"All three evidence types (before/during/after) are required before approval. Missing: {', '.join(sorted(missing))}.",
                )
        milestone.status = "evidence_approved"
    else:
        milestone.status = "evidence_rejected"
        if project.status == "evidence_submitted" and can_transition_project("evidence_submitted", "in_progress"):
            project.status = "in_progress"
            project.updated_at = now_iso()

    milestone.updated_at = now_iso()

    approval = ApprovalDB(
        target_type="evidence_review",
        target_id=milestone_id,
        captain_id=user.id,
        captain_block_id=user.block_id or "",
        decision=body.decision,
        reason=body.reason,
    )
    db.add(approval)
    db.add(
        AuditEventDB(
            actor_id=user.id, actor_role=user.role, action="review_evidence",
            entity_type="milestone", entity_id=milestone_id,
            summary=f"{body.decision.capitalize()}d evidence for milestone '{milestone.title}'",
            reason=body.reason,
        )
    )
    db.commit()
    db.refresh(approval)
    db.refresh(milestone)
    db.refresh(project)
    return ReviewEvidenceResultOut(approval=approval_out(approval), milestone=milestone_out(milestone), project=project_out(project))


# =========================================================== Release approval

@router.post("/milestones/{milestone_id}/release-approvals", response_model=ApproveReleaseResultOut, status_code=201)
def approve_release(
    milestone_id: str,
    body: ApproveReleaseIn,
    db: Session = Depends(get_db),
    user: UserDB = Depends(require_role("captain")),
    idempotency_key: Optional[str] = Header(None, alias="Idempotency-Key"),
):
    milestone = _get_milestone_or_404(db, milestone_id)
    project = _get_project_or_404(db, milestone.project_id)
    if user.verification_status != "verified":
        raise HTTPException(status_code=403, detail="Captain account must be verified.")
    if milestone.status != "evidence_approved":
        raise HTTPException(
            status_code=409, detail=f"Milestone evidence must be approved before release (currently '{milestone.status}')."
        )

    existing_approval = (
        db.query(ApprovalDB)
        .filter(ApprovalDB.target_type == "release_approval", ApprovalDB.target_id == milestone_id)
        .first()
    )
    if existing_approval:
        raise HTTPException(status_code=409, detail="This milestone's release has already been approved.")

    milestone.status = "release_approved"
    milestone.updated_at = now_iso()
    if project.status == "evidence_submitted" and can_transition_project("evidence_submitted", "release_approved"):
        project.status = "release_approved"
        project.updated_at = now_iso()

    approval = ApprovalDB(
        target_type="release_approval",
        target_id=milestone_id,
        captain_id=user.id,
        captain_block_id=user.block_id or "",
        decision="approve",
        reason=body.reason,
    )
    db.add(approval)
    db.flush()

    existing_entry = None
    if idempotency_key:
        existing_entry = (
            db.query(LedgerEntryDB)
            .filter(LedgerEntryDB.project_id == project.id, LedgerEntryDB.idempotency_key == idempotency_key)
            .first()
        )
    if not existing_entry:
        db.add(
            LedgerEntryDB(
                project_id=project.id,
                entry_type="release_approval",
                source_type="system",
                amount_pkr=milestone.amount_pkr,
                related_entry_id=None,
                actor_id=user.id,
                public_description=f"Release approved for milestone '{milestone.title}'",
                is_simulated=True,
                idempotency_key=idempotency_key,
            )
        )

    db.add(
        AuditEventDB(
            actor_id=user.id, actor_role=user.role, action="approve_release",
            entity_type="milestone", entity_id=milestone_id,
            summary=f"Approved fund release for milestone '{milestone.title}'",
            reason=body.reason,
        )
    )
    db.commit()
    db.refresh(approval)
    db.refresh(milestone)
    db.refresh(project)
    return ApproveReleaseResultOut(approval=approval_out(approval), milestone=milestone_out(milestone), project=project_out(project))


# =========================================================== Disbursement

@router.post("/milestones/{milestone_id}/settlements", response_model=RecordDisbursementResultOut, status_code=201)
def record_disbursement(
    milestone_id: str,
    body: RecordDisbursementIn,
    db: Session = Depends(get_db),
    user: UserDB = Depends(require_role("captain")),
    idempotency_key: Optional[str] = Header(None, alias="Idempotency-Key"),
):
    milestone = _get_milestone_or_404(db, milestone_id)
    project = _get_project_or_404(db, milestone.project_id)
    if user.verification_status != "verified":
        raise HTTPException(status_code=403, detail="Captain account must be verified.")

    # Check the idempotency key BEFORE validating the milestone's current
    # status. A client retrying a disbursement call it's unsure succeeded
    # (timeout, dropped connection, etc.) must get back the original
    # result — not a fresh 409 just because the first call already moved
    # the milestone to 'settled'. Without this ordering, no disbursement
    # call could ever be safely retried once it had actually gone through.
    key = idempotency_key or body.idempotency_key
    existing_entry = None
    if key:
        existing_entry = (
            db.query(LedgerEntryDB)
            .filter(LedgerEntryDB.project_id == project.id, LedgerEntryDB.idempotency_key == key)
            .first()
        )
    if existing_entry:
        db.refresh(milestone)
        db.refresh(project)
        return RecordDisbursementResultOut(
            entry=ledger_entry_out(existing_entry), milestone=milestone_out(milestone), project=project_out(project)
        )

    if milestone.status != "release_approved":
        raise HTTPException(
            status_code=409, detail=f"Milestone release must be approved before disbursement (currently '{milestone.status}')."
        )

    entry = LedgerEntryDB(
        project_id=project.id,
        entry_type="simulated_disbursement",
        source_type="system",
        amount_pkr=milestone.amount_pkr,
        actor_id=user.id,
        public_description=f"Disbursement for milestone '{milestone.title}' (ref: {body.reference})"
        + (f" — {body.note}" if body.note else ""),
        is_simulated=True,
        idempotency_key=key,
    )
    db.add(entry)

    milestone.status = "settled"
    milestone.updated_at = now_iso()

    db.add(
        AuditEventDB(
            actor_id=user.id, actor_role=user.role, action="record_disbursement",
            entity_type="milestone", entity_id=milestone_id,
            summary=f"Recorded simulated disbursement of Rs. {milestone.amount_pkr} for milestone '{milestone.title}' (ref: {body.reference})",
        )
    )
    db.commit()
    db.refresh(entry)
    db.refresh(milestone)
    db.refresh(project)
    return RecordDisbursementResultOut(entry=ledger_entry_out(entry), milestone=milestone_out(milestone), project=project_out(project))