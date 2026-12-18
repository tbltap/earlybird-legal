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
  ["Set a deal right now when we're slow", "now"],
  ["Plan ahead for hours we expect to be slow or light on reservations", "scheduled"],
];
const questions = {
  q1: ["How do guests eat with you?", ["Full sit-down service", "Counter service", "Both"]],
  q2: ["Do you take reservations?", ["Yes", "No", "Sometimes"]],
  q3: ["Do you ever need to fill last-minute cancellations or no-shows?", ["Often", "Sometimes", "Rarely", "Never"]],
  q4: ["How might you use Early Bird?", uses.map(x => x[0])],
  q5: ["Which are you most interested in?", []],
  q6: ["How do you plan offers today?", ["I know yield management", "I want to see which offers would pay off", "I'm data focused", "Back of a napkin", "It's routine for me now", "Just post on Instagram stories", "Outdoor signage", "Flyers"]],
  q7: ["About how much of each menu dollar goes to food cost?", ["Under 30¢", "About 30¢", "Over 30¢", "I don't know"]],
};
// The server's answer codes (api.restaurant_survey_save, 1103), in the same order as the options above.
const codes = {
  q1: ["sit_down", "counter", "both"], q2: ["yes", "no", "sometimes"], q3: ["often", "sometimes", "rarely", "never"],
  q4: ["a", "b", "c", "d", "e", "f", "g", "h"],
  q6: ["yield_management", "pay_off", "data_focused", "napkin", "routine", "instagram_stories", "outdoor_signage", "flyers"], q7: ["under_30", "about_30", "over_30", "dont_know"],
};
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
export const signedOutSurveyDone = () => read(ANON) != null;
export function saveSignedOutSurvey() {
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
  const advance = () => {
    if (current === "q4") {
      if (!answers.q4.includes(answers.q5)) answers.q5 = null;
      if (answers.q4.length === 1) answers.q5 = answers.q4[0];
    }
    // owner 17 Dec: no reservations, so don't ask about last-minute cancellations or no-shows
    if (current === "q2" && answers.q2 === "No") answers.q3 = null;
    const order = ["q1", "q2", ...(answers.q2 === "No" ? [] : ["q3"]), "q4", ...(answers.q4.length > 1 ? ["q5"] : []), "q6", "q7", "end"];
    history.push(current); current = order[order.indexOf(current) + 1]; draw();
  };
  const finish = () => {
    if (!anon && Auth.session()?.user?.id !== id) return;
    visited.add(id);
    write(key, answers);
    if (!anon) save(key, answers);
    drawHowItWorks(1);
  };
  function drawHowItWorks(page) {
    const pages = {
      1: ["How it works", [
        ["1 · List your place", "About 5 minutes. Or we set it up with you."],
        ["2 · Set your windows", "The days, the hours, the percent off and how many guests. Pause any time."],
        ["3 · Guests book and check in", "Guests check in with their phone or the puck at your host stand. Your staff don’t need to do anything new."],
      ]],
      2: ["What you control", [
        ["Flexible offers", "Create, adjust, activate, or pause offer times throughout the day as customer volume changes."],
        ["Customer vouchers", "Guests pay Early Bird a small fee to secure their offer."],
        ["Secure redemption", "Vouchers must be activated on-site and cannot be redeemed through screenshots."],
        ["Dine-in exclusively", "Offers apply to reasonable quantities of food and beverages corresponding to the party size selected."],
        ["Minimal staff involvement", "No additional check-in procedures. Staff simply honor the agreed discount when the guest pays."],
        ["Restaurant dashboard", "Manage offers and view purchased and redeemed vouchers from any phone or computer."],
      ]],
    };
    const [title, items] = pages[page];
    setTitle(title);
    panel(`<div class="survey-progress how-progress"><span>Step ${page} of 2</span><progress max="2" value="${page}" aria-label="How it works progress">${page} of 2</progress></div><h2>${esc(title)}</h2><div class="how-items">${items.map(([heading, line]) => `<section><h2>${esc(heading)}</h2><p>${esc(line)}</p></section>`).join("")}</div><button class="btn block survey-main" type="button" id="how-next">${page === 1 ? "Next" : "Set up my restaurant"}</button><button class="survey-skip" type="button" id="how-skip">Skip, set up my restaurant</button>`, { label: title });
    const back = document.createElement("button"); back.type = "button"; back.className = "survey-back"; back.textContent = "← Back";
    back.onclick = () => { if (page === 1) draw(); else drawHowItWorks(1); };
    document.querySelector(".ls-bar").firstElementChild.replaceWith(back);
    document.getElementById("how-next").onclick = () => { if (page === 1) drawHowItWorks(2); else next(); };
    document.getElementById("how-skip").onclick = next;
    const heading = document.querySelector(".ob-body h1"); heading?.setAttribute("tabindex", "-1"); heading?.focus();
  }
  function draw() {
    setTitle(current === "end" ? "Here's what we'll help you with" : questions[current][0]);
    const number = current === "end" ? 7 : Number(current.slice(1));
    const line = `<div class="survey-progress"><span>Question ${number} of 7</span><progress max="7" value="${number}" aria-label="Survey progress">${number} of 7</progress></div>`;
    let body;
    if (current === "end") {
      const chosen = [...answers.q4];
      if (answers.q5 && chosen.includes(answers.q5)) chosen.unshift(...chosen.splice(chosen.indexOf(answers.q5), 1));
      body = `${line}<h2>Here's what we'll help you with</h2>${chosen.length ? `<ul class="survey-summary">${chosen.map(x => `<li>${esc(x)}</li>`).join("")}</ul>` : ""}<button class="btn block survey-main" type="button" id="survey-next">Continue</button><button class="survey-skip" type="button" id="survey-skip">Skip</button>`;
    } else {
      const [title, options] = questions[current];
      const choices = current === "q5" ? answers.q4 : options;
      const multi = current === "q4", selected = answers[current];
      body = `${line}<h2 id="survey-title" tabindex="-1">${esc(title)}</h2>${multi || current === "q5" ? `<p class="ls-sub">Pick ${multi ? "all that apply" : "one"}.</p>` : ""}
        <form id="survey-form"><fieldset class="survey-choices" aria-labelledby="survey-title">${choices.map((option, i) => {
          const checked = multi ? selected.includes(option) : selected === option;
          const img = ""; // owner 17 Dec: no pictures on this list (too long)
          return `<label class="survey-choice"><input type="${multi ? "checkbox" : "radio"}" name="answer" value="${esc(option)}" ${checked ? "checked" : ""}><span>${esc(option)}</span>${img}</label>`;
        }).join("")}</fieldset><button class="btn block survey-main" type="submit" ${(multi ? selected.length : selected) ? "" : 'aria-disabled="true"'}>Next</button></form><button class="survey-skip" type="button" id="survey-skip">Skip</button>`;
    }
    panel(body, { label: "Your restaurant" });   // like-app-03: the app's title (RestoFlowSurvey)
    const bar = document.querySelector(".ls-bar");
    const back = document.createElement("button"); back.type = "button"; back.className = "survey-back"; back.textContent = "← Back";
    back.onclick = () => { if (history.length) { current = history.pop(); draw(); } else { location.hash = "#/biz"; } };
    bar.firstElementChild.replaceWith(back);
    document.querySelectorAll(".survey-choice img").forEach(img => { img.addEventListener("error", () => { img.hidden = true; }); if (img.complete && !img.naturalWidth) img.hidden = true; });
    // like-app-03: Next looks off until something is picked (Skip is there for no answer)
    const form = document.getElementById("survey-form");
    form?.addEventListener("change", () => { const b = form.querySelector(".survey-main"); if (form.querySelector("input:checked")) b.removeAttribute("aria-disabled"); else b.setAttribute("aria-disabled", "true"); });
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
