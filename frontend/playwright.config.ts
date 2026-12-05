import { defineConfig, devices } from "@playwright/test";

const apiUrl = "http://127.0.0.1:5211";
const frontendUrl = "http://127.0.0.1:5274";

if (!process.env.ConnectionStrings__TestingConnection) {
  throw new Error("Run scripts/test.ps1 -Suite e2e to start the isolated test environment.");
}

export default defineConfig({
  testDir: "./e2e",
  forbidOnly: Boolean(process.env.CI),
  reporter: [["list"], ["html", { open: "never" }]],
  use: {
    baseURL: frontendUrl,
    ...devices["Desktop Chrome"],
    contextOptions: { reducedMotion: "reduce" },
    trace: "retain-on-failure",
  },
  webServer: [
    {
      command: "dotnet run --project ../backend/src/Landify.Api -c Release --no-build --no-launch-profile -- --environment Testing --urls " + apiUrl,
      url: apiUrl + "/api/health",
      timeout: 90_000,
      reuseExistingServer: false,
    },
    {
      command: "npm run build -- --outDir dist-e2e && npm run preview -- --outDir dist-e2e --host 127.0.0.1 --port 5274 --strictPort",
      env: { VITE_API_URL: apiUrl + "/api" },
      url: frontendUrl,
      timeout: 90_000,
      reuseExistingServer: false,
    },
  ],
});
