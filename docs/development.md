# Local development

The local stack uses Vite, ASP.NET Core, and SQL Server Developer in Docker. Run the commands from the repository root in PowerShell. Use `npm` instead of `npm.cmd` on macOS and Linux.

## Requirements

- Node.js 24 with npm, matching [CI](../.github/workflows/verify.yml).
- The .NET 9 SDK, matching the target framework in the [API project](../backend/src/Landify.Api/Landify.Api.csproj).
- Docker with Compose v2 and Linux containers. The [SQL Server image](../backend/compose.yaml) targets x64 and needs at least 2 GB of memory.

Check the toolchain with `node --version`, `dotnet --list-sdks`, `docker version`, and `docker compose version`.

## First-time setup

Install the frontend dependencies, restore NuGet packages, and install the repository's EF Core CLI tool.

```powershell
npm.cmd --prefix frontend ci
dotnet restore backend/Landify.sln
dotnet tool restore
```

Generate a local SQL password and an independent JWT signing key. The SQL password goes into the ignored `backend/.env` file and the matching connection string goes into .NET User Secrets. The JWT key goes into User Secrets only. Keep the existing values when reusing an existing SQL Server volume.

```powershell
$api = 'backend/src/Landify.Api'
if (Test-Path 'backend/.env') { throw 'backend/.env already exists. Reuse its settings.' }
$sqlPassword = 'Aa1!' + [guid]::NewGuid().ToString('N')
$jwtBytes = New-Object byte[] 32
$rng = [Security.Cryptography.RandomNumberGenerator]::Create()
try { $rng.GetBytes($jwtBytes) } finally { $rng.Dispose() }
$jwtSecret = [Convert]::ToBase64String($jwtBytes)
dotnet user-secrets set 'ConnectionStrings:DevelopmentConnection' "Server=tcp:127.0.0.1,14333;Database=LandifyDevelopment;User ID=sa;Password=$sqlPassword;TrustServerCertificate=True" --project $api
if ($LASTEXITCODE -ne 0) { throw 'Failed to save the local connection string.' }
dotnet user-secrets set 'DevelopmentJwt:Secret' $jwtSecret --project $api
if ($LASTEXITCODE -ne 0) { throw 'Failed to save the local JWT key.' }
Set-Content -LiteralPath 'backend/.env' -Value "MSSQL_SA_PASSWORD=$sqlPassword" -Encoding ascii
Remove-Variable sqlPassword,jwtSecret,jwtBytes
```

[The environment-file example](../backend/.env.example) lists the setting Docker Compose expects.

### Start SQL Server and apply migrations

```powershell
docker compose --env-file backend/.env -f backend/compose.yaml up -d --wait
dotnet ef database update --project backend/src/Landify.Infrastructure --startup-project backend/src/Landify.Api -- --environment Development
```

EF Core creates `LandifyDevelopment` and applies the [repository migrations](../backend/src/Landify.Infrastructure/Migrations). Run the migration command again when migrations are added.

## Daily startup

Start SQL Server with the same Compose command, then run the API and frontend in separate terminals.

```powershell
dotnet run --project backend/src/Landify.Api --launch-profile http
```

```powershell
npm.cmd --prefix frontend run dev
```

| Service | Address |
| --- | --- |
| Vite frontend | [http://localhost:5174](http://localhost:5174) |
| API health and Swagger | [Health](http://localhost:5111/api/health) · [Swagger](http://localhost:5111/swagger) |
| SQL Server | `tcp:127.0.0.1,14333` |

Development requires a loopback SQL Server connection and the database name `LandifyDevelopment`. The Compose volume preserves data when the container stops. If port 14333 is occupied, update the host port in [compose.yaml](../backend/compose.yaml) and in your local connection string. The API's development CORS policy allows Vite on port 5174.

Check database startup with `docker compose --env-file backend/.env -f backend/compose.yaml logs sql`. Stop SQL Server with `docker compose --env-file backend/.env -f backend/compose.yaml stop`.

## Preview a frontend build

Stop the Vite development server to free port 5174. Build and preview against the local API.

```powershell
$env:VITE_API_URL = 'http://localhost:5111/api'
npm.cmd --prefix frontend run build
npm.cmd --prefix frontend run preview
```

See [Testing](testing.md) for the isolated test environment and quality-check commands.
