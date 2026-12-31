// signup-abroad01 (29 Dec 2026): the restaurant's time zone. Asked at sign-up while the server's switch listing.signup_abroad is on, and on the
// listing page when the server says timezone_needed. Never guessed: filled in only from Google's details for the place they picked, and they see
// the time there before they go on; else empty.
import i18n from "../language.js?v=global20";
import { note, errNote } from "./biz.js?v=global20";
const { rpc, esc, toast } = window.EB;
const SEL = "-webkit-appearance:none;appearance:none;padding-right:44px;background-repeat:no-repeat;background-position:right 16px center;background-image:url(&quot;data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='12' height='8'%3E%3Cpath d='M1 1l5 5 5-5' fill='none' stroke='%23666' stroke-width='2'/%3E%3C/svg%3E&quot;)";   // as tall as the other fields
let on = null;
export const abroadOn = () => on ||= rpc("signup_abroad").then((r) => r === true, () => false);   // a server without it: off
const zones = () => { try { return Intl.supportedValuesOf("timeZone").filter((z) => z.includes("/") && !z.startsWith("Etc/")); } catch { return []; } };
const lang = () => document.documentElement.lang || undefined;
const timeIn = (z) => { try { return new Date().toLocaleTimeString(lang(), { timeZone: z, hour: "numeric", minute: "2-digit" }); } catch { return ""; } };
export function timezoneField(id, zone = "") {
  const all = zones(), z = timeIn(zone) && /\//.test(zone || "") ? zone : "", label = i18n.phrase("Time zone", true);
  if (z && !all.includes(z)) all.push(z);
  const by = {}; for (const x of all) (by[x.slice(0, x.indexOf("/"))] ||= []).push(x);
  // an older browser without the list types it: Area/City
  const box = all.length > 1 ? `<select id="${id}" required style="${SEL}"><option value="">${i18n.phrase("Choose the city that shares your time", true)}</option>${Object.keys(by).sort().map((g) => `<optgroup label="${esc(g)}">${by[g].sort().map((x) => `<option value="${esc(x)}"${x === z ? " selected" : ""}>${esc(x.slice(g.length + 1).replace(/_/g, " ").replace(/\//g, ", "))}</option>`).join("")}</optgroup>`).join("")}</select>`
    : `<input id="${id}" maxlength="60" placeholder="Asia/Tokyo" value="${esc(z)}" autocapitalize="off" autocorrect="off" required>`;
  return `<label class="ls-f"><span class="ob-lab">${label}</span>${box}</label><p class="small muted ls-hint" id="${id}-now" aria-live="polite"></p>`;
}
// web-planchat30: the country decides the currency of the menu (abroad-currency01). Never guessed: filled in only from Google's details for the place they picked; else empty.
const LAND = "ADAEAFAGAIALAMAOARASATAUAWAXAZBABBBDBEBFBGBHBIBJBLBMBNBOBQBRBSBTBWBYBZCACDCFCGCHCICKCLCMCNCOCRCUCVCWCYCZDEDJDKDMDODZECEEEGERESETFIFJFKFMFOFRGAGBGDGEGFGGGHGIGLGMGNGPGQGRGTGUGWGYHKHNHRHTHUIDIEILIMINIQISITJEJMJOJPKEKGKHKIKMKNKRKWKYKZLALBLCLILKLRLSLTLULVLYMAMCMDMEMFMGMHMKMLMMMNMOMPMQMRMSMTMUMVMWMXMYMZNANCNENGNINLNONPNRNUNZOMPAPEPFPGPHPKPLPMPRPSPTPWPYQARERORSRWSASBSCSESGSHSISJSKSLSMSNSOSRSSSTSVSXSZTCTDTGTHTJTLTMTNTOTRTTTVTWTZUAUGUSUYUZVAVCVEVGVIVNVUWFWSXKYEYTZAZM".match(/../g);
export function countryField(id, code = "") {
  let n = null; try { n = new Intl.DisplayNames([lang() || "en"], { type: "region" }); } catch { /* the letters alone */ }
  const all = LAND.map((c) => { let t = c; try { t = n?.of(c) || c; } catch { /* the letters */ } return [c, t]; }).sort((x, y) => x[1].localeCompare(y[1]));
  return `<label class="ls-f"><span class="ob-lab">${i18n.phrase("Country", true)}</span><select id="${id}" required autocomplete="country" style="${SEL}"><option value="">${i18n.phrase("Choose your country", true)}</option>${all.map(([c, t]) => `<option value="${c}"${c === code ? " selected" : ""}>${esc(t)}</option>`).join("")}</select></label><p class="small muted ls-hint">${i18n.phrase("Your menu prices are in this country's currency.", true)}</p>`;
}
export function wireTimezone(id) {
  const s = document.getElementById(id), p = document.getElementById(`${id}-now`); if (!s || !p) return;
  const show = () => { const t = s.value && timeIn(s.value.trim()); p.textContent = t ? i18n.phrase("It's %@ there now. If that's not the time at your restaurant, choose another city.", false, t) : i18n.phrase("Your offers run on this time.", false); };
  s.addEventListener("change", show); s.addEventListener("input", show); show();
}
// The same question in a pop-up. Resolves true once it is saved, false if closed.
export async function timezoneSheet(venueId, zone = "", land = "") {
  const ask = await abroadOn();   // the country only where places abroad can sign up
  return new Promise((resolve) => {
    const bg = document.createElement("div"); bg.className = "sheet-bg open ob-tsheet";
    bg.innerHTML = `<div class="sheet" role="dialog" aria-modal="true" aria-labelledby="tz-h"><div class="head"><h3 id="tz-h">${i18n.phrase("What time is it at your restaurant?", true)}</h3><button class="x" type="button" aria-label="${i18n.ui("Close")}">✕</button></div><form class="ob-form" id="tz-f" novalidate>${ask ? countryField("tz-c", land) : ""}${timezoneField("tz-z", zone)}<div id="tz-msg" aria-live="polite"></div><button class="btn lg block" type="submit">${i18n.ui("Save")}</button></form></div>`;
    const done = (v) => { removeEventListener("hashchange", away); removeEventListener("keydown", esc_); bg.remove(); resolve(v); };
    const away = () => done(false), esc_ = (e) => { if (e.key === "Escape") done(false); };
    addEventListener("hashchange", away); addEventListener("keydown", esc_);
    bg.querySelector(".x").onclick = () => done(false); bg.onclick = (e) => { if (e.target === bg) done(false); };
    document.body.appendChild(bg); wireTimezone("tz-z"); const f = document.getElementById("tz-z"); document.getElementById(ask ? "tz-c" : "tz-z").focus(); f.addEventListener("change", () => { document.getElementById("tz-msg").innerHTML = ""; });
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
