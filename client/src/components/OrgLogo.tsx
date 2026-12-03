import { useEffect, useState } from "react";
import { edgesFill, logoSrc } from "@shared/logos";
import { orgInitials } from "../lib/jobs";

// Logos that bring their own coloured background (a square app-style icon) fill the whole tile instead of sitting
// inside it as a box in a box (Dilan, Dec 3). The card reads the logo's edges from Remy's own copy of the image
// (/api/logo/img, /api/logo?raw=1) because the logo hosts don't allow pages to read pixels. Owner view only for now.
const fills = new Map<string, Promise<boolean>>();
function ownCopy(src: string): string {
  return src.includes("/api/logo?") ? src + "&raw=1" : `/api/logo/img?src=${encodeURIComponent(src)}`;
}
function fillsTile(src: string): Promise<boolean> {
  let p = fills.get(src);
  if (!p) {
    p = new Promise((done) => {
      const img = new Image();
      img.onload = () => {
        try {
          const n = 32, c = document.createElement("canvas"); c.width = c.height = n;
          const g = c.getContext("2d", { willReadFrequently: true }); if (!g) return done(false);
          g.drawImage(img, 0, 0, n, n);
          done(edgesFill(g.getImageData(0, 0, n, n).data, n));
        } catch { done(false); }
      };
      img.onerror = () => done(false);
      img.src = ownCopy(src);
    });
    fills.set(src, p);
  }
  return p;
}

/** A company's tile on opening cards: its logo for everyone (like the app), its initials until the logo loads,
 *  and whenever there's none. `url` is the posting link, used when the company isn't one Remy already knows. */
export function OrgLogo({ company, url, className = "job-mono", text }: { company: string; url?: string; className?: string; text?: string }) {
  const { src, sure } = logoSrc(company, url);
  const [size, setSize] = useState(0); // the loaded image's width; -1 = no logo
  const [fill, setFill] = useState(false);
  const show = !!src && size > 0;
  useEffect(() => {
    setFill(false);
    if (!show || !document.documentElement.classList.contains("redesign-2")) return;
    let live = true;
    fillsTile(src).then((f) => live && setFill(f));
    return () => { live = false; };
  }, [show, src]);
  return (
    <span className={className + (show ? " org-logo" + (fill ? " org-logo-fill" : size < 32 ? " org-logo-sm" : "") : "")} aria-hidden="true">
      {!show && (text ?? orgInitials(company || "?"))}
      {src && size >= 0 && <img src={src} alt="" hidden={!show} decoding="async" referrerPolicy="no-referrer"
        onLoad={(e) => { const w = e.currentTarget.naturalWidth; setSize(w > 16 || (sure && w) ? w : -1); }} onError={() => setSize(-1)} />}
    </span>
  );
}
