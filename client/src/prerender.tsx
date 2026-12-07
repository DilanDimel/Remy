// Built at deploy time (script/prerender.ts), never shipped to browsers: the public pages as plain HTML, so AI crawlers
// (GPTBot, ClaudeBot, PerplexityBot) that don't run JavaScript read the real page instead of an empty <div id="root">.
import { renderToString } from "react-dom/server";
import { Ctx } from "./lib/store";
import Landing2 from "./pages/Landing2";
import { About, Policies } from "./pages/Info";
import { GUIDES, GuidePage } from "./pages/Guides";
import { scholarMarkup } from "./components/scholar";

/** What a signed-out visitor sees with open access on (the only mode the server sends these for). */
const config: any = { beta: { on: false, open: true, formUrl: "" }, features: {} };
const noop = async () => {};
const store: any = { config, me: null, ws: null, loading: false, bootError: "", setWs() {}, setSession() {}, save: noop, refresh: noop, toast() {}, run: noop, theme: "system", setTheme: noop, betaBlocked: null, clearBeta() {} };

export const PRERENDERED: Record<string, () => JSX.Element> = { "/": Landing2, "/about": About, "/policies": Policies,
  ...Object.fromEntries(Object.keys(GUIDES).map((p) => [p, () => <GuidePage path={p} />])) };

export const render = (path: string) => {
  const Page = PRERENDERED[path];
  // Remy's drawing goes in from a layout effect, which never runs here: fill in the suit visitors see.
  return renderToString(<Ctx.Provider value={store}><Page /></Ctx.Provider>)
    .replace(/(<svg[^>]*class="fox scholar([^"]*)"[^>]*>)<\/svg>/g, (_m, open: string, cls: string) => open + scholarMarkup("suit", [], / head\b/.test(cls)) + "</svg>");
};
