import { defineConfig, devices } from "@playwright/test";

// Parcours navigateur sur l'instance locale (Supabase local + build de production Next).
// Émulation mobile uniquement : ne remplace pas le test sur iPhone et Android réels.
export default defineConfig({
  testDir: "tests/e2e",
  timeout: 90_000,
  workers: 1,
  reporter: [["list"]],
  use: { baseURL: "http://localhost:3000", channel: "chrome", trace: "retain-on-failure" },
  projects: [{ name: "chrome", use: { ...devices["Desktop Chrome"], channel: "chrome" } }],
  webServer: { command: "npm run start", url: "http://localhost:3000", reuseExistingServer: true, timeout: 60_000 },
});
