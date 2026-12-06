import test from "node:test";
import assert from "node:assert/strict";
import PDFDocument from "pdfkit";
import { readTwin } from "./pdfTwin";
import { pageFacts } from "./pageCheck";

const LINE = "Built a three-statement model and cut weekly reporting from six hours to two";
/** A one-column resume: `n` bullets in Times 11 pt, then `odd` bullets drawn with `oddFont` at `oddSize`, and dates. */
async function pdf(n: number, opts: { odd?: number; oddFont?: string; oddSize?: number; oddX?: number; dates?: string[] } = {}): Promise<Buffer> {
  const doc = new PDFDocument({ size: "LETTER", margin: 50 });
  const chunks: Buffer[] = [];
  doc.on("data", (c: Buffer) => chunks.push(c));
  const done = new Promise<void>((r) => doc.on("end", () => r()));
  doc.font("Times-Bold").fontSize(18).text("Jordan Lee", 50, 50);
  doc.font("Times-Roman").fontSize(10).text("jordan@tcu.edu · (817) 555-0142", 50, 72);
  let y = 100;
  (opts.dates || []).forEach((d) => { doc.font("Times-Bold").fontSize(11).text(`Acme Capital   ${d}`, 50, y); y += 15; });
  for (let i = 0; i < n; i++) { if (y > 728) { doc.addPage(); y = 50; } doc.font("Times-Roman").fontSize(11).text(`• ${LINE} ${i}`, 60, y, { lineBreak: false }); y += 15; }
  for (let i = 0; i < (opts.odd || 0); i++) { doc.font(opts.oddFont || "Times-Roman").fontSize(opts.oddSize || 11).text(`• ${LINE} odd ${i}`, opts.oddX ?? 60, y, { lineBreak: false }); y += 15; }
  doc.end();
  await done;
  return Buffer.concat(chunks);
}
const facts = async (b: Buffer) => pageFacts(await readTwin(b));

test("page check: a full page has no room left, a short one says how many lines still fit", async () => {
  const full = await facts(await pdf(42));
  assert.equal(full.pages, 1);
  assert.ok(full.linesLeft <= 1, `full page left ${full.linesLeft}`);
  assert.ok(full.full >= 95, `full ${full.full}`);
  const short = await facts(await pdf(10));
  assert.ok(short.linesLeft > 25 && short.linesLeft < 40, `short page left ${short.linesLeft}`);
  assert.ok(short.full < 40);
  assert.deepEqual(short.odd, []);
});

test("page check: a block pasted in another font, a bigger size or a different indent is found, grouped, and the contact line isn't", async () => {
  const font = await facts(await pdf(8, { odd: 3, oddFont: "Helvetica", oddSize: 9 }));
  assert.equal(font.odd.length, 1);
  assert.equal(font.odd[0].kind, "font");
  assert.equal(font.odd[0].lines, 3);
  assert.match(font.odd[0].detail, /Helvetica.*Times/);
  const size = await facts(await pdf(8, { odd: 2, oddSize: 13 }));
  assert.deepEqual(size.odd.map((o) => [o.kind, o.lines]), [["size", 2]]);
  const indent = await facts(await pdf(8, { odd: 1, oddX: 80 }));
  assert.deepEqual(indent.odd.map((o) => o.kind), ["indent"]);
});

test("page check: dates written two ways are one finding; one way is fine", async () => {
  assert.deepEqual((await facts(await pdf(4, { dates: ["Aug 2025 - May 2026", "Jun 2024 - Jul 2024"] }))).odd, []);
  const mixed = await facts(await pdf(4, { dates: ["Aug 2025 - May 2026", "06/2024 - 07/2024"] }));
  assert.deepEqual(mixed.odd.map((o) => o.kind), ["dates"]);
  assert.match(mixed.odd[0].detail, /2 ways \(“Aug 2025”, “06\/2024”\)/);
});

test("page check: a page that runs over says how many lines sit on the last page", async () => {
  const over = await facts(await pdf(48));
  assert.equal(over.pages, 2);
  assert.ok(over.lastLines >= 3 && over.lastLines <= 8, `last page lines ${over.lastLines}`);
});

test("page check: bullets drawn as little dots (a browser's PDF) are bullets too, and one in a bigger size is found", async () => {
  const doc = new PDFDocument({ size: "LETTER", margin: 50 });
  const chunks: Buffer[] = [];
  doc.on("data", (c: Buffer) => chunks.push(c));
  const done = new Promise<void>((r) => doc.on("end", () => r()));
  doc.font("Times-Bold").fontSize(18).text("Jordan Lee", 50, 50);
  [11, 11, 13, 11, 11].forEach((size, i) => {
    doc.circle(62, 104 + i * 18, 1.6).fill("#111");
    doc.font("Times-Roman").fontSize(size).fillColor("#111").text(`${LINE} ${i}`, 72, 108 + i * 18, { lineBreak: false, baseline: "alphabetic" });
  });
  doc.end();
  await done;
  const f = await facts(Buffer.concat(chunks));
  assert.deepEqual(f.odd.map((o) => [o.kind, o.size]), [["size", 13]]);
});

test("page check: the chat gets the measured page in plain words", async () => {
  const { factsForChat } = await import("./pageCheck");
  const full = factsForChat(await facts(await pdf(42)));
  assert.match(full, /One page, \d+% full; (no room left|room for about 1 more line )/);
  const odd = factsForChat(await facts(await pdf(8, { odd: 2, oddSize: 13 })));
  assert.match(odd, /Out of place: "Built a three-statement.*\(\+1 more\): Set in 13 pt/);
  assert.match(factsForChat(await facts(await pdf(10))), /all match/);
});

test("page check: in a design field a whole job in another font is a choice; one odd bullet in a job still isn't", async () => {
  const doc = new PDFDocument({ size: "LETTER", margin: 50 });
  const chunks: Buffer[] = [];
  doc.on("data", (c: Buffer) => chunks.push(c));
  const done = new Promise<void>((r) => doc.on("end", () => r()));
  doc.font("Times-Bold").fontSize(18).text("Jordan Lee", 50, 50);
  let y = 90;
  for (const [j, font] of [["Acme Studio", "Times-Roman"], ["City Museum", "Helvetica"], ["Print Shop", "Times-Roman"]]) {
    doc.font("Times-Bold").fontSize(11).text(j, 50, y, { lineBreak: false }); y += 16;
    for (let i = 0; i < 4; i++) { doc.font(font).fontSize(11).text(`• ${LINE} ${i}`, 60, y, { lineBreak: false }); y += 15; }
    y += 8;
  }
  doc.end();
  await done;
  const twin = await readTwin(Buffer.concat(chunks));
  assert.deepEqual([...new Set(pageFacts(twin).odd.map((o) => o.kind))], ["font"]);
  assert.deepEqual(pageFacts(twin, { design: true }).odd, []);
  const one = await readTwin(await pdf(8, { odd: 1, oddSize: 13 }));
  assert.deepEqual(pageFacts(one, { design: true }).odd.map((o) => o.kind), ["size"]);
});
