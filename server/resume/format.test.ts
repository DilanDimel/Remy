// Format check (owners first, Nov 25): layout read from the PDF, and what Remy says about it. Run with `npm test`.
import test from "node:test";
import assert from "node:assert/strict";
import PDFDocument from "pdfkit";
import type { ResumeDoc } from "@shared/types";
import { docxLayout, formatCheck, pdfLayout, withoutPersonal, yearsShown } from "./format";
import { toPng } from "./pdfTwin";
import { resumePdf } from "./docs";

async function pdf(draw: (d: PDFKit.PDFDocument) => void): Promise<Buffer> {
  const d = new PDFDocument({ size: "LETTER", margin: 50 });
  const chunks: Buffer[] = [];
  d.on("data", (c: Buffer) => chunks.push(c));
  const done = new Promise<void>((r) => d.on("end", () => r()));
  draw(d);
  d.end();
  await done;
  return Buffer.concat(chunks);
}
const job = (dates: string) => ({ id: "e" + dates, org: "Acme", role: "Analyst", location: "", dates, bullets: [] });
const doc = (dates: string[]): ResumeDoc => ({ contact: { name: "Jordan Lee", email: "", phone: "", location: "", links: "" }, skills: [],
  sections: [{ id: "s", heading: "Experience", entries: dates.map(job) }, { id: "ed", heading: "Education", entries: [job("2001 – 2005")] }] }) as any;

test("format: a headshot and a second page are read from the PDF", async () => {
  const face = toPng(2, 2, 3, new Uint8ClampedArray(16).fill(180))!;
  const buf = await pdf((d) => {
    d.image(face, 440, 50, { width: 90, height: 110 });
    d.font("Helvetica").fontSize(10.5).text("Jordan Lee", 50, 50).text("Experience", 50, 90);
    d.addPage().text("References", 50, 50);
  });
  const l = (await pdfLayout(buf))!;
  assert.equal(l.pages, 2);
  assert.equal(l.photo, true);
  assert.equal(l.columns, false);
  assert.equal(l.bodySize, 10.5);
  const plain = (await pdfLayout(await pdf((d) => d.font("Helvetica").fontSize(11).text("Jordan Lee", 50, 50))))!;
  assert.equal(plain.photo, false);
});

test("format: students get one page, no photo, no personal details; experienced people two pages and a summary", () => {
  const layout = { pages: 2, photo: true, columns: false, bodySize: 10, margin: 50 };
  const ids = (f: { id: string }[]) => f.map((x) => x.id);
  const s = formatCheck(doc(["2025 – Present"]), "Jordan Lee\nDate of birth: 1 Jan 2006\nSummary\nEager student", layout, true);
  assert.deepEqual(ids(s), ["photo", "personal", "pages", "summary"]);
  assert.match(s.find((x) => x.id === "pages")!.title, /2 pages is too long for a student/);
  // Twelve years of work: two pages is fine, a missing summary is a tip; three pages isn't.
  const pro = formatCheck(doc(["2014 – 2020", "2020 – Present"]), "Jordan Lee\nExperience\nGender Studies minor", { ...layout, photo: false }, false);
  assert.deepEqual(ids(pro), ["summary"]);
  assert.deepEqual(ids(formatCheck(doc(["2014 – Present"]), "x", { ...layout, photo: false, pages: 3 }, false)), ["pages", "summary"]);
  // A clean one-page student resume gets nothing.
  assert.deepEqual(formatCheck(doc(["2025 – Present"]), "Jordan Lee\nEducation", { ...layout, pages: 1, photo: false }, true), []);
});

test("format: years of work skip school dates", () => {
  assert.equal(yearsShown(doc(["Jun 2019 – Aug 2021", "2021 – 2024"])), 5);
});

test("format: each of the three formats renders a one-page PDF", async () => {
  const d = doc(["2025 – Present"]);
  for (const look of ["classic", "modern", "compact"] as const) {
    const buf = await resumePdf(d, { serif: false, size: 10, margin: 50, pages: 1, look });
    assert.equal((await pdfLayout(buf))!.pages, 1, look);
  }
});

test("format: the clean formats leave out birthday and nationality lines, and sections left empty", () => {
  const d = doc(["2025 – Present"]);
  d.sections.unshift({ id: "x", heading: "Summary", entries: [{ ...job(""), org: "", role: "", bullets: [{ id: "b", text: "Date of birth: 03/14/2005 | Nationality: American" }] }] } as any);
  const out = withoutPersonal(d);
  assert.deepEqual(out.sections.map((s) => s.heading), ["Experience", "Education"]);
  assert.equal(d.sections.length, 3); // the saved resume isn't touched
});

test("format: a Word file's pages, photo, columns, text size and margins", async () => {
  const { default: JSZip } = await import("jszip");
  const run = (t: string, sz = 0) => `<w:r>${sz ? `<w:rPr><w:sz w:val="${sz}"/></w:rPr>` : ""}<w:t>${t}</w:t></w:r>`;
  const cell = (t: string) => `<w:tc><w:p>${run(t, 16)}</w:p></w:tc>`;
  const make = async (body: string, pages?: number) => {
    const z = new JSZip();
    z.file("word/document.xml", `<w:document><w:body>${body}<w:sectPr><w:pgMar w:top="720" w:right="360" w:bottom="720" w:left="720"/></w:sectPr></w:body></w:document>`);
    z.file("word/styles.xml", `<w:styles><w:docDefaults><w:rPrDefault><w:rPr><w:sz w:val="22"/></w:rPr></w:rPrDefault></w:docDefaults></w:styles>`);
    if (pages) z.file("docProps/app.xml", `<Properties><Pages>${pages}</Pages></Properties>`);
    return z.generateAsync({ type: "nodebuffer" });
  };
  const row = `<w:tr>${cell("Managed a team of twelve volunteers at events")}${cell("Built the club website and grew traffic a lot")}</w:tr>`;
  const designed = await make(`<w:p>${run("Jordan Lee")}<w:drawing><wp:inline><wp:extent cx="1188720" cy="1371600"/></wp:inline></w:drawing></w:p><w:tbl>${row.repeat(5)}</w:tbl>`, 3);
  const l = (await docxLayout(designed))!;
  assert.deepEqual(l, { pages: 3, photo: true, columns: true, bodySize: 8, margin: 18 });
  const plain = (await docxLayout(await make(`<w:p>${run("Jordan Lee")}</w:p><w:p>${run("Analyst at Acme, built reports every week for the team")}</w:p>`)))!;
  assert.deepEqual(plain, { pages: 1, photo: false, columns: false, bodySize: 11, margin: 18 });
});

test("format check: lines measured out of place on the PDF are a finding, so a messy page isn't called clean", () => {
  const odd = [
    { kind: "font" as const, page: 1, x: 86, y: 291, size: 9, text: "• Managed a $40K club budget and reconciled every transaction", detail: "In Arial; the rest of your resume is in Times New Roman.", lines: 3 },
    { kind: "dates" as const, page: 1, x: 459, y: 172, size: 11, text: "June 2026 - Aug. 2026", detail: "Dates are written 2 ways (Aug 2025, 08/2025). Pick one and use it everywhere." },
  ];
  const f = formatCheck(doc(["2025 – Present"]), "Jordan Lee\nEducation", { pages: 1, photo: false, columns: false, bodySize: 10, margin: 50 }, true, odd);
  assert.deepEqual(f.map((x) => [x.id, x.level]), [["mixed", "fix"], ["dates", "tip"]]);
  assert.match(f[0].detail, /"Managed a \$40K club budget and…": In Arial/);
  assert.equal(f[0].title, "One part doesn't match the rest");
});

test("format: each field's own rules (Dec 6 industry research)", () => {
  const ids = (f: { id: string }[]) => f.map((x) => x.id);
  const flat = { pages: 1, photo: false, columns: false, bodySize: 10, margin: 50 };
  // finance: Education first and GPA screened; the GPA advice has a path for a low one too
  const fin = formatCheck(doc(["2025 – Present"]), "Jordan Lee\nExperience\nEducation", flat, true, [], "Finance");
  assert.deepEqual(ids(fin), ["edu-first", "gpa"]);
  assert.match(fin[1].detail, /If it's lower, leave it off/);
  assert.deepEqual(ids(formatCheck(doc(["2025 – Present"]), "Jordan Lee\nExperience\nEducation\nGPA: 3.47", flat, true, [], "Finance")), ["edu-first"]);
  // design: columns are part of the work (a tip, not a fix), and a portfolio link is expected
  const des = formatCheck(doc(["2025 – Present"]), "Jordan Lee\nExperience", { ...flat, columns: true }, true, [], "Art & design");
  assert.deepEqual(des.map((x) => [x.id, x.level]), [["columns", "tip"], ["must-a portfolio link", "tip"]]);
  assert.equal(formatCheck(doc(["2025 – Present"]), "Jordan Lee", { ...flat, columns: true }, true, [], "Finance").find((x) => x.id === "columns")!.level, "fix");
  // nursing: a summary is fine; licensure and clinicals are looked for
  const nur = formatCheck(doc(["2025 – Present"]), "Jordan Lee\nSummary\nClinical Rotations", flat, true, [], "Nursing");
  assert.deepEqual(ids(nur), ["must-licensure and certifications (BLS)"]);
  // acting keeps its headshot; no field means the general rules
  assert.deepEqual(ids(formatCheck(doc(["2025 – Present"]), "Jordan Lee\nreel: jl.com", { ...flat, photo: true }, true, [], "Film, theater & music")), []);
  assert.deepEqual(ids(formatCheck(doc(["2025 – Present"]), "Jordan Lee", flat, true)), []);
});
