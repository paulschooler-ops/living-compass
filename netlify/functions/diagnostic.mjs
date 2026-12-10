// Compass Check Diagnostic -> Baserow (Schooler Ventures CRM > Contacts).
// Netlify Function (v2). The Baserow token lives ONLY in Netlify env vars; nothing secret is in the page.
// Env vars (set in Netlify > Site configuration > Environment variables):
//   BASEROW_TOKEN     required. A Baserow *database token* with "create" permission on the Contacts table only.
//   BASEROW_TABLE_ID  optional, default 1279234 (Contacts).
//   BASEROW_URL       optional, default https://api.baserow.io
//   ALLOWED_ORIGINS   optional, comma list, default https://leadershipduplicationsystem.com,https://www.leadershipduplicationsystem.com,https://living-compass.netlify.app
//                     Netlify deploy previews of this site (https://deploy-preview-N--living-compass.netlify.app) are also allowed.
//   MAKE_CONFIRM_WEBHOOK_URL  optional. A Make custom webhook that emails the participant their confirm link. If it is missing or fails, the submission is still saved.
import { confirmSig } from "./lib/sig.mjs";
const SOURCE_WEBSITE = 8535727;
const FIELD_STATUS = 12899995; // Compass Check status (single select)
const FIELD_DATE = 12900116; // Compass Check date (date)
const STATUS_SIGNED_UP = "Signed up"; // later steps move it to Confirmed, then Finished
const PREVIEW_ORIGIN = /^https:\/\/deploy-preview-\d+--living-compass\.netlify\.app$/;
const json = (status, body) => new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json", "Cache-Control": "no-store" } });
const clean = (v, n = 200) => String(v ?? "").replace(/[\u0000-\u001f\u007f]/g, " ").trim().slice(0, n);
const cleanLong = (v, n = 4000) => String(v ?? "").replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/g, "").trim().slice(0, n);
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const LETTERS = ["A", "B", "C", "D"];

// Look up the "Signed up" option id for Compass Check status. Returns a number, or null if it can't be read.
async function findStatusOptionId(base, table, token) {
  try {
    const r = await fetch(`${base}/api/database/fields/table/${encodeURIComponent(table)}/`, { headers: { Authorization: `Token ${token}` } });
    if (!r.ok) return null;
    const fields = await r.json();
    const field = Array.isArray(fields) ? fields.find((f) => f.id === FIELD_STATUS) : null;
    const option = field && Array.isArray(field.select_options) ? field.select_options.find((o) => o.value === STATUS_SIGNED_UP) : null;
    return option ? option.id : null;
  } catch {
    return null;
  }
}

export default async (req) => {
  if (req.method !== "POST") return json(405, { ok: false, error: "method" });
  const allowed = (process.env.ALLOWED_ORIGINS || "https://leadershipduplicationsystem.com,https://www.leadershipduplicationsystem.com,https://living-compass.netlify.app").split(",").map((s) => s.trim());
  const origin = req.headers.get("origin");
  if (origin && !allowed.includes(origin) && !PREVIEW_ORIGIN.test(origin)) return json(403, { ok: false, error: "origin" });
  const token = process.env.BASEROW_TOKEN;
  if (!token) return json(503, { ok: false, error: "not configured" });
  const base = (process.env.BASEROW_URL || "https://api.baserow.io").replace(/\/+$/, "");
  const table = process.env.BASEROW_TABLE_ID || "1279234";

  let body;
  try { body = await req.json(); } catch { return json(400, { ok: false, error: "body" }); }
  const first = clean(body.firstName, 100);
  const last = clean(body.lastName, 100);
  const email = clean(body.email).toLowerCase();
  const phone = clean(body.phone, 40).replace(/[^0-9+()\-. x]/g, "");
  if (!first || !last || !EMAIL.test(email) || phone.replace(/\D/g, "").length < 7) return json(400, { ok: false, error: "fields" });
  if (body.consent !== true) return json(400, { ok: false, error: "consent" });

  const answers = Array.isArray(body.answers) ? body.answers : [];
  if (answers.length !== 25) return json(400, { ok: false, error: "answers" });
  for (const a of answers) {
    if (!a || !LETTERS.includes(a.letter) || !clean(a.answer, 1000)) return json(400, { ok: false, error: "answers" });
  }
  const survey = body.survey && typeof body.survey === "object" ? body.survey : {};
  const startingAnswer = clean(survey.startingPoint && survey.startingPoint.answer, 300);
  const interest = Array.isArray(survey.interest) ? survey.interest : [];
  if (!startingAnswer || interest.length !== 4 || interest.some((i) => !clean(i && i.answer, 40))) return json(400, { ok: false, error: "survey" });

  const today = new Date().toLocaleDateString("en-CA", { timeZone: "America/Los_Angeles" });
  const lines = [`Compass Check Diagnostic, ${today}`, ""];
  let section = "";
  answers.forEach((a, i) => {
    const sec = clean(a.section, 60);
    if (sec && sec !== section) {
      section = sec;
      lines.push(`${section}`);
    }
    const text = clean(a.answer, 1000);
    lines.push(`${i + 1}. ${clean(a.prompt, 200)}`);
    lines.push(a.letter === "D" ? `   D) Other: ${text}` : `   ${a.letter}) ${text}`);
  });
  lines.push("", "Survey", `Where are you starting from? ${startingAnswer}`, "How interested are you in each of these?");
  interest.forEach((i) => lines.push(`   ${clean(i.item, 120)}: ${clean(i.answer, 40)}`));
  lines.push("", "Consent: yes");
  const notes = lines.join("\n").slice(0, 12000);

  const row = {
    "First name": first,
    "Last name": last,
    "Email": email,
    "Phone": phone,
    "Source": SOURCE_WEBSITE,
    "Last contact date": today,
    "Notes": notes,
    "Permission to email": true, // the required consent box covers emailing their summary and next steps
  };

  const post = (fields) => fetch(`${base}/api/database/rows/table/${encodeURIComponent(table)}/?user_field_names=true`, {
    method: "POST",
    headers: { Authorization: `Token ${token}`, "Content-Type": "application/json" },
    body: JSON.stringify(fields),
  });

  // Try with Compass Check status = Signed up and the date first. If Baserow rejects those, save the row without them
  // rather than losing the person's answers.
  const optionId = await findStatusOptionId(base, table, token);
  const withStatus = { ...row, "Compass Check status": optionId ?? STATUS_SIGNED_UP, "Compass Check date": today };
  let r = await post(withStatus);
  if (!r.ok) {
    console.error("baserow row with status failed", r.status, (await r.text()).slice(0, 300));
    r = await post(row);
    if (!r.ok) { console.error("baserow row failed", r.status, (await r.text()).slice(0, 300)); return json(502, { ok: false, error: "save" }); }
  }

  // Confirm step: build the signed confirm link and hand it to Make, which sends the email. Never lets a problem here lose the submission.
  try {
    const saved = await r.json();
    const rowId = saved && saved.id;
    const hook = process.env.MAKE_CONFIRM_WEBHOOK_URL;
    if (!rowId) {
      console.error("confirm: no row id in Baserow response");
    } else if (!hook) {
      console.error("confirm: MAKE_CONFIRM_WEBHOOK_URL not set; no confirm email queued");
    } else {
      const host = origin && PREVIEW_ORIGIN.test(origin) ? origin : "https://leadershipduplicationsystem.com";
      const confirmUrl = `${host}/.netlify/functions/confirm?r=${rowId}&t=${confirmSig(token, rowId, email)}`;
      const w = await fetch(hook, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ firstName: first.replace(/[<>&"'`]/g, ""), email, confirmUrl }), // firstName is shown inside an HTML email, so strip markup characters
        signal: AbortSignal.timeout(6000),
      });
      if (!w.ok) console.error("confirm: make webhook failed", w.status);
    }
  } catch (e) {
    console.error("confirm: make webhook error", e && e.message);
  }
  return json(200, { ok: true });
};
