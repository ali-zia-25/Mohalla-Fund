import secrets

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from ..converters import registration_out, user_out
from ..database import get_db
from ..models_db import AuditEventDB, RegistrationRequestDB, UserDB, now_iso
from ..schemas import DecideRegistrationIn, RegisterRequestIn, RegistrationDecisionOut, RegistrationRequestOut
from ..security import hash_password, require_role

router = APIRouter(prefix="/registrations", tags=["registrations"])


@router.get("", response_model=list[RegistrationRequestOut])
def list_registrations(
    db: Session = Depends(get_db),
    _guardian: UserDB = Depends(require_role("guardian")),
):
    rows = db.query(RegistrationRequestDB).order_by(RegistrationRequestDB.created_at.desc()).all()
    return [registration_out(r) for r in rows]


@router.post("", response_model=RegistrationRequestOut)
def submit_registration(payload: RegisterRequestIn, db: Session = Depends(get_db)):
    # Open to anyone — no auth required. This is how a new resident or
    # vendor first asks to join; they get an account only once a
    # Guardian approves the request (see decide_registration below).
    existing_user = db.query(UserDB).filter(UserDB.email == payload.email).first()
    if existing_user:
        raise HTTPException(status_code=409, detail="An account with this email already exists.")

    existing_pending = (
        db.query(RegistrationRequestDB)
        .filter(RegistrationRequestDB.email == payload.email, RegistrationRequestDB.status == "pending")
        .first()
    )
    if existing_pending:
        raise HTTPException(
            status_code=409,
            detail="A registration request with this email is already pending Guardian review.",
        )

    row = RegistrationRequestDB(
        type=payload.type,
        name=payload.name,
        contact_person=payload.contact_person,
        email=payload.email,
        phone=payload.phone,
        requested_block_id=payload.requested_block_id,
        household_info=payload.household_info,
        business_name=payload.business_name,
        service_category=payload.service_category,
        experience=payload.experience,
        password_hash=hash_password(payload.password),
        status="pending",
        created_at=now_iso(),
    )
    db.add(row)
    db.commit()
    db.refresh(row)
    return registration_out(row)


@router.post("/{request_id}/decisions", response_model=RegistrationDecisionOut)
def decide_registration(
    request_id: str,
    payload: DecideRegistrationIn,
    db: Session = Depends(get_db),
    guardian: UserDB = Depends(require_role("guardian")),
):
    reg = db.get(RegistrationRequestDB, request_id)
    if not reg:
        raise HTTPException(status_code=404, detail="The requested record could not be found.")
    if reg.status != "pending":
        raise HTTPException(status_code=409, detail="This registration has already been decided.")

    created_user = None
    temp_password = None

    if payload.status == "approved":
        block_id = payload.block_id or reg.requested_block_id
        if reg.type == "resident" and not block_id:
            raise HTTPException(
                status_code=422,
                detail="A block must be assigned to approve a resident registration.",
                headers=None,
            )

        # Defensive re-check: two pending registrations could have been
        # submitted with the same email before this fix, or (in theory)
        # approved in quick succession. Never create a second account
        # for an email that already has one.
        existing_user = db.query(UserDB).filter(UserDB.email == reg.email).first()
        if existing_user:
            raise HTTPException(
                status_code=409,
                detail="An account with this email already exists; this request cannot be approved as-is.",
            )

        if reg.password_hash:
            password_hash = reg.password_hash
            temp_password = None  # they set their own password at sign-up
        else:
            # Fallback for any registration submitted before this fix,
            # which has no stored password hash.
            temp_password = secrets.token_urlsafe(9)  # e.g. "k3f9sQ2mNcR" — easy enough to read aloud
            password_hash = hash_password(temp_password)

        created_user = UserDB(
            name=reg.name,
            email=reg.email,
            phone=reg.phone,
            role=reg.type,  # 'resident' or 'vendor'
            block_id=block_id if reg.type == "resident" else None,
            verification_status="verified",
            business_name=reg.business_name,
            service_category=reg.service_category,
            password_hash=password_hash,
            created_at=now_iso(),
        )
        db.add(created_user)
        db.flush()  # get created_user.id before committing

        reg.status = payload.status
        reg.decided_at = now_iso()
        reg.decided_by = guardian.id
        reg.resulting_user_id = created_user.id

        db.add(
            AuditEventDB(
                actor_id=guardian.id,
                actor_role="guardian",
                action="approve_registration",
                entity_type="registration_request",
                entity_id=reg.id,
                summary=f"Approved {reg.type} registration for {reg.name} ({reg.email})",
            )
        )

        if temp_password:
            print("=" * 70)
            print(f"[registration approved] {reg.email} can now log in with:")
            print(f"        email:    {reg.email}")
            print(f"        password: {temp_password}")
            print("        (Share this with them directly — it is shown only once here.)")
            print("=" * 70)
        else:
            print(f"[registration approved] {reg.email} can now log in with the password they chose at sign-up.")
    else:
        reg.status = payload.status
        reg.decided_at = now_iso()
        reg.decided_by = guardian.id
        reg.rejection_reason = payload.reason
        db.add(
            AuditEventDB(
                actor_id=guardian.id,
                actor_role="guardian",
                action="reject_registration",
                entity_type="registration_request",
                entity_id=reg.id,
                summary=f"Rejected {reg.type} registration for {reg.name} ({reg.email})",
                reason=payload.reason,
            )
        )

    db.commit()
    db.refresh(reg)

    return RegistrationDecisionOut(
        request=registration_out(reg),
        user=user_out(created_user) if created_user else None,
        temp_password=temp_password,
    )