/**
 * Manual launch happy-path against a running server + DB.
 *   terminal 1: npm run dev
 *   terminal 2: npm run seed:demo && npm run happy-path
 *
 * Checks: health, legal pages, sample demos, demo verify chain, UI audit gate reminder.
 */
import { readFileSync, existsSync } from "fs";
import { join } from "path";

const BASE = (process.env.BASE_URL ?? process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000").replace(
  /\/$/,
  ""
);

let failed = 0;
const check = (name: string, ok: boolean, detail = "") => {
  console.log(`${ok ? "PASS" : "FAIL"}  ${name}${detail ? ` — ${detail}` : ""}`);
  if (!ok) failed++;
};

async function get(path: string) {
  const r = await fetch(BASE + path, { redirect: "manual" }).catch(() => null);
  return r;
}

(async () => {
  console.log(`Happy path @ ${BASE}\n`);

  const health = await get("/api/health");
  const hj = health ? ((await health.json().catch(() => ({}))) as { ok?: boolean; db?: boolean }) : {};
  check("GET /api/health", !!health && health.status === 200 && hj.ok !== false, `status=${health?.status}`);

  for (const path of ["/", "/pricing", "/legal", "/terms", "/privacy", "/sample-report", "/sample-part", "/request-access"]) {
    const r = await get(path);
    check(`page ${path}`, !!r && r.status === 200, `status=${r?.status ?? "ERR"}`);
  }

  const credPath = join(process.cwd(), "demo-credentials.json");
  check("demo-credentials.json present (npm run seed:demo)", existsSync(credPath));

  let cleanPath = "/verify/DEMO-881-2001/DEMO-0001";
  if (existsSync(credPath)) {
    try {
      const data = JSON.parse(readFileSync(credPath, "utf8")) as { urls?: Record<string, string> };
      const clean = Object.entries(data.urls ?? {}).find(([k]) => /CLEAN/i.test(k));
      if (clean) cleanPath = clean[1];
    } catch {
      /* keep default */
    }
  }

  // cleanPath is /verify/... → API is /api/verify/...
  const apiVerifyPath = cleanPath.replace(/^\/verify/, "/api/verify");
  const v = await get(apiVerifyPath);
  const raw = v ? await v.text() : "";
  let vj: { valid?: boolean; eventsCount?: number; error?: string } = {};
  try {
    vj = JSON.parse(raw) as typeof vj;
  } catch {
    vj = {};
  }
  check(
    `demo verify chain ${apiVerifyPath}`,
    !!v && v.status === 200 && vj.valid === true && (vj.eventsCount ?? 0) >= 2,
    `status=${v?.status} valid=${vj.valid} events=${vj.eventsCount ?? "?"} err=${vj.error ?? "-"}`
  );

  const broken = await get("/sample-part?tamper=1");
  check("sample broken-chain page", !!broken && broken.status === 200);

  const home = await get("/");
  const html = home ? await home.text() : "";
  check(
    "homepage scarce-hours copy",
    /scarce/i.test(html) && /(tech|QA)/i.test(html),
    "expected scarce tech/QA messaging"
  );
  const terms = await get("/terms");
  const termsHtml = terms ? await terms.text() : "";
  check("terms draft banner", /Pending counsel review/i.test(termsHtml));

  console.log(failed ? `\n${failed} check(s) FAILED` : "\nHappy path OK — walk Connect → Intake → AVL → verify in the browser.");
  process.exit(failed ? 1 : 0);
})();
