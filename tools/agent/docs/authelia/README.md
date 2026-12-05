# Authelia Infrastructure Documentation

## Overview
Authelia is used as a lightweight local OAuth 2.0 & OpenID Connect (OIDC) Identity Provider (IdP) for the Vyavastha platform. It provides a centralized authentication mechanism (Single Sign-On or SSO) to secure the application.

## Configuration Breakdown

### `configuration.yml`
This is the main configuration file for Authelia.
- **Server:** Runs locally on `0.0.0.0:9091`.
- **Authentication Backend:** Uses a file-based backend (`/config/users_database.yml`) with Argon2 hashing (iterations: 3, memory: 65536, parallelism: 4) for storing and verifying passwords.
- **Secrets:** 
  - `jwt_secret`: Hardcoded to `'vyavastha_local_jwt_secret_key_32_bytes_min!'`.
  - `hmac_secret` (OIDC): Hardcoded to `'vyavastha_local_hmac_secret_key_32_bytes!'`.
  - `issuer_private_key`: Hardcoded RSA private key snippet starting with `MIIEvgIB...`.
- **OIDC Settings:**
  - Client ID: `vyavastha_local_client`
  - Redirection URIs: `https://vyavastha.space/api/auth/callback/oidc`
  - Default Redirection URL: `https://vyavastha.space/dashboard`

### `users_database.yml`
This file serves as the local users database for Authelia.
- **Structure:** Contains user credentials (with hashes) and roles/groups.
- **Adding Users:** To add a user, append a new entry to the YAML file specifying the username, email, groups, and the hashed password.
- **Password Hash Format:** Passwords must be hashed using the Argon2 algorithm. Example: `$argon2id$v=19$m=65536,t=3,p=4$O3tFpXkg...`

## Next.js Frontend Integration (OIDC Flow)
Authelia acts as the OIDC provider for the Next.js frontend. When a user tries to access a protected route in the Next.js app, they are redirected to Authelia's login page on port 9091. Upon successful authentication, Authelia generates a JWT/OIDC token and redirects the user back to the Next.js callback URL (`https://vyavastha.space/api/auth/callback/oidc`), granting access to the Vyavastha dashboard.

## Starting Authelia
Authelia runs on port **9091**. To start it, you typically run its container or process, pointing it to the `configuration.yml` file.

## Security Warning
> [!WARNING]
> Default password (`Admin123`) is documented and configured for the admin user (`admin@vyavastha.local`) in the users database.
> The `configuration.yml` contains hardcoded JWT secrets, HMAC secrets, and an RSA private key committed to the repository in plaintext.

## Rotating the Admin Password
To rotate the admin password:
1. Generate a new Argon2 hash for the new password using the Authelia CLI or an Argon2 hashing tool (matching the configured parameters: memory 65536, 3 iterations, 4 parallelism).
2. Open `users_database.yml`.
3. Replace the existing hash for the admin user with the newly generated hash.
4. Restart the Authelia service to apply the changes.
