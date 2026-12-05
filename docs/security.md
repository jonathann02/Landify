# Security and deployment

## Authentication and authorization

- ASP.NET Core Identity handles password hashing. New passwords require 15–128 characters. Five failed login attempts lock an account for five minutes. Login and registration also have a per-IP, per-instance rate limit of 60 requests per minute.
- The frontend stores a 30-minute bearer JWT in tab-scoped `sessionStorage` and removes the legacy `localStorage` token on startup. The API validates the signature, issuer, audience, expiry, and current Identity security stamp.
- Logout rotates the security stamp and revokes existing tokens for the account across tabs and devices. An authenticated request that receives `401` clears the rejected local token and sends users of protected pages back to sign-in.
- Protected routes verify ownership on the server. Public endpoints expose only published site names and section fields used by the renderer.

## Browser and API controls

- API requests send credentials explicitly through the Authorization header and omit browser cookies. CORS allows the configured frontend origins and the methods and headers the client uses.
- Authenticated API responses use `Cache-Control: no-store`. Unexpected server responses use a generic problem title. Application logging records a request trace identifier and exception type for unexpected failures.
- Section JSON is validated on write. React renders authored content as text and the shared section renderer validates links again before rendering. The [static web configuration](../frontend/public/staticwebapp.config.json) sets a Content Security Policy, frame restrictions, and other browser headers.
- JavaScript executing through an XSS vulnerability could read a JWT from `sessionStorage`. A same-origin deployment would make HttpOnly cookies with CSRF protection a practical option. The current frontend and API are on separate sites, where cookie-based sessions would depend on browser third-party cookie policies. [MDN on third-party cookies](https://developer.mozilla.org/en-US/docs/Web/Privacy/Guides/Third-party_cookies)

## Environment and releases

- Local development uses .NET User Secrets and a dedicated loopback database. Integration tests inject disposable settings for a separate SQL Server instance. See [Local development](development.md) and [Testing](testing.md).
- Configure the deployed API through `ConnectionStrings:DefaultConnection` and the `Jwt` settings for its signing key, issuer, and audience. Build the frontend with its `VITE_API_URL`. When changing the API domain, review the frontend CSP's `connect-src` and the API's allowed frontend origins together.
- Deployment workflows are manual. Release the API and frontend together when changing API response fields or editor write preconditions. For multiple API instances, review client IP handling and whether rate limiting should also run at the ingress.
- An older development signing key appears in Git history. Check whether it was reused and rotate any affected key.
- The API targets .NET 9, which reached end of support in November 2026. A .NET 10 LTS migration requires coordinating the project, deployment build, and App Service runtime. [Microsoft .NET support policy](https://dotnet.microsoft.com/en-us/platform/support/policy)

## Dependency checks

```powershell
npm.cmd --prefix frontend audit
dotnet list backend/Landify.sln package --vulnerable --include-transitive
```

Both tools require access to their package registries.
