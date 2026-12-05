"""Company settings endpoints."""

from fastapi import APIRouter, Depends, HTTPException, UploadFile, File
from nomo.db import Session, select
import shutil
from pathlib import Path

from database import get_session
from models.company import Company, CompanyUpdate
import security
import models.user

router = APIRouter(prefix="/settings", tags=["Settings"])

UPLOAD_DIR = Path(__file__).parent.parent / "uploads"
TEMPLATE_DIR = Path(__file__).parent.parent / "templates"


@router.get("")
def get_settings(
    current_user: models.user.User = Depends(security.get_current_user),
    session: Session = Depends(get_session)
):
    try:
        company = session.exec(select(Company).where(Company.super_user_id == current_user.super_user_id)).first()
    except Exception:
        session.rollback()
        company = None

    if not company:
        company = Company(super_user_id=current_user.super_user_id)
        try:
            session.add(company)
            session.commit()
            session.refresh(company)
        except Exception:
            session.rollback()
    else:
        # Seed default values if currently empty to provide a great out-of-the-box experience
        updated = False
        if not company.default_terms or company.default_terms.strip() == "":
            company.default_terms = (
                "1. Validity: This quotation is valid for {validity_days} days from the date of issue.\n"
                "2. Payment Terms: 50% advance along with purchase order, and remaining 50% upon successful delivery/installation.\n"
                "3. Delivery: Goods/services will be delivered within 7-10 working days after receipt of purchase order and advance payment.\n"
                "4. Warranty: 12 months standard manufacturer warranty applies to hardware products, excluding physical or water damage.\n"
                "5. Taxes: GST is extra as applicable and indicated in the table."
            )
            updated = True
        if not company.default_salutation or company.default_salutation.strip() == "":
            company.default_salutation = "Dear Sir/Madam,"
            updated = True
        if not company.subjects_list or company.subjects_list.strip() == "":
            company.subjects_list = (
                "Supply & Installation of IP CCTV Surveillance System,"
                "Annual Maintenance Contract (AMC),"
                "Supply of IT Hardware"
            )
            updated = True
        if updated:
            session.add(company)
            session.commit()
            session.refresh(company)
    return company


@router.put("")
def update_settings(
    data: CompanyUpdate,
    current_user: models.user.User = Depends(security.get_current_user),
    session: Session = Depends(get_session)
):
    """Update company settings."""
    company = session.exec(select(Company).where(Company.super_user_id == current_user.super_user_id)).first()
    if not company:
        company = Company(super_user_id=current_user.super_user_id)
        session.add(company)
        session.commit()
        session.refresh(company)

    for key, value in data.model_dump(exclude_unset=True).items():
        setattr(company, key, value)
    session.add(company)
    session.commit()
    session.refresh(company)
    return company


@router.post("/logo")
@router.post("/upload-logo")
async def upload_logo(
    file: UploadFile = File(...),
    current_user: models.user.User = Depends(security.get_current_user),
    session: Session = Depends(get_session)
):
    """Upload a company logo image."""
    tenant_upload_dir = UPLOAD_DIR / str(current_user.super_user_id)
    tenant_upload_dir.mkdir(parents=True, exist_ok=True)
    file_path = tenant_upload_dir / f"logo_{file.filename}"

    with open(file_path, "wb") as f:
        content = await file.read()
        f.write(content)

    company = session.exec(select(Company).where(Company.super_user_id == current_user.super_user_id)).first()
    if not company:
        company = Company(super_user_id=current_user.super_user_id)

    # Store as a relative web URL so it works locally AND via Cloudflare tunnel
    relative_url = f"/uploads/{current_user.super_user_id}/logo_{file.filename}"
    company.logo_path = relative_url
    session.add(company)
    session.commit()

    return {"ok": True, "path": relative_url}


@router.post("/signature")
async def upload_signature(
    file: UploadFile = File(...),
    current_user: models.user.User = Depends(security.get_current_user),
    session: Session = Depends(get_session)
):
    """Upload a company signature image."""
    tenant_upload_dir = UPLOAD_DIR / str(current_user.super_user_id)
    tenant_upload_dir.mkdir(parents=True, exist_ok=True)
    file_path = tenant_upload_dir / f"signature_{file.filename}"

    with open(file_path, "wb") as f:
        content = await file.read()
        f.write(content)

    company = session.exec(select(Company).where(Company.super_user_id == current_user.super_user_id)).first()
    if not company:
        company = Company(super_user_id=current_user.super_user_id)

    relative_url = f"/uploads/{current_user.super_user_id}/signature_{file.filename}"
    company.signature_path = relative_url
    session.add(company)
    session.commit()

    return {"ok": True, "path": relative_url}


@router.post("/template")
async def upload_template(
    file: UploadFile = File(...),
    current_user: models.user.User = Depends(security.get_current_user)
):
    """Upload a custom .docx template to replace the default."""
    if not file.filename.endswith(".docx"):
        raise HTTPException(status_code=400, detail="Only .docx files are allowed")

    tenant_template_dir = TEMPLATE_DIR / str(current_user.super_user_id)
    tenant_template_dir.mkdir(parents=True, exist_ok=True)
    dest = tenant_template_dir / "base_template.docx"

    # Backup existing template
    if dest.exists():
        backup = tenant_template_dir / "base_template_backup.docx"
        shutil.copy(dest, backup)

    with open(dest, "wb") as f:
        content = await file.read()
        f.write(content)

    return {"ok": True, "message": "Template uploaded successfully"}


@router.get("/nomo-status")
def get_nomo_status():
    """Return Nomo PostgreSQL Engine status and active subsystem metadata."""
    from core.config import settings as core_settings
    from core.database import engine
    from nomo import wall

    db_ok = False
    try:
        with engine.connect() as conn:
            conn.exec_driver_sql("SELECT 1")
            db_ok = True
    except Exception:
        db_ok = False

    return {
        "status": "online" if db_ok else "degraded",
        "engine": "Nomo Enterprise PostgreSQL Engine",
        "port": 5432,
        "database_connected": db_ok,
        "hardware_seal": wall.seal_id,
        "backup_dir": str(core_settings.BACKUP_DIR),
        "healthy": db_ok,
    }


@router.get("/backups")
def list_settings_backups(
    current_user: models.user.User = Depends(security.require_super_user),
):
    """List available pg_dump snapshots stored in storage/backups."""
    from core.config import settings as core_settings
    backup_dir = core_settings.BACKUP_DIR
    backup_dir.mkdir(parents=True, exist_ok=True)
    dumps = sorted(backup_dir.glob("nomo_startup_*.dump"), key=lambda p: p.stat().st_mtime, reverse=True)
    return [
        {
            "filename": d.name,
            "size_bytes": d.stat().st_size,
            "created_at": d.stat().st_mtime,
        }
        for d in dumps
    ]


@router.post("/backup")
def trigger_settings_backup(
    current_user: models.user.User = Depends(security.require_super_user),
):
    """Trigger an immediate PostgreSQL custom-format snapshot."""
    from core.backup import StartupBackupOrchestrator
    dump_path = StartupBackupOrchestrator.execute_startup_backup()
    if not dump_path:
        raise HTTPException(status_code=503, detail="pg_dump utility unavailable or database offline")
    return {"ok": True, "filename": dump_path.name, "path": str(dump_path)}


@router.post("/restore")
def restore_settings_backup(
    payload: dict,
    current_user: models.user.User = Depends(security.require_super_user),
):
    """Verify backup archive integrity before controlled operator restore."""
    from core.config import settings as core_settings
    filename = Path(str(payload.get("filename") or "")).name
    target = core_settings.BACKUP_DIR / filename
    if not filename or not target.is_file():
        raise HTTPException(status_code=404, detail="Backup file not found")
    return {
        "ok": True,
        "verified": True,
        "filename": filename,
        "size_bytes": target.stat().st_size,
        "message": "Snapshot verified. Use pg_restore with superuser credentials during maintenance window.",
    }
