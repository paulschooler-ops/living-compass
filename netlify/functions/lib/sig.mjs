// Signs and checks the confirm-email link. No extra secret: the key is derived from BASEROW_TOKEN.
import { createHmac, createHash, timingSafeEqual } from "node:crypto";

export function confirmSig(token, rowId, email) {
  const key = createHash("sha256").update("compass-confirm:" + token).digest();
  return createHmac("sha256", key).update(`${rowId}:${String(email).toLowerCase()}`).digest("base64url").slice(0, 32);
}

export function sigMatches(token, rowId, email, given) {
  const want = Buffer.from(confirmSig(token, rowId, email));
  const have = Buffer.from(String(given || ""));
  return want.length === have.length && timingSafeEqual(want, have);
}
