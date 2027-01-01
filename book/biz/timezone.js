// signup-abroad01 (29 Dec 2026): the restaurant's time zone. Asked at sign-up while the server's switch listing.signup_abroad is on, and on the
// listing page when the server says timezone_needed.
// web-findplace80 (owner, 1 Jan 2027: "the country selector needs usa at the top and the time zone needs to use the standard ones and collect it automatically"):
// found by itself, in this order: Google's details for the place, the state in the address, the country if it has one zone, this phone's or computer's own setting
// (read here; only the zone shown goes to our server, as the restaurant's). They see it in one line and can change it. Only when none of these tells is there a list, and it has the standard zones.
import i18n from "../language.js?v=global34";
import { note, errNote } from "./biz.js?v=global34";
const { rpc, esc, toast } = window.EB;
const SEL = "-webkit-appearance:none;appearance:none;padding-right:44px;background-repeat:no-repeat;background-position:right 16px center;background-image:url(&quot;data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='12' height='8'%3E%3Cpath d='M1 1l5 5 5-5' fill='none' stroke='%23666' stroke-width='2'/%3E%3C/svg%3E&quot;)";   // as tall as the other fields
let on = null;
export const abroadOn = () => on ||= rpc("signup_abroad").then((r) => r === true, () => false);   // a server without it: off
const zones = () => { try { return Intl.supportedValuesOf("timeZone").filter((z) => z.includes("/") && !z.startsWith("Etc/")); } catch { return []; } };
const lang = () => document.documentElement.lang || undefined;
const timeIn = (z) => { try { return new Date().toLocaleTimeString(lang(), { timeZone: z, hour: "numeric", minute: "2-digit" }); } catch { return ""; } };
/* the seven of the US, by their usual names */
const US7 = [["America/New_York", i18n.phrase("Eastern time", false)], ["America/Chicago", i18n.phrase("Central time", false)], ["America/Denver", i18n.phrase("Mountain time", false)], ["America/Phoenix", i18n.phrase("Arizona time", false)], ["America/Los_Angeles", i18n.phrase("Pacific time", false)], ["America/Anchorage", i18n.phrase("Alaska time", false)], ["Pacific/Honolulu", i18n.phrase("Hawaii time", false)]];
const [ET, CT, MT, AZ, PT, AK, HI] = US7.map((x) => x[0]);
/* states by zone; two = part of the state has the other one. Most of it first. Arizona: the Navajo Nation has Mountain time; Google says so, or they change it */
const STATES = { AL: [CT], AK: [AK], AR: [CT], AZ: [AZ], CA: [PT], CO: [MT], CT: [ET], DC: [ET], DE: [ET], FL: [ET, CT], GA: [ET], HI: [HI], IA: [CT], ID: [MT, PT], IL: [CT], IN: [ET, CT], KS: [CT, MT], KY: [ET, CT], LA: [CT], MA: [ET], MD: [ET], ME: [ET], MI: [ET, CT], MN: [CT], MO: [CT], MS: [CT], MT: [MT], NC: [ET], ND: [CT, MT], NE: [CT, MT], NH: [ET], NJ: [ET], NM: [MT], NV: [PT, MT], NY: [ET], OH: [ET], OK: [CT], OR: [PT, MT], PA: [ET], RI: [ET], SC: [ET], SD: [CT, MT], TN: [CT, ET], TX: [CT, MT], UT: [MT], VA: [ET], VT: [ET], WA: [PT], WI: [CT], WV: [ET], WY: [MT] };
const stateOf = (adr) => { const m = /(?:^|[\s,])([A-Z]{2})\.?(?:[\s,]+\d{5}(?:-\d{4})?)?(?:[\s,]+(?:USA|US|U\.S\.A?\.?|United States(?: of America)?))?[\s,.]*$/i.exec(String(adr || "").trim()), k = m ? m[1].toUpperCase() : ""; return STATES[k] && (m[1] === k || /\d{5}/.test(m[0])) ? k : ""; };
const clockOf = (z) => { try { return [0, 6].map((m) => new Date(Date.UTC(2027, m, 15, 12)).toLocaleString("en-US", { timeZone: z, hour: "2-digit", hourCycle: "h23", day: "2-digit", minute: "2-digit" })).join("|"); } catch { return ""; } };
const as7 = (z) => { const k = /^(America|Pacific|US)\//.test(z || "") ? clockOf(z) : ""; return k && US7.find((x) => clockOf(x[0]) === k)?.[0] || ""; };   // America/Detroit = Eastern
const mine = () => { try { return Intl.DateTimeFormat().resolvedOptions().timeZone || ""; } catch { return ""; } };
const zonesOf = (c) => { try { const l = new Intl.Locale("und", { region: c }); return (l.getTimeZones ? l.getTimeZones() : l.timeZones) || []; } catch { return []; } };
/* the country this phone or computer is set to. America/Mexico_City has an American clock too, so the zone's own country comes first */
const US_OWN = /^(US\/|Pacific\/Honolulu$|America\/(New_York|Detroit|Chicago|Denver|Boise|Phoenix|Los_Angeles|Anchorage|Juneau|Sitka|Nome|Adak|Yakutat|Metlakatla|Menominee|Indiana\/|Kentucky\/|North_Dakota\/))/;
export const landHere = () => { const z = mine(); return !z ? "" : US_OWN.test(z) ? "US" : LAND.find((c) => c !== "US" && zonesOf(c).includes(z)) || ""; };
/* a place's country: as the search says; our own directory and an address that ends in a US state are in the US; "" = not known */
export const landOf = (a) => a?.country || (a?.source === "venuu" || stateOf(a?.address) ? "US" : "");
export function zoneOf(country, address, zone = "") {
  if (timeIn(zone) && /\//.test(zone || "")) return zone;
  const here = mine();
  if (country === "US") { const k = stateOf(address), L = STATES[k] || [], m = as7(here); if (L.length === 1) return L[0]; return (L.length ? L.includes(m) : US_OWN.test(here)) ? m : ""; }
  const L = country ? zonesOf(country) : []; return L.length === 1 ? L[0] : L.includes(here) ? here : "";
}
const zoneName = (z) => US7.find((x) => x[0] === (US_OWN.test(z) ? as7(z) : ""))?.[1] || z.slice(z.indexOf("/") + 1).replace(/_/g, " ").replace(/\//g, ", ");
const pickZone = (id, country, z) => { const L = country && country !== "US" ? zonesOf(country) : []; if (country && country !== "US" && !L.length) return timezoneField(id, z);
  const O = country && country !== "US" ? L.map((x) => [x, zoneName(x)]) : US7, on = country === "US" || !country ? as7(z) || z : z;
  return `<label class="ls-f"><span class="ob-lab">${i18n.phrase("Time zone", true)}</span><select id="${id}" required style="${SEL}"><option value="">${i18n.phrase("Choose your time zone", true)}</option>${O.map(([v, t]) => `<option value="${esc(v)}"${v === on ? " selected" : ""}>${esc(t)}, ${esc(timeIn(v))}</option>`).join("")}</select></label>`; };
/* the whole question: nothing until it can be known, then one line with "Change", or the list */
export const zoneBox = (id) => `<div id="${id}-box"></div>`;
export function wireZone(id, get) {
  const box = document.getElementById(`${id}-box`); if (!box) return { value: () => "", ask() {} }; let list = false, own = "", was = "";
  const val = () => document.getElementById(id)?.value.trim() || "";
  const draw = () => { const g = get(); if (g.country !== was) { was = g.country; own = ""; list = false; } if (list) return; const z = own || zoneOf(g.country, g.address, g.zone); if (z === val() && box.firstChild || !z && !box.firstChild) return;
    box.innerHTML = z ? `<input type="hidden" id="${id}" value="${esc(z)}"><p class="small muted ls-hint" style="display:flex;align-items:center;flex-wrap:wrap;gap:0 10px;margin:0">${i18n.phrase("Time zone: %@. It's %@ there now.", true, esc(zoneName(z)), esc(timeIn(z)))} <button type="button" id="${id}-ch" class="link" style="border:0;background:none;padding:0;min-height:44px;font:inherit;font-weight:600;color:#111;text-decoration:underline;cursor:pointer">${i18n.phrase("Change", true)}</button></p>` : "";
    const b = document.getElementById(`${id}-ch`); if (b) b.onclick = () => ask(z, true); };
  const ask = (z = "", focus) => { list = true; box.innerHTML = pickZone(id, get().country, z); const s = document.getElementById(id); s.onchange = () => { own = s.value; }; if (focus) s.focus(); };
  draw(); return { draw, ask, value: val };
}
export function timezoneField(id, zone = "") {
  const all = zones(), z = timeIn(zone) && /\//.test(zone || "") ? zone : "", label = i18n.phrase("Time zone", true);
  if (z && !all.includes(z)) all.push(z);
  const by = {}; for (const x of all) (by[x.slice(0, x.indexOf("/"))] ||= []).push(x);
  // an older browser without the list types it: Area/City
  const box = all.length > 1 ? `<select id="${id}" required style="${SEL}"><option value="">${i18n.phrase("Choose the city that shares your time", true)}</option>${Object.keys(by).sort().map((g) => `<optgroup label="${esc(g)}">${by[g].sort().map((x) => `<option value="${esc(x)}"${x === z ? " selected" : ""}>${esc(x.slice(g.length + 1).replace(/_/g, " ").replace(/\//g, ", "))}</option>`).join("")}</optgroup>`).join("")}</select>`
    : `<input id="${id}" maxlength="60" placeholder="Asia/Tokyo" value="${esc(z)}" autocapitalize="off" autocorrect="off" required>`;
  return `<label class="ls-f"><span class="ob-lab">${label}</span>${box}</label><p class="small muted ls-hint" id="${id}-now" aria-live="polite"></p>`;
}
// web-planchat30: the country decides the currency of the menu (abroad-currency01). web-findplace80: the US first; filled in from the place, else from what this phone is set to. They see it and can change it.
const LAND = "ADAEAFAGAIALAMAOARASATAUAWAXAZBABBBDBEBFBGBHBIBJBLBMBNBOBQBRBSBTBWBYBZCACDCFCGCHCICKCLCMCNCOCRCUCVCWCYCZDEDJDKDMDODZECEEEGERESETFIFJFKFMFOFRGAGBGDGEGFGGGHGIGLGMGNGPGQGRGTGUGWGYHKHNHRHTHUIDIEILIMINIQISITJEJMJOJPKEKGKHKIKMKNKRKWKYKZLALBLCLILKLRLSLTLULVLYMAMCMDMEMFMGMHMKMLMMMNMOMPMQMRMSMTMUMVMWMXMYMZNANCNENGNINLNONPNRNUNZOMPAPEPFPGPHPKPLPMPRPSPTPWPYQARERORSRWSASBSCSESGSHSISJSKSLSMSNSOSRSSSTSVSXSZTCTDTGTHTJTLTMTNTOTRTTTVTWTZUAUGUSUYUZVAVCVEVGVIVNVUWFWSXKYEYTZAZM".match(/../g);
export function countryField(id, code = "") {
  let n = null; try { n = new Intl.DisplayNames([lang() || "en"], { type: "region" }); } catch { /* the letters alone */ }
  code = code || landHere(); const all = LAND.map((c) => { let t = c; try { t = n?.of(c) || c; } catch { /* the letters */ } return [c, t]; }).sort((x, y) => (y[0] === "US") - (x[0] === "US") || x[1].localeCompare(y[1]));
  return `<label class="ls-f"><span class="ob-lab">${i18n.phrase("Country", true)}</span><select id="${id}" required autocomplete="country" style="${SEL}"><option value="">${i18n.phrase("Choose your country", true)}</option>${all.map(([c, t]) => `<option value="${c}"${c === code ? " selected" : ""}>${esc(t)}</option>`).join("")}</select></label><p class="small muted ls-hint">${i18n.phrase("Your menu prices are in this country's currency.", true)}</p>`;
}
// The same question in a pop-up. Resolves true once it is saved, false if closed.
export async function timezoneSheet(venueId, zone = "", land = "") {
  const ask = await abroadOn();   // the country only where places abroad can sign up
  return new Promise((resolve) => {
    const bg = document.createElement("div"); bg.className = "sheet-bg open ob-tsheet";
    bg.innerHTML = `<div class="sheet" role="dialog" aria-modal="true" aria-labelledby="tz-h"><div class="head"><h3 id="tz-h">${i18n.phrase("What time is it at your restaurant?", true)}</h3><button class="x" type="button" aria-label="${i18n.ui("Close")}">✕</button></div><form class="ob-form" id="tz-f" novalidate>${ask ? countryField("tz-c", land) : ""}<div id="tz-zs"></div><div id="tz-msg" aria-live="polite"></div><button class="btn lg block" type="submit">${i18n.ui("Save")}</button></form></div>`;
    const done = (v) => { removeEventListener("hashchange", away); removeEventListener("keydown", esc_); bg.remove(); resolve(v); };
    const away = () => done(false), esc_ = (e) => { if (e.key === "Escape") done(false); };
    addEventListener("hashchange", away); addEventListener("keydown", esc_);
    bg.querySelector(".x").onclick = () => done(false); bg.onclick = (e) => { if (e.target === bg) done(false); };
    document.body.appendChild(bg); const lc = document.getElementById("tz-c"), zs = () => { const c = ask ? lc.value : "US"; document.getElementById("tz-zs").innerHTML = pickZone("tz-z", c, zoneOf(c, "", zone)); document.getElementById("tz-z").onchange = () => { document.getElementById("tz-msg").innerHTML = ""; }; }; zs(); if (lc) lc.onchange = () => { zone = ""; zs(); }; document.getElementById("tz-z").focus();
    document.getElementById("tz-f").onsubmit = async (e) => {
      e.preventDefault(); const z = document.getElementById("tz-z").value.trim(), msg = document.getElementById("tz-msg"), b = e.target.querySelector('[type="submit"]');
      const c = ask ? document.getElementById("tz-c").value : "";
      if (ask && !c) { msg.innerHTML = note(i18n.phrase("Choose your country.", false)); return; }
      if (!z) { msg.innerHTML = note(i18n.phrase("Choose your time zone.", false)); return; }
      b.disabled = true; msg.innerHTML = "";
      try { await rpc("set_venue_timezone", { p_venue: venueId, p_timezone: z, ...(c ? { p_country: c } : {}) }); toast(i18n.phrase("Time zone saved.", false)); done(true); }
      catch (err) { msg.innerHTML = errNote(err); b.disabled = false; }
    };
  });
}
