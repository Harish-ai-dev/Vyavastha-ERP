# Keygen Module

## Overview
The `keygen` directory contains tools for generating license keys for the Vyavastha Enterprise application. The system supports issuing licenses for different durations, such as 1 Day, 1 Month, 5 Months, 6 Months, and 1 Year.

## License Key Generation Logic
### `generate_key.py`
This Python script serves as the CLI wrapper for generating license keys. 
- It uses the **HMAC-SHA256 algorithm** to sign license data and prevent tampering.
- It dynamically imports `generate_key_string` and `DURATION_MAP` from the `backend/services/license_service.py` module.
- **Data Signed:** The license duration code and tier (e.g., ENTERPRISE).
- **Key Format:** Generates a formatted string representing the cryptographically signed license key.

### `keygen.bat`
A Windows batch wrapper that provides an interactive, text-based menu (options 1-6) allowing administrators to quickly generate a key for a specific duration without typing out Python commands. It locates the Python executable in the backend's virtual environment and executes `generate_key.py`.

## License Validation
License validation is handled in the `backend/services/license_service.py` module. The backend uses the same hardcoded HMAC secret to verify the signature of the provided license key. If the signature matches and the duration has not expired, the license is deemed valid.

## Security Warning
> [!CAUTION]
> The HMAC-SHA256 secret key is hardcoded. If this secret is exposed, anyone can generate valid enterprise license keys indefinitely. The secret should be moved to an environment variable (`.env`).
