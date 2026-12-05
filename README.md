# **Kort projektbeskrivning.**

Landify är en fullstack applikation för att bygga och publicera landningssidor med hjälp av drag and drop. Applikationen har fördefinerade sektioner som användaren kan använda sig av, och redigera textinnehållet samt publicera sidan med en unik slug.

## **Huvudfunktioner.**

- Autentisering: Säker inloggning och registrering med JWT (JSON Web Tokens).
- Dashboard: Överblick över användarens sajter med möjlighet att skapa nya eller ta bort befintliga.

- Site Editor:
  - Visuellt verktyg för att bygga sidor med drag and drop.
  - Färdiga sektioner (hero, features, och CTA).
  - "Inspector"-panel för att redigera texter, och inställningar för varje sektion.
  - Stöd för att ändra ordning på sektioner.
  - Publika Sajter: Varje sajt får en unik URL (slug) och kan besökas publikt av vem som helst.
  - Flerspråksstöd: Inbyggt stöd för både Svenska och Engelska (i18n).

## **Teknisk beskrivning.**

### Backend (C#.NET).

- Strukturerad enligt "Clean Architecture".
- Varje mapp i backend är ett eget lager: "Domain" definerar vad en site / sektion är. "Application" definerar regler för varje site / sektion. "Infrastructure" sköter all logik med databasen, och "API" innehåller REST-endpoints (Controllers) som exponeras mot frontend.

### Frontend (React/Typescript).

- Editorn är byggd kring biblioteket dnd-kit och det finns tre sammanverkande lager.
- Hela site editor filen omsluts av "DndContext". Denna komponent:
  - Använder en PointerSensor med en ActivationConstraint (5px) rörelse för att skilja på klick och drag.
  - onDragEnd är den centrala funktionen som avgör vad som ska hända när användaren släpper sektionen.
  - Scenario A: En ny sektion dras från paletten (vänstra menyn) > Skapa en ny sektion i canvasen.
  - Scenario B: En sektion flyttas inom canvasen > Sortera om arrayen.

### Paletten.

- Använder hooken useDraggable från Dnd och skickar med datan { from: "palette", sectionType: "hero" }. Detta gör att onDragEnd vet vad som släpptes (Hero, Feature, eller CTA).

### Canvas (Mittenpanelen).

- Detta är både ett drop-target och en sorterbar lista.
- Använder sig av SortableContext från Dnd, som hjälper till att hålla reda på ordningen.
- Varje sektion använder även useSortable, denna hook ger två viktiga saker:
  - CSS värden för att flytta elementet visuellt medan man drar.
  - CSS-transitioner för att animera elementen som flyttar på sig för att ge plats åt det man drar.

### Hur editorn hänger ihop i koden.

1. Användaren börjar med en tom canvas och drar i tex. hero sektionen i paletten. DndContext aktiveras.
2. När musen rör sig över canvasen räknar SortableContext ut positioner. Om det redan finns sektioner i canvasen animeras den åt sidan (upp/ner) för att visa var den nya sektionen kommer hamna.
3. Vid släpp: Om källan var från vänstermenyn (Palette), anropas createSection i backend med rätt typ. Om källan var canvas, så ändras arrayen och skickar den nya ordningen till backend.

### Cloud / Deploy.

- Jag har satt upp Azure SQL (Serverless)
- Migrerat från SQLite till Azure SQL server
- Konfigurerat Linux App Services för backend och Static web app för frontend
- Lärt mig använda GitHub Actions




## Lokal utveckling på Windows

Frontend körs med React, TypeScript och Vite i `frontend/`. Backend körs med ASP.NET Core i `backend/src/Landify.Api`. EF Core och SQL Server-migrationerna finns i `backend/src/Landify.Infrastructure`. API:t använder ASP.NET Core Identity och JWT.

### Förutsättningar

- Node.js 24 LTS med npm. Vite 7 kräver minst Node.js 20.19 eller 22.12 i respektive versionsserie. [Vites versionskrav](https://v7.vite.dev/guide/)
- .NET 9 SDK. Kontrollera installationerna med `node --version`, `npm.cmd --version` och `dotnet --list-sdks`.
- Docker Desktop med Linux-containrar och Docker Compose v2. SQL Server-imagen är för x64 och behöver minst 2 GB minne. Starta Docker Desktop och kontrollera att `docker version` visar både Client och Server. [Microsofts SQL Server-guide](https://learn.microsoft.com/sql/linux/quickstart-install-connect-docker)

Kör kommandona nedan från repots rot i PowerShell, om inget annat anges. `npm.cmd` fungerar även med en PowerShell-policy som blockerar `npm.ps1`.

### Installera beroenden

```powershell
npm.cmd --prefix frontend ci
dotnet restore backend/Landify.sln
dotnet tool restore
```

### Konfigurera lokala hemligheter en gång per installation

`backend/.env.example` visar vilken variabel Docker Compose behöver. Kommandona skapar den ignorerade filen `backend/.env` med ett genererat SQL-lösenord. Samma lösenord och en separat, slumpmässig JWT-nyckel sparas i .NET User Secrets för API-projektet. Återanvänd filen och hemligheterna när du fortsätter arbeta med samma databasvolym.

```powershell
$api = 'backend/src/Landify.Api'
if (Test-Path 'backend/.env') { throw 'backend/.env finns redan. Använd befintlig konfiguration.' }
$sqlPassword = 'Aa1!' + [guid]::NewGuid().ToString('N')
$jwtBytes = New-Object byte[] 32
$rng = [Security.Cryptography.RandomNumberGenerator]::Create()
try { $rng.GetBytes($jwtBytes) } finally { $rng.Dispose() }
$jwtSecret = [Convert]::ToBase64String($jwtBytes)
dotnet user-secrets set 'ConnectionStrings:DevelopmentConnection' "Server=tcp:127.0.0.1,14333;Database=LandifyDevelopment;User ID=sa;Password=$sqlPassword;TrustServerCertificate=True" --project $api
if ($LASTEXITCODE -ne 0) { throw 'Kunde inte spara den lokala anslutningssträngen.' }
dotnet user-secrets set 'DevelopmentJwt:Secret' $jwtSecret --project $api
if ($LASTEXITCODE -ne 0) { throw 'Kunde inte spara den lokala JWT-nyckeln.' }
Set-Content -LiteralPath 'backend/.env' -Value "MSSQL_SA_PASSWORD=$sqlPassword" -Encoding ascii
Remove-Variable sqlPassword,jwtSecret,jwtBytes
```

Använd enbart lokala värden i filen och i User Secrets. I Development kräver API:t den separata anslutningssträngen med `tcp:127.0.0.1,<port>` och databasen `LandifyDevelopment`. SQL Server Developer publiceras på loopback och Compose-volymen sparar data mellan omstarter. Vid portkonflikt på 14333, ändra värdporten i `backend/compose.yaml` och uppdatera porten i `ConnectionStrings:DevelopmentConnection` med samma SQL-lösenord.

### Starta SQL Server och applicera migrationerna

```powershell
docker compose --env-file backend/.env -f backend/compose.yaml up -d --wait
dotnet ef database update --project backend/src/Landify.Infrastructure --startup-project backend/src/Landify.Api -- --environment Development
```

EF Core skapar `LandifyDevelopment` och applicerar den befintliga SQL Server-migrationen `20260103193112_InitialAzureCreate`. Kör migrationskommandot igen när nya migrationer tillkommer. Om containern inte blir frisk kan du se dess logg med `docker compose --env-file backend/.env -f backend/compose.yaml logs sql`. Stoppa databasen med `docker compose --env-file backend/.env -f backend/compose.yaml stop`.

### Starta API och frontend

Starta API:t i en terminal.

```powershell
dotnet run --project backend/src/Landify.Api --launch-profile http
```

API:t lyssnar på `http://localhost:5111`. Kontrollera `http://localhost:5111/api/health` eller öppna Swagger på `http://localhost:5111/swagger`.

Starta frontend i en andra terminal.

```powershell
npm.cmd --prefix frontend run dev
```

Öppna `http://localhost:5174`. Vite använder det lokala API:t medan utvecklingsservern körs. Port 5174 är fast eftersom API:ets CORS-regler tillåter det lokala frontendursprunget på den porten.

### Bygg och lint

```powershell
npm.cmd --prefix frontend run build
npm.cmd --prefix frontend run lint
dotnet build backend/Landify.sln -c Release
```

Frontendens produktionsbygge använder `VITE_API_URL` när den är angiven. Förhandsgranska ett lokalt bygge med `npm.cmd --prefix frontend run preview` efter att ha byggt med `VITE_API_URL` borttagen eller satt till `http://localhost:5111/api`. Stäng utvecklingsservern först eftersom båda använder port 5174.

### Automatiserade tester

| Regressionsrisk | Verifiering |
| --- | --- |
| Förlorade ändringar och fel ordning i editorn | Vitest testar reducer, optimistisk sortering och sena sparresultat. Testing Library driver editorn med kontrollerade HTTP-svar för laddning, validering, sparande och rollback. |
| Fel API-kontrakt eller trasiga äldre sektioner | Vitest testar transportfel, JSON, 204, avbrott, DTO-validering och renderar publicerade sektionsvarianter. |
| Obehörig läsning eller skrivning | xUnit och WebApplicationFactory testar riktiga JWT och Identity, ägarskap, validering och korsvisa sektions-ID:n mot SQL Server med projektets migrationer. |
| Sidor eller ändringar försvinner efter sparning och publicering | API-integrationstester och Playwright kontrollerar att redigering och ordning överlever en ny hämtning och att publicerade sidor kan öppnas anonymt. |
| Trasigt tangentbordsflöde eller bruten semantik | Playwright testar skapande, dragning, omordning, fokus, dialoger och utloggning. axe granskar startsidan, autentiseringsvyerna, editorn och en publicerad sida. |

Installera beroenden med `npm.cmd --prefix frontend ci`. Installera Chromium för webbläsartesterna med `npx.cmd playwright install chromium` från `frontend/`. På Linux kan `npx playwright install --with-deps chromium` även installera systemberoenden.

Kör från repots rot. Använd `npm` i stället för `npm.cmd` på Linux och macOS.

```powershell
npm.cmd --prefix frontend run typecheck
npm.cmd --prefix frontend test
npm.cmd --prefix frontend run test:coverage
./scripts/test.ps1 -Suite backend
./scripts/test.ps1 -Suite e2e
./scripts/test.ps1
```

Kommandot utan `-Suite` kör frontend med täckning, .NET och webbläsarsviten. `-Suite backend` och `-Suite e2e` kräver Docker Desktop med Linux-containrar eller Docker Engine med Compose v2. Skriptet startar ett tillfälligt Compose-projekt på en ledig loopback-port, använder separata testdatabaser för .NET och webbläsaren och tar bort projektet efter körningen. Både SQL-lösenordet och JWT-nyckeln genereras för körningen. API:t kräver miljön `Testing` med en loopback-anslutning och ett databasnamn som börjar med `LandifyTest_`. Portarna 5211 och 5274 måste vara lediga för webbläsarsviten.

Frontendrapporten finns i `frontend/coverage/index.html` med summering i `coverage-summary.json`. Backendens TRX- och Cobertura-filer finns i `backend/TestResults/`. EF-migrationerna körs i testerna och undantas från backendens täckningsmått. Öppna Playwright-rapporten med `npx.cmd playwright show-report` från `frontend/`. Den separata GitHub-workflown **Verify Landify** sparar rapporterna och kör endast verifiering.

Testerna täcker Chromium, SQL Server och appens JWT-session. Testluckor kvarstår för externa bildtjänster, andra webbläsare och uppläsning i fristående skärmläsare.

### Säkerhet och drift

- API:t använder en bearer-JWT som gäller i 30 minuter. Frontend använder flikens `sessionStorage` och rensar den tidigare nyckeln i `localStorage` vid uppstart. API:t verifierar ASP.NET Core Identitys aktuella säkerhetsstämpel. Utloggning återkallar kontots befintliga token i samtliga flikar och på andra enheter. Äldre token utan sessionsversion kräver ny inloggning. Nätverksfel vid utloggning visas i vyn så att användaren kan försöka igen.
- Azure Static Web Apps och API:t använder separata webbplatser. Förfrågningarna skickar en explicit Authorization-header och utelämnar cookies, vilket undviker automatisk autentisering av främmande sidors förfrågningar. CORS tillåter uttryckligen de konfigurerade frontendursprungen. En XSS-sårbarhet skulle fortfarande kunna läsa token från JavaScript. CSP begränsar skript till frontendens eget ursprung. Ett framtida samursprung kan möjliggöra HttpOnly-cookies med CSRF-skydd. Azure App Service-länkning kräver Static Web Apps Standard. [Azure API-länkning](https://learn.microsoft.com/en-us/azure/static-web-apps/apis-app-service) [Webbläsares tredjepartscookies](https://developer.mozilla.org/en-US/docs/Web/Privacy/Guides/Third-party_cookies)
- Nya lösenord kräver 15–128 tecken. Inloggning och registrering hastighetsbegränsas per anslutnings-IP och API-instans, och fem felaktiga försök låser kontot i fem minuter. Vid flera API-instanser kan en gemensam begränsning behövas vid ingången. Verifiera vilket klient-IP App Service ser innan policyn ändras i drift.
- Sparande av en sektion kräver dess senaste `updatedAt`. Omordning kräver både den observerade och den nya ordningen för hela sektionlistan. SQL-skrivningarna skyddas med en samtidighetskontroll på webbplatsen. Inaktuella skrivningar svarar med `409`. Vid konflikt behåller editorn osparad text tills användaren väljer att ladda om.
- Den publika endpointen returnerar webbplatsens namn och informationen som används för att rendera sektionerna. Frontend och API behöver släppas samordnat eftersom detta svar och skrivvillkoren för editorn har ändrats. Kontrollera även att `connect-src` i `frontend/public/staticwebapp.config.json` matchar API-adressen vid ett framtida domänbyte.
- En äldre JWT-nyckel finns i Git-historiken för utvecklingskonfigurationen. Verifiera om den har återanvänts och rotera den i berörda miljöer. Aktuell konfiguration hämtar nycklar från miljön eller lokala .NET User Secrets.
- Microsoft avslutade stödet för .NET 9 i november 2026. Projektet behåller den befintliga App Service-runtimekonfigurationen i denna ändring. En migrering till .NET 10 LTS kräver att App Service-stacken och distributionsbygget uppdateras och verifieras tillsammans. [Microsofts versionsöversikt](https://dotnet.microsoft.com/en-us/download/dotnet)

Granska direkta och transitiva paket med `npm.cmd --prefix frontend audit` och `dotnet list backend/Landify.sln package --vulnerable --include-transitive`. Dessa kommandon kräver åtkomst till paketregistren.

### Kontrollera tillgänglighet

Gå igenom registrering, inloggning och editorn med Tab, Skift+Tab, Enter och mellanslag. Lägg till två sektioner från paletten och flytta dem med Upp och Ned. Prova även ett draghandtag med mellanslag, piltangenter och mellanslag igen. Escape avbryter dragningen. Spara, flytta och radera en sektion och kontrollera att status och fokus följer åtgärden. Öppna den publicerade sidan i en separat session och kontrollera rubriknivåer, länkar och omflöde vid 320 CSS-pixlar. Komplettera med axe och ett skärmläsarprov. [WCAG 2.2](https://www.w3.org/TR/wcag22/)

På publicerade sidor skapar webbplatsnamnet sidans huvudrubrik och sektionerna får underrubriker. Länkar behöver både beskrivande länktext och en giltig adress för att visas. Författaren behöver kontrollera formuleringar, länkarnas faktiska mål och språkväxlingar i eget innehåll. Editorn har inget separat språkfält för publicerat innehåll.

### Azure och GitHub Actions

Azure App Service använder `ConnectionStrings:DefaultConnection` och `Jwt:Secret` från sin miljökonfiguration. Azure Static Web Apps får API-adressen via `VITE_API_URL` i frontendens workflow. Backendens workflow kan driftsätta vid push till `main` och vid manuell start. Frontendens workflow hanterar pushar till `main` och pull requests mot `main`. Lokal uppstart kräver inga Azure-resurser eller GitHub Actions.
