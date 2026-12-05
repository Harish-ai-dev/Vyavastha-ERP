"""
E-Sign and Document Trust Subsystem.
Includes seal overlay application, verification QR codes, and tamper-proofing SHA-256 hashes.
"""

from .seal import apply_seal_overlay
from .qr import generate_verification_qr, compute_pdf_sha256

__all__ = [
    "apply_seal_overlay",
    "generate_verification_qr",
    "compute_pdf_sha256",
]
