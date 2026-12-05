"""
Universal Document Vault Dispatcher.
Single, unified storage gateway for all PDF documents, barcodes, and media assets in Vyavastha ERP.
Adheres strictly to the user directive:
    storage/output/{company}/{type}/{client_name} {last4_digits}.pdf
with Security Claw path traversal prevention.
"""

import hashlib
import os
import re
import shutil
import uuid
from dataclasses import dataclass
from pathlib import Path
from typing import Optional, Tuple
from core.config import settings
from core.storage import is_safe_subpath


class SecurityClawViolationError(ValueError):
    """Raised when an operation attempts to escape the designated storage directory boundary."""
    pass


@dataclass(frozen=True)
class StoredFileReceipt:
    """Metadata returned by UniversalDocumentVaultDispatcher.store_file()."""
    absolute_path: Path
    relative_path: str
    filename: str
    byte_size: int
    sha256: str
    version: int = 1
    version_archive_path: Optional[Path] = None


FIELD_VAULT_FOLDERS = {
    "QUOTATION": "quotation",
    "QUOTATIONS": "quotation",
    "SALES_INVOICE": "sales",
    "SALES": "sales",
    "INVOICE": "sales",
    "INVOICES": "sales",
    "SALES_ORDER": "sales-orders",
    "SALES_ORDERS": "sales-orders",
    "DELIVERY_NOTE": "delivery-notes",
    "CREDIT_NOTE": "credit-notes",
    "PURCHASE_BILL": "purchase-bills",
    "PURCHASES": "purchase-bills",
    "PURCHASE_ORDER": "purchase-orders",
    "GRN": "purchase-receipts",
    "GOODS_RECEIPT": "purchase-receipts",
    "DEBIT_NOTE": "debit-notes",
    "SUPPLIER_QUOTATION": "supplier-quotations",
    "PAYMENT_VOUCHER": "payment-vouchers",
    "JOURNAL_ENTRY": "journal-vouchers",
    "FINANCIAL_REPORT": "financial-reports",
    "PAYSLIP": "payroll-payslips",
    "ATTENDANCE": "attendance-logs",
    "STOCK_MOVEMENT": "stock-movements",
    "WORK_ORDER": "work-orders",
    "RMA": "rma-cases",
    "TENDER": "tenders-gem",
}


class UniversalDocumentVaultDispatcher:
    """
    Centralized Storage & Path Dispatcher for the entire ERP.
    Eliminates duplicated path logic across quotations, sales invoices, items, and exports.
    """

    @classmethod
    def extract_last4_digits(cls, ref_or_inv_no: Optional[str]) -> str:
        """Extracts the trailing numeric sequence (up to 4 digits) for human-friendly filenames."""
        if not ref_or_inv_no:
            return "0000"
        digits = re.findall(r'\d+', str(ref_or_inv_no))
        if not digits:
            return "0000"
        last_num = digits[-1]
        return last_num[-4:] if len(last_num) >= 4 else last_num.zfill(4)

    @classmethod
    def sanitize_party_name(cls, party_name: Optional[str]) -> str:
        """Sanitizes party/client name into clean, space/underscore preserving string."""
        if not party_name or not str(party_name).strip():
            return "General_Party"
        # Expand ampersand to 'and' for standard commercial names (e.g. L&T -> L_and_T)
        expanded = str(party_name).replace('&', ' and ')
        # Preserve alphanumeric, underscores, spaces, hyphens
        cleaned = re.sub(r'[^a-zA-Z0-9_ -]', '', expanded).strip()
        # Replace consecutive whitespaces with single space
        cleaned = re.sub(r'\s+', ' ', cleaned)
        # Convert internal spaces to underscore for standard filesystem stability
        return cleaned.replace(' ', '_') if cleaned else "General_Party"

    @classmethod
    def sanitize_company_slug(cls, company_name: Optional[str]) -> str:
        """Sanitizes company slug to lowercase alphanumeric with underscores."""
        if not company_name or not str(company_name).strip():
            return "default_company"
        cleaned = re.sub(r'[^a-zA-Z0-9_-]', '_', str(company_name).strip().lower())
        cleaned = re.sub(r'_+', '_', cleaned).strip('_')
        return cleaned if cleaned else "default_company"

    @classmethod
    def resolve_document_path(
        cls,
        company_name: Optional[str],
        doc_type: str,
        client_name: Optional[str],
        ref_or_inv_no: Optional[str],
        extension: str = "pdf",
        base_dir: Optional[Path] = None,
        create_dir: bool = False,
        tenant_id: Optional[object] = None,
    ) -> Path:
        """
        Resolves canonical standardized path:
        storage/output/{company[_tenant8]}/{field_folder}/{party_or_subject} {last4_digits}.{ext}

        Keeps filenames clean and free of template names; template/version metadata lives in DB & archive.
        """
        # Security Claw traversal pre-flight check
        raw_company = str(company_name or "")
        raw_type = str(doc_type or "")
        raw_client = str(client_name or "")
        if ".." in raw_company or "/" in raw_company or "\\" in raw_company:
            raise SecurityClawViolationError(f"Security Claw: Directory traversal symbols detected in company name '{raw_company}'")
        if ".." in raw_type or "/" in raw_type or "\\" in raw_type:
            raise SecurityClawViolationError(f"Security Claw: Directory traversal symbols detected in doc_type '{raw_type}'")
        if ".." in raw_client:
            raise SecurityClawViolationError(f"Security Claw: Directory traversal symbols detected in client_name '{raw_client}'")

        root = (base_dir or settings.OUTPUT_DIR).resolve()
        safe_company = cls.sanitize_company_slug(company_name)
        if tenant_id is not None:
            t_short = re.sub(r"[^a-zA-Z0-9]", "", str(tenant_id))[:8].lower()
            if t_short and not safe_company.endswith(f"_{t_short}"):
                safe_company = f"{safe_company}_{t_short}"

        normalized_type_key = raw_type.strip().upper().replace("-", "_").replace(" ", "_")
        safe_type = FIELD_VAULT_FOLDERS.get(normalized_type_key) or cls.sanitize_company_slug(doc_type)
        safe_client = cls.sanitize_party_name(client_name)
        last4 = cls.extract_last4_digits(ref_or_inv_no)
        clean_ext = extension.lstrip('.').lower() or "pdf"

        target_dir = (root / safe_company / safe_type).resolve()
        filename = f"{safe_client} {last4}.{clean_ext}"
        final_path = (target_dir / filename).resolve()

        # Security Claw boundary verification
        storage_root = (settings.STORAGE_ROOT).resolve()
        if not is_safe_subpath(final_path, storage_root) and not is_safe_subpath(final_path, root):
            raise SecurityClawViolationError(f"Security Claw: Path traversal intercepted for '{final_path}'")

        if create_dir:
            target_dir.mkdir(parents=True, exist_ok=True)

        return final_path

    @classmethod
    def store_file(
        cls,
        target_path: Path,
        content: bytes,
        overwrite: bool = True,
        archive_previous: bool = True,
        version: int = 1,
        allowed_base_dir: Optional[Path] = None,
    ) -> StoredFileReceipt:
        """
        Atomically persists generated document bytes inside the Security Claw storage boundary.
        If target_path already exists with different content, archives the prior version into a
        clean `versions/` subfolder before atomically replacing the canonical file.
        """
        if not isinstance(content, (bytes, bytearray)) or len(content) == 0:
            raise ValueError("Cannot store empty document payload.")
        raw_bytes = bytes(content)

        resolved_target = Path(target_path).resolve()
        if resolved_target.suffix.lower() == ".pdf" and not raw_bytes.startswith(b"%PDF-"):
            raise ValueError("Invalid PDF payload: missing %PDF- header.")

        boundary_candidates = [
            settings.STORAGE_ROOT.resolve(),
            settings.OUTPUT_DIR.resolve(),
        ]
        if allowed_base_dir is not None:
            boundary_candidates.append(Path(allowed_base_dir).resolve())

        if not any(is_safe_subpath(resolved_target, b) for b in boundary_candidates):
            raise SecurityClawViolationError(
                f"Security Claw: Cannot store file outside permitted storage roots: '{resolved_target}'"
            )

        resolved_target.parent.mkdir(parents=True, exist_ok=True)
        sha256_digest = hashlib.sha256(raw_bytes).hexdigest()
        archived_path: Optional[Path] = None

        if resolved_target.exists():
            if not overwrite:
                raise FileExistsError(f"Vault file already exists at '{resolved_target}'")
            if archive_previous:
                try:
                    existing_bytes = resolved_target.read_bytes()
                    existing_sha = hashlib.sha256(existing_bytes).hexdigest()
                    if existing_sha != sha256_digest:
                        versions_dir = (resolved_target.parent / "versions").resolve()
                        versions_dir.mkdir(parents=True, exist_ok=True)
                        prev_ver = max(1, int(version) - 1) if version and version > 1 else 1
                        archive_name = f"{resolved_target.stem}_v{prev_ver}_{existing_sha[:8]}{resolved_target.suffix}"
                        archived_path = (versions_dir / archive_name).resolve()
                        tmp_arch = versions_dir / f".{uuid.uuid4().hex[:8]}.tmp"
                        tmp_arch.write_bytes(existing_bytes)
                        os.replace(str(tmp_arch), str(archived_path))
                except SecurityClawViolationError:
                    raise
                except Exception:
                    archived_path = None

        tmp_path = resolved_target.parent / f".{resolved_target.stem}.{uuid.uuid4().hex[:8]}.tmp"
        try:
            with open(tmp_path, "wb") as fh:
                fh.write(raw_bytes)
                fh.flush()
                try:
                    os.fsync(fh.fileno())
                except OSError:
                    pass
            os.replace(str(tmp_path), str(resolved_target))
        finally:
            if tmp_path.exists():
                try:
                    tmp_path.unlink()
                except Exception:
                    pass

        output_root = settings.OUTPUT_DIR.resolve()
        storage_root = settings.STORAGE_ROOT.resolve()
        if is_safe_subpath(resolved_target, output_root):
            rel = str(resolved_target.relative_to(output_root)).replace("\\", "/")
        elif is_safe_subpath(resolved_target, storage_root):
            rel = str(resolved_target.relative_to(storage_root)).replace("\\", "/")
        else:
            rel = resolved_target.name

        return StoredFileReceipt(
            absolute_path=resolved_target,
            relative_path=rel,
            filename=resolved_target.name,
            byte_size=len(raw_bytes),
            sha256=sha256_digest,
            version=max(1, int(version or 1)),
            version_archive_path=archived_path,
        )

    @classmethod
    def resolve_safe_existing_file(
        cls,
        file_ref: str,
        allowed_base_dir: Optional[Path] = None,
    ) -> Path:
        """
        Safely resolves a stored relative or absolute Vault file path, preventing directory traversal.
        """
        if not file_ref or ".." in str(file_ref):
            raise SecurityClawViolationError(f"Security Claw: Invalid vault file reference '{file_ref}'")

        candidate = Path(file_ref)
        output_root = settings.OUTPUT_DIR.resolve()
        storage_root = settings.STORAGE_ROOT.resolve()

        if not candidate.is_absolute():
            rel_clean = str(file_ref).lstrip("/\\")
            if (output_root / rel_clean).exists():
                resolved = (output_root / rel_clean).resolve()
            else:
                resolved = (storage_root / rel_clean).resolve()
        else:
            resolved = candidate.resolve()

        boundaries = [output_root, storage_root]
        if allowed_base_dir is not None:
            boundaries.append(Path(allowed_base_dir).resolve())

        if not any(is_safe_subpath(resolved, b) for b in boundaries):
            raise SecurityClawViolationError(f"Security Claw: Access denied outside vault boundaries for '{resolved}'")

        return resolved

    @classmethod
    def resolve_quotation_path(
        cls,
        company_name: Optional[str],
        client_name: Optional[str],
        quotation_no: Optional[str],
        base_dir: Optional[Path] = None,
        create_dir: bool = False,
        tenant_id: Optional[object] = None,
    ) -> Path:
        """Specialized resolver for commercial quotations."""
        return cls.resolve_document_path(
            company_name=company_name,
            doc_type="quotation",
            client_name=client_name,
            ref_or_inv_no=quotation_no,
            extension="pdf",
            base_dir=base_dir,
            create_dir=create_dir,
            tenant_id=tenant_id,
        )

    @classmethod
    def resolve_sales_path(
        cls,
        company_name: Optional[str],
        client_name: Optional[str],
        invoice_no: Optional[str],
        base_dir: Optional[Path] = None,
        create_dir: bool = False,
        tenant_id: Optional[object] = None,
    ) -> Path:
        """Specialized resolver for statutory sales tax invoices."""
        return cls.resolve_document_path(
            company_name=company_name,
            doc_type="sales",
            client_name=client_name,
            ref_or_inv_no=invoice_no,
            extension="pdf",
            base_dir=base_dir,
            create_dir=create_dir,
            tenant_id=tenant_id,
        )

    @classmethod
    def resolve_item_image_path(
        cls,
        company_name: Optional[str],
        item_id: str,
        extension: str = "png",
        base_dir: Optional[Path] = None,
        create_dir: bool = False
    ) -> Path:
        """
        Specialized resolver for product master images:
        storage/items/{company}/{item_id}.png
        """
        raw_company = str(company_name or "")
        raw_item_id = str(item_id or "")
        if ".." in raw_company or "/" in raw_company or "\\" in raw_company:
            raise SecurityClawViolationError(f"Security Claw: Directory traversal symbols detected in company name '{raw_company}'")
        if ".." in raw_item_id or "/" in raw_item_id or "\\" in raw_item_id:
            raise SecurityClawViolationError(f"Security Claw: Directory traversal symbols detected in item_id '{raw_item_id}'")

        root = (base_dir or (settings.STORAGE_ROOT / "items")).resolve()
        safe_company = cls.sanitize_company_slug(company_name)
        safe_item_id = re.sub(r'[^a-zA-Z0-9_-]', '_', item_id.strip())
        clean_ext = extension.lstrip('.').lower()

        target_dir = (root / safe_company).resolve()
        filename = f"{safe_item_id}.{clean_ext}"
        final_path = (target_dir / filename).resolve()

        storage_root = (settings.STORAGE_ROOT).resolve()
        if not is_safe_subpath(final_path, storage_root) and not is_safe_subpath(final_path, root):
            raise SecurityClawViolationError(f"Security Claw: Path traversal intercepted for item image '{final_path}'")

        if create_dir:
            try:
                target_dir.mkdir(parents=True, exist_ok=True)
            except Exception:
                pass

        return final_path


__all__ = [
    "UniversalDocumentVaultDispatcher",
    "SecurityClawViolationError",
    "StoredFileReceipt",
    "FIELD_VAULT_FOLDERS",
]
