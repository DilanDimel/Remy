import { useCallback, useEffect, useState } from "react";
import { edgesFill, logoSrc, SHARP_RATIO } from "@shared/logos";
import { orgInitials } from "../lib/jobs";

// Logos that bring their own coloured background (a square app-style icon) fill the whole tile instead of sitting
// inside it as a box in a box (Dilan, Dec 3). The card reads the logo's edges from Remy's own copy of the image
// (/api/logo/img, /api/logo?raw=1) because the logo hosts don't allow pages to read pixels. Owner view only for now.
const fills = new Map<string, Promise<boolean>>();
function ownCopy(src: string): string {
  return src.includes("/api/logo/img?") ? src : src.includes("/api/logo?") ? src + "&raw=1" : `/api/logo/img?src=${encodeURIComponent(src)}`;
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

/** A company's tile on opening cards: its logo for everyone (like the app), its initials until the logo loads, and
 *  whenever there's none or it's too small to look sharp (Dilan, Dec 4): the image must have at least SHARP_RATIO
 *  pixels per CSS pixel it's drawn at (66% of the tile, or the whole tile when it fills). `url` is the posting link,
 *  used when the company isn't one Remy already knows. */
export function OrgLogo({ company, url, className = "job-mono", text }: { company: string; url?: string; className?: string; text?: string }) {
  const { src } = logoSrc(company, url);
  const [dims, setDims] = useState<[number, number] | null>(null); // the loaded image's [longer, shorter] side; [0, 0] = none
  const [fill, setFill] = useState(false);
  const [tile, setTile] = useState(36);
  // Measure the tile once when it mounts. An inline ref re-ran on every render, and where the tile's width follows its
  // content (initials vs. a 66% image) each measure flipped `show` and the width back: React error #185 on Tailor (Dec 8).
  const measure = useCallback((el: HTMLSpanElement | null) => { if (el && el.clientWidth) setTile(el.clientWidth); }, []);
  // Contained, the longer side spans 66% of the tile; filling, the shorter side covers all of it.
  const show = !!src && !!dims && dims[0] >= tile * 0.66 * SHARP_RATIO;
  const canFill = show && dims![1] >= tile * SHARP_RATIO;
  useEffect(() => {
    setFill(false);
    if (!canFill || !document.documentElement.classList.contains("redesign-2")) return;
    let live = true;
    fillsTile(src).then((f) => live && setFill(f));
    return () => { live = false; };
  }, [canFill, src]);
  return (
    <span ref={measure}
      className={className + (show ? " org-logo" + (fill ? " org-logo-fill" : "") : "")} aria-hidden="true">
      {!show && (text ?? orgInitials(company || "?"))}
      {src && (!dims || show) && <img src={src} alt="" hidden={!show} decoding="async" referrerPolicy="no-referrer"
        onLoad={(e) => { const { naturalWidth: w, naturalHeight: h } = e.currentTarget; setDims([Math.max(w, h), Math.min(w, h)]); }} onError={() => setDims([0, 0])} />}
    </span>
  );
}
