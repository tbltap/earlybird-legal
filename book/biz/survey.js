import i18n from "../language.js?v=global36";
// Restaurant survey: kept with the account. resto-preview-15: it is also asked before sign-up; signed out, the answers stay in
// this browser only (nothing goes to the server) and are saved to the account right after sign-in.
const { Auth, rpc, esc, setTitle } = window.EB;
const uses = [
  ["Bring in guests when it's slow", "quiet"],
  ["Schedule a deal when bad weather is in the forecast", "scheduled"],
  ["Get new guests to try my restaurant and meet my brand", "place"],
  ["Fill slower hours while staff are already on the clock", "quiet"],
  ["Bring in more regulars, with perks to come back at full price", "perks"],
  ["Learn what our guests like, and send offers to guests who'd like us", "numbers"],
  ["Post a deal on the spot, the moment it goes quiet", "now"],   // resto-preview-29: was "Set a deal right now when we're slow"
  ["Plan ahead for hours we expect to be slow or light on reservations", "scheduled"],
];
const questions = {
  q1: [i18n.phrase("How do guests eat with you?", false), ["Full sit-down service", "Counter service", "Both"]],
  q2: [i18n.phrase("Do you take reservations?", false), ["Yes", "No", "Sometimes"]],
  q3: [i18n.phrase("Do you ever need to fill last-minute cancellations or no-shows?", false), ["Often", "Sometimes", "Rarely", "Never"]],
  q4: [i18n.phrase("How might you use Early Bird?", false), uses.map(x => x[0])],
  q5: [i18n.phrase("Which are you most interested in?", false), []],
  q6: [i18n.phrase("How do you plan or promote offers today?", false),   // resto-preview-29: the answers mix planning and promoting
    ["I know yield management", "I want to see which offers would pay off", "I'm data focused", "Back of a napkin", "It's routine for me now", "Just post on Instagram stories", "Outdoor signage", "Flyers"]],
  q7: [i18n.phrase("About how much of each menu dollar goes to food cost?", false), ["Under 30¢", "About 30¢", "Over 30¢", "I don't know"]],
};
// The server's answer codes (api.restaurant_survey_save, 1103), in the same order as the options above.
const codes = {
  q1: ["sit_down", "counter", "both"], q2: ["yes", "no", "sometimes"], q3: ["often", "sometimes", "rarely", "never"],
  q4: ["a", "b", "c", "d", "e", "f", "g", "h"],
  q6: ["yield_management", "pay_off", "data_focused", "napkin", "routine", "instagram_stories", "outdoor_signage", "flyers"], q7: ["under_30", "about_30", "over_30", "dont_know"],
};
// resto-preview-29 (sim run 18 Dec): "Fill slower hours…" said the same as "Bring in guests when it's slow": not shown (its server
// code stays, so the codes still line up). "Which are you most interested in?" (q5) isn't asked any more: one list, one tap.
const HIDE = new Set(["Fill slower hours while staff are already on the clock"]);
const code = (q, text) => codes[q === "q5" ? "q4" : q][questions[q === "q5" ? "q4" : q][1].indexOf(text)];
// Skipped questions are left out; answers go as codes.
const toServer = (a) => {
  const out = {};
  for (const q of ["q1", "q2", "q3", "q6", "q7"]) if (a[q]) out[q] = code(q, a[q]);
  if (a.q4?.length) out.q4 = a.q4.map((t) => code("q4", t));
  if (a.q5 && a.q4?.includes(a.q5)) out.q5 = code("q5", a.q5);
  return out;
};
const keyFor = id => `eb.biz.restaurant-survey.pending.${id}`;
const read = key => { try { return JSON.parse(localStorage.getItem(key) || "null"); } catch { return null; } };
const write = (key, value) => { try { localStorage.setItem(key, JSON.stringify(value)); } catch { /* Storage may be unavailable. */ } };
const remove = key => { try { localStorage.removeItem(key); } catch { /* Storage may be unavailable. */ } };
const save = (key, answers) => rpc("restaurant_survey_save", { p_answers: toServer(answers), p_source: "web" }).then(() => {
  // Do not erase a newer set of answers saved in another tab.
  if (JSON.stringify(read(key)) === JSON.stringify(answers)) remove(key);
}).catch(() => {});
const visited = new Set();

// resto-preview-15 (owner 18 Dec: "it didnt have the survey first"): signed-out answers, in this browser only until sign-in.
const ANON = "eb.biz.restaurant-survey.signed-out";
// fit-save-web-01 (owner, 21 Dec: "save their answers ... so when they create the account we know their numbers"): the numbers of
// the check on /restaurants/fit/, kept in this browser by its button, go to the account after sign-in (api.restaurant_fit_check_save,
// 1264) and leave the browser. Broken, or older than 30 days: removed, never sent. Any other error: kept for the next visit.
const FIT = "eb.biz.fit-check";
let fitSaving = null;
export function saveFitCheck() {
  let raw = null; try { raw = localStorage.getItem(FIT); } catch { /* Storage may be unavailable. */ }
  if (raw == null) return Promise.resolve();
  const a = read(FIT), age = Date.now() - Date.parse(a?.at);
  if (!a || typeof a !== "object" || a.v !== 1 || !(age > -2 * 864e5 && age <= 30 * 864e5)) { remove(FIT); return Promise.resolve(); }
  const who = Auth.session()?.user?.id;   // web-planchat24: nobody's until somebody signs in; then theirs only
  if (!who) return Promise.resolve();
  if (a.u && a.u !== who) { remove(FIT); return Promise.resolve(); }
  if (!a.u) { a.u = who; try { raw = JSON.stringify(a); localStorage.setItem(FIT, raw); } catch { return Promise.resolve(); } }
  const { u, ...said } = a;
  const gone = () => { try { if (localStorage.getItem(FIT) === raw) localStorage.removeItem(FIT); } catch { /* Storage may be unavailable. */ } };
  // fit-keep-01 (coordinator 24 Dec): a refused save keeps this browser's copy for the next visit; only a saved copy leaves.
  return fitSaving ||= rpc("restaurant_fit_check_save", { p_answers: said }).then(gone, () => {}).finally(() => { fitSaving = null; });
}
// web-planchat16: their "Yes, list my times" on /restaurants/fit/ (the times, the offer for each, tables or orders an hour, when they tapped).
// Kept in this browser until sign-in, then on the account (api.restaurant_listing_yes_save) and out of the browser. Same rules as the check above:
// older than 30 days or broken = removed, never sent; a refused save keeps this browser's copy for the next visit.
// web-planchat24: it belongs to nobody until somebody signs in. The first one who does gets it (u = their user id, never sent); for anybody after them it is removed. Signing out removes it too (core.js).
export const LISTING_YES = true;   // the switch, on together with the form. true only on the owner's own yes, after the server step
const YES = "eb.biz.listing-yes";
let yesSaving = null;
const YES_ALL = [YES, "eb.biz.goal-plan", "eb.biz.tables-by-day", "eb.biz.form-answers"];   // web-formresume66: the form's kept answers too
// web-formset47: they came in on a personal link and left the form for email and password. Finished only now, with the plan on their account: our server hears "finished", and the tab forgets the code. "quiet" (Do Not Track, Global Privacy Control, the off button, Europe) = nothing is sent
const planDone = (at) => {
  try { const s = sessionStorage, c = s.getItem("eb.biz.plan-code"), l = s.getItem("eb.biz.plan-code-left"), { CFG } = window.EB; if (!c || (l !== at && l !== "quiet " + at)) return;
    s.removeItem("eb.biz.plan-code"); s.removeItem("eb.biz.plan-code-left");
    if (l === at) fetch(`${CFG.functionsUrl || CFG.url + "/functions/v1"}/plan-link`, { method: "POST", keepalive: true, headers: { "Content-Type": "application/json", apikey: CFG.key }, body: JSON.stringify({ do: "keep", code: c, done: true, step: "account" }) }).catch(() => {}); } catch { /* private browser */ }
};
const myYes = () => {
  const a = read(YES), age = Date.now() - Date.parse(a?.at), who = Auth.session()?.user?.id;
  if (!a) return null;
  if (!(a.v === 1 && age > -2 * 864e5 && age <= 30 * 864e5)) { remove(YES); return null; }
  if (a.u && a.u !== who) { if (who) YES_ALL.forEach(remove); return null; }   // somebody else's
  if (who && !a.u) { a.u = who; try { localStorage.setItem(YES, JSON.stringify(a)); } catch { return null; } }   // the first sign-in
  return a;
};
export function saveListingYes() {
  if (!LISTING_YES) return Promise.resolve();
  const a = myYes(); if (!a || !Auth.session()?.user?.id) return Promise.resolve();
  const { u, ...said } = a, raw = JSON.stringify(a), gone = () => { if (JSON.stringify(read(YES)) === raw) { YES_ALL.forEach(remove); planDone(a.at); } };   // saved: the browser's copies of the plan go too
  return yesSaving ||= rpc("restaurant_listing_yes_save", { p_yes: said }).then(gone, () => {}).finally(() => { yesSaving = null; });
}
// The box for promotional texts on the form's account step: their yes (or no) goes to the account they made there, once, then out of the browser (also when the server refuses it; only a bad connection is tried again, for 30 days at most).
const TEXTS = "eb.biz.texts-yes";
let textsSaving = null;
export function saveTextsYes() {
  const a = read(TEXTS), u = Auth.session()?.user?.id; if (!a) return Promise.resolve();
  if (!LISTING_YES || !(Date.now() - Date.parse(a.at) <= 30 * 864e5) || (u && u !== a.user)) { remove(TEXTS); return Promise.resolve(); }
  if (!u) return Promise.resolve();
  const { user, ...said } = a;
  return textsSaving ||= rpc("restaurant_texts_yes_save", { p_said: said }).then(() => remove(TEXTS), (e) => { if (e?.status === 400) remove(TEXTS); }).finally(() => { textsSaving = null; });
}
// for the first offer screen: what they said yes to, from the account, else this browser's copy (not signed in yet, or the server can't be reached)
export async function listingYes(venueId) {
  if (!LISTING_YES) return null;
  const mine = myYes(); await saveListingYes();
  return (await rpc("my_restaurant_listing_yes", { p_venue: venueId }).catch(() => null)) || mine;
}
// web-readylist50: the quiet hours from the restaurant form, as save_quiet_hours keeps them (d 1-7, Mon = 1; h 0-23): the grid they marked, else the times they said yes to. null = none, or no answer in 3 seconds
export async function formQuiet(venueId) {
  const late = new Promise((ok) => setTimeout(ok, 3000, null)), cells = [], add = (d, h) => cells.push({ d, h, kind: "quiet" });
  const [fit, yes] = await Promise.race([Promise.all([saveFitCheck().then(() => rpc("my_restaurant_fit_check", { p_venue: venueId })).catch(() => null), listingYes(venueId).catch(() => null)]), late]) || [];
  const g = fit?.answers?.quiet_grid, int = (n, lo, hi) => Number.isInteger(n) && n >= lo && n <= hi;
  if (Array.isArray(g) && g.length === 7 && g.every((x) => Number.isInteger(x) && x >= 0)) g.forEach((m, i) => { for (let h = 0; h < 24; h++) if (m >> h & 1) add(i + 1, h); });
  if (!cells.length && Array.isArray(yes?.windows)) for (let d = 0; d < 7; d++) for (let h = 0; h < 24; h++)
    if (yes.windows.some((w) => Array.isArray(w?.days) && w.days.includes(d) && int(w.from, 0, 23) && int(w.to, 1, 24) && w.from <= h && h < w.to)) add(d + 1, h);
  return cells.length ? cells : null;
}
const FORM_LINK = true;   // web-formset47 link: on together with the form's own FORM_LINK
let formJoined = false;
// web-formlink39: whoever signs in here has the visits of the restaurant form from this browser joined to their account. Once per page; not with Do Not Track, Global Privacy Control or the off button. The server has its own switch
const joinForm = () => {
  if (!FORM_LINK || formJoined || !Auth.session()?.user?.id) return;
  try { const n = navigator, d = localStorage.getItem("eb.web.device"); if (!d || [n.doNotTrack, window.doNotTrack].some((x) => x === "1" || x === "yes") || n.globalPrivacyControl === true || localStorage.getItem("eb.web.off") === "1") return;
    formJoined = true; rpc("form_link", { p_visit: null, p_device: d, p_sent: null }).catch(() => {}); } catch { /* private browser */ }
};
// web-planchat24: answers older than 30 days leave this browser, whoever's they are
function dropOld() {
  let keys = []; try { keys = Object.keys(localStorage); } catch { return; }
  for (const k of keys) {
    const survey = k.startsWith("eb.biz.restaurant-survey.");
    if (!survey && !["fit-check", "listing-yes", "goal-plan", "tables-by-day", "texts-yes", "trivia-reward", "form-tab", "form-answers"].some((x) => k === "eb.biz." + x)) continue;
    const a = read(k); if (survey && a && typeof a === "object" && !a.at) { a.at = new Date().toISOString(); write(k, a); continue; }
    const age = Date.now() - Date.parse(a?.at); if (!(age > -2 * 864e5 && age <= 30 * 864e5)) remove(k);
  }
}
export const signedOutSurveyDone = () => { dropOld(); return read(ANON) != null; };
export function saveSignedOutSurvey() {
  dropOld();   // web-planchat24
  saveFitCheck();   // fit-save-web-01
  saveListingYes();   // web-planchat16
  saveTextsYes();
  joinForm();   // web-formset47 link
  const id = Auth.session()?.user?.id, answers = read(ANON);
  if (!id || !answers) return;
  remove(ANON); visited.add(id);
  const key = keyFor(id); write(key, answers); save(key, answers);
}
export async function startSurvey(panel, next, opts = {}) {
  const anon = !!opts.signedOut && !Auth.session();
  const id = anon ? "signed-out" : Auth.session()?.user?.id;
  if (!id || visited.has(id)) return next();
  const key = anon ? ANON : keyFor(id), pending = read(key), route = location.hash;
  if (pending) {
    visited.add(id);
    if (!anon) save(key, pending);
    return next();
  }
  // A slow or unavailable API must not hold up sign-up.
  let existing;
  try {
    existing = anon ? null : await Promise.race([rpc("my_restaurant_survey"), new Promise((_, reject) => setTimeout(() => reject(new Error("timeout")), 4000))]);
  } catch { existing = null; }
  if (location.hash !== route || (!anon && Auth.session()?.user?.id !== id)) return;
  if (existing != null) { visited.add(id); return next(); }

  const answers = { q1: null, q2: null, q3: null, q4: [], q5: null, q6: null, q7: null };
  let current = "q1", history = [];
  const orderNow = () => ["q1", "q2", ...(answers.q2 === "No" ? [] : ["q3"]), "q4", "q6", "q7", "end"];   // resto-preview-29
  const advance = () => {
    if (current === "q4") {
      if (!answers.q4.includes(answers.q5)) answers.q5 = null;
      if (answers.q4.length === 1) answers.q5 = answers.q4[0];
    }
    // owner 17 Dec: no reservations, so don't ask about last-minute cancellations or no-shows
    if (current === "q2" && answers.q2 === "No") answers.q3 = null;
    // resto-preview-29: no q5, and no summary page: after the last question comes "What you control"
    const order = orderNow(), nxt = order[order.indexOf(current) + 1];
    history.push(current); if (nxt === "end") return finish(); current = nxt; draw();
  };
  const finish = () => {
    if (!anon && Auth.session()?.user?.id !== id) return;
    visited.add(id);
    write(key, answers);
    if (!anon) save(key, answers);
    drawHowItWorks(2);   // resto-preview-29: "How it works" said what /restaurants already said
  };
  function drawHowItWorks(page) {
    const pages = {
      1: [i18n.phrase("How it works", false), [
        [i18n.phrase("1 · List your place", false), i18n.phrase("About 5 minutes. Or we set it up with you.", false)],
        [i18n.phrase("2 · Set your windows", false), i18n.phrase("The days, the hours, the percent off and how many guests. Pause any time.", false)],
        [i18n.phrase("3 · Guests book and check in", false), i18n.phrase("Guests check in with their phone or the puck at your host stand. Your staff don’t need to do anything new.", false)],
      ]],
      2: [i18n.phrase("What you control", false), [
        [i18n.phrase("Flexible offers", false), i18n.phrase("Create, adjust, activate, or pause offer times throughout the day as customer volume changes.", false)],
        // resto-preview-29: plain words (no "vouchers", "redemption")
        [i18n.phrase("Free for you", false), i18n.phrase("Guests pay Early Bird a small booking fee. You pay nothing.", false)],
        [i18n.phrase("Only at your tables", false), i18n.phrase("Guests check in at your restaurant to get the offer. A screenshot won't work.", false)],
        [i18n.phrase("Dine-in only", false), i18n.phrase("The offer covers a normal amount of food and drink for the party size they booked.", false)],
        [i18n.phrase("Nothing new for staff", false), i18n.phrase("No extra steps. Staff take the % off when the guest pays.", false)],
        [i18n.phrase("See it all in one place", false), i18n.phrase("Change your offers and see who booked, from any phone or computer.", false)],
      ]],
    };
    const [title, items] = pages[page];
    setTitle(title);
    panel(("<div class=\"survey-progress how-progress\"><span>" + i18n.phrase("Before you start", true) + "</span><progress max=\"1\" value=\"1\" aria-label=\"" + i18n.phrase("Before you start", true) + "\">" + i18n.phrase("1 of 1", true) + "</progress></div><h2>" + `${esc(title)}` + "</h2><div class=\"how-items\">" + `${items.map(([heading, line]) => `<section><h2>${esc(heading)}</h2><p>${esc(line)}</p></section>`).join("")}` + "</div><button class=\"btn block survey-main\" type=\"button\" id=\"how-next\">" + `${page === 1 ? i18n.ui("Next") : i18n.phrase("Set up my restaurant", true)}` + "</button>"), { label: title });   // resto-preview-29: no "Skip, set up my restaurant" right under "Set up my restaurant"
    const back = document.createElement("button"); back.type = "button"; back.className = "survey-back"; back.textContent = i18n.phrase("← Back", false);
    back.onclick = () => { if (history.length) current = history.pop(); draw(); };   // resto-preview-29: back to the last question
    document.querySelector(".ls-bar").firstElementChild.replaceWith(back);
    document.getElementById("how-next").onclick = () => { if (page === 1) drawHowItWorks(2); else next(); };
    const heading = document.querySelector(".ob-body h1"); heading?.setAttribute("tabindex", "-1"); heading?.focus();
  }
  function draw() {
    setTitle(current === "end" ? i18n.phrase("Here's what we'll help you with", false) : questions[current][0]);
    // resto-preview-29: count the questions this restaurant actually gets (no reservations = no no-shows question)
    const ord = orderNow().filter((x) => x !== "end"), number = Math.max(1, ord.indexOf(current) + 1), of = ord.length;
    const line = ("<div class=\"survey-progress\"><span>" + i18n.phrase("Question %@ of %@", true, `${number}`, `${of}`) + "</span><progress max=\"" + `${of}` + "\" value=\"" + `${number}` + "\" aria-label=\"" + i18n.phrase("Survey progress", true) + "\">" + i18n.phrase("%@ of %@", true, `${number}`, `${of}`) + "</progress></div>");
    let body;
    if (current === "end") {
      const chosen = [...answers.q4];
      if (answers.q5 && chosen.includes(answers.q5)) chosen.unshift(...chosen.splice(chosen.indexOf(answers.q5), 1));
      body = (`${line}` + "<h2>" + i18n.phrase("Here's what we'll help you with", true) + "</h2>" + `${chosen.length ? `<ul class="survey-summary">${chosen.map(x => `<li>${i18n.ui(x)}</li>`).join("")}</ul>` : ""}` + "<button class=\"btn block survey-main\" type=\"button\" id=\"survey-next\">" + `${i18n.ui("Continue")}` + "</button><button class=\"survey-skip\" type=\"button\" id=\"survey-skip\">" + `${i18n.ui("Skip")}` + "</button>");
    } else {
      const [title, options] = questions[current];
      const choices = (current === "q5" ? answers.q4 : options).filter((o) => !HIDE.has(o));
      const multi = current === "q4", selected = answers[current];
      body = `${line}<h2 id="survey-title" tabindex="-1">${esc(title)}</h2>${multi || current === "q5" ? ("<p class=\"ls-sub\">" + i18n.phrase("Pick %@.", true, `${multi ? i18n.phrase("all that apply", true) : "one"}`) + "</p>") : ""}
        <form id="survey-form"><fieldset class="survey-choices" aria-labelledby="survey-title">${choices.map((option, i) => {
          const checked = multi ? selected.includes(option) : selected === option;
          const img = ""; // owner 17 Dec: no pictures on this list (too long)
          return `<label class="survey-choice"><input type="${multi ? "checkbox" : "radio"}" name="answer" value="${esc(option)}" ${checked ? "checked" : ""}><span>${i18n.ui(option)}</span>${img}</label>`;
        }).join("")}</fieldset><button class="btn block survey-main" type="submit" ${(multi ? selected.length : selected) ? "" : 'aria-disabled="true"'}>${i18n.ui("Next")}</button></form><button class="survey-skip" type="button" id="survey-skip">${i18n.ui("Skip")}</button>`;
    }
    panel(body, { label: i18n.phrase("Your restaurant", false) });   // like-app-03: the app's title (RestoFlowSurvey)
    const bar = document.querySelector(".ls-bar");
    const back = document.createElement("button"); back.type = "button"; back.className = "survey-back"; back.textContent = i18n.phrase("← Back", false);
    back.onclick = () => { if (history.length) { current = history.pop(); draw(); } else { location.hash = "#/biz"; } };
    bar.firstElementChild.replaceWith(back);
    document.querySelectorAll(".survey-choice img").forEach(img => { img.addEventListener("error", () => { img.hidden = true; }); if (img.complete && !img.naturalWidth) img.hidden = true; });
    // like-app-03: Next looks off until something is picked (Skip is there for no answer)
    const form = document.getElementById("survey-form");
    form?.addEventListener("change", () => { const b = form.querySelector(".survey-main"); if (form.querySelector("input:checked")) b.removeAttribute("aria-disabled"); else b.setAttribute("aria-disabled", "true"); });
    // resto-preview-29 (sim run 18 Dec): a one-answer question goes on by itself after the tap (no Next to find)
    if (form && current !== "q4") {
      form.classList.add("survey-one");
      form.addEventListener("change", () => { const v = form.querySelector("input:checked")?.value; if (!v) return; answers[current] = v; form.querySelectorAll("input").forEach((i) => { i.disabled = !i.checked; }); setTimeout(advance, 260); });
    }
    document.getElementById("survey-form")?.addEventListener("submit", event => {
      if (event.currentTarget.querySelector('.survey-main[aria-disabled="true"]')) { event.preventDefault(); return; }
      event.preventDefault();
      const values = [...event.currentTarget.querySelectorAll('input:checked')].map(input => input.value);
      answers[current] = current === "q4" ? values : (values[0] || null);
      advance();
    });
    document.getElementById("survey-next")?.addEventListener("click", finish);
    document.getElementById("survey-skip").onclick = () => { if (current === "end") return finish(); answers[current] = current === "q4" ? [] : null; advance(); };
    const heading = document.querySelector(".ob-body h1"); heading?.setAttribute("tabindex", "-1"); heading?.focus();
  }
  draw();
}
