"""SQLAlchemy ORM models for Phase 1: Blocks, Households, Users,
Registration Requests, Audit Events, and the Governance Policy singleton.

Field names are snake_case here (Python convention); the API layer
(schemas.py) converts them to camelCase to match the frontend's
TypeScript types exactly.
"""
import uuid
from datetime import datetime, timezone

from sqlalchemy import Boolean, Column, Float, Integer, String
from sqlalchemy.orm import Mapped

from .database import Base


def new_id() -> str:
    return str(uuid.uuid4())


def now_iso() -> str:
    return datetime.now(timezone.utc).isoformat().replace("+00:00", "Z")


class BlockDB(Base):
    __tablename__ = "blocks"

    id = Column(String, primary_key=True)  # 'A' | 'B' | 'C' | 'D'
    name = Column(String, nullable=False)
    description = Column(String, nullable=False, default="")
    center_lat = Column(String, nullable=False)  # stored as string, cast on read
    center_lng = Column(String, nullable=False)
    bounds_json = Column(String, nullable=False, default="[]")


class HouseholdDB(Base):
    __tablename__ = "households"

    id = Column(String, primary_key=True, default=new_id)
    label = Column(String, nullable=False)
    block_id = Column(String, nullable=False)
    verified = Column(Boolean, default=False)
    verified_at = Column(String, nullable=True)
    verified_by = Column(String, nullable=True)


class UserDB(Base):
    __tablename__ = "users"

    id = Column(String, primary_key=True, default=new_id)
    name = Column(String, nullable=False)
    email = Column(String, nullable=False, unique=True, index=True)
    phone = Column(String, nullable=True)
    role = Column(String, nullable=False)  # resident | captain | vendor | guardian
    block_id = Column(String, nullable=True)
    household_id = Column(String, nullable=True)
    verification_status = Column(String, nullable=False, default="pending")
    business_name = Column(String, nullable=True)
    service_category = Column(String, nullable=True)
    experience_summary = Column(String, nullable=True)
    rejection_reason = Column(String, nullable=True)
    is_demo_account = Column(Boolean, default=False)
    password_hash = Column(String, nullable=True)
    created_at = Column(String, nullable=False, default=now_iso)


class RegistrationRequestDB(Base):
    __tablename__ = "registration_requests"

    id = Column(String, primary_key=True, default=new_id)
    type = Column(String, nullable=False)  # resident | vendor
    name = Column(String, nullable=False)
    contact_person = Column(String, nullable=True)
    email = Column(String, nullable=False)
    phone = Column(String, nullable=False)
    requested_block_id = Column(String, nullable=True)
    household_info = Column(String, nullable=True)
    business_name = Column(String, nullable=True)
    service_category = Column(String, nullable=True)
    experience = Column(String, nullable=True)
    status = Column(String, nullable=False, default="pending")
    rejection_reason = Column(String, nullable=True)
    created_at = Column(String, nullable=False, default=now_iso)
    decided_at = Column(String, nullable=True)
    decided_by = Column(String, nullable=True)
    resulting_user_id = Column(String, nullable=True)
    password_hash = Column(String, nullable=True)


class AuditEventDB(Base):
    __tablename__ = "audit_events"

    id = Column(String, primary_key=True, default=new_id)
    actor_id = Column(String, nullable=False)
    actor_role = Column(String, nullable=False)
    action = Column(String, nullable=False)
    entity_type = Column(String, nullable=False)
    entity_id = Column(String, nullable=False)
    summary = Column(String, nullable=False)
    reason = Column(String, nullable=True)
    created_at = Column(String, nullable=False, default=now_iso)


class GovernancePolicyDB(Base):
    __tablename__ = "governance_policy"

    id = Column(Integer, primary_key=True, default=1)
    confirmations_required = Column(Integer, default=5)
    archive_after_days = Column(Integer, default=14)
    min_resident_votes_for_majority = Column(Integer, default=2)
    required_captain_approvals = Column(Integer, default=2)
    bidding_threshold_percent = Column(Integer, default=70)
    require_all_three_evidence_types = Column(Boolean, default=True)
    require_distinct_captain_blocks = Column(Boolean, default=True)


# ======================================================================
# Phase 2: Issues — reporting, confirmation, triage, voting, approval.
# ======================================================================

class IssueDB(Base):
    __tablename__ = "issues"

    id = Column(String, primary_key=True, default=new_id)
    reference = Column(String, nullable=False, unique=True)  # e.g. "ISS-0001"
    title = Column(String, nullable=False)
    description = Column(String, nullable=False)
    category = Column(String, nullable=False)  # Road|Sewerage|Gas|Water|Streetlight|Other
    block_id = Column(String, nullable=False)
    reported_severity = Column(String, nullable=False)
    official_severity = Column(String, nullable=True)
    status = Column(String, nullable=False, default="reported")
    lat = Column(Float, nullable=False)
    lng = Column(Float, nullable=False)
    location_note = Column(String, nullable=True)
    estimated_budget_pkr = Column(Integer, nullable=True)
    image_data_url = Column(String, nullable=True)
    privacy_reviewed = Column(Boolean, nullable=True, default=False)
    reporter_id = Column(String, nullable=False)
    reporter_household_id = Column(String, nullable=True)
    safety_exception_recorded = Column(Boolean, nullable=False, default=False)
    emergency_referral_recorded = Column(Boolean, nullable=False, default=False)
    emergency_referral_note = Column(String, nullable=True)
    deferred_reason = Column(String, nullable=True)
    rejected_reason = Column(String, nullable=True)
    linked_project_id = Column(String, nullable=True)
    created_at = Column(String, nullable=False, default=now_iso)
    updated_at = Column(String, nullable=False, default=now_iso)


class ConfirmationDB(Base):
    __tablename__ = "confirmations"

    id = Column(String, primary_key=True, default=new_id)
    issue_id = Column(String, nullable=False, index=True)
    household_id = Column(String, nullable=False)
    user_id = Column(String, nullable=False)
    created_at = Column(String, nullable=False, default=now_iso)


class VoteDB(Base):
    __tablename__ = "votes"

    id = Column(String, primary_key=True, default=new_id)
    issue_id = Column(String, nullable=False, index=True)
    user_id = Column(String, nullable=False)
    block_id = Column(String, nullable=False)
    choice = Column(String, nullable=False)  # yes | no
    created_at = Column(String, nullable=False, default=now_iso)


class ApprovalDB(Base):
    __tablename__ = "approvals"

    id = Column(String, primary_key=True, default=new_id)
    target_type = Column(String, nullable=False)  # issue_funding | vendor_selection | evidence_review | release_approval
    target_id = Column(String, nullable=False, index=True)
    captain_id = Column(String, nullable=False)
    captain_block_id = Column(String, nullable=False)
    decision = Column(String, nullable=False)  # approve | reject
    reason = Column(String, nullable=False, default="")
    created_at = Column(String, nullable=False, default=now_iso)


class DecisionDB(Base):
    __tablename__ = "decisions"

    id = Column(String, primary_key=True, default=new_id)
    issue_id = Column(String, nullable=False, index=True)
    actor_id = Column(String, nullable=False)
    actor_role = Column(String, nullable=False)
    action = Column(String, nullable=False)
    reason = Column(String, nullable=False, default="")
    assigned_severity = Column(String, nullable=True)
    created_at = Column(String, nullable=False, default=now_iso)


class ProjectDB(Base):
    """Minimal Project record, created automatically when an issue's
    funding is approved (Phase 2). Ledger, bidding, milestones, evidence
    and disputes are Phase 3+ and are not implemented on this model yet.
    """
    __tablename__ = "projects"

    id = Column(String, primary_key=True, default=new_id)
    reference = Column(String, nullable=False, unique=True)  # e.g. "PRJ-0001"
    issue_id = Column(String, nullable=False, unique=True)
    title = Column(String, nullable=False)
    description = Column(String, nullable=False)
    category = Column(String, nullable=False)
    block_id = Column(String, nullable=False)
    approved_budget_pkr = Column(Integer, nullable=False, default=0)
    funding_goal_pkr = Column(Integer, nullable=False, default=0)
    status = Column(String, nullable=False, default="awaiting_funds")
    previous_status_before_dispute = Column(String, nullable=True)
    selected_vendor_id = Column(String, nullable=True)
    selected_bid_id = Column(String, nullable=True)
    selection_rationale = Column(String, nullable=True)
    utility_override_reason = Column(String, nullable=True)
    utility_deferred_reason = Column(String, nullable=True)
    created_at = Column(String, nullable=False, default=now_iso)
    updated_at = Column(String, nullable=False, default=now_iso)
    completed_at = Column(String, nullable=True)


# ======================================================================
# Phase 3/4: Ledger (append-only) and Vendor Bidding.
# ======================================================================

class LedgerEntryDB(Base):
    """Append-only. Rows are never updated or deleted — a correction is a
    new row referencing the original via related_entry_id (negative
    amount_pkr to reduce, positive to increase).
    """
    __tablename__ = "ledger_entries"

    id = Column(String, primary_key=True, default=new_id)
    project_id = Column(String, nullable=False, index=True)
    entry_type = Column(String, nullable=False)  # pledge|verified_receipt|release_approval|simulated_disbursement|correction
    source_type = Column(String, nullable=False)  # citizen|csr|government|system
    amount_pkr = Column(Integer, nullable=False)  # signed integer PKR, never float
    related_entry_id = Column(String, nullable=True)
    donor_user_id = Column(String, nullable=True)
    donor_display_name = Column(String, nullable=True)
    anonymous_public = Column(Boolean, nullable=True, default=False)
    actor_id = Column(String, nullable=False)
    private_receipt_ref = Column(String, nullable=True)
    private_receipt_note = Column(String, nullable=True)
    public_description = Column(String, nullable=False, default="")
    is_simulated = Column(Boolean, nullable=False, default=True)
    idempotency_key = Column(String, nullable=True, index=True)
    created_at = Column(String, nullable=False, default=now_iso)


class MilestoneDB(Base):
    """Phase 5. Simplification note: the frontend's contract has no
    explicit "create milestone" method — milestones are implied to be
    generated by the system. For this pilot/demo scope we create exactly
    ONE milestone per project (covering the full approved budget) when
    work starts, keeping the Project status machine's single linear path
    (in_progress -> evidence_submitted -> release_approved -> completed)
    unambiguous. The `sequence` field is kept so this can be extended to
    multiple milestones later without any contract/field changes.
    """
    __tablename__ = "milestones"

    id = Column(String, primary_key=True, default=new_id)
    project_id = Column(String, nullable=False, index=True)
    sequence = Column(Integer, nullable=False, default=1)
    title = Column(String, nullable=False)
    description = Column(String, nullable=False, default="")
    amount_pkr = Column(Integer, nullable=False, default=0)
    status = Column(String, nullable=False, default="pending_evidence")
    created_at = Column(String, nullable=False, default=now_iso)
    updated_at = Column(String, nullable=False, default=now_iso)


class EvidenceDB(Base):
    __tablename__ = "evidence"

    id = Column(String, primary_key=True, default=new_id)
    milestone_id = Column(String, nullable=False, index=True)
    project_id = Column(String, nullable=False, index=True)
    vendor_id = Column(String, nullable=False)
    type = Column(String, nullable=False)  # before | during | after
    image_data_url = Column(String, nullable=False)
    description = Column(String, nullable=False, default="")
    capture_date = Column(String, nullable=True)
    capture_location = Column(String, nullable=True)
    revision = Column(Integer, nullable=False, default=1)
    privacy_reviewed = Column(Boolean, nullable=False, default=False)
    created_at = Column(String, nullable=False, default=now_iso)


class DisputeDB(Base):
    __tablename__ = "disputes"

    id = Column(String, primary_key=True, default=new_id)
    reference = Column(String, nullable=False, unique=True)  # e.g. "DSP-0001"
    project_id = Column(String, nullable=False, index=True)
    submitted_by_id = Column(String, nullable=False)
    category = Column(String, nullable=False)
    reason = Column(String, nullable=False)
    description = Column(String, nullable=False)
    supporting_note = Column(String, nullable=True)
    status = Column(String, nullable=False, default="open")  # open|under_review|resolved
    routed_by_guardian_id = Column(String, nullable=True)
    routed_note = Column(String, nullable=True)
    resolved_by_captain_id = Column(String, nullable=True)
    resolution_note = Column(String, nullable=True)
    created_at = Column(String, nullable=False, default=now_iso)
    updated_at = Column(String, nullable=False, default=now_iso)
    resolved_at = Column(String, nullable=True)


class UtilityCheckDB(Base):
    __tablename__ = "utility_checks"

    id = Column(String, primary_key=True, default=new_id)
    project_id = Column(String, nullable=False, index=True)
    utility = Column(String, nullable=False)  # sewerage|gas|water|electricity
    status = Column(String, nullable=False, default="pending")
    source = Column(String, nullable=False, default="")
    confirmed_date = Column(String, nullable=True)
    notes = Column(String, nullable=False, default="")
    recorded_by = Column(String, nullable=False)
    updated_at = Column(String, nullable=False, default=now_iso)


class BidDB(Base):
    __tablename__ = "bids"

    id = Column(String, primary_key=True, default=new_id)
    project_id = Column(String, nullable=False, index=True)
    vendor_id = Column(String, nullable=False)
    vendor_public_name = Column(String, nullable=False)
    price_pkr = Column(Integer, nullable=False)
    duration_days = Column(Integer, nullable=False)
    proposal = Column(String, nullable=False)
    supporting_note = Column(String, nullable=True)
    status = Column(String, nullable=False, default="submitted")  # submitted|selected|not_selected|withdrawn
    created_at = Column(String, nullable=False, default=now_iso)