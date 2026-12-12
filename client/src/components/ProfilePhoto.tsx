import { useRef, useState, type KeyboardEvent } from "react";
import { Camera, Trash2, ZoomIn, ZoomOut } from "lucide-react";
import type { Workspace } from "@shared/types";
import { api, useStore } from "../lib/store";
import { Modal, Spinner } from "./common";

/** The student's photo (theirs, else Google's), or their initials. */
export function Avatar({ initials }: { initials: string }) {
  const { ws, me } = useStore();
  const src = ws?.photoAt ? `/api/profile/photo?v=${encodeURIComponent(ws.photoAt)}` : me?.picture;
  return <div className="avatar">{src ? <img src={src} alt="" referrerPolicy="no-referrer" /> : initials}</div>;
}

const OUT = 512; // saved size: sharp on 2x screens up to the 128 px circles, still ~40 KB as JPEG
const STAGE = 280;

/** Draws the chosen square of the photo at OUT px as a JPEG (EXIF, like location, is dropped). */
function cropJpeg(img: ImageBitmap, sx: number, sy: number, side: number): Promise<Blob> {
  const c = document.createElement("canvas");
  c.width = c.height = OUT;
  const g = c.getContext("2d")!;
  g.imageSmoothingQuality = "high";
  g.drawImage(img, sx, sy, side, side, 0, 0, OUT, OUT);
  return new Promise((ok, no) => c.toBlob((b) => (b ? ok(b) : no(new Error("Couldn't read that photo."))), "image/jpeg", 0.88));
}

/** Drag to move, slide (or scroll, or arrow keys) to zoom; the circle shows exactly what others see (Dilan, Dec 12:
 *  a tall photo used to be cut from its middle, so the face was lost). */
function PhotoCrop({ img, url, onCancel, onSave }: { img: ImageBitmap; url: string; onCancel: () => void; onSave: (b: Blob) => void }) {
  const base = STAGE / Math.min(img.width, img.height);
  const [zoom, setZoom] = useState(1);
  const clamp = (x: number, y: number, z: number) => {
    const w = img.width * base * z, h = img.height * base * z;
    return { x: Math.min(0, Math.max(STAGE - w, x)), y: Math.min(0, Math.max(STAGE - h, y)) };
  };
  // Portrait photos start on the upper part, where faces usually are; others start centered.
  const [pos, setPos] = useState(() => clamp((STAGE - img.width * base) / 2, img.height > img.width * 1.15 ? -(img.height * base * 0.12) : (STAGE - img.height * base) / 2, 1));
  const drag = useRef<{ x: number; y: number; px: number; py: number } | null>(null);
  const [saving, setSaving] = useState(false);
  const rezoom = (z: number) => {
    const nz = Math.min(4, Math.max(1, z));
    const k = nz / zoom, c = STAGE / 2;
    setPos(clamp(c - (c - pos.x) * k, c - (c - pos.y) * k, nz));
    setZoom(nz);
  };
  const keys = (e: KeyboardEvent) => {
    const step = e.shiftKey ? 30 : 8;
    const d: Record<string, [number, number]> = { ArrowLeft: [step, 0], ArrowRight: [-step, 0], ArrowUp: [0, step], ArrowDown: [0, -step] };
    if (d[e.key]) { e.preventDefault(); setPos(clamp(pos.x + d[e.key][0], pos.y + d[e.key][1], zoom)); }
    else if (e.key === "+" || e.key === "=") rezoom(zoom + 0.2);
    else if (e.key === "-") rezoom(zoom - 0.2);
  };
  const save = async () => {
    setSaving(true);
    const s = base * zoom;
    try { onSave(await cropJpeg(img, -pos.x / s, -pos.y / s, STAGE / s)); } finally { setSaving(false); }
  };
  return (
    <Modal title="Position your photo" onClose={onCancel}>
      <div className="stack" style={{ alignItems: "center" }}>
        <div className="pc-stage" tabIndex={0} role="img" aria-label="Your photo. Drag or use the arrow keys to move it, plus and minus to zoom." onKeyDown={keys}
          onPointerDown={(e) => { (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId); drag.current = { x: e.clientX, y: e.clientY, px: pos.x, py: pos.y }; }}
          onPointerMove={(e) => { const d = drag.current; if (d) setPos(clamp(d.px + e.clientX - d.x, d.py + e.clientY - d.y, zoom)); }}
          onPointerUp={() => { drag.current = null; }} onPointerCancel={() => { drag.current = null; }}
          onWheel={(e) => rezoom(zoom - e.deltaY * 0.002)} data-testid="photo-crop-stage">
          <img src={url} alt="" draggable={false} style={{ width: img.width * base * zoom, height: img.height * base * zoom, transform: `translate(${pos.x}px, ${pos.y}px)` }} />
        </div>
        <label className="pc-zoom"><ZoomOut size={16} aria-hidden /><input type="range" min={1} max={4} step={0.01} value={zoom} onChange={(e) => rezoom(Number(e.target.value))} aria-label="Zoom" data-testid="input-photo-zoom" /><ZoomIn size={16} aria-hidden /></label>
        <p className="xs muted" style={{ textAlign: "center", margin: 0 }}>Drag to move it. The circle is what others see.</p>
        <div className="row" style={{ justifyContent: "flex-end", alignSelf: "stretch", gap: 8 }}>
          <button className="btn btn-ghost" onClick={onCancel} data-testid="button-photo-cancel">Cancel</button>
          <button className="btn btn-primary" disabled={saving} onClick={save} data-testid="button-photo-save">{saving ? <Spinner /> : null} Save photo</button>
        </div>
      </div>
    </Modal>
  );
}

/** Upload, change or remove the profile photo (Account → Profile). */
export function ProfilePhoto({ initials }: { initials: string }) {
  const { ws, setWs, run, toast } = useStore();
  const input = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [picked, setPicked] = useState<{ img: ImageBitmap; url: string } | null>(null);
  const done = () => { if (picked) URL.revokeObjectURL(picked.url); setPicked(null); if (input.current) input.current.value = ""; };
  // Opens the crop step. Photos a browser can't open (an iPhone HEIC on a computer, a PDF) get a clear message.
  const choose = async (file?: File) => {
    if (!file) return;
    if (file.size > 25_000_000) { toast("That photo is over 25 MB. Try a smaller one.", true); return done(); }
    try {
      setPicked({ img: await createImageBitmap(file), url: URL.createObjectURL(file) });
    } catch {
      toast(/heic|heif/i.test(file.type + file.name) ? "This browser can't open HEIC photos. Save it as a JPG (on iPhone: Settings → Camera → Formats → Most Compatible), or upload from your phone." : "Remy couldn't open that file. Use a JPG, PNG or WebP photo.", true);
      done();
    }
  };
  const upload = async (blob: Blob) => {
    setBusy(true);
    await run(async () => {
      const fd = new FormData();
      fd.append("file", blob, "photo.jpg");
      setWs(await api<Workspace>("POST", "/api/profile/photo", fd));
    }, "Photo updated");
    setBusy(false);
    done();
  };
  const remove = async () => { const r = await run(() => api<Workspace>("DELETE", "/api/profile/photo"), "Photo removed"); if (r) setWs(r); };
  return (
    <div className="row" style={{ gap: 14, alignItems: "center" }} data-testid="profile-photo">
      <div className="photo-lg"><Avatar initials={initials} /></div>
      <input ref={input} type="file" accept="image/*" hidden onChange={(e) => choose(e.target.files?.[0])} aria-label="Choose a profile photo" data-testid="input-photo-file" />
      {picked && <PhotoCrop img={picked.img} url={picked.url} onCancel={done} onSave={upload} />}
      <button className="btn btn-secondary btn-sm" disabled={busy} onClick={() => input.current?.click()} data-testid="button-photo-upload">{busy ? <Spinner /> : <Camera size={14} />} {ws?.photoAt ? "Change photo" : "Add a photo"}</button>
      {ws?.photoAt && <button className="btn btn-ghost btn-sm" onClick={remove} data-testid="button-photo-remove"><Trash2 size={14} /> Remove</button>}
    </div>
  );
}
