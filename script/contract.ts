// Frontend ↔ backend contract check. Static: no server needed.
// Every api()/download() call in client/src must hit a route registered in
// server/routes.ts with the same method, and every save("section") must be a
// section PUT /api/ws/:section accepts. Field shapes are covered by `npm run check`
// (client and server share shared/types.ts).
import fs from "node:fs";
import path from "node:path";

const root = path.resolve(import.meta.dirname, "..");
const routesSrc = fs.readFileSync(path.join(root, "server/routes.ts"), "utf8");

type Route = { method: string; path: string; re: RegExp };
const routes: Route[] = [...routesSrc.matchAll(/app\.(get|post|put|patch|delete)\(\s*"([^"]+)"/g)].map((m) => ({
  method: m[1].toUpperCase(),
  path: m[2],
  re: new RegExp("^" + m[2].replace(/\./g, "\\.").replace(/:[A-Za-z]+/g, "[^/]+") + "$"),
}));
const sectionsMatch = routesSrc.match(/const SECTIONS = \[([^\]]+)\]/);
if (!routes.length || !sectionsMatch) {
  console.error("contract: could not read routes or SECTIONS from server/routes.ts — update script/contract.ts");
  process.exit(1);
}
const sections = [...sectionsMatch[1].matchAll(/"([^"]+)"/g)].map((m) => m[1]);

function walk(dir: string): string[] {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
    const p = path.join(dir, e.name);
    return e.isDirectory() ? walk(p) : /\.tsx?$/.test(e.name) ? [p] : [];
  });
}

type Call = { file: string; line: number; method: string; url: string };
const calls: Call[] = [];
const saves: { file: string; line: number; section: string }[] = [];
const unparsed: { file: string; line: number; text: string }[] = [];

for (const file of walk(path.join(root, "client/src"))) {
  const rel = path.relative(root, file);
  fs.readFileSync(file, "utf8").split("\n").forEach((text, i) => {
    const line = i + 1;
    let found = false;
    for (const m of text.matchAll(/\bapi(?:<[^()]*?>)?\(\s*"([A-Z]+)",\s*(["`])(\/api[^"`]*)\2/g)) {
      calls.push({ file: rel, line, method: m[1], url: m[3] });
      found = true;
    }
    // download(url, name, body) posts the body.
    for (const m of text.matchAll(/\bdownload\(\s*(["`])(\/api[^"`]*)\1(\s*,\s*[^,()]+,\s*[^\s)])?/g)) {
      calls.push({ file: rel, line, method: m[3] ? "POST" : "GET", url: m[2] });
      found = true;
    }
    for (const m of text.matchAll(/\bsave\(\s*"([A-Za-z]+)"/g)) saves.push({ file: rel, line, section: m[1] });
    // A call whose URL isn't a literal can't be checked; flag it so it gets a look.
    if (!found && /\b(api(?:<[^()]*?>)?|download)\(/.test(text) && !/export async function (api|download)/.test(text) && !/\/api\/ws\/\$\{section\}/.test(text))
      unparsed.push({ file: rel, line, text: text.trim().slice(0, 120) });
  });
}

// An effect must return nothing or a cleanup function. `useEffect(() => expr, …)`
// returns expr's value, and newer browsers return Promises from methods like
// scrollIntoView(); React then calls that Promise as a cleanup and the screen blanks.
const effectErrors: string[] = [];
for (const file of walk(path.join(root, "client/src"))) {
  const rel = path.relative(root, file);
  fs.readFileSync(file, "utf8").split("\n").forEach((text, i) => {
    if (/useEffect\(\s*\(\)\s*=>\s*(?![{(\s]|$)/.test(text) && !/useEffect\(\s*\(\)\s*=>\s*\(\)\s*=>/.test(text))
      effectErrors.push(`${rel}:${i + 1}  useEffect(() => expression) — wrap the body in { } so the effect returns nothing`);
  });
}

const normalize = (url: string) => url.split("?")[0].replace(/\$\{[^}]+\}/g, "x");
const errors: string[] = [];
const used = new Set<Route>();
for (const c of calls) {
  const p = normalize(c.url);
  const hit = routes.find((r) => r.method === c.method && r.re.test(p));
  if (hit) used.add(hit);
  else {
    const other = routes.filter((r) => r.re.test(p)).map((r) => r.method);
    errors.push(`${c.file}:${c.line}  ${c.method} ${c.url}  →  ${other.length ? `route exists only as ${other.join("/")}` : "no such route on the server"}`);
  }
}
for (const s of saves)
  if (!sections.includes(s.section)) errors.push(`${s.file}:${s.line}  save("${s.section}")  →  PUT /api/ws/${s.section} is rejected; allowed sections: ${sections.join(", ")}`);
if (saves.length) used.add(routes.find((r) => r.path === "/api/ws/:section")!);

console.log(`contract: ${calls.length} API calls and ${saves.length} section saves in client/src, ${routes.length} server routes`);
for (const u of unparsed) console.log(`  note: non-literal URL, not checked — ${u.file}:${u.line}  ${u.text}`);
const unusedRoutes = routes.filter((r) => !used.has(r));
if (unusedRoutes.length) console.log(`  info: server routes the client never calls: ${unusedRoutes.map((r) => `${r.method} ${r.path}`).join(", ")}`);
errors.push(...effectErrors);

// One colour set (design council, Nov 21, 2026): a raw colour (#abc / #aabbcc) outside a token definition
// (--name: #...) in index.css, or in a page's code, must already be on script/color-allowlist.json. New colours
// go in as tokens in index.css :root, so the palette can't drift back to 100+ one-offs.
{
  const allow = new Set<string>(JSON.parse(fs.readFileSync(path.join(root, "script/color-allowlist.json"), "utf8")).colors);
  // Comments are blanked (newlines kept, so line numbers stay right) so "/* note */ --x: #fff" still reads as a definition.
  const cssSrc = fs.readFileSync(path.join(root, "client/src/index.css"), "utf8").replace(/\/\*[\s\S]*?\*\//g, (c) => c.replace(/[^\n]/g, " "));
  // A merge left conflict markers in index.css on Dec 3 (tsc doesn't read CSS, so nothing caught it).
  for (const f of ["client/src/index.css", "client/src/components/office.css"]) {
    const p = path.join(root, f);
    if (fs.existsSync(p)) fs.readFileSync(p, "utf8").split("\n").forEach((t, i) => { if (/^(<{7}|={7}|>{7})( |$)/.test(t)) errors.push(`${f}:${i + 1}  merge conflict marker left in the file`); });
  }
  const found: { where: string; color: string }[] = [];
  let line = 1;
  for (const piece of cssSrc.split(/([;{}])/)) {
    if (!/^\s*--[\w-]+\s*:/.test(piece)) for (const m of piece.matchAll(/#[0-9a-fA-F]{3,8}\b/g)) found.push({ where: `client/src/index.css:${line + (piece.slice(0, m.index).match(/\n/g)?.length || 0)}`, color: m[0].toLowerCase() });
    line += piece.match(/\n/g)?.length || 0;
  }
  for (const f of walk(path.join(root, "client/src")).filter((f) => f.endsWith(".tsx") && !f.includes("/components/ui/"))) {
    fs.readFileSync(f, "utf8").split("\n").forEach((text, i) => {
      for (const m of text.matchAll(/(?<=["'`])#[0-9a-fA-F]{3,8}\b/g)) found.push({ where: `${path.relative(root, f)}:${i + 1}`, color: m[0].toLowerCase() });
    });
  }
  for (const f of found) if (!allow.has(f.color)) errors.push(`${f.where}  new raw colour ${f.color}: use a token from client/src/index.css :root (e.g. var(--stage), var(--fox)) instead`);
}
// NO CUT-OFF REMY (Dilan, Dec 4, asked many times): <Remy> is only ever his head; no full body either (Dilan:
// "I don't like his full body at all"). The "bust" shape (chest-up) only where a scene adds his legs and arms (office, places) or where Dilan kept it
// (the round chat button, the homepage hero portrait in its circle + Welcome medals: Dilan, Dec 4 "he was in a portrait, it didn't look weird"). Nothing else may draw the bust: not a new shape="bust", not the bust
// markup (scholarMarkup), not the old chest-up image (remy-scholar.svg).
{
  const BUST_OK: Record<string, number> = { "client/src/components/PathBoard.tsx": 1, "client/src/components/Places.tsx": 1, "client/src/App.tsx": 2, "client/src/components/OutfitPicker.tsx": 1, "client/src/pages/Landing2.tsx": 2 };
  // ONE REMY FACE PER SCREEN (Dilan, Dec 4: "too many remy face on that screen... we should only have 1"): each file may
  // draw at most this many Remy faces (<Remy> or the fox-head favicon img). A new one fails here: first make sure the
  // screen it lands on has no other face (the chat button / chat panel face counts), then raise the number.
  const FACES_OK: Record<string, number> = {"App.tsx": 6, "components/Beta2Welcome.tsx": 1, "components/Celebrate.tsx": 3, "components/DailyPath.tsx": 1, "components/ErrorBoundary.tsx": 1, "components/Insider.tsx": 1, "components/InterviewCoach.tsx": 2, "components/LanguageChoice.tsx": 1, "components/MockInterview.tsx": 6, "components/OutfitPicker.tsx": 1, "components/PathBoard.tsx": 3, "components/PinMoment.tsx": 1, "components/Places.tsx": 1, "components/RemyAskInline.tsx": 1, "components/RemyOffer.tsx": 2, "components/ResumeBuilder.tsx": 1, "components/ResumeMarkup.tsx": 1, "components/ResumeReview.tsx": 1, "components/Tour.tsx": 1, "components/WhatsNew.tsx": 1, "components/common.tsx": 1, "pages/Admin.tsx": 1, "pages/Alumni.tsx": 1, "pages/Home.tsx": 1, "pages/Info.tsx": 1, "pages/Landing2.tsx": 2, "pages/Onboarding.tsx": 7, "pages/Opportunities.tsx": 1, "pages/Path.tsx": 2, "pages/Progress.tsx": 2, "pages/Welcome.tsx": 1};
  const MARKUP_OK = new Set(["client/src/components/common.tsx", "client/src/components/scholar.ts", "client/src/prerender.tsx"]); // prerender: fills in what <Remy> draws after load
  for (const f of [...walk(path.join(root, "client/src")), ...walk(path.join(root, "server"))]) {
    const rel = path.relative(root, f), src = fs.readFileSync(f, "utf8");
    const busts = src.match(/shape="bust"/g)?.length || 0;
    if (busts > (BUST_OK[rel] || 0)) errors.push(`${rel}  ${busts} × <Remy shape="bust"> (allowed ${BUST_OK[rel] || 0}): no cut-off Remy. Use the default head`);
    if (!MARKUP_OK.has(rel) && /\bscholarMarkup\(/.test(src)) errors.push(`${rel}  draws Remy's bust markup directly: use <Remy> (head)`);
    // A hook after && / || / ? runs only sometimes, which breaks React's hook order (Home CoverGlance, Dec 5).
    src.split("\n").forEach((t, i) => { if (/(?:&&|\|\||\?)\s*use[A-Z]\w*\(/.test(t) && !/^\s*(?:\/\/|\*)/.test(t)) errors.push(`${rel}:${i + 1}  hook called conditionally (after &&, || or ?): call it on its own line every render`); });
    if (/shape="full"/.test(src)) errors.push(`${rel}  full-body Remy: Dilan wants his head only. Use <Remy> (head)`);
    if (rel.startsWith("client/src/") && rel.endsWith(".tsx")) {
      const faces = (src.match(/<Remy\b/g)?.length || 0) + (src.match(/src="\/favicon\.svg"/g)?.length || 0), ok = FACES_OK[rel.slice(11)] || 0;
      if (faces > ok) errors.push(`${rel}  ${faces} Remy faces (allowed ${ok}): one Remy face per screen. Check the screen has no other face, then raise FACES_OK`);
    }
    if (/remy-scholar\.svg/.test(src)) errors.push(`${rel}  uses remy-scholar.svg, the chest-up Remy: use <Remy> (head)`);
  }
}
// One design (Dec 5): every tab's header is <PageHead> and Remy's suggestion is <RemyNext> (components/common.tsx). The
// pages listed still write their own header markup until they move over; a new page copying it fails here.
{
  const HEAD_LEGACY = new Set(["Calendar", "Home", "Opportunities", "Path", "Resume", "Rewards"].map((p) => `client/src/pages/${p}.tsx`));
  for (const f of walk(path.join(root, "client/src"))) {
    const rel = path.relative(root, f), src = fs.readFileSync(f, "utf8");
    if (rel === "client/src/components/common.tsx" || !rel.endsWith(".tsx")) continue;
    if (/className="page-head\b/.test(src) && !HEAD_LEGACY.has(rel)) errors.push(`${rel}  writes its own page header: use <PageHead> from components/common.tsx`);
    if (/>\s*Remy's next step\s*</.test(src)) errors.push(`${rel}  builds its own "Remy's next step" box: use <RemyNext> from components/common.tsx`);
  }
}
// One scale (design research fix 5, Dec 4): owner-look rules (selectors starting html[data-look]) use the type,
// corner and shadow scale, so the 30+ one-off sizes can't come back. Values go through the --t-*, --r-*, --sh-* tokens.
{
  const css = fs.readFileSync(path.join(root, "client/src/index.css"), "utf8").replace(/\/\*[\s\S]*?\*\//g, (c) => c.replace(/[^\n]/g, " "));
  const okFont = /^(var\(--(t|text)-[\w-]+\)|inherit|1em|12px|13px|15px|17px|21px|28px|40px)$/;
  const okRadius = /^(0|inherit|50%|999px|var\(--r-\d+\)|8px|12px|16px)$/;
  const okShadow = /^(none|var\(--sh-[12]\)|var\(--shadow\)|inset 0 0 0 1px .+|0 0 0 1px .+)$/;
  for (const m of css.matchAll(/([^{}]+)\{([^{}]*)\}/g)) {
    if (!/(^|,)\s*html[.\w-]*\[data-look/.test(m[1].trim())) continue;
    const at = `client/src/index.css:${css.slice(0, m.index).split("\n").length + (m[1].match(/^\s*\n/g)?.length || 0)}`;
    for (const [, prop, val] of m[2].matchAll(/(?:^|;)\s*(font-size|border-radius|box-shadow)\s*:\s*([^;!]+)/g)) {
      const v = val.trim(), ok = prop === "font-size" ? okFont : prop === "border-radius" ? okRadius : okShadow;
      if (!ok.test(v)) errors.push(`${at}  ${prop}: ${v} is off the owner scale (type 12/13/15/17/21/28/40, corners 8/12/16, shadows --sh-1/--sh-2)`);
    }
  }
}
if (errors.length) {
  console.error(`\ncontract FAILED (${errors.length}):`);
  for (const e of errors) console.error("  " + e);
  process.exit(1);
}
console.log("contract OK");
