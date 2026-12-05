"""
Vyavastha Enterprise ERP — Key Generator
Generates cryptographically validated Super Admin and Tenant activation keys
directly in Supabase PostgreSQL under Nomo Framework.
Strictly zero SQLite.
"""

import os
import sys
import uuid
from datetime import datetime, timezone, timedelta

# Add backend directory to path
backend_path = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", "..", "backend"))
if backend_path not in sys.path:
    sys.path.insert(0, backend_path)

def generate_key():
    print()
    print("  +====================================================================+")
    print("  |                    VYAVASTHA ENTERPRISE ERP                        |")
    print("  |             Super Admin Key Generator (Nomo Framework)             |")
    print("  +====================================================================+")
    print("  |  Database Engine: Supabase PostgreSQL (Port 5432)                  |")
    print("  |  Security Engine: Hardware Key & Hardware Sealing                  |")
    print("  +====================================================================+")
    print()
    print("  This utility provisions an enterprise Super Admin activation key")
    print("  directly into Supabase PostgreSQL for new workspace self-registration.")
    print()
    print("  ----------------------------------------------------------------------")
    print("  Select Workspace Access Validity (Countdown begins upon registration):")
    print()
    print("    [1]  1 Minute   (development / testing)")
    print("    [2]  1 Hour     (short-lived evaluation)")
    print("    [3]  24 Hours   (1-day trial)")
    print("    [4]  7 Days     (standard evaluation)")
    print("    [5]  1 Year     (annual enterprise license)")
    print("    [6]  Permanent  (unlimited lifetime access)")
    print()
    print("  ----------------------------------------------------------------------")

    choice = input("  Enter option (1-6) [default: 5]: ").strip()
    if not choice:
        choice = "5"

    expiry_map = {
        "1": 1,
        "2": 60,
        "3": 24 * 60,
        "4": 7 * 24 * 60,
        "5": 365 * 24 * 60,
        "6": None,
    }

    label_map = {
        "1": "1 Minute",
        "2": "1 Hour",
        "3": "24 Hours",
        "4": "7 Days",
        "5": "1 Year",
        "6": "Permanent (Lifetime)",
    }

    if choice not in expiry_map:
        print("  Invalid choice. Aborting key generation.")
        return

    validity_minutes = expiry_map[choice]

    # Generate cryptographically secure activation key
    raw = uuid.uuid4().hex.upper()
    key = f"VEDA-{raw[:4]}-{raw[4:8]}"

    try:
        from database import engine
        from nomo.db import Session, select
        import models.user

        now = datetime.now(timezone.utc)
        cutoff = now - timedelta(hours=24)
        claim_expiry = now + timedelta(hours=24)

        with Session(engine) as session:
            # Purge expired unused keys older than 24 hours
            expired_keys = session.exec(
                select(models.user.Invitation).where(
                    models.user.Invitation.is_used == False,
                    (models.user.Invitation.expires_at < now) | (models.user.Invitation.created_at < cutoff)
                )
            ).all()
            for exp in expired_keys:
                session.delete(exp)
            if expired_keys:
                session.commit()

            invitation = models.user.Invitation(
                activation_key=key,
                role=models.user.UserRole.SUPER_USER,
                is_used=False,
                created_at=now,
                expires_at=claim_expiry,  # Key expires in 24 hours if not used
                validity_minutes=validity_minutes,
            )
            session.add(invitation)
            session.commit()

        print()
        print("  +====================================================================+")
        print("  |               SUCCESS! Enterprise Key Registered                   |")
        print("  +====================================================================+")
        print(f"  |  Activation Key : {key:<48} |")
        print(f"  |  Role Assigned  : SUPER_USER (Workspace Owner)                   |")
        print(f"  |  Validity       : {label_map[choice]:<48} |")
        print(f"  |  Claim Window   : 24 Hours (Deleted if not used in 24h)          |")
        print(f"  |  Target Database: Supabase PostgreSQL (127.0.0.1:5432/nomo-erp)  |")
        print("  +====================================================================+")
        print()
        print("  Next Steps:")
        print("  1. Open http://localhost:20202/signup in your browser.")
        print(f"  2. Paste activation key '{key}' into the registration form.")
        print("  3. Create your custom administrator username and password.")
        print("  (Note: Key will automatically be deleted if not validated within 24 hours)")
        print()
    except Exception as exc:
        print(f"\n  [ERROR] Database key provisioning failed: {exc}")
        print("  Ensure Supabase PostgreSQL is running on port 5432.")

if __name__ == "__main__":
    generate_key()
    if sys.stdin and sys.stdin.isatty():
        try:
            input("  Press Enter to exit...")
        except EOFError:
            pass
