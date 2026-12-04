# Sharp company logos (Dec 4, 2026)

Dilan: an employer logo on Home's Openings card was blurry; "low quality pictures should never exist".

- Cause: the favicon service was asked for 64 px and many sites only have a 16 to 48 px icon (BNSF 16 px), which OrgLogo stretched, worst when an owner-view logo fills the whole tile.
- shared/logos.ts: `faviconUrl` asks for sz=256 (the biggest icon the site has); `SHARP` lists 11 known employers whose site icon is tiny but whose square logo is on Wikimedia Commons (Home Depot, HP, Cisco, Salesforce, Fiserv, Marriott, Colliers, Protiviti, DART, WFAA, NY Fed), served through Remy's own `/api/logo/img` copy (host allowed in server/jobs/logo.ts).
- OrgLogo: shows a logo only when it has at least 2 image pixels per CSS pixel drawn (66% of the tile, longer side), and fills the tile only when the shorter side is at least 2x the tile; otherwise the existing initials. `.org-logo-sm` (16 px images) removed.
- Measured: of 211 known employer domains, 126 have a 64 px+ icon at sz=256; homepage link tags and apple-touch-icon added only 5 more (many sites block bots), so no runtime page fetching was added. Wide Commons wordmarks (Accenture, CVS) skipped: unreadable in a square tile.
- Checked locally: Home, Jobs, Details, Tracker at 1440 and 390 px, owner and student view, 0 logos under 2x. Website only (native/ is Demetre's; the app uses the same shared/logos.ts URLs, so it gets the bigger favicon too, but not the size check).
