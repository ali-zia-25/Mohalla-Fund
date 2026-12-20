"""Phase 3 (Projects + append-only Ledger) and Phase 4 (Vendor Bidding).

Matches src/services/rest/client.ts ENDPOINTS and
src/services/contracts/index.ts `projects` interface exactly.

Key design points carried over from the frontend's own policy code
(src/policies/governance.ts):
  - The ledger is append-only — corrections are new rows, never edits.
  - All PKR amounts are integers; never floating point.
  - A project automatically becomes eligible for vendor bidding once
    confirmed receipts cross `biddingThresholdPercent` of the funding
    goal (computed the same way on both frontend and backend via
    app/financials.py — see that file's docstring).
"""
from typing import List, Optional

from fastapi import APIRouter, Depends, Header, HTTPException
from sqlalchemy.orm import Session

from ..converters import approval_out, bid_out, ledger_entry_out, project_out
from ..database import get_db
from ..financials import compute_project_financials
from ..models_db import (
    ApprovalDB,
    AuditEventDB,
    BidDB,
    GovernancePolicyDB,
    LedgerEntryDB,
    MilestoneDB,
    ProjectDB,
    UserDB,
    now_iso,
)
from ..schemas import (
    ApproveVendorSelectionIn,
    BidOut,
    LedgerEntryOut,
    ProjectOut,
    RecordCorrectionIn,
    RecordPledgeIn,
    RecordReceiptIn,
    SubmitBidIn,
    VendorSelectionResultOut,
)
from ..security import require_role, require_user

router = APIRouter(tags=["projects"])

# Mirrors src/policies/governance.ts PROJECT_ALLOWED_TRANSITIONS exactly.
PROJECT_ALLOWED_TRANSITIONS = {
    "awaiting_funds": ["bidding", "disputed"],
    "bidding": ["vendor_selected", "disputed"],
    "vendor_selected": ["in_progress", "disputed"],
    "in_progress": ["evidence_submitted", "disputed"],
    "evidence_submitted": ["in_progress", "release_approved", "disputed"],
    "release_approved": ["completed", "disputed"],
    "completed": ["disputed"],
    "disputed": [
        "awaiting_funds", "bidding", "vendor_selected", "in_progress",
        "evidence_submitted", "release_approved", "completed",
    ],
}


def can_transition_project(frm: str, to: str) -> bool:
    return to in PROJECT_ALLOWED_TRANSITIONS.get(frm, [])


def _get_project_or_404(db: Session, project_id: str) -> ProjectDB:
    project = db.get(ProjectDB, project_id)
    if not project:
        raise HTTPException(status_code=404, detail="The requested record could not be found.")
    return project


def _policy(db: Session) -> GovernancePolicyDB:
    p = db.get(GovernancePolicyDB, 1)
    if not p:
        raise HTTPException(status_code=500, detail="Governance policy not seeded.")
    return p


def _recompute_and_maybe_open_bidding(db: Session, project: ProjectDB) -> None:
    """After any ledger change, recompute financials and auto-advance the
    project from 'awaiting_funds' to 'bidding' once eligible — there is no
    separate "open bidding" action in the frontend's contract, so this is
    the only place that transition can happen.
    """
    policy = _policy(db)
    entries = db.query(LedgerEntryDB).filter(LedgerEntryDB.project_id == project.id).all()
    financials = compute_project_financials(project.funding_goal_pkr, project.approved_budget_pkr, entries, policy)
    if (
        project.status == "awaiting_funds"
        and financials["bidding_eligible"]
        and can_transition_project("awaiting_funds", "bidding")
    ):
        project.status = "bidding"
        project.updated_at = now_iso()


def _find_by_idempotency_key(db: Session, project_id: str, key: Optional[str]) -> Optional[LedgerEntryDB]:
    if not key:
        return None
    return (
        db.query(LedgerEntryDB)
        .filter(LedgerEntryDB.project_id == project_id, LedgerEntryDB.idempotency_key == key)
        .first()
    )


# ============================================================== Projects

@router.get("/projects", response_model=List[ProjectOut])
def list_projects(db: Session = Depends(get_db), _user: UserDB = Depends(require_user)):
    rows = db.query(ProjectDB).order_by(ProjectDB.created_at.desc()).all()
    return [project_out(r) for r in rows]


@router.get("/projects/{project_id}", response_model=Optional[ProjectOut])
def get_project(project_id: str, db: Session = Depends(get_db), _user: UserDB = Depends(require_user)):
    row = db.get(ProjectDB, project_id)
    return project_out(row) if row else None


# ================================================================= Ledger

@router.get("/projects/{project_id}/ledger", response_model=List[LedgerEntryOut])
def list_project_ledger(project_id: str, db: Session = Depends(get_db), _user: UserDB = Depends(require_user)):
    rows = (
        db.query(LedgerEntryDB)
        .filter(LedgerEntryDB.project_id == project_id)
        .order_by(LedgerEntryDB.created_at)
        .all()
    )
    return [ledger_entry_out(r) for r in rows]


@router.get("/ledger", response_model=List[LedgerEntryOut])
def list_all_ledger(db: Session = Depends(get_db), _user: UserDB = Depends(require_user)):
    rows = db.query(LedgerEntryDB).order_by(LedgerEntryDB.created_at).all()
    return [ledger_entry_out(r) for r in rows]


@router.post("/projects/{project_id}/pledges", response_model=LedgerEntryOut, status_code=201)
def record_pledge(
    project_id: str,
    body: RecordPledgeIn,
    db: Session = Depends(get_db),
    user: UserDB = Depends(require_user),
    idempotency_key: Optional[str] = Header(None, alias="Idempotency-Key"),
):
    project = _get_project_or_404(db, project_id)
    if user.role != "resident" or user.verification_status != "verified":
        raise HTTPException(status_code=403, detail="Only verified residents can pledge funds.")
    if body.amount_pkr <= 0:
        raise HTTPException(status_code=422, detail="Pledge amount must be a positive whole number of PKR.")

    existing = _find_by_idempotency_key(db, project_id, idempotency_key)
    if existing:
        return ledger_entry_out(existing)

    row = LedgerEntryDB(
        project_id=project_id,
        entry_type="pledge",
        source_type="citizen",
        amount_pkr=body.amount_pkr,
        donor_user_id=user.id,
        donor_display_name="Anonymous resident" if body.anonymous_public else user.name,
        anonymous_public=bool(body.anonymous_public),
        actor_id=user.id,
        public_description=f"Pledge toward {project.title}",
        is_simulated=True,
        idempotency_key=idempotency_key,
    )
    db.add(row)
    db.commit()
    db.refresh(row)
    return ledger_entry_out(row)


@router.post("/projects/{project_id}/receipts", response_model=LedgerEntryOut, status_code=201)
def record_receipt(
    project_id: str,
    body: RecordReceiptIn,
    db: Session = Depends(get_db),
    user: UserDB = Depends(require_role("captain")),
    idempotency_key: Optional[str] = Header(None, alias="Idempotency-Key"),
):
    project = _get_project_or_404(db, project_id)
    if user.verification_status != "verified":
        raise HTTPException(status_code=403, detail="Captain account must be verified.")
    if body.amount_pkr <= 0:
        raise HTTPException(status_code=422, detail="Receipt amount must be a positive whole number of PKR.")

    key = idempotency_key or body.idempotency_key
    existing = _find_by_idempotency_key(db, project_id, key)
    if existing:
        return ledger_entry_out(existing)

    if body.related_pledge_id:
        pledge = db.get(LedgerEntryDB, body.related_pledge_id)
        if not pledge or pledge.entry_type != "pledge" or pledge.project_id != project_id:
            raise HTTPException(status_code=422, detail="relatedPledgeId does not reference a valid pledge on this project.")

    row = LedgerEntryDB(
        project_id=project_id,
        entry_type="verified_receipt",
        source_type=body.source_type,
        amount_pkr=body.amount_pkr,
        related_entry_id=body.related_pledge_id,
        actor_id=user.id,
        private_receipt_ref=body.private_receipt_ref,
        private_receipt_note=body.private_receipt_note,
        public_description=body.public_description,
        is_simulated=True,
        idempotency_key=key,
    )
    db.add(row)
    db.flush()

    _recompute_and_maybe_open_bidding(db, project)

    db.add(
        AuditEventDB(
            actor_id=user.id, actor_role=user.role, action="record_receipt",
            entity_type="project", entity_id=project_id,
            summary=f"Recorded {body.source_type} receipt of Rs. {body.amount_pkr} for project '{project.reference}'",
        )
    )
    db.commit()
    db.refresh(row)
    return ledger_entry_out(row)


@router.post("/projects/{project_id}/ledger", response_model=LedgerEntryOut, status_code=201)
def record_correction(
    project_id: str,
    body: RecordCorrectionIn,
    db: Session = Depends(get_db),
    user: UserDB = Depends(require_role("captain")),
    idempotency_key: Optional[str] = Header(None, alias="Idempotency-Key"),
):
    project = _get_project_or_404(db, project_id)
    if user.verification_status != "verified":
        raise HTTPException(status_code=403, detail="Captain account must be verified.")

    original = db.get(LedgerEntryDB, body.original_entry_id)
    if not original or original.project_id != project_id:
        raise HTTPException(status_code=422, detail="originalEntryId does not reference a valid ledger entry on this project.")

    existing = _find_by_idempotency_key(db, project_id, idempotency_key)
    if existing:
        return ledger_entry_out(existing)

    row = LedgerEntryDB(
        project_id=project_id,
        entry_type="correction",
        source_type=original.source_type,
        amount_pkr=body.amount_pkr,
        related_entry_id=original.id,
        actor_id=user.id,
        public_description=body.public_description,
        is_simulated=True,
        idempotency_key=idempotency_key,
    )
    db.add(row)
    db.flush()

    _recompute_and_maybe_open_bidding(db, project)

    db.add(
        AuditEventDB(
            actor_id=user.id, actor_role=user.role, action="record_correction",
            entity_type="project", entity_id=project_id,
            summary=f"Recorded correction of Rs. {body.amount_pkr} on project '{project.reference}'",
            reason=body.reason,
        )
    )
    db.commit()
    db.refresh(row)
    return ledger_entry_out(row)


# ================================================================== Bids

@router.get("/projects/{project_id}/bids", response_model=List[BidOut])
def list_project_bids(project_id: str, db: Session = Depends(get_db), _user: UserDB = Depends(require_user)):
    rows = db.query(BidDB).filter(BidDB.project_id == project_id).order_by(BidDB.created_at).all()
    return [bid_out(r) for r in rows]


@router.get("/bids", response_model=List[BidOut])
def list_all_bids(db: Session = Depends(get_db), _user: UserDB = Depends(require_user)):
    rows = db.query(BidDB).order_by(BidDB.created_at).all()
    return [bid_out(r) for r in rows]


@router.post("/projects/{project_id}/bids", response_model=BidOut, status_code=201)
def submit_bid(
    project_id: str, body: SubmitBidIn, db: Session = Depends(get_db), user: UserDB = Depends(require_role("vendor"))
):
    project = _get_project_or_404(db, project_id)
    if user.verification_status != "verified":
        raise HTTPException(status_code=403, detail="Vendor account must be verified.")
    if project.status != "bidding":
        raise HTTPException(
            status_code=409, detail=f"This project is not open for bidding yet (currently '{project.status}')."
        )
    if body.price_pkr <= 0 or body.duration_days <= 0:
        raise HTTPException(status_code=422, detail="Price and duration must be positive numbers.")

    row = BidDB(
        project_id=project_id,
        vendor_id=user.id,
        vendor_public_name=user.business_name or user.name,
        price_pkr=body.price_pkr,
        duration_days=body.duration_days,
        proposal=body.proposal,
        supporting_note=body.supporting_note,
        status="submitted",
    )
    db.add(row)
    db.commit()
    db.refresh(row)
    return bid_out(row)


@router.post("/projects/{project_id}/vendor-selection", response_model=VendorSelectionResultOut, status_code=201)
def approve_vendor_selection(
    project_id: str,
    body: ApproveVendorSelectionIn,
    db: Session = Depends(get_db),
    user: UserDB = Depends(require_role("captain")),
):
    project = _get_project_or_404(db, project_id)
    if user.verification_status != "verified" or not user.block_id:
        raise HTTPException(status_code=403, detail="Captain account must be verified and assigned to a block.")
    # Same anti-capture rule as issue funding approval: a captain cannot
    # make the vendor-selection decision for their own block's project.
    if user.block_id == project.block_id:
        raise HTTPException(
            status_code=403,
            detail=(
                f"Conflict of interest: a Captain from Block {project.block_id} cannot select "
                f"a vendor for a project in Block {project.block_id}."
            ),
        )
    if project.status != "bidding":
        raise HTTPException(
            status_code=409, detail=f"Project must be open for bidding to select a vendor (currently '{project.status}')."
        )

    bid = db.get(BidDB, body.bid_id)
    if not bid or bid.project_id != project_id:
        raise HTTPException(status_code=422, detail="bidId does not reference a valid bid on this project.")
    if bid.status != "submitted":
        raise HTTPException(status_code=409, detail=f"This bid is no longer available (status '{bid.status}').")

    if not can_transition_project(project.status, "vendor_selected"):
        raise HTTPException(status_code=409, detail=f"Cannot select a vendor from status '{project.status}'.")

    bid.status = "selected"
    other_bids = db.query(BidDB).filter(BidDB.project_id == project_id, BidDB.id != bid.id).all()
    for ob in other_bids:
        if ob.status == "submitted":
            ob.status = "not_selected"

    project.selected_vendor_id = bid.vendor_id
    project.selected_bid_id = bid.id
    project.selection_rationale = body.rationale
    project.status = "vendor_selected"
    project.updated_at = now_iso()

    approval = ApprovalDB(
        target_type="vendor_selection",
        target_id=project_id,
        captain_id=user.id,
        captain_block_id=user.block_id,
        decision="approve",
        reason=body.rationale,
    )
    db.add(approval)
    db.add(
        AuditEventDB(
            actor_id=user.id, actor_role=user.role, action="select_vendor",
            entity_type="project", entity_id=project_id,
            summary=f"Selected vendor bid '{bid.id}' for project '{project.reference}'",
            reason=body.rationale,
        )
    )
    db.commit()
    db.refresh(approval)
    db.refresh(project)
    return VendorSelectionResultOut(approval=approval_out(approval), project=project_out(project))


@router.post("/projects/{project_id}/start", response_model=ProjectOut)
def start_work(project_id: str, db: Session = Depends(get_db), user: UserDB = Depends(require_role("captain"))):
    project = _get_project_or_404(db, project_id)
    if not can_transition_project(project.status, "in_progress"):
        raise HTTPException(status_code=409, detail=f"Cannot start work from status '{project.status}'.")
    project.status = "in_progress"
    project.updated_at = now_iso()

    # Phase 5: a single milestone covering the full approved budget is
    # created automatically when work starts (see MilestoneDB docstring
    # for why this pilot uses exactly one milestone per project).
    existing = db.query(MilestoneDB).filter(MilestoneDB.project_id == project_id).count()
    if existing == 0:
        db.add(
            MilestoneDB(
                project_id=project_id,
                sequence=1,
                title="Full project completion",
                description="Single milestone covering the full approved scope for this pilot.",
                amount_pkr=project.approved_budget_pkr,
                status="pending_evidence",
            )
        )

    db.add(
        AuditEventDB(
            actor_id=user.id, actor_role=user.role, action="start_work",
            entity_type="project", entity_id=project_id,
            summary=f"Marked project '{project.reference}' as in progress",
        )
    )
    db.commit()
    db.refresh(project)
    return project_out(project)


@router.post("/projects/{project_id}/complete", response_model=ProjectOut)
def complete_project(project_id: str, db: Session = Depends(get_db), user: UserDB = Depends(require_role("captain"))):
    project = _get_project_or_404(db, project_id)
    if not can_transition_project(project.status, "completed"):
        raise HTTPException(status_code=409, detail=f"Cannot complete a project in status '{project.status}'.")

    unsettled = (
        db.query(MilestoneDB)
        .filter(MilestoneDB.project_id == project_id, MilestoneDB.status != "settled")
        .count()
    )
    if unsettled > 0:
        raise HTTPException(status_code=409, detail="All milestones must be settled (disbursed) before completing the project.")

    project.status = "completed"
    project.completed_at = now_iso()
    project.updated_at = now_iso()
    db.add(
        AuditEventDB(
            actor_id=user.id, actor_role=user.role, action="complete_project",
            entity_type="project", entity_id=project_id,
            summary=f"Marked project '{project.reference}' as completed",
        )
    )
    db.commit()
    db.refresh(project)
    return project_out(project)
