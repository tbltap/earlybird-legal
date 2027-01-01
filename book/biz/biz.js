import i18n from "../language.js?v=global31";
// Early Bird for restaurants on the web (eatearlybird.com/restaurants → /book/#/biz).
// Owner, 21 Nov 2026: restaurants make their whole listing online: find or add the restaurant, prove they run it,
// set the early tables, add photos, the menu and their links, agree to the fair-deal promise and send it. It goes live
// only once the ownership document checks out; Early Bird then calls them.
// Same api as the app (backend/API.md → "Restaurant web guide"), called with the signed-in person's own token.
const EB = window.EB;
const { CFG, Auth, rpc, esc, ic, showPage, toast, go, navigate, setTitle, friendly, viewSignIn, time12 } = EB;


// The app's wording for every error (Features/Admin/ListRestaurantView.swift, ListingError).
export const ERRS = {
  first_two_days_links: i18n.phrase("This opens 48 hours after you're approved. Until then, leave out links, email addresses and phone numbers.", false),   // web-ending09: autoapprove11 says when it was a link or a number in a text
  first_two_days: i18n.phrase("This opens 48 hours after you're approved.", false),   // everything else: messages, campaigns, team, booking links, phone and website
  hidden_by_early_bird: i18n.phrase("Early Bird has paused this restaurant, so its offer can't be turned back on here. Contact Early Bird if you have questions.", false),   // pause-web-01
  not_available: i18n.phrase("This isn't available for this restaurant right now. Contact Early Bird if you have questions.", false),
  already_claimed: i18n.phrase("This restaurant already has an owner on Early Bird. Ask them to add you.", false),
  already_yours: i18n.phrase("You already manage this restaurant.", false),
  venue_exists: i18n.phrase("We already have this restaurant. If it's yours, write to us and we'll sort it out with you.", false),   // web-ownplace65
  too_many_claims: i18n.phrase("You have several claims waiting. Wait for those to be checked first.", false),
  not_signed_in: i18n.phrase("Sign in first.", false),
  invalid_venue_name: i18n.phrase("Add the restaurant's name.", false),
  invalid_address: i18n.phrase("Add the restaurant's address.", false),
  invalid_name: i18n.phrase("Add your name.", false),
  invalid_role: i18n.phrase("Choose owner or manager.", false),
  venue_not_found: i18n.phrase("We couldn't find that restaurant.", false),
  claim_not_pending: i18n.phrase("This claim was already decided.", false),
  owners_only: i18n.phrase("Only the owner can accept the terms.", false),
  card_required: i18n.phrase("Add a new card first. Your new card replaces this one.", false),
  card_check_failed: i18n.phrase("This card didn't work. Try another card.", false),
  use_card_form: i18n.phrase("Add your card in the card form on this page.", false),
  discount_below_minimum: i18n.phrase("Offers on Early Bird are 10% to 50% off. Choose a percent in that range.", false),
  discount_above_maximum: i18n.phrase("Offers on Early Bird are 10% to 50% off. Choose a percent in that range.", false),
  bad_discount: i18n.phrase("Choose 10%, 15%, 20%, 25%, 30%, 35%, 40%, 45% or 50% off.", false),
  not_in_offer: i18n.phrase("That isn't part of the Early Bird offer: 10% to 50% off (in steps of 5), up to two full-price items per diner (a drink and one side, starter or dessert), up to 5 tables a time.", false),
  terms_required: i18n.phrase("Accept the Restaurant Terms first.", false),
  timezone_needed: i18n.phrase("Choose your time zone, so your offers run at the right hours.", false), bad_timezone: i18n.phrase("That time zone doesn't fit where your restaurant is on the map. Choose another city.", false),   // signup-abroad01
  country_not_open: i18n.phrase("Restaurants in this country can't sign up yet. Write to support@eatearlybird.com.", false),   // web-planchat30
  menu_currency_reprice_required: i18n.phrase("Your menu already has prices in another currency. Write to support@eatearlybird.com and we'll sort it out with you.", false),
  menu_currency_mismatch: i18n.phrase("Choose your country first, so your prices are in the right currency.", false),
  location_needed: i18n.phrase("Put a pin on your door on the map first, so guests can find you.", false),   // errfirst-web-01: the owner can do it (H5)
  too_many_documents: i18n.phrase("That's the most documents you can send for one claim.", false),
  claim_not_found: i18n.phrase("This claim is no longer open.", false),
  document_not_found: i18n.phrase("That document is no longer there.", false),
  invalid_path: i18n.phrase("The photo didn't upload properly. Try again.", false),
  bad_requirements: i18n.phrase("Check the full-price items: a drink and/or one side, starter or dessert.", false),
  bad_conditions: i18n.phrase("Up to 8 conditions.", false),
  too_many_photos: i18n.phrase("That's the most photos you can add. Remove one first.", false),
  already_added: i18n.phrase("That photo is already on your page.", false),
  invalid_website: i18n.phrase("That website doesn't look right.", false),
  invalid_url: "One of the links doesn't look right. Check it starts with the site's address, like https://…",
  invalid_reservation_system: i18n.phrase("Keep the reservations system name short, like Resy or OpenTable.", false),
  bad_menu_item: i18n.phrase("Check that dish: it needs a name (up to 120 letters) and a price under $1,000.", false),
  bad_menu: i18n.phrase("Up to 40 sections and 500 dishes.", false),
  menu_item_not_found: i18n.phrase("That dish is no longer on the menu.", false),
  invalid_phone: i18n.phrase("That phone number doesn't look right.", false),
  invalid_instagram: i18n.phrase("That Instagram name doesn't look right.", false),
  description_too_long: i18n.phrase("Shorten the description a little.", false),
  file_not_found: i18n.phrase("The photo didn't upload. Try again.", false),
  bad_meals: i18n.phrase("Check the times: each meal needs at least one day, and the offer can't end before it starts.", false),
  overlapping_windows: i18n.phrase("Two of your offer times overlap on the same day. They can touch, like 5:00–6:00 and 6:00–7:00, but not overlap.", false),
  overlap: i18n.phrase("That time overlaps another offer time that day. Pick another time.", false),
  bad_time: i18n.phrase("Pick times on the quarter-hour, like 5:00, 5:15, 5:30 or 5:45, with the end after the start.", false),
  bad_closed_days: i18n.phrase("A day marked closed can't also have tables.", false),
  no_open_days: i18n.phrase("Open at least one day.", false),
  page_needed: i18n.phrase("Add a photo and a short description on your page first.", false),
  listing_not_approved: i18n.phrase("Early Bird hasn't approved your listing yet. Set up your offer and send it for review first.", false),
  not_submitted: i18n.phrase("This listing isn't waiting for review any more.", false),
  listing_not_found: i18n.phrase("This restaurant hasn't set up its listing yet.", false),
  pledge_required: i18n.phrase("Check the fair-offer promise first.", false),
  bad_pledge: i18n.phrase("The fair-offer promise has changed. Read it again and check the box.", false),
  photo_not_found: i18n.phrase("That photo is no longer there.", false),
  bad_setup: i18n.phrase("Something in your offer didn't look right. Check it and try again.", false),
  not_allowed: i18n.phrase("Only the restaurant's owner or manager can do this.", false),
  too_many_checks: i18n.phrase("That's a lot of documents in a short time. Try again later.", false),
  menu_needed: i18n.phrase("Add and confirm your menu with prices before you send the listing.", false),
  // errfirst-web-01: refusals that had no words yet
  no_rules: i18n.phrase("Set up your offer first: the days, times and tables.", false),
  setup_needed: i18n.phrase("Set your days, times and tables first.", false),
  document_needed: i18n.phrase("Add a photo of your ownership document first.", false),
  card_needed: i18n.phrase("Add a card first, so guests can book.", false),
  deal_not_live: i18n.phrase("Your listing needs to be live first.", false),
  terms_update_required: i18n.phrase("The Restaurant Terms changed. Read and accept them first.", false),
};
// errfirst-web-01 (owner 7 Dec 2026): a refusal that needs another step first gets a button to that step.
// [button words, where]: a section of Set up your listing (deal, page, menu, card, document, pledge), "billing", "terms"
// (the Restaurant Terms box) or "contact" (Early Bird's contact page, for a hold only Early Bird can lift).
export const ERR_STEP = {
  venue_exists: [i18n.phrase("Write to us", false), "contact"],   // web-ownplace65
  hidden_by_early_bird: [i18n.phrase("Contact Early Bird", false), "contact"], not_available: [i18n.phrase("Contact Early Bird", false), "contact"],
  listing_not_approved: [i18n.phrase("Set up your offer", false), "deal"], no_rules: [i18n.phrase("Set up your offer", false), "deal"],
  setup_needed: [i18n.phrase("Set your days and times", false), "deal"], day_without_tables: [i18n.phrase("Set your days and times", false), "deal"],
  deal_not_live: [i18n.phrase("Go to Set up your listing", false), "pledge"],
  page_needed: [i18n.phrase("Add a photo and description", false), "page"], menu_needed: [i18n.phrase("Add your menu", false), "menu"],
  pledge_required: [i18n.phrase("Go to Agree and send", false), "pledge"], bad_pledge: [i18n.phrase("Go to Agree and send", false), "pledge"],
  location_needed: [i18n.phrase("Put the pin on the map", false), "pin"],
  timezone_needed: [i18n.phrase("Choose your time zone", false), "timezone"],   // signup-abroad01
  document_needed: [i18n.phrase("Add your ownership document", false), "document"],
  card_required: [i18n.phrase("Contact Early Bird", false), "contact"], card_needed: [i18n.phrase("Add a card", false), "billing"],
  terms_required: [i18n.phrase("Read and accept the Terms", false), "terms"], terms_update_required: [i18n.phrase("Read and accept the Terms", false), "terms"],
};
const vidNow = () => (/^#\/biz\/(?:v|deal)\/([^/?#]+)/.exec(location.hash) || [])[1] || "";
export function errNote(e, vid = vidNow()) {
  const raw = `${e?.code || ""} ${e?.message || ""}`, n = note(errText(e));
  const k = Object.keys(ERR_STEP).find((c) => raw.includes(c)); if (!k) return n;
  const [label, where] = ERR_STEP[k];
  if (where !== "contact" && !vid) return n;
  if (where === "billing" && !window.EB_FEATURES?.billing) return n;   // no Billing tab on this site: the words alone
  const b = where === "terms" ? `<button class="btn line sm" type="button" data-errterms="${esc(vid)}">${esc(label)}</button>`
    : where === "contact" ? `<a class="btn line sm" href="/restaurants/contact/">${esc(label)}</a>`
    : where === "billing" ? `<a class="btn line sm" href="#/biz/v/${esc(vid)}?tab=billing">${esc(label)}</a>`
    : `<a class="btn line sm" href="#/biz/v/${esc(vid)}?open=${where}" data-errstep="${where}">${esc(label)}</a>`;
  return n.replace(/<\/div>$/, `<div class="btnrow">${b}</div></div>`);
}
// A step button on the page that has that step opens it in place; the Terms button opens the Terms box, then reloads.
document.addEventListener("click", async (ev) => {
  const a = ev.target?.closest?.("[data-errstep],[data-errterms]"); if (!a) return;
  if (a.dataset.errterms) {
    ev.preventDefault(); a.disabled = true;
    try { if (await (await onboarding()).termsGate(a.dataset.errterms, { force: true })) navigate(location.hash); } finally { a.disabled = false; }
    return;
  }
  const d = document.getElementById(`s-${a.dataset.errstep}`); if (!d) return;
  ev.preventDefault(); d.open = true; d.style.scrollMarginTop = "72px"; d.scrollIntoView({ behavior: "smooth", block: "start" });
});
/** settings-qa (30 Nov 2026): one tap = one save. Greys the form's buttons while `fn` runs, so a double tap can't
 *  make two offers, codes, dishes or requests. Returns false (does nothing) if the form is already saving. */
export async function busyForm(form, fn) {
  if (!form || form.dataset.busy) return false;
  form.dataset.busy = "1";
  const bs = [...form.querySelectorAll("button")]; bs.forEach((b) => (b.disabled = true));
  try { await fn(); } finally { delete form.dataset.busy; bs.forEach((b) => (b.disabled = false)); }
  return true;
}
export function errText(e) {
  const raw = `${e?.code || ""} ${e?.message || ""}${e?.details === "first_two_days_links" ? " first_two_days_links" : ""}`;   // web-ending09
  const m = /day_without_tables: ([A-Za-z, ]+)/.exec(raw);
  if (m) { const d = m[1].trim(); return i18n.phrase("Add at least one table on %@, or mark %@ closed.", false, `${d}`, `${d.includes(",") ? i18n.phrase("those days", true) : "it"}`); }
  const k = Object.keys(ERRS).find((c) => raw.includes(c));
  if (k) return ERRS[k];
  // owner-conflicts-03: a database timeout (57014, "canceling statement due to statement timeout") gets the same retry line
  if (/violates|constraint|relation "|column "|duplicate key|syntax error|permission denied|canceling statement|statement timeout/i.test(raw)) return i18n.phrase("Early Bird didn't answer just now. Try again in a minute.", false);   // venue-setup-fixes-01: no raw database text
  const f = friendly(e);   // errfirst-web-01: never "Something went wrong"; a failure we can't name gets a short retry line
  return /^Something went wrong/.test(f) || f === "That didn't go through. Please try again." ? i18n.phrase("Early Bird didn't answer just now. Try again in a minute.", false) : f;   // errfirst-web-02
}
export const note = (m, k = "err") => (m ? `<div class="msg ${k}" role="${k === "err" ? "alert" : "status"}">${esc(m)}</div>` : "");
export const uid = () => Auth.session()?.user?.id;
export const fname = (ext = "jpg") => `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}.${ext}`;

// Pictures: about 2,000 px on the long side as JPEG (what the automated document read and the photo rules ask for).
export async function prepareImage(file, max = 2000) {
  if (!/^image\/(jpeg|png|webp|heic|heif)$/i.test(file.type) && !/\.(jpe?g|png|webp|heic)$/i.test(file.name)) throw new Error(i18n.phrase("Choose a photo (JPEG, PNG or WebP).", false));
  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = () => rej(new Error(i18n.phrase("That picture couldn't be opened. Try a JPEG or PNG.", false))); i.src = url; });
    const w0 = img.naturalWidth, h0 = img.naturalHeight, k = Math.min(1, max / Math.max(w0, h0));
    // A JPEG that is already small enough is sent as it is (its camera details help the document check).
    if (k === 1 && file.type === "image/jpeg" && file.size < 3.4e6 && file.size > 20e3) return { blob: file, w: w0, h: h0 };
    const c = document.createElement("canvas"); c.width = Math.round(w0 * k); c.height = Math.round(h0 * k);
    c.getContext("2d").drawImage(img, 0, 0, c.width, c.height);
    let q = 0.88, blob = await new Promise((r) => c.toBlob(r, "image/jpeg", q));
    while (blob && blob.size > 3.4e6 && q > 0.5) { q -= 0.1; blob = await new Promise((r) => c.toBlob(r, "image/jpeg", q)); }
    return { blob, w: c.width, h: c.height };
  } finally { URL.revokeObjectURL(url); }
}
// web-paperphoto52 (owner, 31 Dec: "check that the things dont hit our server befoer being checked first"): the photo of a paper is looked at here, before it is sent. The same
// limits as the server's own scan (claim-doc-check, safety.ts): really a JPEG, PNG or WebP, 20 KB to 10 MB, 40 megapixels at most. prepareImage has already opened it as a picture
export async function checkPhoto({ blob, w, h }) {
  const b = new Uint8Array(await blob.slice(0, 12).arrayBuffer()), at = (i, ...x) => x.every((v, k) => b[i + k] === v);
  const type = at(0, 0xff, 0xd8, 0xff) ? "image/jpeg" : at(0, 0x89, 0x50, 0x4e, 0x47) ? "image/png" : at(0, 0x52, 0x49, 0x46, 0x46) && at(8, 0x57, 0x45, 0x42, 0x50) ? "image/webp" : "";
  if (!type || (blob.type && blob.type !== type)) throw new Error(i18n.phrase("That isn't a photo we can use. Try a JPEG, PNG or WebP.", false));
  if (blob.size < 20 * 1024 || !(w > 0 && h > 0)) throw new Error(i18n.phrase("That photo is too small to read. Take a new one of the whole page.", false));
  if (blob.size > 10 * 1024 * 1024 || w * h > 40e6) throw new Error(i18n.phrase("That photo is too big. Take a new one.", false));
}
export async function upload(bucket, path, blob) {
  const token = await Auth.token();
  const res = await fetch(`${CFG.url}/storage/v1/object/${bucket}/${path}`, {
    method: "POST", headers: { apikey: CFG.key, Authorization: `Bearer ${token}`, "Content-Type": blob.type || "image/jpeg" }, body: blob,
  }).catch(() => { throw new EB.ApiError("offline", i18n.phrase("No connection. Check your internet and try again.", false)); });
  if (!res.ok) { const j = await res.json().catch(() => ({})); throw new EB.ApiError("upload_failed", j.message || j.error || i18n.phrase("The upload didn't work. Try again.", false), res.status); }
}
export async function billingCall(body) {
  const token = await Auth.token();
  const res = await fetch(`${CFG.functionsUrl || CFG.url + "/functions/v1"}/billing`, {
    method: "POST", headers: { apikey: CFG.key, Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
    body: JSON.stringify(body),
  }).catch(() => { throw new EB.ApiError("offline", i18n.phrase("No connection. Check your internet and try again.", false)); });
  const out = await res.json().catch(() => ({}));
  if (!res.ok) throw new EB.ApiError(out.error || "billing_failed", out.error || i18n.phrase("Billing couldn't open. Try again.", false), res.status);
  return out;
}

// The screens live in three files (29 Nov 2026, split verbatim so builders can work in parallel):
//   onboarding.js: home, find / claim, add a restaurant, proof documents, terms
//   listing.js:    the listing setup (deal, page, menu, send)
//   portal.js:     the owner tabs (bookings, billing, guests, offers)
// They import this file by its plain path, so they are loaded here by their plain paths too (one copy of each module).
// web-paperphoto59: a phone that starts at the photo step comes from the app's own link, and the app keeps its question (onboarding.js, askAI). Never a computer, never after a reload
try { if (/[?&]open=document\b/.test(location.hash) && (/Mobile|Android/.test(navigator.userAgent) || navigator.maxTouchPoints > 1) && performance.getEntriesByType("navigation")[0]?.type !== "reload") sessionStorage.setItem("eb.docask", "1"); } catch { /* askAI asks when it can't read this */ }
const onboarding = () => import("./onboarding.js?v=global31");
const listing = () => import("./listing.js?v=global31");
const portal = () => import("./portal.js?v=global31");

/* ───────────────────────────── entry ───────────────────────────── */
// like-app-02 (owner, 17 Dec 2026 ~10:15 PM, on the web set-up: "optimized for iPhone … the UI doesn't feel native … the
// footer comes up … you have the logo twice on the same screen"): the set-up screens (sign-in, the questions, Find your
// restaurant, the offer) run in an app mode: no site header, footer, logo or legal row; a top bar like the app's (back
// chevron + title in one row); white everywhere; main buttons yellow and at the bottom with the safe area; system font.
const SETUP_CSS = `.eb-setup{background:#fff!important}
body.eb-setup #site-top,body.eb-setup #site-foot,body.eb-setup #dhead,body.eb-setup #dfoot,body.eb-setup .ob-top,body.eb-setup .ob-foot,body.eb-setup .ls-bgpage,body.eb-setup .ls-dim,body.eb-setup .owner-brand,body.eb-setup .owner-shell>.legal,body.eb-setup .ls-foot,body.eb-setup .ac-side{display:none!important}
body.eb-setup main,body.eb-setup main button,body.eb-setup main input,body.eb-setup main select{font-family:-apple-system,BlinkMacSystemFont,"SF Pro Text","SF Pro Display","Helvetica Neue",system-ui,sans-serif}
body.eb-setup main#app{padding:0!important;margin:0!important;max-width:none!important;background:#fff}
body.eb-setup .owner-shell,body.eb-setup main>.col{max-width:460px!important;width:100%;margin:0 auto!important;padding:0 22px!important;min-height:100dvh;background:#fff;display:flex;flex-direction:column;grid-template-columns:none!important}
body.eb-setup .owner-content{flex:1;display:flex;flex-direction:column;padding-top:env(safe-area-inset-top)}
.ebs-bar{display:flex;align-items:center;gap:12px;min-height:56px;margin:0 0 4px}
.ebs-back{flex:none;width:40px;height:40px;border-radius:50%;background:#fff;box-shadow:0 2px 10px rgba(20,23,31,.10);display:grid;place-items:center;color:#14171f;border:0;cursor:pointer;text-decoration:none}
.ebs-back svg{width:18px;height:18px}
.ebs-title{flex:1;min-width:0;margin:0;font-size:20px;font-weight:700;letter-spacing:-.3px;color:#14171f;line-height:1.2;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
body.eb-setup .ls-scene{background:#fff!important;min-height:100dvh;padding:0!important;display:block}
body.eb-setup .ls-panel{position:static!important;inset:auto!important;transform:none!important;max-width:460px;width:100%;margin:0 auto;box-shadow:none!important;border:0!important;border-radius:0!important;background:#fff!important;padding:env(safe-area-inset-top) 22px calc(14px + env(safe-area-inset-bottom))!important;min-height:100dvh;display:flex;flex-direction:column;max-height:none!important;overflow:visible!important}
body.eb-setup .ls-bar{padding:0!important;margin:0 0 6px!important;border:0!important}
body.eb-setup .ob-body{flex:1;display:flex;flex-direction:column}
body.eb-setup .ob-body>form{flex:1;display:flex;flex-direction:column}
body.eb-setup .ob-body h1,body.eb-setup .dsw h1.q,body.eb-setup .ac-owner h1{font-size:28px!important;font-weight:800!important;letter-spacing:-.8px!important;line-height:1.15!important;color:#14171f;margin:10px 0 6px!important}
body.eb-setup .survey-main{margin-top:auto!important;position:sticky;bottom:calc(48px + env(safe-area-inset-bottom));z-index:2}
body.eb-setup .survey-skip{position:sticky;bottom:env(safe-area-inset-bottom);background:#fff;width:100%;min-height:44px;z-index:2}
body.eb-setup .btn.block,body.eb-setup .survey-main,body.eb-setup .eck-save,body.eb-setup .dsw .btn,body.eb-setup .ac-owner .btn.lg{height:52px;border-radius:999px!important;background:#FFE450!important;color:#14171f!important;border:0!important;font-weight:700!important;font-size:17px!important;box-shadow:none!important}
body.eb-setup .dshead{min-height:56px;margin:0 0 4px!important;padding:0!important;border:0!important}
body.eb-setup .dsbrand img{display:none}
body.eb-setup .dsbrand{font-size:20px;font-weight:700;color:#14171f;letter-spacing:-.3px}
body.eb-setup .dsw .foot{position:sticky;bottom:0;background:rgba(255,255,255,.96);padding-bottom:calc(10px + env(safe-area-inset-bottom))}
body.eb-setup .eck-foot{padding-bottom:calc(10px + env(safe-area-inset-bottom))}
body.eb-setup .ac-owner{background:#fff!important}
body.eb-setup .ac-owner .ac-form{background:#fff!important;border:1px solid #e3e5ea!important;border-radius:18px!important;box-shadow:none!important;padding:18px 16px 16px!important}
body.eb-setup .ac-owner .ac-form .field input{border-radius:14px!important;border:0!important;background:#f2f3f5!important;height:52px;font-size:17px!important}
body.eb-setup .ac-owner .ac-form .btn.lg,body.eb-setup .ac-owner .ac-form #v-go{border-radius:999px!important;background:#FFE450!important;color:#14171f!important;font-weight:700!important;font-size:17px!important}
body.eb-setup .ac-owner .ac-form .btn.lg:disabled,body.eb-setup .ac-owner .ac-form #v-go:disabled{background:#FFE450!important;color:#14171f!important;opacity:.45}
body.eb-setup .ac-owner .ac-form .btnrow .btn,body.eb-setup .ac-owner .ac-pk .btn,body.eb-setup .ac-owner .boxes span{border-color:#e3e5ea!important;border-radius:14px!important}
body.eb-setup .ac-owner .ac-msg{border-radius:14px!important;border-left:0!important;background:#f2f3f5!important;color:#14171f!important}

body.eb-setup .survey-back{font-size:0!important;flex:none;width:40px;height:40px;border-radius:50%;background:#fff url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='%2314171f' stroke-width='2.2' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpath d='M15 5l-7 7 7 7'/%3E%3C/svg%3E") center/18px no-repeat;box-shadow:0 2px 10px rgba(20,23,31,.10);border:0;padding:0;cursor:pointer}
body.eb-setup .stepnum,body.eb-setup .hiw-d,body.eb-setup .ls-lead[data-set]{display:none!important}
body.eb-setup .ob-body a.link,body.eb-setup .ob-body .link b{color:#14171f!important}
body.eb-setup .ac-owner .ac-lead{font-size:15px;color:#5f6673}
body.eb-setup h1,body.eb-setup .ebs-title{text-wrap:balance}
.ebs-sr{position:absolute!important;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0);white-space:nowrap}
body.eb-setup .survey-progress{margin:2px 0 0!important}body.eb-setup .survey-progress span{position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0)}
body.eb-setup .survey-progress progress{display:block;width:100%;height:4px;border:0;border-radius:2px;background:#e3e5ea;-webkit-appearance:none;appearance:none;overflow:hidden}
body.eb-setup .survey-progress progress::-webkit-progress-bar{background:#e3e5ea;border-radius:2px}body.eb-setup .survey-progress progress::-webkit-progress-value{background:#14171f;border-radius:2px}
body.eb-setup .survey-choices{border:0;padding:0;margin:4px 0 0;display:flex;flex-direction:column;gap:10px}
body.eb-setup .survey-choice{display:flex!important;flex-direction:row-reverse;align-items:center;gap:12px;padding:14px 16px!important;border-radius:14px!important;background:#f2f3f5!important;border:1px solid #e3e5ea!important;font-size:17px;font-weight:500;color:#14171f;cursor:pointer;margin:0!important}
body.eb-setup .survey-choice span{flex:1}body.eb-setup .survey-choice:has(input:checked){border:2px solid #14171f!important;padding:13px 15px!important}
body.eb-setup .survey-choice input{-webkit-appearance:none;appearance:none;width:24px;height:24px;margin:0;flex:none;border:1.5px solid #14171f;border-radius:50%;background:#fff center/14px no-repeat}
body.eb-setup .survey-choice input:checked{background-color:#14171f;background-image:url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='white' stroke-width='3.2' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpath d='M5 12.5l4.5 4.5L19 7.5'/%3E%3C/svg%3E")}
body.eb-setup .survey-main[aria-disabled=true]{opacity:.45;cursor:default}
/* resto-preview-16: the pill sits under the title bar on set-up screens, clear of the pinned button */
body.eb-setup .toast{top:calc(72px + env(safe-area-inset-top));bottom:auto;transform:translate(-50%,-12px)}body.eb-setup .toast.on{transform:translate(-50%,0)}
/* resto-preview-17 (owner 18 Dec: "THE SAME PROGRESS BAR FROM THE APP ... EACH PART HAS THE BAR AND THEN THE NEXT BAR STARTS"):
   the app's DelightStepBar as one short bar per part of the set-up, side by side. Dark fill on light grey; never empty. */
.ebs-steps{display:flex;gap:6px;margin:6px 0 14px;padding:0}
.ebs-steps i{position:relative;flex:1;height:10px;border-radius:999px;background:#e3e5ea;overflow:hidden}
.ebs-steps b{position:absolute;left:0;top:0;bottom:0;width:var(--w,0%);min-width:10px;border-radius:999px;background:#14171f;transition:width .55s cubic-bezier(.2,.8,.2,1)}
.ebs-steps b::after{content:"";position:absolute;left:4px;right:4px;top:2px;height:2px;border-radius:999px;background:rgba(255,255,255,.28)}
.ebs-steps i.e b{display:none}
@keyframes ebsPop{0%{transform:scaleY(1)}35%{transform:scaleY(1.45)}100%{transform:scaleY(1)}}
.ebs-steps .sr{position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0)}
body.eb-setup.ebs-steps-on .survey-progress,body.eb-setup.ebs-steps-on .dsbar,body.eb-setup.ebs-steps-on .dsstep,body.eb-setup.ebs-steps-on #ob-step{display:none!important}
@media (prefers-reduced-motion:reduce){.ebs-steps b{transition:none}}
/* resto-preview-28: one bar for the whole set-up, a little taller, filling smoothly */
.ebs-one i{height:8px}.ebs-one b{min-width:8px;transition:width .7s cubic-bezier(.25,.8,.25,1)}
/* resto-preview-20 (owner 18 Dec: "some sort of like pay off for restraunts? And the number left?"): a count line under the
   bars, a reward card when a part's bar fills, and the chef bird finish. Dark on light, gold only on "% off". */
.ebs-count{margin:-8px 0 12px;font-size:12.5px;line-height:1.3;color:#6b7280;font-weight:600;letter-spacing:.01em}
.ebs-pay{display:flex;gap:12px;align-items:center;margin:0 0 14px;padding:12px 14px;background:#fff;border:1px solid #e3e5ea;border-radius:16px;box-shadow:0 8px 22px rgba(20,23,31,.08);opacity:0;transform:translateY(-8px) scale(.98);transition:opacity .32s ease,transform .42s cubic-bezier(.3,1.4,.5,1);overflow:hidden}
.ebs-pay.in{opacity:1;transform:none}
.ebs-pay.out{opacity:0;max-height:0;padding-top:0;padding-bottom:0;margin:0;border-width:0;transition:opacity .25s ease,max-height .35s ease .1s,padding .35s ease .1s,margin .35s ease .1s}
.ebs-pay .pi{flex:none;width:40px;height:40px;border-radius:12px;background:#14171f;color:#fff;display:grid;place-items:center;font-size:18px;font-weight:800;overflow:hidden}
.ebs-pay .pi img{width:100%;height:100%;object-fit:cover}
.ebs-pay .pt{flex:1;min-width:0}.ebs-pay b{display:block;font-size:15px;color:#14171f}.ebs-pay small{display:block;font-size:13px;color:#5b6170;margin-top:1px}
.ebs-mini{display:flex;gap:10px;align-items:center;margin-top:8px;padding:8px;border-radius:12px;background:#f4f5f7}
.ebs-mini .mp{flex:none;width:52px;height:52px;border-radius:10px;background:#d9dce2;overflow:hidden;display:grid;place-items:center;font-weight:800;color:#14171f}
.ebs-mini .mp img{width:100%;height:100%;object-fit:cover}
.ebs-mini .mn{font-size:14px;font-weight:700;color:#14171f;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.ebs-mini .md{display:inline-block;margin:3px 0 2px;padding:2px 8px;border-radius:999px;background:#EDC457;color:#14171f;font-size:12px;font-weight:800}
.ebs-mini .mt{display:block;font-size:12px;color:#5b6170}
.ebs-fin{position:fixed;inset:0;z-index:9999;background:#FBF6EC;display:flex;flex-direction:column;align-items:center;justify-content:center;padding:24px 28px calc(28px + env(safe-area-inset-bottom));text-align:center;transform:translateY(105%);transition:transform .4s cubic-bezier(.2,.8,.2,1)}
.ebs-fin.up{transform:none}.ebs-fin.down{transform:translateY(105%);transition:transform .3s ease-in}
.ebs-fin .fb{position:relative;width:190px;height:190px;margin-bottom:18px}
.ebs-fin .fb svg{position:relative;width:190px;height:190px;animation:ebsBob .32s ease-in-out infinite alternate}
@keyframes ebsBob{to{transform:translateY(-8%)}}
.ebs-fin .fb i{position:absolute;left:50%;top:50%;width:var(--d,8px);height:var(--d,8px);margin:-4px;border-radius:50%;background:var(--c);opacity:0;animation:ebsBurst .95s cubic-bezier(.15,.7,.3,1) .35s forwards}
@keyframes ebsBurst{0%{opacity:1;transform:translate(0,0) scale(.4)}70%{opacity:1}100%{opacity:0;transform:translate(var(--x),var(--y)) scale(1)}}
.ebs-fin h2{margin:0;font-size:30px;line-height:1.15;font-weight:800;color:#231F1C;letter-spacing:-.01em}
.ebs-fin p{margin:10px 0 0;font-size:16px;line-height:1.4;color:#5b5550;max-width:300px}
.ebs-fin button{margin-top:30px;width:100%;max-width:340px;height:52px;border:0;border-radius:999px;background:#14171f;color:#fff;font:700 17px/1 -apple-system,"SF Pro Text",system-ui,sans-serif}
@media (prefers-reduced-motion:reduce){.ebs-pay,.ebs-pay.out{transition:none;transform:none}.ebs-fin{transform:none;opacity:0;transition:opacity .2s}.ebs-fin.up{opacity:1}.ebs-fin.down{transform:none;opacity:0}.ebs-fin .fb svg,.ebs-fin .fb i{animation:none}}
body.eb-setup #bf-head>h1,body.eb-setup #bf-head>.ls-sub{position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0)}
body.eb-setup .ob-results .ls-rrow{display:flex!important;align-items:center;justify-content:space-between;gap:10px;width:100%;text-align:left;padding:14px!important;border:1px solid #e3e5ea!important;border-radius:16px!important;background:#fff!important;margin:10px 0 0!important}
body.eb-setup .ob-results .ls-rrow>div{flex:1;min-width:0;max-width:none!important;width:auto!important}body.eb-setup .ob-results .bizresult-action{position:static!important;margin:0!important;width:auto!important;transform:none!important}
body.eb-setup .ob-results .ls-rrow b{font-size:17px;font-weight:600;color:#14171f}body.eb-setup .ob-results .ls-rrow .small{font-size:13px;color:#5f6673}
body.eb-setup .bizresult-action,.ebs-pill{flex:none;display:inline-flex!important;align-items:center;height:36px!important;padding:0 14px!important;border-radius:999px!important;background:#14171f!important;color:#fff!important;border:0!important;font-size:14px!important;font-weight:600!important;white-space:nowrap}
body.eb-setup .ob-credit{margin:8px 0 0!important;font-size:12px}
.ebs-add{display:flex;align-items:center;justify-content:space-between;gap:10px;padding:14px;border:2px solid #14171f;border-radius:16px;margin:10px 0 0;text-decoration:none;color:#14171f}
.ebs-add span:first-child{display:flex;flex-direction:column;gap:2px}.ebs-add b{font-size:17px;font-weight:600}.ebs-add small{font-size:13px;color:#5f6673}
body.eb-setup .linkbtn.link,body.eb-setup .ob-body .linkbtn{color:#14171f!important;font-weight:600;text-decoration:underline}
body.eb-setup #bf-manual{margin:14px 0 0!important;font-size:15px;color:#5f6673}body.eb-setup #bf-manual a{color:#14171f;font-weight:600}
.ob-done h1,.ob-done h2{font-size:28px;font-weight:800;letter-spacing:-.8px;margin:10px 0 14px;color:#14171f}
.ob-dealcard{border:1px solid #e3e5ea;border-radius:14px;padding:12px 14px;margin:0 0 16px}.ob-dealcard .eck-lab{margin:0 0 4px;font-size:11px;font-weight:700;letter-spacing:.06em;color:#5f6673}.ob-dealline{margin:0;font-size:16px;font-weight:600;color:#14171f;line-height:1.4}
.ob-commit-lines{border:1px solid #e3e5ea;border-radius:16px;padding:14px;margin:0 0 18px;display:flex;flex-direction:column;gap:10px}
.ob-commit-lines p{margin:0;display:flex;gap:10px;font-size:16px;line-height:1.4;color:#14171f}.ob-commit-lines p::before{content:"";flex:none;width:14px;height:14px;margin-top:4px;background:url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='%231B6B33' stroke-width='3.4' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpath d='M4 12.5l5 5L20 6.5'/%3E%3C/svg%3E") center/contain no-repeat}
.ob-commit-q{font-size:22px;font-weight:700;letter-spacing:-.3px;line-height:1.25;color:#14171f;margin:0 0 10px}.ob-commit-terms{font-size:13px;line-height:1.45;color:#5f6673;margin:0}.ob-commit-terms a{color:#14171f;font-weight:600}
.ob-commit-foot{position:sticky;bottom:0;background:rgba(255,255,255,.97);padding:12px 0 calc(6px + env(safe-area-inset-bottom));margin-top:18px;display:flex;flex-direction:column;align-items:center;gap:4px}
.ob-commit-foot .btn.lg{width:100%}body.eb-setup .ob-commit-foot .ob-btn2{width:100%;height:52px;border-radius:999px;border:0;background:#f0f1f4;color:#14171f;font:inherit;font-size:17px;font-weight:600;cursor:pointer}
body.eb-setup .ob-wait{margin:0 0 12px;padding:12px 14px;border-radius:14px;background:#f0f1f4;color:#14171f;font-size:15px;line-height:1.45}.ob-commit-foot .linkbtn{min-height:44px}
/* like-app-08: the main button pinned at the bottom (watchPins) */
body.eb-setup .ebs-grow{display:flex!important;flex-direction:column!important;flex:1 0 auto}
body.eb-setup .ls-card.ebs-grow,body.eb-setup main.ebs-grow{min-height:calc(100dvh - 64px)}
body.eb-setup .ebs-pin{position:sticky;bottom:0;z-index:6;margin-top:auto!important;background:#fff;padding:12px 0 calc(10px + env(safe-area-inset-bottom));display:flex;flex-direction:column;align-items:stretch;gap:6px}
body.eb-setup .ebs-pin>.btn,body.eb-setup .ebs-pin>button.btn,body.eb-setup .ebs-pin>.eck-foot{width:100%;margin:0!important}
body.eb-setup .ebs-pin .eck-foot{position:static!important;margin:0!important;padding:0!important;border:0!important;box-shadow:none!important;background:none!important}
body.eb-setup .ebs-pin>p{margin:0;text-align:center}
body.eb-setup .ls-panel:has(.ebs-pin) .ls-foot{display:none}
/* like-app-07c (s584 shots): the restaurant page on the app's grey, white cards, name + ✕ in one row; the commitment's ticket */
body.eb-setup.rdy-grey,body.eb-setup.rdy-grey main#app,body.eb-setup.rdy-grey .ls-panel{background:#F2F2F7!important}
body.eb-setup.rdy-grey .ls-bar{display:none!important}
body.eb-setup .rdy-head{display:flex;align-items:center;gap:12px;margin:10px 0 12px}
body.eb-setup .rdy-head h1{flex:1;margin:0;font-size:32px;font-weight:800;letter-spacing:-.6px;line-height:1.1;color:#14171f}
body.eb-setup .rdy-x{flex:none;width:44px;height:44px;border-radius:50%;background:#fff;box-shadow:0 1px 6px rgba(0,0,0,.08);display:flex;align-items:center;justify-content:center;color:#14171f;text-decoration:none;font-size:20px}
body.eb-setup .rdy-strip{margin:0 0 10px;padding:9px 12px;border-radius:12px;background:#EAF5EC;color:#1B6B33;font-size:14px;font-weight:600}
body.eb-setup .rdy-strip.wait{background:#fff;color:#14171f;font-weight:500}
body.eb-setup .rdy-line{margin:0 4px 16px;color:#5f6673;font-size:15px;line-height:1.45}body.eb-setup .rdy-line.mgr{color:#14171f}
body.eb-setup.rdy-grey .rdy-list,body.eb-setup.rdy-grey .rdy-card{border:0}
body.eb-setup .cm-ticket{background:#1c1c1e;color:#fff;border-radius:22px;padding:16px 16px 6px;margin:0 0 12px}
body.eb-setup .cm-pct{display:inline-block;background:#EDC457;color:#1e1b19;font-weight:800;font-size:22px;letter-spacing:-.4px;padding:2px 8px;border-radius:8px}
body.eb-setup .cm-what{margin:6px 0 10px;font-size:21px;font-weight:700;line-height:1.25}
body.eb-setup .cm-kv{display:flex;justify-content:space-between;gap:12px;border-top:1px solid rgba(255,255,255,.16);padding:11px 0;font-size:15px}
body.eb-setup .cm-kv span{color:rgba(255,255,255,.7)}body.eb-setup .cm-kv b{font-weight:600;text-align:right}
body.eb-setup .cm-free{border:1px solid #e3e5ea;border-radius:16px;padding:14px;margin:0 0 12px;font-size:14px;line-height:1.45;color:#14171f}
body.eb-setup .ob-commit-terms a{text-decoration:none}
body.eb-setup .rdy-top{margin:2px 0 16px;padding:12px 14px;border-radius:14px;background:#EAF5EC;color:#14171f;font-size:15px;line-height:1.45}
body.eb-setup .rdy-top.wait{background:#f0f1f4}
body.eb-setup .rdy-lab{font-size:13px;font-weight:600;letter-spacing:.07em;color:#5f6673;margin:0 4px 8px}
body.eb-setup .rdy-list{border:1px solid #e3e5ea;border-radius:22px;padding:4px 16px;margin:0 0 14px;background:#fff}
body.eb-setup .rdy-row{display:flex;align-items:center;gap:12px;min-height:66px;padding:10px 0;color:#14171f;text-decoration:none}
body.eb-setup .rdy-row+.rdy-row{border-top:1px solid #e3e5ea}
body.eb-setup .rdy-dot{flex:none;width:26px;height:26px;border-radius:50%;border:2px solid #C9CDD6;box-sizing:border-box;display:flex;align-items:center;justify-content:center}
body.eb-setup .rdy-row.ok .rdy-dot{background:#1B6B33;border-color:#1B6B33}
body.eb-setup .rdy-row.ok .rdy-dot::after{content:"";width:12px;height:12px;background:url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='%23fff' stroke-width='4' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpath d='M4 12.5l5 5L20 6.5'/%3E%3C/svg%3E") center/contain no-repeat}
body.eb-setup .rdy-txt{flex:1;min-width:0}body.eb-setup .rdy-txt b{display:block;font-size:17px;font-weight:600}
body.eb-setup .rdy-txt span{display:block;font-size:14px;color:#5f6673;line-height:1.35;margin-top:1px}
body.eb-setup .rdy-chev{flex:none;width:8px;height:8px;border-right:2px solid #8a909c;border-top:2px solid #8a909c;transform:rotate(45deg);margin-right:4px}
body.eb-setup .rdy-start{flex:none;height:38px;padding:0 18px;border-radius:999px;background:#FFE450;color:#14171f;font-weight:700;font-size:15px;display:flex;align-items:center}
body.eb-setup .rdy-card{border:1px solid #e3e5ea;border-radius:22px;padding:16px;background:#fff}
body.eb-setup .rdy-card .btn.lg{width:100%}
body.eb-setup .btn.line.lg.block{background:#f0f1f4!important;color:#14171f!important;font-weight:600!important}body.eb-setup .rdy-off{display:flex;align-items:center;justify-content:center;width:100%;height:54px;border-radius:999px;background:#f0f1f4;color:#5f6673;font-weight:700;font-size:17px;border:0}
body.eb-setup .rdy-cap{text-align:center;color:#5f6673;font-size:15px;line-height:1.4;margin:10px 0 0}
body.eb-setup .rdy-card .ob-wait,body.eb-setup .rdy-ok{margin:0}body.eb-setup .rdy-ok{padding:12px 14px;border-radius:14px;background:#EAF5EC;font-size:15px;line-height:1.45}
body.eb-setup .rdy-card .ob-btn2{width:100%;height:52px;border-radius:999px;border:0;background:#f0f1f4;color:#14171f;font-size:17px;font-weight:600;margin-top:12px;display:flex;align-items:center;justify-content:center;text-decoration:none}
.ob-doneline{font-size:17px;line-height:1.45;color:#14171f;margin:0 0 18px}.ob-done .btn.lg{margin-top:10px}
.ob-minimap{height:170px;border-radius:14px;overflow:hidden;border:1px solid #e3e5ea;background:#f2f3f5}.ob-pinbox{margin:10px 0 16px}body.eb-setup .price-opt:has(input:checked){border-color:#14171f!important;box-shadow:none!important}body.eb-setup .price-opt input{accent-color:#14171f}.ob-pinbox p{margin:6px 0 0}
body.eb-setup .ac-owner .ac-form{border:0!important;padding:0!important;background:none!important}
body.eb-setup .ac-owner .ac-form .fine{font-size:11.5px!important;line-height:1.45;color:#8a909b!important;margin:12px 2px 0!important}
body.eb-setup .ac-owner .ac-form .fine a{color:#8a909b}
body.eb-setup .ac-owner .owner-content>h1{margin-top:14px!important}
body.eb-setup .ac-ebs{margin:0 0 4px}
@media (min-width:900px){body.eb-setup .owner-shell,body.eb-setup .ls-panel{padding-top:28px!important}}
body.eb-setup .ls-rlist{gap:10px}
body.eb-setup .ls-rlist .ls-rrow{background:#fff;border:1px solid #e3e5ea;border-radius:16px;padding:14px 16px;grid-template-columns:1fr auto auto;color:#14171f;text-decoration:none}
body.eb-setup .ls-rlist .ls-rrow b{font-size:17px;font-weight:600}
body.eb-setup .ls-rlist .ls-rrow .btn{display:none}
body.eb-setup .ls-rlist .ls-rrow::after{content:"";width:8px;height:8px;border-right:2px solid #9aa0ab;border-top:2px solid #9aa0ab;transform:rotate(45deg);margin-right:4px}
body.eb-setup .ls-st{background:#f0f1f4!important;color:#14171f!important;font-weight:600!important}
body.eb-setup .ls-st.live{background:#e7f6ec!important;color:#1f7a3a!important}
body.eb-setup .ls-st.bad{background:#fdecec!important;color:#b42318!important}
body.eb-setup a.link{color:#14171f!important;text-decoration:underline}
body.eb-setup .pt-app,body.eb-setup .pt-mtop{--paper:#fff;--well:#f5f6f8;--card:#fff;--line:#e3e5ea;--pale:#f0f1f4;--navy:#14171f;--slot:#14171f;--accent:#FFE450;--on-accent:#14171f;--btn:#FFE450;--on-btn:#14171f;font-family:-apple-system,BlinkMacSystemFont,"SF Pro Text","SF Pro Display","Helvetica Neue",system-ui,sans-serif}
body.eb-setup .pt-app *,body.eb-setup .pt-mtop *{font-family:inherit}
body.eb-setup .pt-app{background:#fff!important}
body.eb-setup .pt-card,body.eb-setup .pt-tiles,body.eb-setup .pt-skc{border:1px solid #e3e5ea;border-radius:16px}
body.eb-setup .pt-chart{background:#f5f6f8;border-radius:16px}
body.eb-setup .pt-dark{border-radius:16px}
body.eb-setup .pt-dot{background:#14171f}body.eb-setup .pt-bar i{background:#14171f}
body.eb-setup .pt-ico.c1{background:#f0f1f4}body.eb-setup .pt-st::before{background:#c7cad1}
body.eb-setup .biztabs a.on{color:#14171f}
body.eb-setup .pt-photos{border-radius:16px}body.eb-setup .pt-photos.strong{border:1px solid #e3e5ea}body.eb-setup .pt-photos.strong .pt-photos-ic{background:#f0f1f4;color:#14171f}
body.eb-setup .pt-app .btn{border-radius:999px}
body.eb-setup .mg-dot{background:#14171f}body.eb-setup .mg-line.us span{background:#14171f}
/* resto-preview-29: one step on its own while setting up (listing.js FOCUS) */
body.eb-setup .lp-fbar{display:flex;align-items:center;gap:14px;margin:4px 0 6px}body.eb-setup .lp-fbar h1{font-size:28px;font-weight:700;letter-spacing:-.02em;margin:0}
body.eb-setup .lp-focus>.lp-sub{margin:0 0 14px;color:#5b6170}
body.eb-setup .lp-focus .lp-check,body.eb-setup .lp-focus .lp-hero,body.eb-setup .lp-focus>.msg,body.eb-setup .lp-focus .lp-card,body.eb-setup .lp-focus .lp-sec,body.eb-setup .lp-focus>p.small{display:none}
body.eb-setup .lp-focus #mn-form{display:block}
body.eb-setup .lp-focus.f-page #s-page,body.eb-setup .lp-focus.f-page #s-menu,body.eb-setup .lp-focus.f-menu #s-page,body.eb-setup .lp-focus.f-menu #s-menu,body.eb-setup .lp-focus.f-deal #s-deal{display:block;border:1px solid #e3e5ea;border-radius:16px;margin:0 0 14px}
body.eb-setup .lp-focus .pt-photos{display:none}body.eb-setup .lp-focus .lp-sec>summary .n{display:none}body.eb-setup .lp-focus .lp-sec>summary{pointer-events:none}
body.eb-setup .lp-focus .btn{background:#fff;color:#14171f;border:1.5px solid #d8dce4;box-shadow:none}
body.eb-setup .lp-focus .btn:hover,body.eb-setup .lp-focus .btn:active{background:#f5f6f8;color:#14171f}
body.eb-setup .lp-focus .btn.lp-done{height:52px;border:0;border-radius:999px;background:#FFE450;color:#14171f;font-weight:700;font-size:17px;display:flex;align-items:center;justify-content:center;margin:22px 0 8px}
/* resto-preview-29: the questions */
body.eb-setup #survey-title:focus,body.eb-setup .ob-body h1:focus,body.eb-setup .ob-body h2:focus{outline:none}
body.eb-setup .survey-one .survey-main{display:none!important}
body.eb-setup .survey-main[aria-disabled=true]{opacity:1;background:#f1f2f4!important;color:#9aa0aa!important}
body.eb-setup #survey-form,body.eb-setup .how-items{padding-bottom:84px}
body.eb-setup .survey-main{box-shadow:0 0 0 14px #fff,0 18px 0 14px #fff}
`;
export const BACK_SVG = `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M15 5l-7 7 7 7"/></svg>`;
export function setupMode(on) {
  if (on && !document.getElementById("eb-setup-css")) { const st = document.createElement("style"); st.id = "eb-setup-css"; st.textContent = SETUP_CSS; document.head.appendChild(st); }
  document.body.classList.toggle("eb-setup", !!on);
  if (on) watchPins();
}
// like-app-08 (owner 17 Dec ~7:35 PM): "the main button pinned at the bottom on every step". Each set-up screen draws its own
// button (the sign-in in account.js, the offer in dealsetup.js), so one watcher pins them after each draw: the button (with
// what must stay next to it: the SMS consent under "Continue with your number", "Skip for now") moves into a bar stuck to the
// bottom, and the screen grows so a short screen puts it at the bottom too. The restaurant page (a page, not a step) isn't pinned.
const PIN_UNITS = [
  ["#p-go", (b) => [b, ...[...b.parentElement.children].slice([...b.parentElement.children].indexOf(b) + 1)]],   // + SMS consent
  ["#a-go", (b) => [b]],
  [".ob-body form button[type=submit].btn.lg", (b) => [b]],   // Claim / Add the restaurant
  [".eck-foot", (b) => [b]],   // Check your offer: Save + Skip; quiet grid: Save + It changes
  ["#cf-next", (b) => [b]], ["#cf-later", (b) => [b.closest("p") || b]],   // Confirm it's you
  ["#ol-find", (b) => [b]], ["#ol-yes", (b) => [b]], ["#ol-done", (b) => [b]],   // owner link
];
let pinObs = null, pinQueued = false;
function pinNow() {
  pinQueued = false;
  if (!document.body.classList.contains("eb-setup")) return;
  document.querySelectorAll(".ob-commit-foot:not(.ebs-pin)").forEach((f) => { f.classList.add("ebs-pin"); grow(f); });   // already a bottom bar
  for (const [sel, unit] of PIN_UNITS) {
    document.querySelectorAll(sel).forEach((b) => {
      if (b.closest(".ebs-pin") || b.closest(".rdy-card")) return;
      if (b.closest("details:not([open])")) return;   // agree-box-01: a button in a closed section is not pinned (it stretched the closed box)
      const nodes = unit(b).filter(Boolean), bar = document.createElement("div");
      bar.className = "ebs-pin"; nodes[0].before(bar); nodes.forEach((n) => bar.appendChild(n)); grow(bar);
    });
  }
}
function grow(el) {   // every box from the bar up to the screen's own column stretches, so the bar can sit at the bottom
  for (let p = el.parentElement; p && p !== document.body; p = p.parentElement) {
    p.classList.add("ebs-grow");
    if (p.matches(".ls-panel, .ls-card, main")) break;
  }
}
function watchPins() {
  if (pinObs) return;
  // resto-preview-22 (owner 18 Dec: "When u tick to make changes on the screen it like flashes"): pin in the same turn as the
  // redraw (a microtask, before the screen paints), not a task later; a frame without the pinned bar was the flash
  pinObs = new MutationObserver(() => { if (!pinQueued) { pinQueued = true; queueMicrotask(pinNow); } });
  pinObs.observe(document.body, { childList: true, subtree: true });
  pinNow();
}
// resto-preview-17 (owner 18 Dec 2026: "AND I WANT THE SAME PROGRESS BAR FROM THE APP PLEASE FOR THE WHOLE SET UP SO EACH PART HAS
// THE BAR AND THEN THE NEXT BAR STARTS"): one short bar per part, side by side, under the title bar of every set-up screen. The
// part's bar fills as the screens go by; when it is full it pops and the next part's bar starts. A bar is never empty (the app's
// DelightStepBar start, 0.12). Reduce Motion: no growth and no pop. The parts and where we are come from the route and the screen.
const SB_PARTS = [i18n.phrase("Questions", false), i18n.phrase("Account", false), i18n.phrase("Find your restaurant", false), i18n.phrase("Your offer", false), i18n.phrase("Proof", false), i18n.phrase("Agree", false)];
const SB_START = 0.12, SB_KEY = "eb.biz.setupbar";
function sbWhere() {
  const h = location.hash.replace(/^#/, ""), path = h.split("?")[0];
  const prog = document.querySelector(".survey-progress progress");
  if (prog) {   // the 7 questions, then the 2 How it works pages: 9 screens
    const how = !!document.querySelector(".how-progress"), n = Number(prog.value) || 1;
    return [0, ((how ? 7 + n : n) - 1) / 9];
  }
  // web-signinbar35: signing in to a restaurant they already have is no set-up (the same test as ownerSignIn in views/account.js)
  if (path === "/signin" && /^#\/biz(\/(v|deal)\/|$)/.test(new URLSearchParams(h.split("?")[1] || "").get("next") || "")) return null;
  if (path === "/signin" || (!Auth.session() && ["/biz/start", "/biz/find", "/biz/new"].includes(path)))
    return [1, document.querySelector('input[autocomplete="one-time-code"]') ? 0.5 : 0];
  if (path === "/biz/start" || path === "/biz/find") return [2, 0];
  if (path === "/biz/new") return [2, 0.5];
  if (path.startsWith("/biz/deal/")) {
    const d = document.querySelector(".dsbar"), now = Number(d?.getAttribute("aria-valuenow")), max = Number(d?.getAttribute("aria-valuemax"));
    return [3, d && max ? (now - 1) / max : 0.85];   // no part line: "Check your offer", the last look
  }
  if (path.startsWith("/biz/confirm/") || path.startsWith("/biz/claim/")) return [4, document.getElementById("cf-next") ? 0.5 : 0];
  if (path.startsWith("/biz/commit/")) return [5, document.getElementById("t-ok")?.checked ? 0.5 : 0];
  if (path.startsWith("/biz/ready/") || path.startsWith("/biz/done/")) return [6, 0];
  return null;
}
// resto-preview-28 (owner 18 Dec 2026: "REMOVE THE CHAPTERS FROM THE QUESTIONAIRES HAVE ONE BAR AND THE FILLING UP STUFF PLEASE
// I WANT ONE NICE BAR PLEASE"): one bar for the whole set-up, no chapter pieces, no pop and no card when a part ends. It fills
// smoothly from where you were to where you are. Each part takes a share of the bar by about how long it takes (SB_MIN).
const sbW = (f) => `${((SB_START + (1 - SB_START) * Math.min(1, Math.max(0, f))) * 100).toFixed(1)}%`;
const sbSum = (a) => a.reduce((x, y) => x + y, 0);
const sbLeft = () => { try { return !!window.EB_FEATURES?.guided && sessionStorage.getItem("eb.biz.guided") === "1"; } catch { return false; } };   // web-planchat28: from the form: steps left, not minutes
const sbAll = (part, frac) => sbLeft() && part > 1 ? [0, 0, 0.2, 0.35, 0.55, 0.8][part] + 0.1 * Math.min(1, Math.max(0, frac)) : (sbSum(SB_MIN.slice(0, part)) + SB_MIN[part] * Math.min(1, Math.max(0, frac))) / sbSum(SB_MIN);
const SB_MS = 700;
let sbQueued = false, sbRun = null;   // the fill under way: { from, to, t0 }
function sbDraw() {
  sbQueued = false;
  if (!document.body.classList.contains("eb-setup")) return;
  const host = document.querySelector(".ebs-bar, .ls-panel > .ls-bar, .dshead");
  const at = host && sbWhere();
  if (!at || at[0] > 5) { document.body.classList.remove("ebs-steps-on"); if (sbWhere()?.[0] === 6) sbFinish(); return; }   // resto-preview-20: the finish
  const [part, frac] = at, all = sbAll(part, frac), key = all.toFixed(4);
  const old = host.nextElementSibling?.classList.contains("ebs-steps") ? host.nextElementSibling : null;
  if (old && old.dataset.key === key) return;
  let prev = null; try { prev = JSON.parse(sessionStorage.getItem(SB_KEY) || "null"); } catch { /* storage may be off */ }
  try { sessionStorage.setItem(SB_KEY, JSON.stringify({ part, frac })); } catch { /* storage may be off */ }
  const calm = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches, now = Date.now();
  // a screen that draws twice (Loading…, then the page) carries on the fill that started under the first draw
  let from = null, ms = SB_MS;
  if (!calm && sbRun && Math.abs(sbRun.to - all) < 1e-6 && now - sbRun.t0 < SB_MS) {
    from = sbRun.from + (sbRun.to - sbRun.from) * ((now - sbRun.t0) / SB_MS); ms = SB_MS - (now - sbRun.t0);
  } else if (!calm && prev && Number.isFinite(prev.part) && prev.part <= 5) {
    const was = sbAll(prev.part, prev.frac); if (was < all) { from = was; sbRun = { from, to: all, t0: now }; }
  }
  const pct = Math.round(all * 100), bar = document.createElement("div");
  bar.className = "ebs-steps ebs-one"; bar.dataset.key = key;
  bar.setAttribute("role", "progressbar"); bar.setAttribute("aria-valuemin", "0"); bar.setAttribute("aria-valuemax", "100");
  bar.setAttribute("aria-valuenow", String(pct)); bar.setAttribute("aria-label", i18n.phrase("Set-up, %@% done", false, `${pct}`));
  bar.innerHTML = `<i><b style="--w:${sbW(from ?? all)}"></b></i>`;
  if (old) old.replaceWith(bar); else host.insertAdjacentElement("afterend", bar);
  document.body.classList.add("ebs-steps-on");
  // resto-preview-20: the count line under the bar (resto-preview-28: no "Part 3 of 6", only what is left)
  const cnt = bar.nextElementSibling?.classList.contains("ebs-count") ? bar.nextElementSibling : document.createElement("p");
  cnt.className = "ebs-count"; cnt.textContent = sbCount(part, frac); if (!cnt.isConnected) bar.insertAdjacentElement("afterend", cnt);
  if (from == null) return;
  const b = bar.firstChild.firstChild; b.style.transitionDuration = `${Math.max(120, Math.round(ms))}ms`;
  requestAnimationFrame(() => requestAnimationFrame(() => b.style.setProperty("--w", sbW(all))));
}
// resto-preview-20 (owner 18 Dec 2026: "The progress bar can we get some sort of like pay off for restraunts? And the number
// left?"): a count line under the bars ("Part 3 of 6 · 3 more after this · about 4 min"; in Questions, the questions left), a
// reward card when a part's bar fills (after its pop), matching the part, and the app's RestoFlow ending: the chef bird,
// cheering, on a cream page that rises ("You're live!" once live; "You're all set!" while we still check the photo).
const SB_MIN = [2, 1, 1, 2, 1, 1];   // about how many minutes each part takes
function sbCount(part, frac) {
  if (sbLeft() && part > 1) return i18n.phrase("%@ to go", false, `${[0, 0, 3, 3, 2, 1][part]}`);
  const mins = Math.max(1, Math.round(sbSum(SB_MIN.slice(part)) - SB_MIN[part] * frac));
  if (part === 0) {
    const prog = document.querySelector(".survey-progress progress"), how = !!document.querySelector(".how-progress");
    const n = Number(prog?.value) || 1, max = Number(prog?.max) || 7, left = max - n;
    return i18n.phrase("%@ · about %@ min to go", false, `${how ? i18n.phrase("How it works", true) : left > 0 ? i18n.phrase("%@ question%@ left", true, `${left}`, `${left === 1 ? "" : "s"}`) : i18n.phrase("Last question", true)}`, `${mins}`);
  }
  return i18n.phrase("About %@ min to go", false, `${mins}`);
}
const sbVenue = () => decodeURIComponent(location.hash.replace(/^#/, "").split("?")[0].split("/")[3] || "");
const SB_BIRD = ("<svg viewBox=\"-6 -14 112 112\" role=\"img\" aria-label=\"" + i18n.phrase("Chef bird cheering", true) + "\"><g fill=\"#553A27\"><polygon points=\"16,54 25,74 7,74\" transform=\"rotate(-100 16 64)\"/></g>\n  <rect x=\"43\" y=\"88.5\" width=\"4\" height=\"9\" rx=\"2\" fill=\"#D93B3B\"/><rect x=\"57\" y=\"88.5\" width=\"4\" height=\"9\" rx=\"2\" fill=\"#D93B3B\"/>\n  <ellipse cx=\"24\" cy=\"34\" rx=\"8\" ry=\"15\" fill=\"#553A27\" transform=\"rotate(-35 24 49)\"/>\n  <ellipse cx=\"50\" cy=\"56\" rx=\"36\" ry=\"35\" fill=\"#6B4A33\"/><ellipse cx=\"56\" cy=\"67\" rx=\"21\" ry=\"19\" fill=\"#FBF6EC\"/>\n  <g fill=\"#fff\" stroke=\"rgba(85,58,39,.35)\" stroke-width=\"1\"><circle cx=\"36\" cy=\"12\" r=\"12\"/><circle cx=\"64\" cy=\"12\" r=\"13\"/><circle cx=\"50\" cy=\"7\" r=\"15\"/></g>\n  <ellipse cx=\"50\" cy=\"15\" rx=\"20\" ry=\"9\" fill=\"#fff\"/><rect x=\"27\" y=\"19.5\" width=\"46\" height=\"13\" rx=\"3\" fill=\"#fff\" stroke=\"rgba(85,58,39,.35)\" stroke-width=\"1\" transform=\"rotate(-6 50 26)\"/>\n  <polygon points=\"54,54.5 74,54.5 64,67.5\" fill=\"#D93B3B\"/><circle cx=\"64\" cy=\"56\" r=\"4\" fill=\"#D93B3B\"/>\n  <g fill=\"none\" stroke=\"#231F1C\" stroke-width=\"3\" stroke-linecap=\"round\"><path d=\"M47 45 Q52 37 57 45\"/><path d=\"M63 45 Q68 37 73 45\"/></g>\n  <polygon points=\"78,41.5 82.5,54.5 73.5,54.5\" fill=\"#D93B3B\" transform=\"rotate(90 78 48)\"/><polygon points=\"76,50.5 79.5,61.5 72.5,61.5\" fill=\"#D93B3B\" transform=\"rotate(110 76 56)\"/>\n  <rect x=\"84\" y=\"9\" width=\"4\" height=\"26\" rx=\"2\" fill=\"#C8935A\" transform=\"rotate(20 86 22)\"/><ellipse cx=\"91\" cy=\"7\" rx=\"5.5\" ry=\"7.5\" fill=\"#C8935A\" stroke=\"#553A27\" stroke-width=\"1\" transform=\"rotate(20 91 7)\"/>\n  <ellipse cx=\"76\" cy=\"32\" rx=\"8\" ry=\"15\" fill=\"#553A27\" transform=\"rotate(40 76 47)\"/></svg>");
async function sbFinish() {
  const vid = sbVenue(); if (!vid) return;
  let prev = null; try { prev = JSON.parse(sessionStorage.getItem(SB_KEY) || "null"); } catch { /* storage may be off */ }
  if (prev?.part !== 5) return;   // only straight after Agree, once
  let agreed = false; try { agreed = sessionStorage.getItem(`eb.committed.${vid}`) === "1"; } catch { /* storage may be off */ }
  if (!agreed) return;   // venue-setup-fixes-01: opening the commitment page is not agreeing
  try { sessionStorage.setItem(SB_KEY, JSON.stringify({ part: 6, frac: 0 })); } catch { /* storage may be off */ }
  const ls = await rpc("listing_status", { p_venue: vid }).catch(() => null), live = !!ls?.live;
  // live-bookable-01: live, but its booking link has "I keep my Early Bird tables free" off = not "You're live!" (guests can't book yet)
  const vd = live ? await rpc("venue_deal", { p_venue: vid }).catch(() => null) : null, almost = !!(vd && String(vd.reservation_url || "").trim() && "tables_held" in vd && !vd.tables_held);
  // review-steps-01: sent for review, not live yet = the "while we review" steps (Congrats … Done) in place of "You're all set!", once
  if (!live || window.EB_FEATURES?.ending) { location.replace(`#/biz/wait/${encodeURIComponent(vid)}`); return; }   // web-ending09
  const C = ["#6B4A33", "#D93B3B", "#553A27", "#C8935A", "#14171f", "#b9bec8"];
  const dots = Array.from({ length: 16 }, (_, k) => { const a = (k / 16) * Math.PI * 2 + 0.2, r = 92 + (k % 3) * 16;
    return `<i style="--c:${C[k % C.length]};--d:${k % 3 ? 7 : 10}px;--x:${(Math.cos(a) * r).toFixed(0)}px;--y:${(Math.sin(a) * r - 10).toFixed(0)}px"></i>`; }).join("");
  const fin = document.createElement("div");
  fin.className = "ebs-fin"; fin.setAttribute("role", "dialog"); fin.setAttribute("aria-modal", "true"); fin.setAttribute("aria-labelledby", "ebs-fin-h");
  fin.innerHTML = `<div class="fb">${dots}${SB_BIRD}</div><h2 id="ebs-fin-h">${live && !almost ? i18n.phrase("You're live!", true) : i18n.phrase("You're all set!", true)}</h2>
    <p>${almost ? i18n.phrase("Almost live: tick “I keep my Early Bird tables free” so guests can book", true) : live ? i18n.phrase("Guests can find and book you now.", true) : i18n.phrase("You go live as soon as we approve your restaurant. We'll let you know.", true)}</p><button type="button">${i18n.ui("Done")}</button>`;
  document.body.appendChild(fin);
  requestAnimationFrame(() => requestAnimationFrame(() => fin.classList.add("up")));
  const close = () => { fin.classList.remove("up"); fin.classList.add("down"); setTimeout(() => fin.remove(), 320); };
  fin.querySelector("button").addEventListener("click", close); fin.querySelector("button").focus({ preventScroll: true });
}
// resto-preview-22: the bar and its count line go back in before the screen paints (a microtask), so a redraw never shows
// a frame without them
new MutationObserver(() => { if (!sbQueued) { sbQueued = true; queueMicrotask(sbDraw); } }).observe(document.documentElement, { childList: true, subtree: true });
document.addEventListener("change", (e) => { if (e.target?.id === "t-ok") { sbQueued = true; setTimeout(sbDraw, 0); } });
// like-app-08e: every restaurant page has the app look, signed in too ("Your restaurants" and a live restaurant's tabs)
const isSetupPath = (path, q) => path === "/biz" || path.startsWith("/biz/")
  || (path === "/signin" && String(q?.next || "").startsWith("#/biz"));
const setupFromHash = () => { const h = location.hash.replace(/^#/, ""), [path, qs] = h.split("?"); setupMode(isSetupPath(path || "/", Object.fromEntries(new URLSearchParams(qs || "")))); };
window.addEventListener("hashchange", setupFromHash);
const PLAN_PAGES = false;   // web-plan10: the switch for #/biz/plan and #/biz/week/<venue> (planpages.js). true only on the owner's own yes
export default async function bizRoute(path, q) {
  setupMode(isSetupPath(path, q));
  document.getElementById("app")?.classList.remove("ebs-grow");   // owner-web-portal-width-01: the last step's stretch, not this screen's
  if (path === "/biz") return (await onboarding()).viewBizHome();
  if (path === "/biz/why") { window.location.assign("/about/#restaurants"); return; }
  if (!Auth.session() && CFG.env !== "production" && path === "/biz/start" && ["find", "found", "google", "empty"].includes(q.preview)) return (await onboarding()).viewFind(q, true);
  if (!Auth.session() && CFG.env !== "production" && path === "/biz/new" && q.preview === "new") return (await onboarding()).viewNew(q);
  // resto-preview-15 (owner 18 Dec: "it didnt have the survey first"): signed out, the restaurant questions come before
  // "Set up your account"; the answers stay in this browser until sign-in (survey.js), then go to the account.
  if (!Auth.session() && ["/biz/start", "/biz/find", "/biz/new"].includes(path)) {
    const sv = await import("./survey.js" + new URL(import.meta.url).search);
    // owner-conflicts-03 (owner: the fit flow is "the official intake flow ... all roads lead from there"): signed out with no answers yet,
    // List your restaurant opens /restaurants/fit/, not a second question set. Its Create restaurant account comes back here with them.
    if (!sv.signedOutSurveyDone()) { location.replace("/restaurants/fit/"); return; }
  }
  if (path.startsWith("/biz/stop-emails/")) return (await import("./ending.js?v=global31")).stopMails(path.slice(17));   // web-ending09: the link in the email with the code, no sign-in
  if (!Auth.session()) return viewSignIn({ next: location.hash, preview: CFG.env !== "production" ? q.preview : "" });
  if (["/biz/start", "/biz/find", "/biz/new"].includes(path)) {
    const ob = await onboarding();
    const next = async () => path === "/biz/start" && q.form === "1" && window.EB_FEATURES?.guided ? (await import("./aftercode.js?v=global31")).default(q, (x) => ob.viewFind(x, true)) : path === "/biz/new" ? ob.viewNew(q) : ob.viewFind(q, path === "/biz/start");
    // like-app-05 (owner 17 Dec: "get them all the way to their first deal as fast as possible"): no questions before Find.
    // The restaurant questions are in the app (RestoFlowSurvey); survey.js stays for now but isn't asked on the web.
    // resto-preview-15: answers given before sign-up go to the account now.
    await import("./survey.js" + new URL(import.meta.url).search).then((m) => m.saveSignedOutSurvey()).catch(() => {});
    return next();
  }
  if (PLAN_PAGES && (path === "/biz/plan" || path.startsWith("/biz/week/"))) return (await import("./planpages.js" + new URL(import.meta.url).search)).default(path);
  if (path.startsWith("/biz/claim/")) return (await onboarding()).viewClaim(path.slice(11));
  // like-app-05: after the first offer, "Confirm it's you" (the proof photo), then the done screen
  if (path.startsWith("/biz/confirm/")) return (await onboarding()).viewConfirm(path.slice(13));
  if (path.startsWith("/biz/commit/")) return (await onboarding()).viewCommit(path.slice(12));
  // like-app-07b: an owner link (eatearlybird.com/o/<code> → #/biz/o/<code>, 1114), after sign-in like every set-up page
  if (path === "/biz/o" || path.startsWith("/biz/o/")) return (await onboarding()).viewOwnerLink(path.slice(7));
  if (path.startsWith("/biz/ready/")) return (await onboarding()).viewReady(path.slice(11));
  if (path.startsWith("/biz/done/")) return (await onboarding()).viewReady(path.slice(10));   // like-app-07: the done screen is gone
  // review-steps-01 (owner 25 Dec 2026): the "while we review" steps, right after a listing is sent for review (reviewsteps.js)
  if (path.startsWith("/biz/wait/") && window.EB_FEATURES?.ending && !q.at && !q.steps) return (await import("./ending.js?v=global31")).default(decodeURIComponent(path.slice(10)));   // web-ending09
  if (path.startsWith("/biz/wait/")) return (await import("./reviewsteps.js" + new URL(import.meta.url).search)).default(decodeURIComponent(path.slice(10)), q);
  if (path.startsWith("/biz/v/")) return viewVenue(path.slice(7), q);
  // The guided "set your deal" (0210, dealsetup.js): one question per screen.
  if (path.startsWith("/biz/deal/")) return (await import("./dealsetup.js" + new URL(import.meta.url).search)).default(path.slice(10), q, { upload, note, errText, back });
  return (await onboarding()).viewBizHome();
}
export const page = (inner) => showPage(`<div class="biz">${inner}</div>`, { wash: false, size: "bizwide" });
export const back = (href, label) => `<a class="bizback" href="${href}" aria-label="${esc(label)}" title="${esc(label)}">${ic("chevron")}</a>`;
export async function myClaims() { return (await rpc("my_venue_claims")) || []; }
export const claimFor = (claims, venueId) => claims.find((c) => c.venue_id === venueId && c.status !== "withdrawn" && c.status !== "rejected");

function viewWhy() {
  setTitle(i18n.phrase("How Early Bird makes you money", false));
  page(`${back("#/biz", Auth.session() ? i18n.phrase("Your restaurants", false) : i18n.phrase("List your restaurant", false))}${pitchHtml()}${finalCta()}`);
  wireEcon();
}

/* ───────────────────────────── what we offer restaurants, with the maths ───────────────────────────── */
// Owner, 21 Nov: show restaurants visually how a table that would sit empty still makes money: the full-price items each
// guest orders (a drink and/or a side, starter or dessert, the restaurant picks; 0275, 23 Nov), the food at half price, staff they pay anyway, a month of extra money from averages, the guest list they own,
// and that they choose the slow times while Early Bird does the marketing. Example numbers only; never the booking fee.
const EX = { tables: 2, perTable: 2, nights: 26, full: 75, main: 24, drink: 9, side: 11, foodPct: 30, drinkPct: 22, card: 3 };
// The full-price items (0275): a drink and/or one of side, starter or dessert. A second item makes each guest worth more but
// costs bookings: the backend's estimate (api.offer_impact's assumption) is about 20% fewer bookings for the second item.
export const EXTRA = { side: i18n.phrase("A side", false), starter: i18n.phrase("A starter", false), dessert: i18n.phrase("A dessert", false) };
const SECOND_ITEM_FACTOR = 0.8;
const PITCH = { drink: true, extra: "" };
export const usd = n => Math.abs(n) < 100 && n !== 0 ? i18n.money(Math.round(n*100), "USD") : i18n.money(Math.round(n)*100, "USD", true);
export function guestMaths(x, it = PITCH) {
  const d = it.drink ? x.drink : 0, e = it.extra ? x.side : 0, n = (it.drink ? 1 : 0) + (it.extra ? 1 : 0);
  const pays = x.main / 2 + d / 2 + e;   // food-and-drink-web-01: the drink is at the 50% too
  const ingredients = x.main * x.foodPct / 100 + d * x.drinkPct / 100 + e * x.foodPct / 100;
  const fees = pays * x.card / 100, earlyBird = 0, keep = pays - ingredients - fees - earlyBird;   // free-partner-biz-01: no Early Bird charge
  const guests = Math.round(x.tables * x.perTable * x.nights * x.full / 100 * (n > 1 ? SECOND_ITEM_FACTOR : 1));
  return { pays, ingredients, fees, earlyBird, keep, guests, sales: guests * pays, cost: guests * (ingredients + fees + earlyBird), net: guests * keep };
}
const setupContactHref = "../restaurants/contact/";
// Commercial model updated 24 Nov: no setup fee; restaurants pay $2 per finalized guest we bring (28 Nov: $2, was $1; the $1,080 annual plan removed by the owner 29 Nov).
// the item picker (pitch and deal editor): a drink on or off, plus nothing / a side / a starter / a dessert
export function itemPickHtml(it, pre) {
  return ("<label class=\"check\"><input type=\"checkbox\" id=\"" + `${pre}` + "-drink\" " + `${it.drink ? "checked" : ""}` + "><span>" + i18n.phrase("A drink", true) + "</span></label>\n    <label class=\"itextra\">" + i18n.phrase("Plus", true) + "<select id=\"" + `${pre}` + "-extra\"><option value=\"\">" + i18n.phrase("nothing else", true) + "</option>" + `${Object.entries(EXTRA).map(([k, l]) => `<option value="${k}" ${it.extra === k ? "selected" : ""}>${l.toLowerCase()}</option>`).join("")}` + "</select></label>");
}
export const readPick = (pre) => ({ drink: !!document.getElementById(pre + "-drink")?.checked, extra: document.getElementById(pre + "-extra")?.value || "" });
function billHtml(x, it) {
  const g = guestMaths(x, it);
  return ("<div class=\"ebill-h\"><span class=\"badge\">" + i18n.phrase("50% instant savings on food and drink", true) + "</span>" + `${""}` + "<span class=\"small muted\">" + i18n.phrase("Example, per guest", true) + "</span></div>\n      " + `${it.drink ? ("<div><span>" + i18n.phrase("Drink", true) + "</span><span><s>" + `${usd(x.drink)}` + "</s> " + `${usd(x.drink / 2)}` + "</span></div>") : ""}` + "\n      " + `${it.extra ? ("<div><span>" + i18n.phrase("%@, at full price", true, `${EXTRA[it.extra].slice(2).replace(/^./, (c) => c.toUpperCase())}`) + "</span><span>" + `${usd(x.side)}` + "</span></div>") : ""}` + "\n      <div><span>" + i18n.phrase("Food", true) + "</span><span><s>" + `${usd(x.main)}` + "</s> " + `${usd(x.main / 2)}` + "</span></div>\n      <div class=\"tot\"><span>" + i18n.phrase("The guest spends with you", true) + "</span><span>" + `${usd(g.pays)}` + "</span></div>\n      <div class=\"minus\"><span>" + i18n.phrase("Ingredients", true) + "</span><span>−" + `${usd(g.ingredients)}` + "</span></div>\n      <div class=\"minus\"><span>" + i18n.phrase("Card fees", true) + "</span><span>−" + `${usd(g.fees)}` + "</span></div>\n      <div class=\"keep\"><span>" + i18n.phrase("You keep", true) + "</span><span>" + `${usd(g.keep)}` + "</span></div>");
}
// what the choice does, against one drink (the usual choice): per guest and bookings, labelled an estimate
function impactLine(x, it) {
  const n = (it.drink ? 1 : 0) + (it.extra ? 1 : 0);
  const base = guestMaths(x, { drink: true, extra: "" }), g = guestMaths(x, it);
  if (n === 2) return ("<b>" + i18n.phrase("Asking for a second item:", true) + "</b> " + i18n.phrase("each guest spends about %@ more, but fewer may book: our estimate is about %@% fewer bookings. An estimate; we haven't measured this yet.", true, `${usd(g.pays - base.pays)}`, `${Math.round((1 - SECOND_ITEM_FACTOR) * 100)}`));
  if (n === 0) return ("<b>" + i18n.phrase("Nothing extra:", true) + "</b> " + i18n.phrase("each guest spends about %@ less than with a drink.", true, `${usd(base.pays - g.pays)}`));
  return i18n.phrase("The staff, rent and power are paid either way.", false);
}
// simp-web-biz-01 (simp-08, simp-43, simp-54): no promise title, no full-price rule text, no "next time they pay full price"
function pitchHtml() {
  const g = guestMaths(EX);
  const slot = (t, k) => `<span class="eslot ${k}">${t}</span>`;
  return ("<div class=\"pitch\">\n  <section class=\"p-hero\">\n    <span class=\"p-eyebrow\">" + i18n.phrase("Early Bird for restaurants", true) + "</span>\n    <h1>" + i18n.phrase("Pick your times. Guests book your tables for up to 50% off.", true) + "</h1>\n    <p class=\"p-lede\">" + i18n.phrase("See what two tables could bring in.", true) + "</p>\n    <p class=\"p-sub\">" + i18n.phrase("There is no setup fee.", true) + "</p>\n    <div class=\"p-ctas\"><a class=\"btn\" href=\"" + `${setupContactHref}` + "\" data-ev=\"biz-setup\">" + i18n.phrase("We'll set it up", true) + "</a><button class=\"btn pale\" type=\"button\" id=\"to-calc\" data-ev=\"biz-calc\">" + i18n.phrase("Work out yours", true) + "</button></div>\n  </section>\n\n  <section class=\"p-pillars\">\n    <div>" + `${ic("tag")}` + "<b>" + i18n.phrase("Restaurant pricing", true) + "</b><span>" + i18n.phrase("Listing is free. No fees, no card, no monthly plan. Guests pay Early Bird a small fee for the voucher.", true) + "</span></div>\n    <div>" + `${ic("card")}` + "<b>" + i18n.phrase("Extra revenue", true) + "</b><span>" + i18n.phrase("Money from tables that would sit empty, served by staff you're already paying.", true) + "</span></div>\n    <div>" + `${ic("person")}` + "<b>" + i18n.phrase("Your guests", true) + "</b><span>" + i18n.phrase("See how many guests book, save you and come back. Reach them with messages in Early Bird.", true) + "</span></div>\n  </section>\n\n  <section class=\"p-sec\">\n    <h2 class=\"p-h2\">" + i18n.phrase("Who pays what", true) + "</h2>\n    <div class=\"p-who\">\n      <div><span>" + i18n.phrase("You pay", true) + "</span><b class=\"sm\">" + i18n.phrase("Nothing", true) + "</b><em>" + i18n.phrase("Listing is free: no fees, no card, no monthly plan.", true) + "</em></div>\n      <div><span>" + i18n.phrase("Guests pay", true) + "</span><b class=\"sm\">" + i18n.phrase("A small voucher fee", true) + "</b><em>" + i18n.phrase("They pay it to Early Bird.", true) + "</em></div>\n      <div class=\"keep\"><span>" + i18n.phrase("You keep", true) + "</span><b class=\"sm\">" + i18n.phrase("Every dollar they spend", true) + "</b><em>" + i18n.phrase("On food and drink, at your till.", true) + "</em></div>\n    </div>\n  </section>\n\n  <section class=\"p-sec\">\n    <h2 class=\"p-h2\">" + i18n.phrase("One guest, one empty seat filled", true) + "</h2>\n    <div class=\"ebill p-bill\" id=\"p-bill\">" + `${billHtml(EX, PITCH)}` + "</div>\n    <p class=\"p-note\">" + i18n.phrase("Results vary, subject to local consumer traffic.", true) + "</p>\n    <p class=\"p-note\" id=\"p-impact\" style=\"display:none\">" + `${impactLine(EX, PITCH)}` + "</p>\n  </section>\n\n  <section class=\"p-sec p-calc\" id=\"ecalc\">\n    <h2 class=\"p-h2\">" + i18n.phrase("What empty tables cost you", true) + "</h2>\n    <div class=\"eresult\">\n      <span class=\"r-lead\">" + i18n.phrase("Example: estimated monthly earnings", true) + "</span>\n      <b class=\"r-big\" id=\"r-net\">" + `${usd(g.net)}` + "</b>\n      <span class=\"r-year\"><b id=\"r-year\">" + `${usd(g.net * 12)}` + "</b> " + i18n.phrase("a year", true) + "</span>\n      <div class=\"r-lines\"><span><b id=\"r-guests\">" + `${g.guests}` + "</b> " + i18n.phrase("guests", true) + "</span><span><b id=\"r-sales\">" + `${usd(g.sales)}` + "</b> " + i18n.phrase("in sales", true) + "</span><span><b id=\"r-cost\">−" + `${usd(g.cost)}` + "</b> " + i18n.phrase("ingredients and card fees", true) + "</span></div>\n    </div>\n    <p class=\"p-note\">" + i18n.phrase("Results vary, subject to local consumer traffic.", true) + "</p>\n    <div class=\"ecalc-in\">\n      " + `${[["tables", i18n.phrase("Offer tables each evening", false), 1, 10, 1, ""], ["perTable", i18n.phrase("Diners per table", false), 1, 6, 1, ""], ["nights", i18n.phrase("Evenings a month", false), 4, 31, 1, ""], ["full", i18n.phrase("How often they're booked", false), 20, 100, 5, "%"]].map(rng).join("")}` + "\n    </div>\n    <details class=\"p-more\"><summary>" + i18n.phrase("Your prices and costs", true) + "</summary><div class=\"ecalc-in\">\n      " + `${[["main", i18n.phrase("Average food per guest", false), 10, 60, 1, "$"], ["drink", i18n.phrase("Average drink", false), 3, 25, 1, "$"], ["side", i18n.phrase("Average side, starter or dessert", false), 4, 25, 1, "$"], ["foodPct", i18n.phrase("Food cost", false), 20, 45, 1, "%"], ["drinkPct", i18n.phrase("Drink cost", false), 10, 40, 1, "%"]].map(rng).join("")}` + "\n    </div></details>\n    <p class=\"p-note\">" + i18n.phrase("Listing is free. No fees, no card, no monthly plan. Guests pay Early Bird a small fee for the voucher.", true) + "</p>\n  </section>\n\n  <section class=\"p-sec\">\n    <h2 class=\"p-h2\">" + i18n.phrase("You choose the times", true) + "</h2>\n    <p class=\"p-p\">Pick the days, the early window and how many tables. Your busy hours stay full price. We market your tables in the Early Bird app and on eatearlybird.com.</p>\n    <div class=\"etimeline\" aria-label=\"" + i18n.phrase("An evening at your restaurant", true) + "\">\n      " + `${[["5:00", "Early Bird", "eb"], ["5:30", "Early Bird", "eb"], ["6:00", "Early Bird", "eb"], ["6:30", i18n.phrase("Filling up", false), "mid"], ["7:00", i18n.phrase("Full price", false), "full"], ["8:00", i18n.phrase("Full price", false), "full"]].map(([t, l, k]) => `<div><span class="elabel">${t}</span>${slot(l, k)}</div>`).join("")}` + "</div>\n    <div class=\"ephone\"><div class=\"ephone-card\"><div class=\"ephone-top\"><span class=\"ephone-img\">" + `${ic("fork")}` + "</span><div><b>" + `${i18n.ui("Your restaurant")}` + "</b><span>" + i18n.phrase("How diners see your offer", true) + "</span></div></div>\n      <div class=\"days ephone-days\">" + `${[i18n.phrase("Today", false), i18n.phrase("Sat", false), i18n.phrase("Sun", false), i18n.phrase("Mon", false)].map((d, i) => ("<div class=\"dcol " + `${i % 2 ? "alt" : ""}` + "\"><div class=\"dh\"><span>" + `${d}` + "</span></div><span class=\"badge\">" + i18n.phrase("50% off", true) + "</span><span class=\"slot\">5:00PM</span><span class=\"slot\">5:30PM</span><span class=\"slot\">6:00PM</span></div>")).join("")}` + "</div></div></div>\n  </section>\n\n  <section class=\"p-sec\">\n    <h2 class=\"p-h2\">" + i18n.phrase("Your guests. Your relationship.", true) + "</h2>\n    <p class=\"p-p\">" + i18n.phrase("Guests who join show on your guest list by first name. You reach them with messages in Early Bird.", true) + "</p>\n  </section>\n  </div>");
}
function rng([k, l, mn, mx, st, u]) {
  return `<label class="erange"><span>${l}</span><output id="o-${k}">${u === "$" ? i18n.money(Math.round(Number(EX[k]) * 100), "USD", true) : i18n.number(EX[k]) + u}</output><input type="range" id="e-${k}" min="${mn}" max="${mx}" step="${st}" value="${EX[k]}" data-u="${u}"></label>`;
}
function finalCta() {
  return ("<section class=\"p-final\"><h2>" + i18n.phrase("Tell us your restaurant. We'll build it for you.", true) + "</h2><p>" + i18n.phrase("No setup fee. Nothing goes live until you approve it.", true) + "</p>\n    <a class=\"btn\" href=\"" + `${setupContactHref}` + "\" data-ev=\"biz-setup\">" + i18n.phrase("We'll set it up", true) + "</a>\n    <p class=\"small\"><a href=\"../restaurant-terms.html\">" + i18n.phrase("Restaurant Terms", true) + "</a> · <a href=\"../support.html\">" + i18n.phrase("Questions? Ask us", true) + "</a></p></section>");
}
function wireEcon() {
  const box = document.getElementById("ecalc"); if (!box) return;
  const tc = document.getElementById("to-calc"); if (tc) tc.onclick = () => box.scrollIntoView({ behavior: "smooth", block: "start" });
  const calc = () => {
    const x = { ...EX };
    box.querySelectorAll("input[type=range]").forEach((r) => { const k = r.id.slice(2); x[k] = +r.value; const u = r.dataset.u; document.getElementById("o-" + k).textContent = u === "$" ? i18n.money(Math.round(Number(r.value) * 100), "USD", true) : i18n.number(r.value) + u; });
    Object.assign(PITCH, readPick("p"));
    const g = guestMaths(x, PITCH);
    document.getElementById("p-bill").innerHTML = billHtml(x, PITCH);
    document.getElementById("p-impact").innerHTML = impactLine(x, PITCH);
    document.getElementById("r-guests").textContent = g.guests.toLocaleString(i18n.locale);
    document.getElementById("r-sales").textContent = usd(g.sales);
    document.getElementById("r-cost").textContent = "−" + usd(g.cost);
    document.getElementById("r-net").textContent = usd(g.net);
    document.getElementById("r-year").textContent = usd(g.net * 12);
  };
  box.querySelectorAll("input[type=range]").forEach((r) => { r.oninput = calc; });
  ["p-drink", "p-extra"].forEach((id) => { const el = document.getElementById(id); if (el) el.onchange = calc; });
}

export function confirmInline(id, text) { const b = document.getElementById(id); if (b.dataset.armed) return true; b.dataset.armed = "1"; b.textContent = text; return false; }

/* ───────────────────────────── a restaurant: setup or one of the owner tabs ───────────────────────────── */
export async function viewVenue(venueId, q) {
  // like-app-08e: a restaurant still setting up opens its app-style page (#/biz/ready/<id>), not the old numbered steps.
  // Its rows still open the sections here (?open=…); a live or approved restaurant keeps its tabs.
  if (!q.tab && ["terms", "timezone", "pin"].includes(q.open)) return (await import("./ownersteps.js" + new URL(import.meta.url).search)).default(venueId, q);   // web-ownersteps31
  if (!q.tab && !q.open) {
    const ls = await rpc("listing_status", { p_venue: venueId }).catch(() => null);
    if (ls && !ls.live && ls.status !== "approved") { location.replace(`#/biz/ready/${encodeURIComponent(venueId)}`); return; }
  }
  if (q.tab === "bookings") return (await portal()).viewBookingsTab(venueId, q);
  if (q.tab === "guests") return (await portal()).viewGuestsTab(venueId, q);
  if (q.tab === "offers") return (await portal()).viewOffersTab(venueId, q);
  if (q.tab === "messages" && window.EB_FEATURES?.messages) return (await portal()).viewMessagesTab(venueId, q);
  if ((q.tab === "retention" || q.tab === "perks") && window.EB_FEATURES?.retention) return (await import("./retention.js?v=global31")).default(venueId, q);   // EB Perks: perks-buy-web-10
  if (q.tab === "billing" && window.EB_FEATURES?.billing) return (await portal()).viewBillingTab(venueId, q); // hidden on live: no Billing tab there, billing function not deployed
  if (["results", "likes", "guest", "reviews", "codes", "statement"].includes(q.tab)) return (await portal()).viewMoreTab(venueId, q);
  return (await listing()).viewSetup(venueId, q);
}

/* ───────────────────────────── after going live: bookings, check-in, guests, offers ───────────────────────────── */
export const tabsHtml = (vid, on) => `<nav class="biztabs" aria-label="${i18n.ui("Your restaurant")}">${[["bookings", i18n.phrase("Bookings", false), "cal"], ["guests", i18n.phrase("Guests", false), "person"], ["offers", i18n.phrase("Rewards for guests", false), "tag"], ...(window.EB_FEATURES?.billing ? [["billing", i18n.phrase("Billing", false), "card"]] : []), ["setup", i18n.phrase("Listing", false), "store"]]
  .map(([k, l, i]) => `<a href="#/biz/v/${vid}${k === "setup" ? "" : "?tab=" + k}" class="${k === on ? "on" : ""}" ${k === on ? 'aria-current="page"' : ""}>${ic(i)}<span>${l}</span></a>`).join("")}</nav>`;
export async function venueHead(vid, on) {
  const prof = await rpc("venue_profile", { p_venue: vid }).catch(() => null);
  return `${back("#/biz", i18n.phrase("Your restaurants", false))}<h1 class="display bizt">${esc(prof?.name || i18n.phrase("Your restaurant", false))}</h1>${tabsHtml(vid, on)}`;
}
