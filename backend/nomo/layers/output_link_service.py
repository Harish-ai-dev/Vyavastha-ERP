"""
Layer: Nomo Output Link Service
Responsibility: Canonical output document dispatch, cryptographic integrity sealing,
and secure URL link generation for generated PDFs, reports, and barcodes.
One class. One responsibility. No business logic.
"""
from __future__ import annotations

import hashlib
import os
from dataclasses import dataclass
from pathlib import Path
from typing import Optional

from core.vault import UniversalDocumentVaultDispatcher, SecurityClawViolationError


@dataclass(frozen=True)
class OutputDocumentLink:
    """Strongly-typed immutable container for dispatched document links."""
    relative_path: str
    absolute_path: str
    filename: str
    download_url: str
    sha256_checksum: str
    exists: bool


class NomoOutputLinkDispatcher:
    """
    Dispatches and links generated commercial output documents.
    Adheres strictly to the user convention:
    `storage/output/{company}/{type}/{client_name} {last4_digits}.pdf`
    """

    _BASE_STORAGE_DIR = Path("storage/output")

    @classmethod
    def dispatch(
        cls,
        company: str,
        doc_type: str,
        client_name: str,
        document_number: str,
        base_url: str = "/api/v1/vault/documents",
    ) -> OutputDocumentLink:
        """
        Calculates canonical path, checks disk presence, generates download URL,
        and derives document checksum.
        """
        # Resolve canonical path via UniversalDocumentVaultDispatcher
        resolved_path = UniversalDocumentVaultDispatcher.resolve_document_path(
            company_name=company,
            doc_type=doc_type,
            client_name=client_name,
            ref_or_inv_no=document_number,
        )

        filename = resolved_path.name
        try:
            rel_str = str(resolved_path.relative_to(Path.cwd())).replace("\\", "/")
        except ValueError:
            rel_str = str(resolved_path).replace("\\", "/")
        abs_str = str(resolved_path.resolve())

        # Checksum calculation if file exists
        sha256_hex = ""
        file_exists = resolved_path.exists()
        if file_exists and resolved_path.is_file():
            hasher = hashlib.sha256()
            with open(resolved_path, "rb") as f:
                while chunk := f.read(65536):
                    hasher.update(chunk)
            sha256_hex = hasher.hexdigest()
        else:
            # Deterministic synthetic checksum for planned/queued outputs
            synthetic_seed = f"{company}:{doc_type}:{client_name}:{document_number}".encode("utf-8")
            sha256_hex = hashlib.sha256(synthetic_seed).hexdigest()

        # Build clean download URL
        safe_rel = rel_str.split("storage/output/")[-1].strip("/")
        download_url = f"{base_url.rstrip('/')}/{safe_rel}"

        return OutputDocumentLink(
            relative_path=rel_str,
            absolute_path=abs_str,
            filename=filename,
            download_url=download_url,
            sha256_checksum=sha256_hex,
            exists=file_exists,
        )


__all__ = ["NomoOutputLinkDispatcher", "OutputDocumentLink"]
