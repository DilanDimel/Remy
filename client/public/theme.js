// Before the app loads: set light or dark so the page never flashes white (a file, because the CSP blocks inline scripts).
try { var t = localStorage.getItem("remy.theme"); document.documentElement.dataset.theme = t === "dark" || t === "light" ? t : (matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light"); } catch (e) {}
// A page opened before a deploy can ask for app files that are gone (stuck on the loading screen, Dilan, Dec 7):
// load the page again once, which brings the new version. Not more than once in 30 s, so a real outage can't loop.
addEventListener("error", function (e) {
  var t = e.target;
  if (!t || !/\/assets\//.test(t.src || t.href || "")) return;
  try { var last = +sessionStorage.getItem("remy.fresh") || 0; if (Date.now() - last < 30000) return; sessionStorage.setItem("remy.fresh", String(Date.now())); } catch (x) { return; }
  location.reload();
}, true);
