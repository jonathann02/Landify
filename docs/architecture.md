# Architecture

Landify uses a React single-page application, a controller-based ASP.NET Core REST API, and SQL Server. The editor and public routes share a section renderer. The editor supplies content from its local document state and the public view loads only published data.

## Frontend

| Area | Responsibility |
| --- | --- |
| [Routes](../frontend/src/App.tsx) | Marketing, authentication, protected dashboard and editor routes, and public pages at `/s/:slug`. |
| [Editor](../frontend/src/editor) | Loads the site, holds document and mutation state in a reducer, coordinates API requests, and handles drag-and-drop. |
| [Section model](../frontend/src/sections/sectionTypes.ts) | Discriminated TypeScript section types, localized defaults, and an unsupported-section representation for legacy data. |
| [Service layer](../frontend/src/services) | Endpoint-specific requests, runtime validation of responses, and conversion of stored section JSON into typed content. |
| [HTTP client](../frontend/src/api/client.ts) | Shared API URL, bearer credentials, request cancellation, and distinct HTTP, network, and response errors. |

The palette supplies section types, the canvas shows the ordered sections, and the inspector edits the selected section. [EditorDragContext](../frontend/src/editor/EditorDragContext.tsx) handles pointer and keyboard drag events. The move up and down buttons use the same reorder operation without dragging.

Draft edits update the preview immediately. [Mutation handling](../frontend/src/editor/useEditorMutations.ts) allows one request at a time per editor. A proposed reorder appears immediately and rolls back if the request fails. The reducer preserves text entered while a save or reorder request is pending.

## Backend

| Layer | Responsibility |
| --- | --- |
| [API](../backend/src/Landify.Api) | REST controllers, authentication, request validation, CORS, and problem responses. |
| [Application](../backend/src/Landify.Application) | Site and section operations, ownership checks, and publication rules. |
| [Domain](../backend/src/Landify.Domain) | Site and section entities and repository contracts. |
| [Infrastructure](../backend/src/Landify.Infrastructure) | EF Core repositories, SQL Server and migrations, ASP.NET Core Identity, and JWT issuance. |

A site belongs to a user and contains ordered sections. Each section has a type, sort order, timestamps, and a JSON content field. The frontend decodes legacy content at the API boundary, and the backend validates section types, content size, and links on write.

## API conventions

- Authenticated site and section routes check ownership on the server. An authenticated user requesting another user's private resource receives `404`.
- Section saves send `expectedUpdatedAt`. Reorders send both the previous and proposed positions for the whole section list. EF Core uses the site's `UpdatedAt` as a concurrency token. Stale writes return `409 Conflict` and the editor keeps local text until the user reloads.
- Publication assigns a unique slug. The anonymous API at `GET /api/public/sites/{slug}` returns the site name and section data used by the renderer.
- Local Swagger is available at [http://localhost:5111/swagger](http://localhost:5111/swagger) when the API runs in Development.

See [Security and deployment](security.md) for session handling, browser policies, and release considerations.
