// Compass Check Diagnostic: the participant clicks the link in the confirm email.
// GET /.netlify/functions/confirm?r=<rowId>&t=<sig>
// Checks the signed link, then sets "Compass Check status" to Confirmed on that Contacts row.
// Never downgrades a row that has already moved past Signed up (Started or Finished). Safe to click twice.
// Nothing about the row or the token is ever shown. The person is redirected to a plain page.
import { sigMatches } from "./lib/sig.mjs";

const FIELD_STATUS = 12899995; // Compass Check status (single select)
const STATUS_SIGNED_UP = "Signed up";
const STATUS_CONFIRMED = "Confirmed";

const go = (req, path) => new Response(null, { status: 302, headers: { Location: new URL(path, req.url).toString(), "Cache-Control": "no-store" } });

async function findOptionId(base, table, token, name) {
  try {
    const r = await fetch(`${base}/api/database/fields/table/${encodeURIComponent(table)}/`, { headers: { Authorization: `Token ${token}` } });
    if (!r.ok) return null;
    const fields = await r.json();
    const field = Array.isArray(fields) ? fields.find((f) => f.id === FIELD_STATUS) : null;
    const option = field && Array.isArray(field.select_options) ? field.select_options.find((o) => o.value === name) : null;
    return option ? option.id : null;
  } catch {
    return null;
  }
}

export default async (req) => {
  if (req.method !== "GET" && req.method !== "HEAD") return new Response("Method not allowed", { status: 405 });
  const token = process.env.BASEROW_TOKEN;
  if (!token) return go(req, "/confirm-problem.html");
  const base = (process.env.BASEROW_URL || "https://api.baserow.io").replace(/\/+$/, "");
  const table = process.env.BASEROW_TABLE_ID || "1279234";

  const url = new URL(req.url);
  const rowId = url.searchParams.get("r") || "";
  const sig = url.searchParams.get("t") || "";
  if (!/^\d{1,12}$/.test(rowId) || !sig || sig.length > 100) return go(req, "/confirm-problem.html");

  try {
    const rr = await fetch(`${base}/api/database/rows/table/${encodeURIComponent(table)}/${rowId}/?user_field_names=true`, { headers: { Authorization: `Token ${token}` } });
    if (!rr.ok) return go(req, "/confirm-problem.html");
    const row = await rr.json();
    const email = String(row["Email"] || "").toLowerCase();
    if (!email || !sigMatches(token, rowId, email, sig)) return go(req, "/confirm-problem.html");

    const current = row["Compass Check status"] && row["Compass Check status"].value;
    if (current && current !== STATUS_SIGNED_UP && current !== STATUS_CONFIRMED) return go(req, "/confirmed.html"); // already further along; leave it
    if (current !== STATUS_CONFIRMED) {
      const optionId = await findOptionId(base, table, token, STATUS_CONFIRMED);
      const pr = await fetch(`${base}/api/database/rows/table/${encodeURIComponent(table)}/${rowId}/?user_field_names=true`, {
        method: "PATCH",
        headers: { Authorization: `Token ${token}`, "Content-Type": "application/json" },
        body: JSON.stringify({ "Compass Check status": optionId ?? STATUS_CONFIRMED }),
      });
      if (!pr.ok) { console.error("confirm patch failed", pr.status); return go(req, "/confirm-problem.html"); }
    }
    return go(req, "/confirmed.html");
  } catch (e) {
    console.error("confirm error", e && e.message);
    return go(req, "/confirm-problem.html");
  }
};
