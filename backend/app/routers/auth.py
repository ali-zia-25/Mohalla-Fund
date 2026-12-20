from fastapi import APIRouter, Depends, HTTPException, Response
from sqlalchemy.orm import Session

from ..converters import user_out
from ..database import get_db
from ..models_db import UserDB
from ..schemas import LoginIn, UserOut
from ..security import (
    SESSION_COOKIE_NAME,
    SESSION_MAX_AGE_SECONDS,
    get_current_user,
    make_session_cookie_value,
    verify_password,
)

router = APIRouter(prefix="/auth", tags=["auth"])


@router.get("/me")
def me(user: UserDB | None = Depends(get_current_user)):
    # Returns null (not a 401) when nobody is signed in — the frontend
    # calls this on every page load just to check auth state.
    if not user:
        return None
    return user_out(user)


@router.post("/login", response_model=UserOut)
def login(payload: LoginIn, response: Response, db: Session = Depends(get_db)):
    user = db.query(UserDB).filter(UserDB.email == payload.email).first()
    if not user or not user.password_hash or not verify_password(payload.password, user.password_hash):
        raise HTTPException(status_code=401, detail="Invalid email or password.")
    if user.verification_status != "verified":
        raise HTTPException(
            status_code=403,
            detail="Your account is not yet verified. Please wait for Guardian approval.",
        )
    response.set_cookie(
        key=SESSION_COOKIE_NAME,
        value=make_session_cookie_value(user.id),
        max_age=SESSION_MAX_AGE_SECONDS,
        httponly=True,
        samesite="none",
        secure=True,
    )
    return user_out(user)


@router.post("/logout")
def logout(response: Response):
    response.delete_cookie(SESSION_COOKIE_NAME)
    return {}
