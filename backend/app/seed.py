
from sqlalchemy.orm import Session

from .auth import hash_password
from .models import User, Role

DEFAULT_USERS = [
    ("admin@example.com", "Admin123!", Role.admin),
    ("editor@example.com", "Editor123!", Role.editor),
    ("viewer@example.com", "Viewer123!", Role.viewer),
]


def seed_users(db: Session) -> None:
    if db.query(User).count() > 0:
        return

    for email, password, role in DEFAULT_USERS:
        db.add(User(email=email, hashed_password=hash_password(password), role=role))
    db.commit()

    print("Seeded default users:")
    for email, password, role in DEFAULT_USERS:
        print(f"  {role.value:7s} -> {email} / {password}")
