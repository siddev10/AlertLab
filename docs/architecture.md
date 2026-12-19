# Architecture — Phase 1

```mermaid
flowchart LR
  User[Browser] -->|loads React app| Vite[Vite dev server :5173]
  User -->|GET /api/health via Axios| HTTP[Node listener :5000]
  HTTP --> App[Express app]
  Test[Vitest + Supertest] -->|imports app| App
  App --> Stack[Helmet, CORS, Morgan, JSON parser]
  Stack --> Health[Health router]
  Stack --> Errors[Not found and error handlers]
  Health --> JSON[JSON response]
  Errors --> JSON
```

## Boundaries

- **Client:** React Router maps the root URL to the initialization page. A shared Axios client owns the API base URL and five-second timeout. The page cancels obsolete requests and checks the response contract before displaying success. Retry starts another request; there is no polling.
- **UI:** Tailwind's Vite plugin compiles CSS theme tokens. The `@` alias points at client source so future shadcn/ui-compatible primitives can live in `components/ui` without leaking page-specific logic.
- **Server:** Zod validates runtime settings. Express middleware applies security headers, an allowed browser origin, metadata-only logging and a 100 KB JSON limit. Errors have a public JSON shape independent of exception details.
- **Lifecycle:** Only the entry point listens on a port. On SIGINT or SIGTERM it stops accepting connections and gives active requests up to ten seconds to complete. Supertest imports the app directly.
- **Persistence:** No database is contacted. Process health is intentionally independent of future database readiness. When requested, keep persistence in the server and deterministic simulation logic independent of HTTP and storage.
- **Build:** npm workspaces share dependencies through a single root lockfile. Vite produces a static bundle; the API runs as a separate Node process.
