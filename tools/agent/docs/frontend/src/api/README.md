# API Client (`src/api`)

## Purpose
The `src/api/client.ts` file is a central, AES-256 encrypted API client used by the frontend to communicate securely with the FastAPI backend.

## Methods (from `api` object)

The `api` object provides helper methods for all backend endpoints (e.g., `getStats`, `login`, `getCustomers`, `createInvoice`). 
*Note: Refer to the source file for the exact complete list of available methods.*

## AES Encryption / Decryption

- **Encryption**: `encryptPayload(jsonStr)` uses AES-CBC with `crypto-js` and the `NEXT_PUBLIC_PAYLOAD_ENCRYPTION_KEY` environment variable to encrypt request bodies. The encrypted string is sent in the body or via custom headers.
- **Decryption**: `decryptPayload(encryptedB64)` decrypts the response payload before it's parsed as JSON.
- If the encryption key is empty, the client falls back to unencrypted plaintext JSON.

## JWT Token Handling

The client automatically checks `sessionStorage` for an `access_token` and attaches it to the `Authorization: Bearer <token>` header of every outgoing request.

## Error Handling Pattern

The `request` function intercepts API responses. If a `401 Unauthorized` status is received, it clears `sessionStorage` and redirects the user to `/login` via NextAuth's `signOut()` function. It throws standard Errors with the backend's provided message on other failures.

## How to Add a New API Method

1. Open `src/api/client.ts`.
2. Add a new asynchronous function to the exported `api` object.
3. Use the internal `request<T>(path, options)` function inside your new method.
4. Pass any necessary data in the `body` option (it will be automatically encrypted if configured).
