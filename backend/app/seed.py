"""Startup seeding: the 4 fixed pilot blocks (A-D, fictional "Model Town"),
the default governance policy row, and a bootstrap Guardian account so
there's always a way to log in and start approving registrations.
"""
import json

from sqlalchemy.orm import Session

from .models_db import BlockDB, GovernancePolicyDB, UserDB, now_iso
from .security import hash_password

BOOTSTRAP_GUARDIAN_EMAIL = "admin@mohallafund.com"
BOOTSTRAP_GUARDIAN_PASSWORD = "ChangeMe123!"

# Fictional "Model Town" block centers, loosely arranged in a square
# (coordinates near Lahore, Pakistan, for map-display purposes only).
_BLOCKS = [
    {
        "id": "A",
        "name": "Block A — Gulshan Street",
        "description": "North-west sector of Model Town.",
        "center_lat": 31.4850,
        "center_lng": 74.3250,
        "bounds": [[31.4870, 74.3230], [31.4870, 74.3270], [31.4830, 74.3270], [31.4830, 74.3230]],
    },
    {
        "id": "B",
        "name": "Block B — Canal View",
        "description": "North-east sector of Model Town.",
        "center_lat": 31.4850,
        "center_lng": 74.3350,
        "bounds": [[31.4870, 74.3330], [31.4870, 74.3370], [31.4830, 74.3370], [31.4830, 74.3330]],
    },
    {
        "id": "C",
        "name": "Block C — Market Road",
        "description": "South-west sector of Model Town.",
        "center_lat": 31.4750,
        "center_lng": 74.3250,
        "bounds": [[31.4770, 74.3230], [31.4770, 74.3270], [31.4730, 74.3270], [31.4730, 74.3230]],
    },
    {
        "id": "D",
        "name": "Block D — Railway Colony",
        "description": "South-east sector of Model Town.",
        "center_lat": 31.4750,
        "center_lng": 74.3350,
        "bounds": [[31.4770, 74.3330], [31.4770, 74.3370], [31.4730, 74.3370], [31.4730, 74.3330]],
    },
]


def seed_all(db: Session) -> None:
    if db.query(BlockDB).count() == 0:
        for b in _BLOCKS:
            db.add(
                BlockDB(
                    id=b["id"],
                    name=b["name"],
                    description=b["description"],
                    center_lat=str(b["center_lat"]),
                    center_lng=str(b["center_lng"]),
                    bounds_json=json.dumps(b["bounds"]),
                )
            )
        db.commit()
        print("[seed] Created 4 blocks: A, B, C, D")

    if db.query(GovernancePolicyDB).count() == 0:
        db.add(GovernancePolicyDB(id=1))
        db.commit()
        print("[seed] Created default governance policy")

    if db.query(UserDB).filter(UserDB.role == "guardian").count() == 0:
        guardian = UserDB(
            name="Default Guardian",
            email=BOOTSTRAP_GUARDIAN_EMAIL,
            role="guardian",
            verification_status="verified",
            is_demo_account=True,
            password_hash=hash_password(BOOTSTRAP_GUARDIAN_PASSWORD),
            created_at=now_iso(),
        )
        db.add(guardian)
        db.commit()
        print("=" * 70)
        print("[seed] Created bootstrap Guardian account — use this to log in:")
        print(f"        email:    {BOOTSTRAP_GUARDIAN_EMAIL}")
        print(f"        password: {BOOTSTRAP_GUARDIAN_PASSWORD}")
        print("        Change this password or create your own Guardian soon.")
        print("=" * 70)
