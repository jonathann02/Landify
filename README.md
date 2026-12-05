# Landify

[![Verify Landify](https://github.com/jonathann02/Landify/actions/workflows/verify.yml/badge.svg?branch=main&event=push)](https://github.com/jonathann02/Landify/actions/workflows/verify.yml)

Landify is a full-stack landing page builder. Create a site, assemble it from reusable sections, and publish it at a public URL.
The same section renderer drives the editor preview and the published page.

<img width="1876" height="900" alt="image" src="https://github.com/user-attachments/assets/7487a31f-3155-42eb-bd8b-81bb3e7381c9" />
<img width="1903" height="976" alt="image" src="https://github.com/user-attachments/assets/19b34af1-4243-4e02-b64a-eae1c5c8b9a9" />



## What you can do

- Register, sign in, and manage your sites from a dashboard.
- Add Hero, Features, and Call to Action sections and edit their content in the inspector.
- Reorder sections by dragging, using the keyboard, or selecting the move up and down controls.
- Save changes and publish to a shareable `/s/<slug>` page that visitors can open without an account.
- Switch the interface between English and Swedish.

## Stack and architecture

| Area | Technology |
| --- | --- |
| Frontend | React, TypeScript, Vite, Tailwind CSS, dnd-kit |
| Backend | C#, ASP.NET Core (.NET 9), ASP.NET Core Identity |
| Data | SQL Server, Entity Framework Core migrations |
| Quality | ESLint, TypeScript, Vitest, React Testing Library, xUnit, Playwright, axe |

The React editor uses a reducer for document state, dedicated hooks for API operations, and a shared HTTP client. TypeScript section types and runtime decoders keep editor data aligned with the API. The backend separates controllers, application services, domain models, and infrastructure. SQL-backed concurrency checks reject stale section updates.

## Accessibility and testing

The editor supports keyboard editing and reordering, visible focus, and screen-reader status announcements. Published pages use a semantic heading hierarchy. Browser tests include keyboard interactions and axe checks.

GitHub Actions runs build, lint, frontend tests, .NET integration tests against SQL Server, and Chromium end-to-end tests for editing, persistence, publishing, and session handling.

## Run locally

Use Node.js 24, the .NET 9 SDK, and Docker with Compose v2. Complete the [one-time setup](docs/development.md#first-time-setup) to install dependencies, configure local credentials, and apply migrations.

From the repository root in PowerShell, start SQL Server and the API.

```powershell
docker compose --env-file backend/.env -f backend/compose.yaml up -d --wait
dotnet run --project backend/src/Landify.Api --launch-profile http
```

In a second terminal, start Vite.

```powershell
npm.cmd --prefix frontend run dev
```

Open [Landify](http://localhost:5174). The local API is at [port 5111](http://localhost:5111/api/health).

## Documentation

- [Local development](docs/development.md)
- [Architecture and API](docs/architecture.md)
- [Testing and accessibility](docs/testing.md)
- [Security and deployment](docs/security.md)
