# Link preview image (Dec 1)

`client/public/og.png` is the 1200x630 share image every remyai.org link shows (LinkedIn, iMessage, Slack). It now matches the current landing page: paper background with the faint grid and orange glow, "Find the jobs you can actually get.", the Scholar fox medal from the hero, and "remyai.org · Free during beta". `og:title` and `<title>` now use the same headline (the old "Don't hunt for a job alone" tagline is gone from the site). Cache key `?v=find` so LinkedIn refetches; bump it whenever og.png changes.

Made by rendering an HTML page in Playwright with the hero fox SVG copied from the live page; the script and HTML are in the project files folder `og-image-nov30/`.
