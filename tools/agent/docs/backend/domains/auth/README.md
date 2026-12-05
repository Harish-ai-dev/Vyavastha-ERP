# Domain Overview: Auth

1. **Domain Overview** — Handles user registration, authentication (login, password hashing, 2FA), license validation, and token management.
2. **Subdirectory structure**
   - `models/` (1 file)
   - `routers/` (3 files)
   - `schemas/` (1 file)
   - `services/` (2 files)
3. **All Database Models**
   - `User` (from `models.core`)
4. **All API Endpoints**
   - POST | /login | `login` | Yes | Login endpoint
   - POST | /register | `register` | No | Register new user
   - POST | /renew-license | `renew_license` | Yes | Renew license
   - GET | /me | `get_me` | Yes | Get current user
   - POST | /generate | `generate_2fa` | Yes | Generate 2FA secret
   - POST | /verify | `verify_and_enable_2fa` | Yes | Verify 2FA
5. **All Pydantic Schemas**
   - `UserLoginSchema`: username, password, license_key
   - `UserRegisterSchema`: username, password, full_name, email, phone, role, license_key
6. **All Service Functions**
   - `verify_password`, `get_password_hash`, `create_access_token`, `get_current_user`
   - `TOTPService.generate_secret`, `get_totp_token`, `verify_token`
7. **Business Rules**
   - Rate limiting (10/min or 5 max attempts depending on version)
   - Licensing requires specific format (CORP-)
8. **Dependencies**
   - `core`, `database`, `schemas`
