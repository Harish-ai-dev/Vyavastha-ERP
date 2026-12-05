# Library Utilities (`src/lib`)

## Purpose
This directory contains shared utility functions, authentication configuration, and feature flag management.

## Files

### `auth-config.ts`
- **Purpose**: Configures NextAuth.js.
- **Exports**: `authOptions` (NextAuthOptions).
- **Usage**: Used in `src/app/api/auth/[...nextauth]/route.ts` and for `getServerSession`. Authenticates users via the FastAPI backend and stores the JWT in session cookies.

### `featureFlags.ts`
- **Purpose**: Manages experimental frontend features.
- **Exports**: `FEATURE_FLAGS` (record), `isFeatureEnabled` (function).
- **Usage**: Used to toggle UI components conditionally. Add a new flag to the `FeatureFlag` type and the `FEATURE_FLAGS` object. Use `isFeatureEnabled('flag-name')` in components.

### `prisma.ts`
- **Purpose**: Dead code/Stub. 
- **Exports**: `prisma` (empty object).
- **Usage**: Prisma has been removed in favor of the FastAPI backend; this file is left as a stub.

### `rate-limit.ts`
- **Purpose**: In-memory rate limiting.
- **Exports**: `postAuthLimiter`, `preAuthLimiter`, `rateLimit`.
- **Usage**: Used in Next.js API route handlers to throttle requests (e.g., login attempts).

### `secure-request.ts`
- **Purpose**: Secure JSON parsing.
- **Exports**: `parseSecureJson`.
- **Usage**: Used in Next.js Route Handlers to prevent DoS attacks by limiting payload size (1MB default).

### `utils.ts`
- **Purpose**: General utilities.
- **Exports**: `cn` (function).
- **Usage**: Merges Tailwind CSS classes dynamically using `clsx` and `tailwind-merge`.

## Feature Flags System
To add a new feature flag, modify the `FeatureFlag` union type and add it to the `FEATURE_FLAGS` constant in `featureFlags.ts`. In the UI, import and use the `isFeatureEnabled('your-flag')` function or the `FeatureToggle` component to conditionally render features.
