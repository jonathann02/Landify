# Testing and accessibility

## What the tests cover

| Suite | Coverage |
| --- | --- |
| Vitest and React Testing Library | HTTP failures and cancellation, section decoding, editor state, optimistic rollback, forms, and keyboard interaction. Component tests control responses at the fetch boundary. |
| xUnit and WebApplicationFactory | Authentication, session expiry and revocation, ownership, schema validation, concurrent writes, and persistence against SQL Server. |
| Playwright and axe | Chromium flows through the frontend, API, and SQL Server. Browser tests cover registration, editing, reordering, saving across reloads, publication, anonymous viewing, and session handling. axe checks the landing page, authentication screens, editor, and a published page. |

## Run locally

Follow the [toolchain and dependency setup](development.md#first-time-setup). Install Playwright's Chromium build from the frontend directory.

```powershell
Push-Location frontend
npx.cmd playwright install chromium
Pop-Location
```

On Linux, use `npx playwright install --with-deps chromium` to install browser system dependencies as well. The [GitHub Actions workflow](../.github/workflows/verify.yml) runs the browser job on Ubuntu 24.04 for the locked Playwright version.

Run these commands from the repository root.

```powershell
npm.cmd --prefix frontend run lint
npm.cmd --prefix frontend run typecheck
npm.cmd --prefix frontend run build
dotnet build backend/Landify.sln -c Release

npm.cmd --prefix frontend test
npm.cmd --prefix frontend run test:coverage
./scripts/test.ps1 -Suite backend
./scripts/test.ps1 -Suite e2e
./scripts/test.ps1
```

Use `npm` and `npx` instead of `npm.cmd` and `npx.cmd` on macOS and Linux. The last command runs all three test suites. The [test script](../scripts/test.ps1) starts a separate Docker Compose project with SQL Server on an ephemeral loopback port, generates test credentials, creates distinct databases for backend and browser tests, and removes the project after the run. The API's `Testing` environment requires a loopback connection and a database named `LandifyTest_<GUID>`. The browser suite uses ports 5211 and 5274 for the local API and Vite preview.

## Reports and CI

- Frontend coverage is written to `frontend/coverage/` as HTML, LCOV, and a JSON summary.
- Backend results and Cobertura coverage are written to `backend/TestResults/`. EF migrations run during the tests and are excluded from coverage measurement.
- Playwright writes reports to `frontend/playwright-report/` and failure traces to `frontend/test-results/`. Run `npx.cmd playwright show-report` from `frontend/` to open the report.

**Verify Landify** runs on pushes to `main`, pull requests, and manual dispatch. It uploads the test reports and coverage as artifacts.

## Manual accessibility checks

1. Use Tab, Shift+Tab, Enter, and Space to register, sign in, and navigate the editor. Check visible focus after opening dialogs, adding sections, and deleting them.
2. Add two sections using the palette. Reorder them with the move buttons and with Space, an arrow key, then Space on the drag handle. Escape cancels a drag.
3. Check labels, validation feedback, and status announcements while editing and saving. Open the published page without signing in and check heading order, link names, and reflow at 320 CSS pixels.
4. Supplement axe with a screen-reader review. Browser automation covers Chromium and the scenarios listed above.

The published site name is the main heading. Sections render as lower-level headings, and links need a valid address and descriptive text. Authors are responsible for link destinations, wording, and language changes within their own content. The editor has no separate language field for published content.
