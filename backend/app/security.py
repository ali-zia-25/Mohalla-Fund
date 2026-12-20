"""Password hashing and session-cookie auth.

Uses a simple signed cookie (itsdangerous) rather than JWT bearer tokens,
because the frontend's axios client is configured with `withCredentials:
true` and expects a session COOKIE, not an Authorization header.
"""
import os
import secrets

from fastapi import Depends, HTTPException, Request
from itsdangerous import BadSignature, SignatureExpired, URLSafeTimedSerializer
from passlib.context import CryptContext
from sqlalchemy.orm import Session

from .database import get_db
from .models_db import UserDB

SESSION_COOKIE_NAME = "mohalla_session"
SESSION_MAX_AGE_SECONDS = 60 * 60 * 24 * 7  # 7 days

_SECRET_KEY_PATH = os.path.join(os.path.dirname(__file__), "..", ".session_secret")


def _load_or_create_secret() -> str:
    if os.path.exists(_SECRET_KEY_PATH):
        with open(_SECRET_KEY_PATH, "r") as f:
            return f.read().strip()
    secret = secrets.token_hex(32)
    with open(_SECRET_KEY_PATH, "w") as f:
        f.write(secret)
    return secret


_serializer = URLSafeTimedSerializer(_load_or_create_secret())

pwd_context = CryptContext(schemes=["bcrypt"], deprecated="auto")


def hash_password(password: str) -> str:
    return pwd_context.hash(password)


def verify_password(password: str, password_hash: str) -> bool:
    try:
        return pwd_context.verify(password, password_hash)
    except Exception:
        return False


def make_session_cookie_value(user_id: str) -> str:
    return _serializer.dumps(user_id)


def read_session_cookie(request: Request) -> str | None:
    raw = request.cookies.get(SESSION_COOKIE_NAME)
    if not raw:
        return None
    try:
        return _serializer.loads(raw, max_age=SESSION_MAX_AGE_SECONDS)
    except (BadSignature, SignatureExpired):
        return None


def get_current_user(
    request: Request, db: Session = Depends(get_db)
) -> UserDB | None:
    user_id = read_session_cookie(request)
    if not user_id:
        return None
    return db.get(UserDB, user_id)


def require_user(user: UserDB | None = Depends(get_current_user)) -> UserDB:
    if not user:
        raise HTTPException(status_code=401, detail="Your session has expired. Please sign in again.")
    return user


def require_role(*roles: str):
    def _dep(user: UserDB = Depends(require_user)) -> UserDB:
        if user.role not in roles:
            raise HTTPException(
                status_code=403,
                detail="You do not have permission to perform this action.",
            )
        return user

    return _dep
