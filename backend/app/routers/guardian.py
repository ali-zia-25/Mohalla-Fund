from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from ..converters import audit_event_out, block_out, household_out, policy_out, user_out
from ..database import get_db
from ..models_db import AuditEventDB, BlockDB, GovernancePolicyDB, HouseholdDB, UserDB, now_iso
from ..schemas import (
    AssignUserIn,
    AuditEventOut,
    BlockOut,
    CreateHouseholdIn,
    GovernancePolicyOut,
    HouseholdOut,
    PolicyPatchIn,
    UserOut,
)
from ..security import require_role

router = APIRouter(tags=["guardian"])


# ---------- Blocks (public read — needed for maps/forms before login too) ----------

@router.get("/blocks", response_model=list[BlockOut])
def list_blocks(db: Session = Depends(get_db)):
    rows = db.query(BlockDB).order_by(BlockDB.id).all()
    return [block_out(b) for b in rows]


# ---------- Profiles (users) ----------

@router.get("/profiles", response_model=list[UserOut])
def list_profiles(
    db: Session = Depends(get_db),
    _guardian: UserDB = Depends(require_role("guardian")),
):
    rows = db.query(UserDB).order_by(UserDB.created_at.desc()).all()
    return [user_out(u) for u in rows]


@router.patch("/profiles/{user_id}/assignment", response_model=UserOut)
def assign_user(
    user_id: str,
    payload: AssignUserIn,
    db: Session = Depends(get_db),
    guardian: UserDB = Depends(require_role("guardian")),
):
    target = db.get(UserDB, user_id)
    if not target:
        raise HTTPException(status_code=404, detail="The requested record could not be found.")

    if payload.block_id and not db.get(BlockDB, payload.block_id):
        raise HTTPException(status_code=422, detail="Unknown block id.")
    if payload.household_id and not db.get(HouseholdDB, payload.household_id):
        raise HTTPException(status_code=422, detail="Unknown household id.")

    before = f"role={target.role}, block={target.block_id}"
    target.role = payload.role
    target.block_id = payload.block_id
    target.household_id = payload.household_id
    if payload.verification_status:
        target.verification_status = payload.verification_status

    db.add(
        AuditEventDB(
            actor_id=guardian.id,
            actor_role="guardian",
            action="assign_user",
            entity_type="user",
            entity_id=target.id,
            summary=f"Reassigned {target.email}: {before} -> role={target.role}, block={target.block_id}",
        )
    )
    db.commit()
    db.refresh(target)
    return user_out(target)


# ---------- Households ----------

@router.get("/households", response_model=list[HouseholdOut])
def list_households(
    db: Session = Depends(get_db),
    _guardian: UserDB = Depends(require_role("guardian")),
):
    rows = db.query(HouseholdDB).all()
    return [household_out(h) for h in rows]


@router.post("/households", response_model=HouseholdOut)
def create_household(
    payload: CreateHouseholdIn,
    db: Session = Depends(get_db),
    guardian: UserDB = Depends(require_role("guardian")),
):
    if not db.get(BlockDB, payload.block_id):
        raise HTTPException(status_code=422, detail="Unknown block id.")
    row = HouseholdDB(
        label=payload.label,
        block_id=payload.block_id,
        verified=payload.verified,
        verified_at=now_iso() if payload.verified else None,
        verified_by=guardian.id if payload.verified else None,
    )
    db.add(row)
    db.commit()
    db.refresh(row)
    return household_out(row)


@router.patch("/households/{household_id}/verification", response_model=HouseholdOut)
def verify_household(
    household_id: str,
    verified: bool,
    db: Session = Depends(get_db),
    guardian: UserDB = Depends(require_role("guardian")),
):
    row = db.get(HouseholdDB, household_id)
    if not row:
        raise HTTPException(status_code=404, detail="The requested record could not be found.")
    row.verified = verified
    row.verified_at = now_iso() if verified else None
    row.verified_by = guardian.id if verified else None
    db.add(
        AuditEventDB(
            actor_id=guardian.id,
            actor_role="guardian",
            action="verify_household",
            entity_type="household",
            entity_id=row.id,
            summary=f"Set household {row.label} verified={verified}",
        )
    )
    db.commit()
    db.refresh(row)
    return household_out(row)


# ---------- Audit events ----------

@router.get("/audit-events", response_model=list[AuditEventOut])
def list_audit_events(
    db: Session = Depends(get_db),
    _guardian: UserDB = Depends(require_role("guardian")),
):
    rows = db.query(AuditEventDB).order_by(AuditEventDB.created_at.desc()).all()
    return [audit_event_out(a) for a in rows]


# ---------- Governance policy ----------

@router.get("/governance/policy", response_model=GovernancePolicyOut)
def get_policy(
    db: Session = Depends(get_db),
    _guardian: UserDB = Depends(require_role("guardian")),
):
    row = db.get(GovernancePolicyDB, 1)
    return policy_out(row)


@router.patch("/governance/policy", response_model=GovernancePolicyOut)
def update_policy(
    payload: PolicyPatchIn,
    db: Session = Depends(get_db),
    guardian: UserDB = Depends(require_role("guardian")),
):
    row = db.get(GovernancePolicyDB, 1)
    patch = payload.model_dump(exclude_unset=True, by_alias=False)
    for field, value in patch.items():
        setattr(row, field, value)
    db.add(
        AuditEventDB(
            actor_id=guardian.id,
            actor_role="guardian",
            action="update_policy",
            entity_type="governance_policy",
            entity_id="1",
            summary=f"Updated governance policy fields: {list(patch.keys())}",
        )
    )
    db.commit()
    db.refresh(row)
    return policy_out(row)
