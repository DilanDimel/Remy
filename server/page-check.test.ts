// Remy checks the page (owners first, `pagecheck`): owners get what's measured on their own PDF; students don't, until
// the team releases it; a Word upload gets null (nothing of theirs to measure yet).
import { test } from "node:test";
import assert from "node:assert/strict";
import express from "express";
import PDFDocument from "pdfkit";
import { createServer } from "node:http";
import type { AddressInfo } from "node:net";
import { createSession, emptyWorkspace, ensureUser, saveFile, saveWorkspace } from "./platform/db";
import { registerRoutes } from "./routes";

async function resumePdf(): Promise<Buffer> {
  const doc = new PDFDocument({ size: "LETTER", margin: 50 });
  const chunks: Buffer[] = [];
  doc.on("data", (c: Buffer) => chunks.push(c));
  const done = new Promise<void>((r) => doc.on("end", () => r()));
  doc.font("Times-Bold").fontSize(18).text("Jordan Lee", 50, 50);
  for (let i = 0; i < 8; i++) doc.font("Times-Roman").fontSize(11).text(`• Built a model and cut weekly reporting from six hours to two ${i}`, 60, 100 + i * 15, { lineBreak: false });
  for (let i = 0; i < 2; i++) doc.font("Helvetica").fontSize(9).text(`• Raised $8,500 in sponsorships by pitching thirty local firms ${i}`, 60, 230 + i * 15, { lineBreak: false });
  doc.end();
  await done;
  return Buffer.concat(chunks);
}

test("page check: owners get the measured page; students don't yet; Word files get null", async (t) => {
  process.env.OWNER_EMAILS = "owner@pagecheck.test,owner2@pagecheck.test";
  const app = express();
  app.use(express.json({ limit: "1mb" }));
  const server = createServer(app);
  await registerRoutes(server, app);
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
  t.after(() => new Promise<void>((resolve, reject) => server.close((e) => (e ? reject(e) : resolve()))));
  const base = "http://127.0.0.1:" + (server.address() as AddressInfo).port;
  const pdf = await resumePdf();
  const signIn = async (id: string, email: string, mime: string) => {
    await ensureUser({ id, kind: "supabase", email, name: "", picture: "" });
    const ws = emptyWorkspace();
    const now = new Date().toISOString();
    ws.resume = { fileName: "r.pdf", uploadedAt: now, rawText: "", doc: { contact: { name: "Jordan Lee", email: "", phone: "", location: "", links: "" }, sections: [], skills: [] }, original: { mime } } as any;
    await saveWorkspace(id, ws);
    await saveFile(id, "resume", "r.pdf", mime, pdf);
    return "__Host-or_sid=" + (await createSession(id)).token;
  };
  const check = (cookie: string) => fetch(base + "/api/resume/page-check", { method: "POST", headers: { Cookie: cookie, "Content-Type": "application/json" }, body: "{}" });

  const owner = await check(await signIn("sb:pc-owner", "owner@pagecheck.test", "application/pdf"));
  assert.equal(owner.status, 200);
  const facts = await owner.json();
  assert.equal(facts.pages, 1);
  assert.ok(facts.linesLeft > 20);
  assert.deepEqual(facts.odd.map((o: any) => [o.kind, o.lines]), [["font", 2]]);
  assert.equal(facts.look, undefined); // no picture sent, so no look

  assert.equal((await check(await signIn("sb:pc-student", "student@pagecheck.test", "application/pdf"))).status, 404);
  assert.equal(await (await check(await signIn("sb:pc-word", "owner2@pagecheck.test", "application/vnd.openxmlformats-officedocument.wordprocessingml.document"))).json(), null);
});
