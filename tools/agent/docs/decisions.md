# Architecture Decision Records (ADRs) - Vyavastha ERP

This document records the architectural decisions made for the Vyavastha ERP platform. Each decision is documented to preserve context, alternatives considered, and the resulting consequences.

## ADR-01: FastAPI over Django/Flask for backend
- **Status**: Accepted
- **Date**: 2026-08-14
- **Context**: The backend for Vyavastha ERP needs to handle a multitude of concurrent API requests, manage complex multi-tenant data fetching operations, and provide strong validation and serialization mechanisms. The development team needed a Python-based framework that prioritized performance, modern language features (like asynchronous I/O and type hinting), and maintainability over the long lifespan expected of an ERP system.
- **Decision**: We chose FastAPI as the primary backend web framework. FastAPI is built on top of Starlette for the web parts and Pydantic for the data parts. It fully embraces Python type hints, enabling automatic data validation and OpenAPI schema generation out of the box. 
- **Alternatives Considered**: 
  - *Django*: Provides a complete "batteries-included" ecosystem. Rejected because its tight coupling of ORM and views makes adopting Domain-Driven Design (DDD) difficult. Furthermore, Django's asynchronous capabilities are still maturing compared to FastAPI's native ASGI foundation.
  - *Flask*: A micro-framework that is highly flexible. Rejected because achieving type-safe API endpoints and auto-generated documentation requires piecing together multiple disparate libraries, leading to a fragmented developer experience.
- **Consequences**: 
  - **Pros**: High performance rivaling NodeJS/Go, automatic and interactive API documentation, reduction in runtime errors due to strict request/response validation, and excellent developer ergonomics.
  - **Cons**: We must define our own project structure and architectural patterns, as FastAPI is unopinionated. It lacks the built-in admin interfaces and pre-packaged authentication systems found in Django.

## ADR-02: Next.js App Router over Pages Router
- **Status**: Accepted
- **Date**: 2026-08-14
- **Context**: The frontend for the ERP must be highly performant, SEO-friendly (for public-facing portals), and capable of managing complex nested layouts (like dashboards with persistent sidebars and header navigation). Next.js is the chosen React framework, but a decision was required regarding which routing paradigm to adopt: the legacy Pages Router or the new App Router.
- **Decision**: We adopted the Next.js App Router (`app` directory) using React Server Components (RSC) as the foundational architecture for the frontend application. This paradigm shift allows us to fetch data directly on the server for components that do not require interactivity, sending less JavaScript to the client.
- **Alternatives Considered**: 
  - *Pages Router*: The traditional Next.js routing system. Rejected because it forces data fetching at the page level (`getServerSideProps`), making it difficult to compose nested layouts that independently fetch their own data without heavy client-side fetching overhead.
  - *Vite / Client-Side Rendering (CSR) only*: Rejected because it results in large initial bundle sizes and slower time-to-interactive for a massive ERP application.
- **Consequences**: 
  - **Pros**: Native support for nested layouts, improved initial page load performance via Server Components, simplified data fetching collocated with components, and better streaming capabilities.
  - **Cons**: A steeper learning curve for developers accustomed to the Pages Router. Many third-party libraries (especially CSS-in-JS and some state management tools) are still adapting to the Server Component model, requiring careful integration (e.g., `'use client'` directives).

## ADR-03: PostgreSQL schema-per-tenant vs database-per-tenant vs row-level isolation
- **Status**: Accepted
- **Date**: 2026-08-14
- **Context**: Vyavastha ERP is a multi-tenant SaaS application. We must ensure absolute data isolation between tenants (customers) to meet strict security and compliance requirements, while balancing infrastructure costs, operational complexity, and the ability to run cross-tenant analytics for internal reporting.
- **Decision**: We selected the Schema-per-tenant model in PostgreSQL. In this approach, a single PostgreSQL database cluster hosts a shared database, but each tenant's data is isolated within a separate schema (e.g., `tenant_a`, `tenant_b`). A shared `public` schema contains tenant metadata and common lookup tables.
- **Alternatives Considered**: 
  - *Database-per-tenant*: Offers the highest level of physical isolation. Rejected due to the operational overhead of managing hundreds or thousands of database instances or connections, which leads to severe resource underutilization and complex migration strategies.
  - *Row-level isolation (Shared Schema)*: Uses a `tenant_id` column on every table. Rejected because a single missing `WHERE` clause could expose one tenant's data to another (catastrophic security breach), and backing up/restoring a single tenant's data is extremely complex.
- **Consequences**: 
  - **Pros**: Strong logical isolation (a query executed in one schema cannot accidentally bleed into another without explicit cross-schema syntax). Database migrations can be parallelized or rolled out progressively. Backing up a single tenant is as simple as a schema dump.
  - **Cons**: Connection pooling becomes slightly more complex, requiring dynamic schema path switching (`SET search_path TO ...`) per request. There is a hard limit on the number of schemas a single Postgres instance can handle efficiently (around 10k-20k) before catalog bloat becomes an issue, necessitating eventual database sharding.

## ADR-04: AES-256 payload encryption on API calls (why not just HTTPS?)
- **Status**: Accepted
- **Date**: 2026-08-14
- **Context**: Vyavastha ERP handles highly sensitive financial and personal data. While HTTPS encrypts data in transit over the network, it terminates at the reverse proxy or load balancer. The client required an additional layer of security to ensure that payload contents remain opaque even to intermediate network appliances, corporate proxies (which often perform SSL inspection), or compromised load balancers.
- **Decision**: We implemented end-to-end payload encryption using AES-256-GCM for specific high-security API endpoints. The frontend application encrypts the JSON payload using a symmetric key derived from a secure key exchange mechanism before transmitting it. The backend decrypts the payload only within the application memory space.
- **Alternatives Considered**: 
  - *Relying solely on HTTPS/TLS 1.3*: The industry standard. Rejected as insufficient for this specific threat model where TLS interception by corporate firewalls is anticipated, and where the client demands zero-trust even within the internal network perimeter behind the load balancer.
  - *Asymmetric Encryption (RSA/ECC) for all payloads*: Rejected due to severe performance overhead and payload size limitations for large data submissions.
- **Consequences**: 
  - **Pros**: Guarantees data confidentiality even if the TLS tunnel is compromised or inspected by middleboxes. Protects data from being logged in plaintext by API gateways or WAFs.
  - **Cons**: Significant increase in frontend and backend architectural complexity. Requires secure key management and distribution. Debugging network requests in browser DevTools becomes impossible without explicit decryption tools built into the application state. Adds minor computational overhead.

## ADR-05: ReportLab for PDF generation vs Puppeteer/Playwright browser rendering
- **Status**: Accepted
- **Date**: 2026-08-14
- **Context**: The ERP system needs to generate millions of highly structured, precise PDF documents monthly, including invoices, tax reports, and purchase orders. These documents require exact pixel-perfect positioning, pagination, complex table structures, and rapid generation times without straining server resources.
- **Decision**: We chose ReportLab (a Python library) for backend PDF generation instead of headless browser rendering. ReportLab constructs PDFs directly at the binary level using drawing primitives, providing absolute control over the document layout.
- **Alternatives Considered**: 
  - *Puppeteer / Playwright (HTML-to-PDF)*: Involves rendering HTML/CSS in a headless Chrome/Webkit instance and exporting to PDF. Rejected because running headless browsers is extremely resource-intensive (CPU and RAM). Generating thousands of PDFs concurrently would require a massive, costly infrastructure. Furthermore, CSS page breaks and precise pagination are notoriously unreliable across different browser versions.
  - *WeasyPrint*: A pure Python HTML/CSS to PDF engine. Rejected because its performance degrades significantly on very large documents compared to ReportLab's direct canvas drawing.
- **Consequences**: 
  - **Pros**: Blazing fast generation speeds, minimal memory footprint, absolute programmatic control over pagination, typography, and drawing. Easily integrates with the FastAPI backend without requiring external Node.js microservices.
  - **Cons**: Creating templates requires writing Python code rather than familiar HTML/CSS. The learning curve for the ReportLab API (Platypus) is steep, and designing complex layouts is time-consuming compared to web layouts.

## ADR-06: Capacitor over React Native for mobile
- **Status**: Accepted
- **Date**: 2026-08-14
- **Context**: Vyavastha ERP requires a companion mobile application for field workers (e.g., inventory scanning, expense capture). We need to deliver iOS and Android apps rapidly while maximizing code reuse from our existing Next.js web application.
- **Decision**: We selected Ionic Capacitor to wrap our responsive web application into native mobile apps. Capacitor acts as a cross-platform native runtime that exposes native device APIs (camera, filesystem, geolocation) to the web layer via JavaScript bridges.
- **Alternatives Considered**: 
  - *React Native*: Compiles to native UI components. Rejected because it would require building and maintaining a completely separate codebase and UI component library. Our ERP features are highly complex, and duplicating that business logic in React Native is not cost-effective.
  - *Flutter*: Provides high-performance custom rendering. Rejected for the same reasons as React Native—it requires a complete rewrite in Dart and zero code sharing with the Next.js web frontend.
- **Consequences**: 
  - **Pros**: Nearly 100% code reuse with the web application. Web developers can build mobile apps using standard HTML/CSS/JS. Significantly faster time-to-market and lower maintenance costs. Easy access to native SDKs through Capacitor plugins.
  - **Cons**: The UI is still a WebView, which means it may not achieve the absolute buttery-smooth 120fps scrolling of purely native apps. Heavy computational tasks on the mobile client might be constrained by JavaScript engine limits within the WebView.

## ADR-07: NextAuth over Clerk/Auth0 for authentication
- **Status**: Accepted
- **Date**: 2026-08-14
- **Context**: The application requires robust authentication supporting both traditional email/password (backed by our database) and enterprise SSO (SAML/OIDC). We needed a solution that integrates seamlessly with Next.js App Router, provides session management, and keeps data sovereignty within our infrastructure.
- **Decision**: We chose NextAuth.js (now Auth.js) as the authentication library. It is an open-source, full-stack authentication solution designed specifically for Next.js and integrates easily with our custom PostgreSQL backend via custom adapters.
- **Alternatives Considered**: 
  - *Clerk*: A highly polished SaaS authentication provider. Rejected due to vendor lock-in, pricing scaling issues for high B2B user counts, and the requirement that user identity data resides on third-party servers, which conflicts with some tenant data residency requirements.
  - *Auth0*: An enterprise-grade identity provider. Rejected for similar reasons—cost at scale and external dependency for core system access.
- **Consequences**: 
  - **Pros**: Complete control over user data and database schema. No recurring third-party costs based on Monthly Active Users (MAUs). Seamless integration with Next.js server components and middleware for edge-level route protection.
  - **Cons**: We must build and maintain our own user management interfaces, password reset flows, and multi-factor authentication (MFA) logic. Handling complex enterprise SSO integrations (like custom SAML providers) requires additional manual configuration.

## ADR-08: TanStack Query over SWR or Redux for data fetching
- **Status**: Accepted
- **Date**: 2026-08-14
- **Context**: The frontend application relies heavily on complex client-side data fetching, caching, synchronization, and optimistic UI updates. We needed a robust state management tool specifically tailored for asynchronous server state, distinct from synchronous client UI state.
- **Decision**: We adopted TanStack Query (formerly React Query) for all data fetching and server state management in client components. It provides declarative hooks for fetching, caching, and invalidating data, alongside built-in support for polling, background refetching, and pagination.
- **Alternatives Considered**: 
  - *SWR*: Vercel's data fetching library. While similar, TanStack Query was chosen for its more powerful mutation API, robust DevTools, fine-grained cache manipulation, and superior support for infinite scrolling and optimistic updates—features critical for an ERP.
  - *Redux (with RTK Query)*: A global state container. Rejected because Redux introduces significant boilerplate for simple data fetching. Separating server state (API responses) from client state (sidebar toggle, theme) is preferred, and TanStack Query handles server state more elegantly.
- **Consequences**: 
  - **Pros**: Drastically reduces custom hook boilerplate. Provides a highly resilient caching layer that automatically dedupes requests and keeps UI in sync with the backend. Excellent developer experience with dedicated DevTools.
  - **Cons**: The caching mechanism is complex; developers must deeply understand cache keys and invalidation strategies to avoid stale data bugs. Adds to the initial JavaScript bundle size.

## ADR-09: Tailwind CSS over styled-components or CSS modules
- **Status**: Accepted
- **Date**: 2026-08-14
- **Context**: We need a highly maintainable, scalable styling solution for a massive UI component library. The chosen solution must perform well, integrate flawlessly with Next.js Server Components, and enable rapid prototyping without bloated stylesheets.
- **Decision**: We chose Tailwind CSS, a utility-first CSS framework. Tailwind allows developers to style components directly in the markup using predefined classes, relying on a JIT (Just-In-Time) compiler to generate only the exact CSS used in the project.
- **Alternatives Considered**: 
  - *Styled-components / Emotion*: CSS-in-JS libraries. Rejected because runtime CSS-in-JS introduces performance overhead and has proven highly problematic to integrate with React Server Components (which execute on the server without a DOM).
  - *CSS Modules*: Scoped traditional CSS. Rejected because it requires context-switching between JS and CSS files, leads to duplicated styles across modules, and requires developers to continuously invent class names (the hardest problem in computer science).
- **Consequences**: 
  - **Pros**: Zero runtime overhead. The final CSS bundle is extremely small and stops growing linearly with new features. Highly compatible with React Server Components. Eliminates context-switching and class-naming fatigue. Easy theming through `tailwind.config.js`.
  - **Cons**: HTML markup becomes heavily polluted with long strings of utility classes, which some developers find unreadable. Requires a build step (handled seamlessly by PostCSS/Next.js) and familiarity with Tailwind's specific class nomenclature.

## ADR-10: HMAC-SHA256 for license key generation
- **Status**: Accepted
- **Date**: 2026-08-14
- **Context**: For on-premise and self-hosted deployments of Vyavastha ERP, we require a mechanism to issue, validate, and enforce software license keys. These keys must be tamper-proof, securely bindable to a specific machine or tenant ID, and offline-verifiable.
- **Decision**: We decided to implement license key generation using HMAC-SHA256 (Hash-based Message Authentication Code). The license payload (containing expiry date, tenant ID, and feature flags) is encoded in base64, and an HMAC signature is generated using a highly secure private secret key stored only on our provisioning server. The signature is appended to the payload.
- **Alternatives Considered**: 
  - *UUIDs in a central database*: Rejected because it requires the self-hosted instance to constantly "phone home" to validate the UUID, breaking offline-capable on-premise deployments.
  - *RSA Asymmetric Encryption (JWT)*: Using public/private key pairs. While technically superior for offline validation (the app only needs the public key), HMAC was chosen for its simplicity and significantly shorter key strings, making manual entry by system administrators much easier. We handle the shared secret securely via obfuscation in the compiled binary.
- **Consequences**: 
  - **Pros**: Fast generation and validation. Keys are relatively short and easy to transmit. Computationally cheap. Guarantees that the license payload cannot be modified without invalidating the signature.
  - **Cons**: Requires the validating application to securely hold the secret key. If the secret key is extracted from the on-premise binary by a malicious actor via reverse engineering, they could theoretically forge valid licenses. We rely on code obfuscation to mitigate this.

## ADR-11: Authelia for SSO instead of building custom OAuth
- **Status**: Accepted
- **Date**: 2026-08-14
- **Context**: The ERP ecosystem includes several internal auxiliary tools (logging dashboards, administration panels, network monitoring) deployed alongside the main application. We needed a unified Single Sign-On (SSO) solution to secure all these endpoints without forcing users to authenticate separately for each service.
- **Decision**: We deployed Authelia as an open-source authentication and authorization server. Authelia acts as a centralized identity provider, supporting 2FA, OpenID Connect (OIDC), and robust access control rules. It sits behind our reverse proxy (Traefik/Nginx) to intercept and authenticate requests before they reach protected services.
- **Alternatives Considered**: 
  - *Building custom OAuth2 Provider*: Rejected due to the immense complexity, security risks, and maintenance burden of implementing the OAuth2 and OIDC specifications from scratch in our backend.
  - *Keycloak*: A very powerful, full-featured Identity and Access Management solution. Rejected because it is extremely heavyweight, requires Java infrastructure, and its vast feature set is overkill for our specific internal SSO requirements.
- **Consequences**: 
  - **Pros**: Highly secure, lightweight, and purpose-built for proxy-level authentication. Provides out-of-the-box support for WebAuthn, TOTP, and Duo pushes. Easy configuration via declarative YAML files.
  - **Cons**: Adds another infrastructure component to manage and monitor. Requires tight integration with the reverse proxy. If Authelia goes down, access to all protected internal services is blocked.

## ADR-12: Cloudflare Tunnel for remote access instead of VPN
- **Status**: Accepted
- **Date**: 2026-08-14
- **Context**: Our development and support teams need secure remote access to on-premise customer deployments for troubleshooting and maintenance. Traditionally, this requires complex VPN setups, port forwarding on customer routers, and opening firewall rules, which causes friction with enterprise IT security teams.
- **Decision**: We adopted Cloudflare Tunnels (formerly Argo Tunnel) for secure, outbound-only remote access to customer deployments. A lightweight daemon (`cloudflared`) runs within the customer's infrastructure and establishes a secure, encrypted outbound connection to Cloudflare's edge network, exposing the internal services securely without opening inbound ports.
- **Alternatives Considered**: 
  - *IPsec / OpenVPN*: Traditional VPN solutions. Rejected because they require static IP addresses, complex inbound firewall rules at the customer site, and significant networking expertise to configure securely without bridging networks.
  - *Tailscale / ZeroTier*: Mesh VPNs. While excellent, we preferred Cloudflare Access because it integrates zero-trust identity verification (OIDC/SAML) directly at the edge layer, allowing web-based access to internal tools without requiring a VPN client on the support engineer's device.
- **Consequences**: 
  - **Pros**: Zero inbound open ports required on customer firewalls. Immense reduction in onboarding friction with IT departments. Built-in DDoS protection, SSL termination, and seamless integration with identity providers for zero-trust access.
  - **Cons**: Reliance on Cloudflare as a centralized third-party vendor. All management traffic routes through their network, raising potential privacy concerns (though mitigated by HTTPS).

## ADR-13: DDD (Domain-Driven Design) for backend architecture
- **Status**: Accepted
- **Date**: 2026-08-14
- **Context**: The Vyavastha ERP backend consists of complex, highly interconnected business modules: Inventory, Accounting, Human Resources, and CRM. A traditional layered architecture (View-Controller-Model) quickly devolves into a "Big Ball of Mud" where modules tightly couple to each other, making changes dangerous and testing difficult.
- **Decision**: We adopted Domain-Driven Design (DDD) principles for organizing the backend codebase. The application is divided into strict bounded contexts (e.g., `accounting`, `inventory`). Each module contains its own distinct domain models, repositories, and use cases. Communication between bounded contexts occurs strictly through domain events or defined interface facades, never by direct database joins or importing deep internal logic.
- **Alternatives Considered**: 
  - *Monolithic Layered Architecture*: Grouping all routes, all models, and all services together. Rejected because it inevitably leads to tight coupling. A change in the HR module's database schema could easily break an Accounting module query.
  - *Microservices*: Splitting each bounded context into an independent deployable service. Rejected due to premature complexity. Managing distributed transactions, network latency, and CI/CD pipelines for 10+ services is an unnecessary operational burden at this stage. We opted for a "Modular Monolith."
- **Consequences**: 
  - **Pros**: Highly cohesive modules. Changes are localized, significantly reducing regression bugs. The architecture is flexible enough to be easily broken out into microservices later if scaling demands it. Clear mapping between business language (Ubiquitous Language) and code.
  - **Cons**: Requires writing more boilerplate code (DTOs, adapters, interfaces). Steeper learning curve for junior developers unused to strict architectural boundaries. Handling cross-boundary data fetching requires more thought than simple SQL joins.

## ADR-14: SQLAlchemy over raw SQL or Tortoise ORM
- **Status**: Accepted
- **Date**: 2026-08-14
- **Context**: The application interacts extensively with a complex PostgreSQL database containing hundreds of tables. We needed a robust, maintainable way to construct queries, handle database migrations, and map database rows to Python objects, while fully supporting the asynchronous nature of FastAPI.
- **Decision**: We selected SQLAlchemy 2.0 as our primary Object-Relational Mapper (ORM) and database toolkit. SQLAlchemy 2.0 introduces native `asyncio` support and strict typing, making it a perfect fit for a modern FastAPI application. We utilize its Core (for complex, performant analytical queries) and ORM (for standard CRUD operations) capabilities.
- **Alternatives Considered**: 
  - *Raw SQL / asyncpg*: Writing raw SQL strings. Rejected because it lacks compile-time validation, making refactoring extremely dangerous. It also slows down development speed for basic CRUD operations and lacks built-in migration tools (like Alembic).
  - *Tortoise ORM / Piccolo*: Newer, async-first Python ORMs. Rejected because, while they offer simpler APIs, they lack the immense maturity, extensive feature set, and battle-tested reliability of SQLAlchemy. They struggle with the highly complex, dynamically generated queries required by our ERP reporting engine.
- **Consequences**: 
  - **Pros**: Unmatched flexibility in query construction. Excellent integration with Alembic for schema migrations. Strong typing support in version 2.0. The Unit of Work pattern aligns perfectly with our DDD architectural choices.
  - **Cons**: A notorious learning curve; the API is massive and can be intimidating. Misusing the ORM (e.g., N+1 query problems) can easily lead to severe performance bottlenecks if developers are not careful with eager/lazy loading strategies.

## ADR-15: Pydantic v2 for request/response validation
- **Status**: Accepted
- **Date**: 2026-08-14
- **Context**: In a distributed system, data entering and leaving the API boundaries must be strictly validated and serialized. We require a mechanism to ensure that incoming JSON payloads match expected schemas, apply default values, and enforce type constraints, all while remaining highly performant.
- **Decision**: We adopted Pydantic v2 for all data validation, serialization, and configuration management. Pydantic leverages Python's type hints to define schemas declaratively. Version 2 is rewritten in Rust, providing a massive performance boost over previous versions.
- **Alternatives Considered**: 
  - *Marshmallow*: A popular library for serialization and validation. Rejected because it requires learning a separate DSL for defining schemas, whereas Pydantic uses standard Python type hints natively. Pydantic v2 is also significantly faster.
  - *Manual JSON validation*: Writing custom imperative validation logic. Rejected due to the massive boilerplate, high potential for errors, and lack of automatic OpenAPI schema generation.
- **Consequences**: 
  - **Pros**: Exceptional performance (due to the Rust core pydantic-core). Seamless integration with FastAPI (which relies on it natively). Clean, highly readable schema definitions using modern Python types. Robust environment variable management via `pydantic-settings`.
  - **Cons**: Strict validation can sometimes reject data that might have been coerced successfully in looser systems, requiring careful handling of edge cases (e.g., parsing dates from legacy systems).

## ADR-16: Schema-per-tenant isolation for multi-tenancy
- **Status**: Accepted
- **Date**: 2026-08-14
- **Context**: (See ADR-03 for broader context). Multi-tenancy architecture dictates how tenant data is stored and isolated. We needed a definitive standard for how the application routes requests to the correct data partition while ensuring developer ergonomics and strict security boundaries.
- **Decision**: We firmly standardized on Schema-per-tenant isolation using SQLAlchemy's dynamic execution options. A custom FastAPI middleware intercepts every request, identifies the tenant via the JWT token or subdomain, and injects the tenant identifier into the request state. The database session factory then dynamically overrides the PostgreSQL `search_path` to point to the correct schema before any queries are executed.
- **Alternatives Considered**: 
  - *Foreign Key Tenant ID (Row Level Security)*: Rejected due to the risk of developer error omitting the tenant ID in queries, risking catastrophic data leaks.
  - *Database per Tenant*: Rejected due to connection pool exhaustion and the administrative nightmare of managing thousands of physical databases.
- **Consequences**: 
  - **Pros**: Developers write standard SQLAlchemy queries without needing to append `.filter(tenant_id=X)` everywhere. The architecture enforces security at the connection session level, making it nearly impossible to accidentally query another tenant's schema.
  - **Cons**: Connection pooling must be configured carefully to ensure connections are "clean" (search path reset) when returned to the pool, adding slight latency overhead. Managing migrations across thousands of schemas requires specialized tooling (e.g., looping Alembic upgrades).

## ADR-17: Binary search algorithm for PDF text autofit
- **Status**: Accepted
- **Date**: 2026-08-14
- **Context**: In our automated PDF generation module (using ReportLab), user-generated text often needs to fit within strictly constrained bounding boxes (e.g., a fixed-size address label or a specific invoice cell). Text that overflows breaks the document layout, while simply truncating it loses critical information.
- **Decision**: We implemented a binary search algorithm to dynamically determine the maximum possible font size that allows a given string to fit perfectly within a defined bounding box. The algorithm defines a minimum and maximum font size and iteratively calculates the text width/height, halving the search space until the optimal size is found.
- **Alternatives Considered**: 
  - *Linear scaling*: Decrementing the font size by 1pt in a loop until it fits. Rejected because measuring text width is computationally expensive (requiring font metric lookups). For large documents, linear decrementing introduces unacceptable latency.
  - *CSS-style word-break / truncation*: Rejected because business requirements dictate that all text (especially legal names and addresses) must be visible on the printed document, merely scaling down as needed.
- **Consequences**: 
  - **Pros**: Highly efficient. Calculates the optimal font size in $O(\log N)$ iterations rather than $O(N)$, ensuring fast PDF generation times even with dozens of autofit fields per page. Provides mathematically guaranteed optimal fit.
  - **Cons**: Adds complexity to the PDF rendering engine. The algorithm must account for edge cases, such as text that cannot fit even at the minimum allowed font size (necessitating a fallback strategy like hard truncation or logging an error).

## ADR-18: No external AI dependencies for core ERP features
- **Status**: Accepted
- **Date**: 2026-08-14
- **Context**: While there is significant industry pressure to integrate generative AI, our core ERP functionality—financial ledgers, precise inventory tracking, and payroll processing—requires 100% deterministic, predictable, and auditable outcomes. External LLM APIs introduce latency, non-deterministic behavior, and severe data privacy concerns when transmitting sensitive tenant financial data.
- **Decision**: We established a strict architectural rule: No external AI dependencies (e.g., OpenAI, Anthropic APIs) shall be used in the critical path of core ERP business logic. Any machine learning capabilities required (e.g., anomaly detection, demand forecasting) must be implemented using deterministic algorithms or self-hosted, offline-capable models running within our secure infrastructure.
- **Alternatives Considered**: 
  - *Integrating LLMs for data entry / reconciliation*: Rejected. The risk of AI hallucinations altering financial records or misclassifying inventory is fundamentally incompatible with the strict compliance requirements (GAAP/IFRS) of an ERP system.
- **Consequences**: 
  - **Pros**: Guarantees absolute data privacy and security for tenant data. Ensures predictable system performance without external API rate limits or outages. Maintains strict auditability and deterministic execution of business rules.
  - **Cons**: We miss out on trendy "AI-powered" marketing buzzwords. Developing robust, rules-based engines for complex parsing or forecasting requires more engineering effort than simply delegating the task to an LLM.

## ADR-19: Uvicorn single-worker mode in development
- **Status**: Accepted
- **Date**: 2026-08-14
- **Context**: FastAPI applications run on ASGI servers like Uvicorn. In production, we deploy multiple worker processes to utilize multi-core CPUs fully. However, during local development, developers frequently need to attach debuggers, inspect state, and rely on hot-reloading to iterate quickly.
- **Decision**: We standardized on running Uvicorn strictly in single-worker mode (`--workers 1`) with hot-reloading (`--reload`) enabled for all local development environments.
- **Alternatives Considered**: 
  - *Multi-worker local deployment*: Mirroring production as closely as possible. Rejected because multiple workers break standard Python debuggers (like `pdb` or VS Code's debugger), cause erratic hot-reload behavior (multiple processes attempting to restart simultaneously), and make console log reading confusing due to intertwined output.
- **Consequences**: 
  - **Pros**: Simplifies the developer experience immensely. Debuggers attach flawlessly to the single process. Hot-reloading is fast and reliable. Console logs are sequential and easy to trace.
  - **Cons**: The local environment diverges slightly from production architecture. Concurrency bugs or race conditions that only manifest across multiple processes might not be caught during local development, requiring robust staging environments and integration tests to catch such issues.

## ADR-20: LRU cache for tenant engine pooling
- **Status**: Accepted
- **Date**: 2026-08-14
- **Context**: In our multi-tenant architecture, connecting to thousands of tenant schemas requires managing database connections efficiently. Creating a new SQLAlchemy engine for every request is prohibitively slow. Conversely, keeping thousands of engines permanently open exhausts database connection limits.
- **Decision**: We implemented an LRU (Least Recently Used) cache strategy for managing SQLAlchemy engine objects at the application layer. The application maintains a fixed-size pool of active engines. When a request for a tenant arrives, it checks the LRU cache. If the tenant's engine is not in the cache, the least recently used engine is evicted (and its connections closed) to make room for the new one.
- **Alternatives Considered**: 
  - *A single massive connection pool with dynamic search_path*: (As mentioned in ADR-16, this is our primary strategy, but this specific LRU decision applies to scenarios where distinct physical databases or highly isolated connection parameters per tenant are unavoidable, such as hybrid deployments).
  - *No caching*: Creating and destroying connections per request. Rejected due to immense connection establishment latency (often 50-100ms per request).
- **Consequences**: 
  - **Pros**: Prevents the application from overwhelming the database server with idle connections. Ensures fast response times for active tenants while gracefully gracefully gracefully gracefully degrading for rarely accessed tenants. Bounded memory usage within the FastAPI application.
  - **Cons**: Complex to implement robustly, especially ensuring thread/async safety during eviction and connection disposal. If the active tenant count drastically exceeds the LRU cache size, thrashing occurs (constant opening and closing of connections), which can degrade performance system-wide.
