import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

test("Flower project manifest names this project", async () => {
  const manifest = JSON.parse(await readFile(new URL("../.flower/project.json", import.meta.url), "utf8"));
  assert.match(manifest.project.id, /^[a-z][a-z0-9-]*$/);
  assert.equal(manifest.mode, "project");
});

test("starter includes authenticated CRUD, RLS, and visual accessibility verification", async () => {
  const files = [
    "../app/dashboard/actions.ts", "../app/dashboard/page.tsx", "../app/auth/callback/route.ts",
    "../src/lib/supabase/server.ts", "../src/lib/supabase/proxy.ts", "../proxy.ts",
    "../database/migrations/202612190001_create_dashboard_items.sql", "./e2e/visual-review.spec.ts"
  ];
  for (const file of files) assert.ok((await readFile(new URL(file, import.meta.url), "utf8")).length > 20, `${file} should be present`);
  const migration = await readFile(new URL("../database/migrations/202612190001_create_dashboard_items.sql", import.meta.url), "utf8");
  assert.match(migration, /enable row level security/i);
  assert.match(migration, /auth\.uid\(\)/i);
  const dashboard = await readFile(new URL("../app/dashboard/page.tsx", import.meta.url), "utf8");
  assert.match(dashboard, /auth\.getClaims\(\)/);
  assert.match(dashboard, /isSupabaseConfigured\(\)/);
  assert.match(dashboard, /login\?error=configuration/);
  const login = await readFile(new URL("../app/login/page.tsx", import.meta.url), "utf8");
  assert.match(login, /Sign-in is paused until Supabase is configured/);
  assert.match(login, /disabled=\{!configured\}/);
  const actions = await readFile(new URL("../app/dashboard/actions.ts", import.meta.url), "utf8");
  assert.match(actions, /isSupabaseConfigured\(\)/);
  assert.match(actions, /insert\(\{ user_id: user\.id, title, detail \}\)/);
  const proxy = await readFile(new URL("../src/lib/supabase/proxy.ts", import.meta.url), "utf8");
  assert.match(proxy, /auth\.getClaims\(\)/);
});

test("browser verification is isolated from existing servers and configured Supabase projects", async () => {
  const config = await readFile(new URL("../playwright.config.ts", import.meta.url), "utf8");
  assert.match(config, /url: "http:\/\/127\.0\.0\.1:3100"/);
  assert.match(config, /reuseExistingServer: false/);
  assert.match(config, /NEXT_PUBLIC_SUPABASE_URL: ""/);
  assert.match(config, /NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: ""/);
  const browserTests = await readFile(new URL("./e2e/visual-review.spec.ts", import.meta.url), "utf8");
  assert.match(browserTests, /page\.route\("\*\*\/\*"/);
  assert.match(browserTests, /route\.abort\("blockedbyclient"\)/);
});
