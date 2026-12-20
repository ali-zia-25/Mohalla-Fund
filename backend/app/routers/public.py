"""Phase 7: Public transparency — no login required.

Matches src/services/rest/client.ts ENDPOINTS (`publicTransparency`,
`publicProject`) and the `public` interface in
src/services/contracts/index.ts. Every field returned here is deliberately
restricted to the `Public*` DTOs defined in the frontend's own
src/types/index.ts — donor identities, private receipt references,
captain/guardian identities, dispute reasons/descriptions, and
un-reviewed evidence images are all left out by construction (never by
after-the-fact redaction), matching the exact field lists of
PublicIssue, PublicProject, PublicLedgerEntry, PublicBid, PublicEvidence,
PublicDispute, and PublicTransparencySnapshot.
"""
from typing import List, Optional

from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from ..database import get_db
from ..financials import compute_project_financials
from ..models_db import (
    BidDB,
    ConfirmationDB,
    DecisionDB,
    DisputeDB,
    EvidenceDB,
    GovernancePolicyDB,
    IssueDB,
    LedgerEntryDB,
    MilestoneDB,
    ProjectDB,
    UtilityCheckDB,
    now_iso,
)
from ..schemas import (
    PublicBidOut,
    PublicDecisionSummaryOut,
    PublicDisputeOut,
    PublicEvidenceOut,
    PublicIssueOut,
    PublicLedgerEntryOut,
    PublicProjectOut,
    PublicTransparencySnapshotOut,
    PublicUtilitySummaryOut,
)

router = APIRouter(tags=["public"])


def _policy(db: Session) -> GovernancePolicyDB:
    return db.get(GovernancePolicyDB, 1)


def _public_issue(db: Session, issue: IssueDB, policy: GovernancePolicyDB) -> PublicIssueOut:
    confirmation_count = db.query(ConfirmationDB).filter(ConfirmationDB.issue_id == issue.id).count()
    decisions = db.query(DecisionDB).filter(DecisionDB.issue_id == issue.id).order_by(DecisionDB.created_at).all()
    return PublicIssueOut(
        id=issue.id,
        reference=issue.reference,
        title=issue.title,
        description=issue.description,
        category=issue.category,
        block_id=issue.block_id,
        reported_severity=issue.reported_severity,
        official_severity=issue.official_severity,
        status=issue.status,
        confirmation_count=confirmation_count,
        confirmations_required=policy.confirmations_required,
        lat=round(issue.lat, 3),
        lng=round(issue.lng, 3),
        estimated_budget_pkr=issue.estimated_budget_pkr,
        linked_project_id=issue.linked_project_id,
        safety_exception_recorded=issue.safety_exception_recorded,
        decision_summaries=[
            PublicDecisionSummaryOut(action=d.action, reason=d.reason or "", created_at=d.created_at)
            for d in decisions
        ],
        created_at=issue.created_at,
        updated_at=issue.updated_at,
    )


def _public_project(db: Session, project: ProjectDB, policy: GovernancePolicyDB) -> PublicProjectOut:
    entries = db.query(LedgerEntryDB).filter(LedgerEntryDB.project_id == project.id).all()
    financials = compute_project_financials(project.funding_goal_pkr, project.approved_budget_pkr, entries, policy)

    bids = db.query(BidDB).filter(BidDB.project_id == project.id).order_by(BidDB.created_at).all()
    milestones = db.query(MilestoneDB).filter(MilestoneDB.project_id == project.id).order_by(MilestoneDB.sequence).all()
    evidence_rows = db.query(EvidenceDB).filter(EvidenceDB.project_id == project.id).order_by(EvidenceDB.created_at).all()
    disputes = db.query(DisputeDB).filter(DisputeDB.project_id == project.id).order_by(DisputeDB.created_at).all()
    utility_rows = db.query(UtilityCheckDB).filter(UtilityCheckDB.project_id == project.id).all()

    selected_vendor_public_name = None
    if project.selected_bid_id:
        selected_bid = next((b for b in bids if b.id == project.selected_bid_id), None)
        if selected_bid:
            selected_vendor_public_name = selected_bid.vendor_public_name

    # Current (latest-sequence) milestone's status, if any exist yet.
    milestone_status = milestones[-1].status if milestones else None

    return PublicProjectOut(
        id=project.id,
        reference=project.reference,
        issue_id=project.issue_id,
        title=project.title,
        description=project.description,
        category=project.category,
        block_id=project.block_id,
        status=project.status,
        financials=financials,
        selected_vendor_public_name=selected_vendor_public_name,
        selection_rationale=project.selection_rationale,
        bids=[
            PublicBidOut(
                id=b.id, vendor_public_name=b.vendor_public_name, price_pkr=b.price_pkr,
                duration_days=b.duration_days, status=b.status, created_at=b.created_at,
            )
            for b in bids
        ],
        milestone_status=milestone_status,
        evidence=[
            PublicEvidenceOut(
                id=e.id, type=e.type, description=e.description, capture_date=e.capture_date,
                has_capture_location=bool(e.capture_location), privacy_reviewed=e.privacy_reviewed,
                image_data_url=e.image_data_url if e.privacy_reviewed else None,
                created_at=e.created_at,
            )
            for e in evidence_rows
        ],
        disputes=[
            PublicDisputeOut(
                id=d.id, reference=d.reference, project_id=d.project_id, category=d.category,
                status=d.status, resolution_note=d.resolution_note, created_at=d.created_at,
                resolved_at=d.resolved_at,
            )
            for d in disputes
        ],
        utility_summary=[
            PublicUtilitySummaryOut(utility=u.utility, status=u.status, confirmed_date=u.confirmed_date)
            for u in utility_rows
        ],
        ledger=[
            PublicLedgerEntryOut(
                id=e.id, project_id=e.project_id, entry_type=e.entry_type, source_type=e.source_type,
                amount_pkr=e.amount_pkr, public_description=e.public_description,
                is_simulated=e.is_simulated, created_at=e.created_at,
            )
            for e in entries
        ],
        created_at=project.created_at,
        updated_at=project.updated_at,
        completed_at=project.completed_at,
    )


@router.get("/public/transparency", response_model=PublicTransparencySnapshotOut)
def get_transparency_snapshot(db: Session = Depends(get_db)):
    policy = _policy(db)
    issues = db.query(IssueDB).order_by(IssueDB.created_at.desc()).all()
    projects = db.query(ProjectDB).order_by(ProjectDB.created_at.desc()).all()

    public_projects = [_public_project(db, p, policy) for p in projects]

    total_confirmed = sum(pp.financials.receipt_confirmed_pkr for pp in public_projects)
    total_pledged = sum(pp.financials.pledged_pkr for pp in public_projects)
    total_disbursed = sum(pp.financials.disbursed_pkr for pp in public_projects)
    active_count = sum(1 for p in projects if p.status != "completed")
    completed_count = sum(1 for p in projects if p.status == "completed")
    open_dispute_count = db.query(DisputeDB).filter(DisputeDB.status.in_(["open", "under_review"])).count()

    return PublicTransparencySnapshotOut(
        issues=[_public_issue(db, i, policy) for i in issues],
        projects=public_projects,
        total_confirmed_pkr=total_confirmed,
        total_pledged_pkr=total_pledged,
        total_disbursed_pkr=total_disbursed,
        active_project_count=active_count,
        completed_project_count=completed_count,
        open_dispute_count=open_dispute_count,
        is_simulated=True,
        generated_at=now_iso(),
    )


@router.get("/public/projects/{project_id}", response_model=Optional[PublicProjectOut])
def get_public_project(project_id: str, db: Session = Depends(get_db)):
    project = db.get(ProjectDB, project_id)
    if not project:
        return None
    policy = _policy(db)
    return _public_project(db, project, policy)
