import { test } from "node:test";
import assert from "node:assert/strict";
import { baseDomain, boardPage, keptLogoImage, domainFits, govGuesses, logoOnBoard, logoPage, nameWords, pageNames, siteFromBoard } from "./logo";
import { logoSrc } from "@shared/logos";

test("nameWords drops legal and filler words, keeps accents readable", () => {
  assert.deepEqual(nameWords("Cain Watters & Associates, LLC"), ["cain", "watters"]);
  assert.deepEqual(nameWords("EōS Fitness"), ["eos", "fitness"]);
});

test("domainFits only accepts a domain named like the company", () => {
  assert.equal(domainFits("opensesame.com", "OpenSesame"), true);
  assert.equal(domainFits("cainwatters.com", "Cain Watters & Associates, LLC"), true);
  assert.equal(domainFits("prolific.com", "Prolific Academic Ltd"), true);
  assert.equal(domainFits("intellimize.co", "OpenSesame"), false);
  assert.equal(domainFits("ey.com", "Disney"), false);
});

test("board pages only for applicant systems whose board lists the employer's links", () => {
  assert.equal(boardPage("https://boards.greenhouse.io/opensesame/jobs/1"), "https://job-boards.greenhouse.io/opensesame");
  assert.equal(boardPage("https://jobs.lever.co/ibotta/abc"), "https://jobs.lever.co/ibotta");
  assert.equal(boardPage("https://evil.example.com/x"), "");
  assert.equal(baseDomain("security.opensesame.com"), "opensesame.com");
  assert.equal(baseDomain("careers.acme.co.uk"), "acme.co.uk");
});

test("the employer's site from its board page, and the name check on a guessed site", () => {
  const html = `<a href="https://log.intellimize.co/x">t</a><a href="https://www.linkedin.com/company/opensesame">in</a><a href="https://security.opensesame.com/">s</a>`;
  assert.equal(siteFromBoard(html, "OpenSesame"), "opensesame.com");
  assert.equal(pageNames("<title>Cain Watters &amp; Associates | Dallas</title>", "Cain Watters & Associates, LLC"), true);
  assert.equal(pageNames("<title>Domain for sale</title>", "Dominium"), false);
});

test("logoSrc asks the server only when no domain is known", () => {
  // Through Remy's own copy, never straight from Google (biggest icon the site has).
  assert.match(logoSrc("Deloitte LLP").src, /^\/api\/logo\/img\?src=https%3A%2F%2Fwww\.google\.com%2Fs2%2Ffavicons%3Fdomain%3Ddeloitte\.com%26sz%3D256$/);
  assert.match(logoSrc("Cisco").src, /^\/api\/logo\/img\?src=https%3A%2F%2Fthumb\.wikimedia\.org%2Fwikipedia%2Fcommons%2Fthumb%2F.+Cisco/); // site icon is 16 px
  assert.equal(logoSrc("OpenSesame", "https://boards.greenhouse.io/opensesame/jobs/1", "https://remyai.org").src, "https://remyai.org/api/logo?company=OpenSesame&url=https%3A%2F%2Fboards.greenhouse.io%2Fopensesame%2Fjobs%2F1");
  assert.equal(logoSrc("").src, "");
});

test("job boards' own logo images are found for Greenhouse, Lever, Ashby, Workable and JazzHR", () => {
  assert.equal(logoOnBoard('<img src="https://s8-recruiting.cdn.greenhouse.io/external_greenhouse_job_boards/logos/400/110/500/original/Atari.png?1737">'), "https://s8-recruiting.cdn.greenhouse.io/external_greenhouse_job_boards/logos/400/110/500/original/Atari.png?1737");
  assert.equal(logoOnBoard('<img src="/img/lever-logo-refresh.svg"><img src="https://lever-client-logos.s3.us-west-2.amazonaws.com/abc.png">'), "https://lever-client-logos.s3.us-west-2.amazonaws.com/abc.png");
  assert.equal(logoOnBoard('"logoWordmarkImageUrl":"https://app.ashbyhq.com/api/images/w.png","logoSquareImageUrl":"https://app.ashbyhq.com/api/images/s.png"'), "https://app.ashbyhq.com/api/images/s.png");
  assert.equal(logoOnBoard('<link rel="icon" href="https://d2y4rc9q318ytb.cloudfront.net/accounts/a947-6a/192x192/1.png" />'), "https://d2y4rc9q318ytb.cloudfront.net/accounts/a947-6a/192x192/1.png");
  assert.equal(logoOnBoard('<img src="//s3.amazonaws.com/resumator/customer_1/logos/mec.png"><img src="/img/v1.1/logos/jazzhr-logo.png">'), "https://s3.amazonaws.com/resumator/customer_1/logos/mec.png");
  assert.equal(logoPage("https://apply.workable.com/j/2D1B9D4A3C"), "https://apply.workable.com/j/2D1B9D4A3C");
  assert.equal(logoPage("https://htx.bamboohr.com/careers/156"), "https://htx.bamboohr.com/careers/company-info");
  assert.equal(logoPage("https://www.usajobs.gov/job/1"), "");
});

test("federal agencies get their initials' .gov site; Careers is dropped from a name", () => {
  assert.deepEqual(govGuesses("Securities and Exchange Commission"), ["sec.gov"]);
  assert.deepEqual(govGuesses("Department of Veterans Affairs"), ["va.gov", "dva.gov"]);
  assert.deepEqual(nameWords("Baylor Careers"), ["baylor"]);
  assert.deepEqual(nameWords("Jobs for Humanity"), ["jobs", "for", "humanity"]);
});

test("a site named only like the company's first word isn't taken for it", () => {
  assert.equal(pageNames("<title>Advanced | Home</title>", "Advanced Agrilytics", "advanced"), false);
  assert.equal(pageNames("<title>Boise Cascade Company</title>", "Boise Cascade", "boise"), true);
});

test("logo image proxy only fetches Remy's own logo hosts", async () => {
  const { logoHostAllowed } = await import("./logo");
  assert.equal(logoHostAllowed("https://www.google.com/s2/favicons?domain=amplify.com&sz=64"), true);
  assert.equal(logoHostAllowed("https://t3.gstatic.com/faviconV2?url=http://amplify.com"), true);
  assert.equal(logoHostAllowed("https://recruiting.cdn.greenhouse.io/external_greenhouse_job_boards/logos/x.png"), true);
  assert.equal(logoHostAllowed("https://thumb.wikimedia.org/wikipedia/commons/thumb/0/08/Cisco_logo_blue_2016.svg/330px-Cisco_logo_blue_2016.svg.png"), true);
  assert.equal(logoHostAllowed("https://thumb.wikimedia.org/w/index.php"), false);
  assert.equal(logoHostAllowed("http://www.google.com/s2/favicons"), false);
  assert.equal(logoHostAllowed("https://169.254.169.254/latest"), false);
  assert.equal(logoHostAllowed("https://www.google.com:8443/x"), false);
  assert.equal(logoHostAllowed("https://evil.com/?www.google.com"), false);
  assert.equal(logoHostAllowed("https://www.google.com.evil.com/x"), false);
  // Shared hosts only on their logo paths (every pattern logoOnBoard returns).
  assert.equal(logoHostAllowed("https://d2fltix0v2e0sb.cloudfront.net/accounts/1a2b-3c4d/192x192/logo.png"), true);
  assert.equal(logoHostAllowed("https://s3.amazonaws.com/resumator/customer_20180101/logos/acme.png"), true);
  assert.equal(logoHostAllowed("https://lever-client-logos.s3.us-west-2.amazonaws.com/abc-123.png"), true);
  assert.equal(logoHostAllowed("https://app.ashbyhq.com/api/images/org-theme-logo/abc.png"), true);
  assert.equal(logoHostAllowed("https://d2fltix0v2e0sb.cloudfront.net/anything.png"), false);
  assert.equal(logoHostAllowed("https://s3.amazonaws.com/someone-elses-bucket/pic.png"), false);
  assert.equal(logoHostAllowed("https://www.google.com/search?q=x"), false);
  assert.equal(logoHostAllowed("https://app.ashbyhq.com/other"), false);
  assert.equal(logoHostAllowed("https://user:pw@www.google.com/s2/favicons"), false);
  // Every logo logoOnBoard can find still passes.
  const { logoOnBoard } = await import("./logo");
  for (const html of [
    `<img src="https://s101-recruiting.cdn.greenhouse.io/external_greenhouse_job_boards/logos/400/1/large/x.png">`,
    `<img src="https://lever-client-logos.s3.us-west-2.amazonaws.com/a.png">`,
    `{"logoSquareImageUrl":"https://app.ashbyhq.com/api/images/org-theme-logo/a/b.png"}`,
    `<img src="https://d2fltix0v2e0sb.cloudfront.net/accounts/0f1e-2d3c/192x192/x.png">`,
    `<img src="//s3.amazonaws.com/resumator/customer_2018/logos/x.png">`,
  ]) assert.equal(logoHostAllowed(logoOnBoard(html)), true, html);
});

test("edgesFill: a solid coloured square fills the tile, a white or see-through one doesn't", async () => {
  const { edgesFill } = await import("@shared/logos");
  const n = 32, img = (r: number, g: number, b: number, a: number) => { const p = new Uint8ClampedArray(n * n * 4); for (let i = 0; i < p.length; i += 4) p.set([r, g, b, a], i); return p; };
  assert.equal(edgesFill(img(232, 89, 12, 255), n), true);
  assert.equal(edgesFill(img(255, 255, 255, 255), n), false);
  assert.equal(edgesFill(img(232, 89, 12, 0), n), false);
});

test("company-site reads can't reach internal addresses (fetchPublic checks every address)", async () => {
  const { fetchPublic } = await import("../resume/parse");
  for (const u of ["http://169.254.169.254/latest/meta-data/", "http://127.0.0.1:8080/", "http://localhost/", "http://[::1]/", "http://10.0.0.5/"])
    await assert.rejects(fetchPublic(u), /can't be reached/, u);
});

test("logo bytes are fetched once and kept; links outside the logo hosts are never fetched", async () => {
  let calls = 0;
  const fake = async () => { calls++; return { type: "image/png", body: Buffer.alloc(500, 1) }; };
  const src = "https://www.google.com/s2/favicons?domain=kept-test.com&sz=256";
  assert.equal((await keptLogoImage(src, fake))?.body.length, 500);
  assert.equal((await keptLogoImage(src, fake))?.body.length, 500);
  assert.equal(calls, 1);
  assert.equal(await keptLogoImage("https://evil.example.com/x.png", fake), null);
  assert.equal(calls, 1);
});
