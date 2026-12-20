"""Phase 2: Issues.

Covers the full citizen-reporting pipeline:
  - residents report an issue in their own block
  - neighbours in that block confirm it (anti-spam signal)
  - once enough confirmations are in, the issue auto-advances to 'confirmed'
  - a captain triages it (assigns official severity, flags safety
    exceptions / emergency referrals)
  - a captain moves it to formal review, defers, rejects, or archives it
  - verified residents from OTHER blocks cast an advisory funding vote
    (anti-capture: you cannot vote on your own block's funding)
  - captains from blocks OTHER than the issue's block approve funding
    (anti-capture / conflict-of-interest rule); once enough distinct-block
    captain approvals are in, the issue is approved and a linked Project
    is created automatically (full Project lifecycle is Phase 3+)

Matches the uploaded frontend's `src/services/rest/client.ts` ENDPOINTS
and `src/services/contracts/index.ts` `issues` interface exactly.
"""
from typing import List, Optional

from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.orm import Session

from ..converters import approval_out, confirmation_out, decision_out, issue_out, project_out, vote_out
from ..database import get_db
from ..models_db import (
    ApprovalDB,
    AuditEventDB,
    ConfirmationDB,
    DecisionDB,
    GovernancePolicyDB,
    IssueDB,
    ProjectDB,
    UserDB,
    VoteDB,
    now_iso,
)
from ..schemas import (
    ApproveFundingIn,
    ApproveFundingResultOut,
    ApprovalOut,
    CastVoteIn,
    ConfirmationOut,
    CreateIssueIn,
    DecisionActionIn,
    DecisionOut,
    IssueOut,
    TriageActionIn,
    VoteOut,
)
from ..security import require_role, require_user

router = APIRouter(tags=["issues"])

# Mirrors src/policies/governance.ts ISSUE_ALLOWED_TRANSITIONS exactly.
ISSUE_ALLOWED_TRANSITIONS = {
    "reported": ["confirmed", "under_review", "archived", "rejected"],
    "confirmed": ["under_review", "rejected"],
    "under_review": ["under_review", "approved", "rejected"],
    "rejected": [],
    "archived": [],
    "approved": [],
}


def can_transition(frm: str, to: str) -> bool:
    return to in ISSUE_ALLOWED_TRANSITIONS.get(frm, [])


def _policy(db: Session) -> GovernancePolicyDB:
    p = db.get(GovernancePolicyDB, 1)
    if not p:
        raise HTTPException(status_code=500, detail="Governance policy not seeded.")
    return p


def _next_reference(db: Session, model, prefix: str) -> str:
    n = db.query(model).count() + 1
    return f"{prefix}-{n:04d}"


def _get_issue_or_404(db: Session, issue_id: str) -> IssueDB:
    issue = db.get(IssueDB, issue_id)
    if not issue:
        raise HTTPException(status_code=404, detail="The requested record could not be found.")
    return issue


def _log_decision(db: Session, issue_id: str, actor: UserDB, action: str, reason, assigned_severity=None):
    db.add(
        DecisionDB(
            issue_id=issue_id,
            actor_id=actor.id,
            actor_role=actor.role,
            action=action,
            reason=reason or "",
            assigned_severity=assigned_severity,
        )
    )


def _log_audit(db: Session, actor: UserDB, action: str, entity_type: str, entity_id: str, summary: str, reason=None):
    db.add(
        AuditEventDB(
            actor_id=actor.id,
            actor_role=actor.role,
            action=action,
            entity_type=entity_type,
            entity_id=entity_id,
            summary=summary,
            reason=reason,
        )
    )


# ============================================================== Issues

@router.get("/issues", response_model=List[IssueOut])
def list_issues(db: Session = Depends(get_db), _user: UserDB = Depends(require_user)):
    rows = db.query(IssueDB).order_by(IssueDB.created_at.desc()).all()
    return [issue_out(r) for r in rows]


@router.get("/issues/{issue_id}", response_model=Optional[IssueOut])
def get_issue(issue_id: str, db: Session = Depends(get_db), _user: UserDB = Depends(require_user)):
    row = db.get(IssueDB, issue_id)
    return issue_out(row) if row else None


@router.post("/issues", response_model=IssueOut, status_code=201)
def create_issue(body: CreateIssueIn, db: Session = Depends(get_db), user: UserDB = Depends(require_user)):
    if user.role != "resident" or user.verification_status != "verified":
        raise HTTPException(status_code=403, detail="Only verified residents can report issues.")
    if user.block_id and user.block_id != body.block_id:
        raise HTTPException(
            status_code=403,
            detail=f"You can only report issues inside your own block (Block {user.block_id}).",
        )

    row = IssueDB(
        reference=_next_reference(db, IssueDB, "ISS"),
        title=body.title,
        description=body.description,
        category=body.category,
        block_id=body.block_id,
        reported_severity=body.reported_severity,
        status="reported",
        lat=body.lat,
        lng=body.lng,
        location_note=body.location_note,
        estimated_budget_pkr=body.estimated_budget_pkr,
        image_data_url=body.image_data_url,
        reporter_id=user.id,
        reporter_household_id=user.household_id,
        created_at=now_iso(),
        updated_at=now_iso(),
    )
    db.add(row)
    db.flush()
    _log_audit(db, user, "report_issue", "issue", row.id, f"Reported issue '{row.title}' in Block {row.block_id}")
    db.commit()
    db.refresh(row)
    return issue_out(row)


# ========================================================= Confirmations

@router.post("/issues/{issue_id}/confirmations", response_model=ConfirmationOut, status_code=201)
def confirm_issue(issue_id: str, db: Session = Depends(get_db), user: UserDB = Depends(require_user)):
    issue = _get_issue_or_404(db, issue_id)

    if user.role != "resident":
        raise HTTPException(
            status_code=403, detail="Only verified resident households can confirm neighbourhood issues."
        )
    if user.verification_status != "verified" or not user.block_id or not user.household_id:
        raise HTTPException(
            status_code=403, detail="Your household and block assignment must be verified by a Guardian."
        )
    if user.block_id != issue.block_id:
        raise HTTPException(
            status_code=403, detail=f"Only verified households inside Block {issue.block_id} can confirm this issue."
        )
    if issue.reporter_household_id and user.household_id == issue.reporter_household_id:
        raise HTTPException(status_code=403, detail="The reporting household cannot confirm its own issue.")

    existing = (
        db.query(ConfirmationDB)
        .filter(ConfirmationDB.issue_id == issue_id, ConfirmationDB.user_id == user.id)
        .first()
    )
    if existing:
        raise HTTPException(status_code=409, detail="You have already confirmed this issue.")

    row = ConfirmationDB(issue_id=issue_id, household_id=user.household_id, user_id=user.id)
    db.add(row)
    db.flush()

    policy = _policy(db)
    count = db.query(ConfirmationDB).filter(ConfirmationDB.issue_id == issue_id).count()
    if issue.status == "reported" and count >= policy.confirmations_required and can_transition("reported", "confirmed"):
        issue.status = "confirmed"
        issue.updated_at = now_iso()
        _log_audit(
            db, user, "auto_confirm_issue", "issue", issue.id,
            f"Issue reached {count} confirmations and auto-advanced to 'confirmed'",
        )

    db.commit()
    db.refresh(row)
    return confirmation_out(row)


@router.get("/issues/{issue_id}/confirmations", response_model=List[ConfirmationOut])
def list_issue_confirmations(issue_id: str, db: Session = Depends(get_db), _user: UserDB = Depends(require_user)):
    rows = (
        db.query(ConfirmationDB)
        .filter(ConfirmationDB.issue_id == issue_id)
        .order_by(ConfirmationDB.created_at)
        .all()
    )
    return [confirmation_out(r) for r in rows]


@router.get("/confirmations", response_model=List[ConfirmationOut])
def list_all_confirmations(db: Session = Depends(get_db), _user: UserDB = Depends(require_user)):
    rows = db.query(ConfirmationDB).order_by(ConfirmationDB.created_at).all()
    return [confirmation_out(r) for r in rows]


# ================================================================ Triage

@router.post("/issues/{issue_id}/triage", response_model=IssueOut)
def triage_issue(
    issue_id: str,
    body: TriageActionIn,
    db: Session = Depends(get_db),
    user: UserDB = Depends(require_role("captain")),
):
    issue = _get_issue_or_404(db, issue_id)
    if user.verification_status != "verified":
        raise HTTPException(status_code=403, detail="Captain account must be verified.")

    if body.action == "assign_severity":
        if not body.severity:
            raise HTTPException(status_code=422, detail="severity is required.")
        issue.official_severity = body.severity
        _log_decision(db, issue_id, user, "assign_severity", body.reason, assigned_severity=body.severity)
    elif body.action == "safety_exception":
        issue.safety_exception_recorded = True
        _log_decision(db, issue_id, user, "safety_exception", body.reason)
    elif body.action == "emergency_referral":
        issue.emergency_referral_recorded = True
        issue.emergency_referral_note = body.note
        _log_decision(db, issue_id, user, "emergency_referral", body.note)
    else:
        raise HTTPException(status_code=422, detail="Unknown triage action.")

    issue.updated_at = now_iso()
    db.commit()
    db.refresh(issue)
    return issue_out(issue)


# ============================================================== Decisions

@router.post("/issues/{issue_id}/decisions", response_model=IssueOut)
def decide_issue(
    issue_id: str,
    body: DecisionActionIn,
    db: Session = Depends(get_db),
    user: UserDB = Depends(require_role("captain")),
):
    issue = _get_issue_or_404(db, issue_id)

    if body.action == "move_to_review":
        if not can_transition(issue.status, "under_review"):
            raise HTTPException(
                status_code=409, detail=f"Cannot move an issue from '{issue.status}' to under review."
            )
        issue.status = "under_review"
    elif body.action == "defer":
        issue.deferred_reason = body.reason
    elif body.action == "reject":
        if not can_transition(issue.status, "rejected"):
            raise HTTPException(status_code=409, detail=f"Cannot reject an issue in status '{issue.status}'.")
        issue.status = "rejected"
        issue.rejected_reason = body.reason
    elif body.action == "archive":
        if not can_transition(issue.status, "archived"):
            raise HTTPException(status_code=409, detail=f"Cannot archive an issue in status '{issue.status}'.")
        issue.status = "archived"
    else:
        raise HTTPException(status_code=422, detail="Unknown decision action.")

    _log_decision(db, issue_id, user, body.action, body.reason)
    issue.updated_at = now_iso()
    db.commit()
    db.refresh(issue)
    return issue_out(issue)


@router.get("/issues/{issue_id}/decisions", response_model=List[DecisionOut])
def list_issue_decisions(issue_id: str, db: Session = Depends(get_db), _user: UserDB = Depends(require_user)):
    rows = db.query(DecisionDB).filter(DecisionDB.issue_id == issue_id).order_by(DecisionDB.created_at).all()
    return [decision_out(r) for r in rows]


@router.get("/decisions", response_model=List[DecisionOut])
def list_all_decisions(db: Session = Depends(get_db), _user: UserDB = Depends(require_user)):
    rows = db.query(DecisionDB).order_by(DecisionDB.created_at).all()
    return [decision_out(r) for r in rows]


# ================================================================== Votes

@router.post("/issues/{issue_id}/votes", response_model=VoteOut, status_code=201)
def cast_vote(
    issue_id: str, body: CastVoteIn, db: Session = Depends(get_db), user: UserDB = Depends(require_user)
):
    issue = _get_issue_or_404(db, issue_id)

    if user.role != "resident":
        raise HTTPException(status_code=403, detail="Only verified residents cast advisory funding ballots.")
    if user.verification_status != "verified" or not user.block_id:
        raise HTTPException(status_code=403, detail="Your account must be verified with a block assignment to vote.")
    if user.block_id == issue.block_id:
        raise HTTPException(
            status_code=403,
            detail=(
                "You can confirm issues in your own block, but you cannot vote on funding "
                "decisions that primarily benefit your block."
            ),
        )

    existing = db.query(VoteDB).filter(VoteDB.issue_id == issue_id, VoteDB.user_id == user.id).first()
    if existing:
        raise HTTPException(status_code=409, detail="You have already voted on this issue.")

    row = VoteDB(issue_id=issue_id, user_id=user.id, block_id=user.block_id, choice=body.choice)
    db.add(row)
    db.commit()
    db.refresh(row)
    return vote_out(row)


@router.get("/issues/{issue_id}/votes", response_model=List[VoteOut])
def list_issue_votes(issue_id: str, db: Session = Depends(get_db), _user: UserDB = Depends(require_user)):
    rows = db.query(VoteDB).filter(VoteDB.issue_id == issue_id).order_by(VoteDB.created_at).all()
    return [vote_out(r) for r in rows]


@router.get("/votes", response_model=List[VoteOut])
def list_all_votes(db: Session = Depends(get_db), _user: UserDB = Depends(require_user)):
    rows = db.query(VoteDB).order_by(VoteDB.created_at).all()
    return [vote_out(r) for r in rows]


# =============================================================== Approvals

@router.post("/issues/{issue_id}/approvals", response_model=ApproveFundingResultOut, status_code=201)
def approve_funding(
    issue_id: str,
    body: ApproveFundingIn,
    db: Session = Depends(get_db),
    user: UserDB = Depends(require_role("captain")),
):
    issue = _get_issue_or_404(db, issue_id)

    if user.verification_status != "verified" or not user.block_id:
        raise HTTPException(status_code=403, detail="Captain account must be verified and assigned to a block.")
    if user.block_id == issue.block_id:
        raise HTTPException(
            status_code=403,
            detail=(
                f"Conflict of interest: a Captain from Block {issue.block_id} cannot approve "
                f"decisions benefiting Block {issue.block_id}."
            ),
        )
    if issue.status != "under_review":
        raise HTTPException(
            status_code=409,
            detail=f"Issue must be under review before funding can be approved (currently '{issue.status}').",
        )

    already = (
        db.query(ApprovalDB)
        .filter(
            ApprovalDB.target_type == "issue_funding",
            ApprovalDB.target_id == issue_id,
            ApprovalDB.captain_id == user.id,
        )
        .first()
    )
    if already:
        raise HTTPException(status_code=409, detail="You have already recorded a funding decision for this issue.")

    approval = ApprovalDB(
        target_type="issue_funding",
        target_id=issue_id,
        captain_id=user.id,
        captain_block_id=user.block_id,
        decision="approve",
        reason=body.reason or "",
    )
    db.add(approval)
    db.flush()
    _log_decision(db, issue_id, user, "approve_funding", body.reason)

    policy = _policy(db)
    approvals = (
        db.query(ApprovalDB)
        .filter(
            ApprovalDB.target_type == "issue_funding",
            ApprovalDB.target_id == issue_id,
            ApprovalDB.decision == "approve",
        )
        .all()
    )
    distinct_blocks = {a.captain_block_id for a in approvals}
    threshold_met = len(approvals) >= policy.required_captain_approvals
    if policy.require_distinct_captain_blocks:
        threshold_met = threshold_met and len(distinct_blocks) >= policy.required_captain_approvals

    project_row = None
    if threshold_met and can_transition(issue.status, "approved"):
        issue.status = "approved"
        issue.updated_at = now_iso()
        goal = issue.estimated_budget_pkr or 0
        project_row = ProjectDB(
            reference=_next_reference(db, ProjectDB, "PRJ"),
            issue_id=issue.id,
            title=issue.title,
            description=issue.description,
            category=issue.category,
            block_id=issue.block_id,
            approved_budget_pkr=goal,
            funding_goal_pkr=goal,
            status="awaiting_funds",
            created_at=now_iso(),
            updated_at=now_iso(),
        )
        db.add(project_row)
        db.flush()
        issue.linked_project_id = project_row.id
        _log_audit(
            db, user, "create_project", "project", project_row.id,
            f"Created project '{project_row.reference}' from approved issue '{issue.reference}'",
        )

    db.commit()
    db.refresh(approval)
    db.refresh(issue)
    if project_row:
        db.refresh(project_row)

    return ApproveFundingResultOut(
        approval=approval_out(approval),
        issue=issue_out(issue),
        project=project_out(project_row) if project_row else None,
    )


@router.get("/approvals", response_model=List[ApprovalOut])
def list_approvals(
    targetType: Optional[str] = Query(None),
    targetId: Optional[str] = Query(None),
    db: Session = Depends(get_db),
    _user: UserDB = Depends(require_user),
):
    q = db.query(ApprovalDB)
    if targetType:
        q = q.filter(ApprovalDB.target_type == targetType)
    if targetId:
        q = q.filter(ApprovalDB.target_id == targetId)
    rows = q.order_by(ApprovalDB.created_at).all()
    return [approval_out(r) for r in rows]
