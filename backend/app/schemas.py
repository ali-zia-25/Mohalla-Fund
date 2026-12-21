"""Pydantic schemas.

CamelModel auto-converts snake_case Python field names to camelCase JSON
keys (e.g. block_id -> blockId), matching the frontend's TypeScript types
in src/types/index.ts EXACTLY, field for field.
"""
from typing import List, Literal, Optional

from pydantic import BaseModel, ConfigDict, EmailStr


def to_camel(s: str) -> str:
    parts = s.split("_")
    return parts[0] + "".join(w.capitalize() for w in parts[1:])


class CamelModel(BaseModel):
    model_config = ConfigDict(alias_generator=to_camel, populate_by_name=True)


# ---------- Output schemas (what the backend sends back) ----------

class BlockOut(CamelModel):
    id: str
    name: str
    description: str
    center_lat: float
    center_lng: float
    bounds: List[List[float]]


class HouseholdOut(CamelModel):
    id: str
    label: str
    block_id: str
    verified: bool
    verified_at: Optional[str] = None
    verified_by: Optional[str] = None


class UserOut(CamelModel):
    id: str
    name: str
    email: str
    phone: Optional[str] = None
    role: Literal["resident", "captain", "vendor", "guardian"]
    block_id: Optional[str] = None
    household_id: Optional[str] = None
    verification_status: Literal["verified", "pending", "rejected", "suspended"]
    business_name: Optional[str] = None
    service_category: Optional[str] = None
    experience_summary: Optional[str] = None
    rejection_reason: Optional[str] = None
    is_demo_account: Optional[bool] = None
    created_at: str


class RegistrationRequestOut(CamelModel):
    id: str
    type: Literal["resident", "vendor"]
    name: str
    contact_person: Optional[str] = None
    email: str
    phone: str
    requested_block_id: Optional[str] = None
    household_info: Optional[str] = None
    business_name: Optional[str] = None
    service_category: Optional[str] = None
    experience: Optional[str] = None
    status: Literal["pending", "approved", "rejected"]
    rejection_reason: Optional[str] = None
    created_at: str
    decided_at: Optional[str] = None
    decided_by: Optional[str] = None
    resulting_user_id: Optional[str] = None


class RegistrationDecisionOut(CamelModel):
    request: RegistrationRequestOut
    user: Optional[UserOut] = None
    temp_password: Optional[str] = None  # extra field; frontend's TS type ignores unknown keys


class AuditEventOut(CamelModel):
    id: str
    actor_id: str
    actor_role: str
    action: str
    entity_type: str
    entity_id: str
    summary: str
    reason: Optional[str] = None
    created_at: str


class GovernancePolicyOut(CamelModel):
    confirmations_required: int
    archive_after_days: int
    min_resident_votes_for_majority: int
    required_captain_approvals: int
    bidding_threshold_percent: int
    require_all_three_evidence_types: bool
    require_distinct_captain_blocks: bool


# ---------- Input schemas (what the backend accepts) ----------

class RegisterRequestIn(CamelModel):
    type: Literal["resident", "vendor"]
    name: str
    contact_person: Optional[str] = None
    email: EmailStr
    phone: str
    password: str
    requested_block_id: Optional[str] = None
    household_info: Optional[str] = None
    business_name: Optional[str] = None
    service_category: Optional[str] = None
    experience: Optional[str] = None


class DecideRegistrationIn(CamelModel):
    status: Literal["approved", "rejected"]
    block_id: Optional[str] = None
    household_label: Optional[str] = None
    reason: Optional[str] = None


class AssignUserIn(CamelModel):
    role: Literal["resident", "captain", "vendor", "guardian"]
    block_id: Optional[str] = None
    household_id: Optional[str] = None
    verification_status: Optional[
        Literal["verified", "pending", "rejected", "suspended"]
    ] = None


class CreateHouseholdIn(CamelModel):
    label: str
    block_id: str
    verified: bool = False


class LoginIn(CamelModel):
    email: EmailStr
    password: str


class PolicyPatchIn(CamelModel):
    confirmations_required: Optional[int] = None
    archive_after_days: Optional[int] = None
    min_resident_votes_for_majority: Optional[int] = None
    required_captain_approvals: Optional[int] = None
    bidding_threshold_percent: Optional[int] = None
    require_all_three_evidence_types: Optional[bool] = None
    require_distinct_captain_blocks: Optional[bool] = None


# ======================================================================
# Phase 2: Issues
# ======================================================================

IssueCategory = Literal["Road", "Sewerage", "Gas", "Water", "Streetlight", "Other"]
Severity = Literal["Safety-Critical", "High", "Medium", "Low"]
IssueStatus = Literal["reported", "confirmed", "under_review", "rejected", "archived", "approved"]
ProjectStatus = Literal[
    "awaiting_funds", "bidding", "vendor_selected", "in_progress",
    "evidence_submitted", "release_approved", "completed", "disputed",
]


class IssueOut(CamelModel):
    id: str
    reference: str
    title: str
    description: str
    category: IssueCategory
    block_id: str
    reported_severity: Severity
    official_severity: Optional[Severity] = None
    status: IssueStatus
    lat: float
    lng: float
    location_note: Optional[str] = None
    estimated_budget_pkr: Optional[int] = None
    image_data_url: Optional[str] = None
    privacy_reviewed: Optional[bool] = None
    reporter_id: str
    reporter_household_id: Optional[str] = None
    safety_exception_recorded: bool
    emergency_referral_recorded: bool
    emergency_referral_note: Optional[str] = None
    deferred_reason: Optional[str] = None
    rejected_reason: Optional[str] = None
    linked_project_id: Optional[str] = None
    created_at: str
    updated_at: str


class ConfirmationOut(CamelModel):
    id: str
    issue_id: str
    household_id: str
    user_id: str
    created_at: str


class VoteOut(CamelModel):
    id: str
    issue_id: str
    user_id: str
    block_id: str
    choice: Literal["yes", "no"]
    created_at: str


class ApprovalOut(CamelModel):
    id: str
    target_type: Literal["issue_funding", "vendor_selection", "evidence_review", "release_approval"]
    target_id: str
    captain_id: str
    captain_block_id: str
    decision: Literal["approve", "reject"]
    reason: str
    created_at: str


class DecisionOut(CamelModel):
    id: str
    issue_id: str
    actor_id: str
    actor_role: Literal["resident", "captain", "vendor", "guardian"]
    action: Literal[
        "assign_severity", "safety_exception", "emergency_referral",
        "move_to_review", "approve_funding", "reject", "defer", "archive",
    ]
    reason: str
    assigned_severity: Optional[Severity] = None
    created_at: str


class ProjectOut(CamelModel):
    id: str
    reference: str
    issue_id: str
    title: str
    description: str
    category: IssueCategory
    block_id: str
    approved_budget_pkr: int
    funding_goal_pkr: int
    status: ProjectStatus
    previous_status_before_dispute: Optional[ProjectStatus] = None
    selected_vendor_id: Optional[str] = None
    selected_bid_id: Optional[str] = None
    selection_rationale: Optional[str] = None
    utility_override_reason: Optional[str] = None
    utility_deferred_reason: Optional[str] = None
    created_at: str
    updated_at: str
    completed_at: Optional[str] = None


class ApproveFundingResultOut(CamelModel):
    approval: ApprovalOut
    issue: IssueOut
    project: Optional[ProjectOut] = None


# ---------- Issue input schemas ----------

class CreateIssueIn(CamelModel):
    title: str
    description: str
    category: IssueCategory
    block_id: str
    reported_severity: Severity
    lat: float
    lng: float
    location_note: Optional[str] = None
    estimated_budget_pkr: Optional[int] = None
    image_data_url: Optional[str] = None


class TriageActionIn(CamelModel):
    action: Literal["assign_severity", "safety_exception", "emergency_referral"]
    severity: Optional[Severity] = None
    reason: Optional[str] = None
    note: Optional[str] = None


class DecisionActionIn(CamelModel):
    action: Literal["move_to_review", "defer", "reject", "archive"]
    reason: Optional[str] = None


class CastVoteIn(CamelModel):
    choice: Literal["yes", "no"]


class ApproveFundingIn(CamelModel):
    reason: Optional[str] = ""


# ======================================================================
# Phase 3/4: Ledger + Bidding
# ======================================================================

LedgerEntryType = Literal["pledge", "verified_receipt", "release_approval", "simulated_disbursement", "correction"]
FundingSource = Literal["citizen", "csr", "government"]
BidStatus = Literal["submitted", "selected", "not_selected", "withdrawn"]


class LedgerEntryOut(CamelModel):
    id: str
    project_id: str
    entry_type: LedgerEntryType
    source_type: Literal["citizen", "csr", "government", "system"]
    amount_pkr: int
    related_entry_id: Optional[str] = None
    donor_user_id: Optional[str] = None
    donor_display_name: Optional[str] = None
    anonymous_public: Optional[bool] = None
    actor_id: str
    private_receipt_ref: Optional[str] = None
    private_receipt_note: Optional[str] = None
    public_description: str
    is_simulated: bool
    idempotency_key: Optional[str] = None
    created_at: str


class BidOut(CamelModel):
    id: str
    project_id: str
    vendor_id: str
    vendor_public_name: str
    price_pkr: int
    duration_days: int
    proposal: str
    supporting_note: Optional[str] = None
    status: BidStatus
    created_at: str


class RecordPledgeIn(CamelModel):
    project_id: str
    amount_pkr: int
    anonymous_public: Optional[bool] = False


class RecordReceiptIn(CamelModel):
    project_id: str
    source_type: Literal["citizen", "csr"]
    amount_pkr: int
    related_pledge_id: Optional[str] = None
    private_receipt_ref: str
    public_description: str
    private_receipt_note: Optional[str] = None
    idempotency_key: Optional[str] = None


class RecordCorrectionIn(CamelModel):
    project_id: str
    original_entry_id: str
    amount_pkr: int  # signed
    public_description: str
    reason: str
    entry_type: Optional[str] = None  # ignored; REST adapter sends it redundantly


class SubmitBidIn(CamelModel):
    project_id: str
    price_pkr: int
    duration_days: int
    proposal: str
    supporting_note: Optional[str] = None


class ApproveVendorSelectionIn(CamelModel):
    bid_id: str
    rationale: str


class VendorSelectionResultOut(CamelModel):
    approval: ApprovalOut
    project: ProjectOut


# ======================================================================
# Phase 5: Milestones, Evidence, Disbursement
# ======================================================================

MilestoneStatus = Literal[
    "pending_evidence", "evidence_submitted", "evidence_rejected",
    "evidence_approved", "release_approved", "settled",
]
EvidenceType = Literal["before", "during", "after"]


class MilestoneOut(CamelModel):
    id: str
    project_id: str
    sequence: int
    title: str
    description: str
    amount_pkr: int
    status: MilestoneStatus
    created_at: str
    updated_at: str


class EvidenceOut(CamelModel):
    id: str
    milestone_id: str
    project_id: str
    vendor_id: str
    type: EvidenceType
    image_data_url: str
    description: str
    capture_date: Optional[str] = None
    capture_location: Optional[str] = None
    revision: int
    privacy_reviewed: bool
    created_at: str


class UploadEvidenceIn(CamelModel):
    milestone_id: str
    type: EvidenceType
    image_data_url: str
    description: str
    capture_date: Optional[str] = None
    capture_location: Optional[str] = None


class MarkPrivacyReviewedIn(CamelModel):
    reviewed: bool


class ReviewEvidenceIn(CamelModel):
    decision: Literal["approve", "reject"]
    reason: str


class ApproveReleaseIn(CamelModel):
    reason: str


class RecordDisbursementIn(CamelModel):
    reference: str
    note: Optional[str] = None
    idempotency_key: Optional[str] = None


class ReviewEvidenceResultOut(CamelModel):
    approval: ApprovalOut
    milestone: MilestoneOut
    project: ProjectOut


class ApproveReleaseResultOut(CamelModel):
    approval: ApprovalOut
    milestone: MilestoneOut
    project: ProjectOut


class RecordDisbursementResultOut(CamelModel):
    entry: LedgerEntryOut
    milestone: MilestoneOut
    project: ProjectOut


# ======================================================================
# Phase 6: Disputes + Utility-conflict checks
# ======================================================================

DisputeCategory = Literal[
    "suspected_misuse", "incomplete_work", "poor_quality",
    "conflict_of_interest", "financial_discrepancy", "other",
]
DisputeStatus = Literal["open", "under_review", "resolved"]
UtilityType = Literal["sewerage", "gas", "water", "electricity"]
UtilityStatus = Literal["pending", "no_known_pending_work", "unknown", "not_applicable"]


class DisputeOut(CamelModel):
    id: str
    reference: str
    project_id: str
    submitted_by_id: str
    category: DisputeCategory
    reason: str
    description: str
    supporting_note: Optional[str] = None
    status: DisputeStatus
    routed_by_guardian_id: Optional[str] = None
    routed_note: Optional[str] = None
    resolved_by_captain_id: Optional[str] = None
    resolution_note: Optional[str] = None
    created_at: str
    updated_at: str
    resolved_at: Optional[str] = None


class UtilityCheckOut(CamelModel):
    id: str
    project_id: str
    utility: UtilityType
    status: UtilityStatus
    source: str
    confirmed_date: Optional[str] = None
    notes: str
    recorded_by: str
    updated_at: str


class SubmitDisputeIn(CamelModel):
    project_id: str
    category: DisputeCategory
    reason: str
    description: str
    supporting_note: Optional[str] = None


class RouteDisputeIn(CamelModel):
    note: str


class ResolveDisputeIn(CamelModel):
    resolution_note: str


class UpdateUtilityCheckIn(CamelModel):
    project_id: str
    utility: UtilityType
    status: UtilityStatus
    source: str
    confirmed_date: Optional[str] = None
    notes: str


class RecordProceedReasonIn(CamelModel):
    reason: str


# ======================================================================
# Phase 7: Public transparency (no login required)
# ======================================================================

class PublicDecisionSummaryOut(CamelModel):
    action: str
    reason: str
    created_at: str


class PublicIssueOut(CamelModel):
    id: str
    reference: str
    title: str
    description: str
    category: IssueCategory
    block_id: str
    reported_severity: Severity
    official_severity: Optional[Severity] = None
    status: IssueStatus
    confirmation_count: int
    confirmations_required: int
    lat: float
    lng: float
    estimated_budget_pkr: Optional[int] = None
    linked_project_id: Optional[str] = None
    safety_exception_recorded: bool
    decision_summaries: List[PublicDecisionSummaryOut]
    created_at: str
    updated_at: str


class PublicLedgerEntryOut(CamelModel):
    id: str
    project_id: str
    entry_type: LedgerEntryType
    source_type: Literal["citizen", "csr", "government", "system"]
    amount_pkr: int
    public_description: str
    is_simulated: bool
    created_at: str


class PublicBidOut(CamelModel):
    id: str
    vendor_public_name: str
    price_pkr: int
    duration_days: int
    status: BidStatus
    created_at: str


class PublicEvidenceOut(CamelModel):
    id: str
    type: EvidenceType
    description: str
    capture_date: Optional[str] = None
    has_capture_location: bool
    privacy_reviewed: bool
    image_data_url: Optional[str] = None
    created_at: str


class PublicDisputeOut(CamelModel):
    id: str
    reference: str
    project_id: str
    category: DisputeCategory
    status: DisputeStatus
    resolution_note: Optional[str] = None
    created_at: str
    resolved_at: Optional[str] = None


class PublicUtilitySummaryOut(CamelModel):
    utility: UtilityType
    status: UtilityStatus
    confirmed_date: Optional[str] = None


class ProjectFinancialsOut(CamelModel):
    funding_goal_pkr: int
    approved_budget_pkr: int
    pledged_pkr: int
    outstanding_pledge_pkr: int
    receipt_confirmed_pkr: int
    released_approved_pkr: int
    disbursed_pkr: int
    available_balance_pkr: int
    bidding_threshold_pkr: int
    bidding_eligible: bool
    percent_funded: int
    source_breakdown: dict


class PublicProjectOut(CamelModel):
    id: str
    reference: str
    issue_id: str
    title: str
    description: str
    category: IssueCategory
    block_id: str
    status: ProjectStatus
    financials: ProjectFinancialsOut
    selected_vendor_public_name: Optional[str] = None
    selection_rationale: Optional[str] = None
    bids: List[PublicBidOut]
    milestone_status: Optional[MilestoneStatus] = None
    evidence: List[PublicEvidenceOut]
    disputes: List[PublicDisputeOut]
    utility_summary: List[PublicUtilitySummaryOut]
    ledger: List[PublicLedgerEntryOut]
    created_at: str
    updated_at: str
    completed_at: Optional[str] = None


class PublicTransparencySnapshotOut(CamelModel):
    issues: List[PublicIssueOut]
    projects: List[PublicProjectOut]
    total_confirmed_pkr: int
    total_pledged_pkr: int
    total_disbursed_pkr: int
    active_project_count: int
    completed_project_count: int
    open_dispute_count: int
    is_simulated: bool
    generated_at: str