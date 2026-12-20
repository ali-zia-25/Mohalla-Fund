"""Convert SQLAlchemy ORM rows into the Pydantic output schemas."""
import json

from .models_db import (
    ApprovalDB,
    AuditEventDB,
    BidDB,
    BlockDB,
    ConfirmationDB,
    DecisionDB,
    DisputeDB,
    EvidenceDB,
    GovernancePolicyDB,
    HouseholdDB,
    IssueDB,
    LedgerEntryDB,
    MilestoneDB,
    ProjectDB,
    RegistrationRequestDB,
    UserDB,
    UtilityCheckDB,
    VoteDB,
)
from .schemas import (
    ApprovalOut,
    AuditEventOut,
    BidOut,
    BlockOut,
    ConfirmationOut,
    DecisionOut,
    DisputeOut,
    EvidenceOut,
    GovernancePolicyOut,
    HouseholdOut,
    IssueOut,
    LedgerEntryOut,
    MilestoneOut,
    ProjectOut,
    RegistrationRequestOut,
    UserOut,
    UtilityCheckOut,
    VoteOut,
)


def block_out(b: BlockDB) -> BlockOut:
    return BlockOut(
        id=b.id,
        name=b.name,
        description=b.description,
        center_lat=float(b.center_lat),
        center_lng=float(b.center_lng),
        bounds=json.loads(b.bounds_json),
    )


def household_out(h: HouseholdDB) -> HouseholdOut:
    return HouseholdOut.model_validate(h, from_attributes=True)


def user_out(u: UserDB) -> UserOut:
    return UserOut.model_validate(u, from_attributes=True)


def registration_out(r: RegistrationRequestDB) -> RegistrationRequestOut:
    return RegistrationRequestOut.model_validate(r, from_attributes=True)


def audit_event_out(a: AuditEventDB) -> AuditEventOut:
    return AuditEventOut.model_validate(a, from_attributes=True)


def policy_out(p: GovernancePolicyDB) -> GovernancePolicyOut:
    return GovernancePolicyOut.model_validate(p, from_attributes=True)


def issue_out(i: IssueDB) -> IssueOut:
    return IssueOut.model_validate(i, from_attributes=True)


def confirmation_out(c: ConfirmationDB) -> ConfirmationOut:
    return ConfirmationOut.model_validate(c, from_attributes=True)


def vote_out(v: VoteDB) -> VoteOut:
    return VoteOut.model_validate(v, from_attributes=True)


def approval_out(a: ApprovalDB) -> ApprovalOut:
    return ApprovalOut.model_validate(a, from_attributes=True)


def decision_out(d: DecisionDB) -> DecisionOut:
    return DecisionOut.model_validate(d, from_attributes=True)


def project_out(p: ProjectDB) -> ProjectOut:
    return ProjectOut.model_validate(p, from_attributes=True)


def ledger_entry_out(e: LedgerEntryDB) -> LedgerEntryOut:
    return LedgerEntryOut.model_validate(e, from_attributes=True)


def bid_out(b: BidDB) -> BidOut:
    return BidOut.model_validate(b, from_attributes=True)


def milestone_out(m: MilestoneDB) -> MilestoneOut:
    return MilestoneOut.model_validate(m, from_attributes=True)


def evidence_out(e: EvidenceDB) -> EvidenceOut:
    return EvidenceOut.model_validate(e, from_attributes=True)


def dispute_out(d: DisputeDB) -> DisputeOut:
    return DisputeOut.model_validate(d, from_attributes=True)


def utility_check_out(u: UtilityCheckDB) -> UtilityCheckOut:
    return UtilityCheckOut.model_validate(u, from_attributes=True)
