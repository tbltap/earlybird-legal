const i18n = { phrase(key, html, ...args) {
  if (globalThis.window?.EB?.i18n?.phrase) return window.EB.i18n.phrase(key, html, ...args);
  let i=0; return key.replace(/%@/g, () => args[i++]);
} };
// Passkeys ("Face ID") on the web (account-safe-01, owner 30 Nov 2026: "face id or something so it is easier"). The same
// Supabase passkey calls as the app (Services/AdminSecurity.swift: passkeySignIn / addPasskey), with the browser's WebAuthn:
//   sign in: POST auth/v1/passkeys/authentication/options -> navigator.credentials.get -> .../authentication/verify -> a session
//   add:     POST auth/v1/passkeys/registration/options (signed in) -> navigator.credentials.create -> .../registration/verify
// RP id eatearlybird.com, so a passkey made in the app works here and the other way round. Behind EB_FEATURES.passkeys.
// Nothing here logs or keeps a credential; the browser and the phone hold the key.
import { ApiError, Auth } from "./core.js?v=global04";

export const passkeysOn = () => !!(window.EB_FEATURES && window.EB_FEATURES.passkeys);

// Whether this device can do it: a built-in authenticator (Face ID, Touch ID, Windows Hello, Android screen lock).
export async function canUsePasskeys() {
  if (!passkeysOn() || !window.PublicKeyCredential || !navigator.credentials) return false;
  try { return await PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable(); } catch { return false; }
}

// The word people know on their device: Face ID on iPhone/iPad, Touch ID on a Mac, "a passkey" elsewhere.
export function passkeyWord() {
  const ua = navigator.userAgent || "";
  if (/iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1)) return "Face ID";
  if (/Macintosh/.test(ua)) return "Touch ID";
  return i18n.phrase("a passkey", false);
}

const b64uToBuf = (s) => { const b = atob(String(s).replace(/-/g, "+").replace(/_/g, "/").padEnd(Math.ceil(String(s).length / 4) * 4, "=")); const u = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) u[i] = b.charCodeAt(i); return u.buffer; };
const bufToB64u = (buf) => { const u = new Uint8Array(buf); let s = ""; for (const x of u) s += String.fromCharCode(x); return btoa(s).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, ""); };
const opts = (o) => (o && o.publicKey) || o || {};

// The browser said no (cancelled, timed out, or no passkey for this site): one plain line, never the raw error.
function ceremonyError(e) {
  if (e && (e.name === "NotAllowedError" || e.name === "AbortError")) return new ApiError("passkey_cancelled", i18n.phrase("Cancelled. Try again, or use your phone number.", false));
  if (e && e.name === "InvalidStateError") return new ApiError("passkey_exists", i18n.phrase("This device already has a passkey for your account.", false));
  return new ApiError("passkey_failed", i18n.phrase("That didn't work on this device. Try again, or use your phone number.", false));
}
function serverError(e) {
  if (e && /passkey_disabled/.test(e.code || "")) return new ApiError("passkey_disabled", i18n.phrase("Signing in with a passkey isn't available right now. Use your phone number.", false));
  if (e && /not_found|no_credential|invalid_credential|webauthn/i.test(`${e.code} ${e.message}`)) return new ApiError("passkey_unknown", i18n.phrase("We don't know that passkey. Sign in with your phone number, then add one.", false));
  return e;
}

// Sign in with a passkey: any account that has one on this device (the browser shows the choice). Saves the session.
export async function passkeySignIn() {
  let o;
  try { o = await Auth.call("passkeys/authentication/options", {}); } catch (e) { throw serverError(e); }
  const p = opts(o.options);
  if (!o.challenge_id || !p.challenge) throw new ApiError("passkey_failed", i18n.phrase("Couldn't start. Try again.", false));
  const publicKey = { ...p, challenge: b64uToBuf(p.challenge), userVerification: "required",
    allowCredentials: (p.allowCredentials || []).map((c) => ({ ...c, id: b64uToBuf(c.id) })) };
  let a;
  try { a = await navigator.credentials.get({ publicKey }); } catch (e) { throw ceremonyError(e); }
  if (!a) throw ceremonyError(null);
  const r = a.response;
  const credential = { id: a.id, rawId: bufToB64u(a.rawId), type: "public-key", authenticatorAttachment: a.authenticatorAttachment || "platform",
    clientExtensionResults: a.getClientExtensionResults ? a.getClientExtensionResults() : {},
    response: { clientDataJSON: bufToB64u(r.clientDataJSON), authenticatorData: bufToB64u(r.authenticatorData), signature: bufToB64u(r.signature),
      ...(r.userHandle && r.userHandle.byteLength ? { userHandle: bufToB64u(r.userHandle) } : {}) } };
  let s;
  try { s = await Auth.call("passkeys/authentication/verify", { challenge_id: o.challenge_id, credential }); } catch (e) { throw serverError(e); }
  if (!s.access_token) throw new ApiError("passkey_failed", i18n.phrase("That didn't work. Try again, or use your phone number.", false));
  Auth.save(s);
  return s;
}

// Add a passkey on this device for the signed-in account (Supabase asks for an authenticator-unlocked session first if the
// account also has an authenticator: that message comes back as it is).
export async function addPasskey() {
  const token = await Auth.token();
  if (!token) throw new ApiError("not_signed_in", i18n.phrase("Sign in first.", false));
  let o;
  try { o = await Auth.call("passkeys/registration/options", {}, { token }); } catch (e) { throw serverError(e); }
  const p = opts(o.options);
  if (!o.challenge_id || !p.challenge || !p.user) throw new ApiError("passkey_failed", i18n.phrase("Couldn't start adding a passkey. Try again.", false));
  const publicKey = { ...p, challenge: b64uToBuf(p.challenge), user: { ...p.user, id: b64uToBuf(p.user.id), name: p.user.name || "Early Bird", displayName: p.user.displayName || p.user.name || "Early Bird" },
    excludeCredentials: (p.excludeCredentials || []).map((c) => ({ ...c, id: b64uToBuf(c.id) })),
    authenticatorSelection: { ...(p.authenticatorSelection || {}), userVerification: "required" } };
  let c;
  try { c = await navigator.credentials.create({ publicKey }); } catch (e) { throw ceremonyError(e); }
  if (!c) throw ceremonyError(null);
  const r = c.response;
  const credential = { id: c.id, rawId: bufToB64u(c.rawId), type: "public-key", authenticatorAttachment: c.authenticatorAttachment || "platform",
    clientExtensionResults: c.getClientExtensionResults ? c.getClientExtensionResults() : {},
    response: { clientDataJSON: bufToB64u(r.clientDataJSON), attestationObject: bufToB64u(r.attestationObject),
      transports: r.getTransports ? r.getTransports() : ["internal", "hybrid"] } };
  try { await Auth.call("passkeys/registration/verify", { challenge_id: o.challenge_id, credential }, { token }); } catch (e) { throw serverError(e); }
  return true;
}

// Remember (on this browser only) that this account has a passkey here, so "Use Face ID next time" isn't offered again.
const K = (uid) => `eb.pk.${uid}`;
export const markPasskeyHere = (uid) => { try { localStorage.setItem(K(uid), "1"); } catch { /* private mode */ } };
export const passkeyHere = (uid) => { try { return localStorage.getItem(K(uid)) === "1"; } catch { return false; } };
