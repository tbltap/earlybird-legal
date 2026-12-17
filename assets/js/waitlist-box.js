/* contact-pretick-01 (owner, 4 Dec 2026): "Email me launch news and deals" starts ticked; show my name stays unticked; no SMS. */
/* waitlist-box-01 (owner via coordinator, 3 Dec 2026: "Yes, build it").
   One waitlist box for Find before launch, the home page and /waitlist/. It replaces the flat yellow box:
   - the reward as a gradient ticket ($10 Early Bird credit, first 1,000). No "credits left" line: the server gives no
     total (waitlist_stats only shows a city's count from 50 people), and we never show a made-up number;
   - "Be first in West LA" (west-la-01, 7 Dec 2026; no-date-01, 4 Dec 2026: no countdown chip and no date shown to guests);
   - first name + email + Join inline, the same waitlist_join call and opt-in rules as /waitlist/ (the server needs a
     first name; nothing pre-ticked; the legal line as before). Signed in on this site: name and email filled in;
   - "In West LA" (live-fix-04: was "First up in Santa Monica", which read as if they had joined):
     up to 6 real launch-street places that haven't joined, the same card as Find.
     Never Crudo, never a test or demo place. Hidden when fewer than 4 come back;
   - the brand gradient edge, the bird and 3 perks. No animation; smooth scrolling only without reduced motion.
   Any element with [data-wlbox] becomes a box (also ones Find draws later). Options on the element:
   data-src (where it sits: home, find, waitlist), data-city (the waitlist city), data-more (city, phone and
   "show my name" behind More options, plus the city count), data-h1 (the headline is the page's h1). */
(function () {
  "use strict";
  if (window.EBWaitlistBox) return;

  var LAUNCH = [2027, 1, 18];   // deals start (Los Angeles date)
  var CITIES = { "santa-monica": "Santa Monica", "los-angeles": "Los Angeles", "new-york": "New York", "other": "Other" };
  var WEST_AREAS = { "santa monica": 1, "venice": 1, "mar vista": 1, "culver city": 1, "westwood": 1, "brentwood": 1, "west la": 1, "west los angeles": 1, "sawtelle": 1, "palms": 1, "playa vista": 1, "marina del rey": 1 };
  var WEST_ZIPS = { "90401": 1, "90402": 1, "90403": 1, "90404": 1, "90405": 1, "90291": 1, "90292": 1, "90094": 1, "90066": 1, "90034": 1, "90230": 1, "90232": 1, "90024": 1, "90049": 1, "90025": 1, "90064": 1, "90073": 1 };
  var WEST_CITY = /(^|,)\s*(santa monica|venice|culver city|marina del rey|playa vista)(\s*,|\s+ca\b|\s*\d{5}|\s*$)/i;
  function westLA(v) {   // west-la-01: the app's pm42 rule (areas, address city, West LA ZIPs)
    if (WEST_AREAS[String((v && v.area) || "").trim().toLowerCase()]) return true;
    var a = String((v && v.address) || ""); if (WEST_CITY.test(a)) return true;
    var z = a.match(/\bCA\s*,?\s*\d{5}/gi); if (!z) return false;
    return !!WEST_ZIPS[z[z.length - 1].slice(-5)];
  }
  var NEVER = { crudoenudo: 1 };
  var DEMO = /\b(proof|demo|test|sample)\b/i;
  var BIRD = "/assets/img/bird-mark-gradient-192.png?v=20261211sky1";
  var MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
  /* phone-code-01 (1104, owner 17 Dec 2026: "phone required"): first name, email and mobile number; the number is checked with a texted code before joining. */
  var LEGAL = 'By joining you agree to the <a href="/terms.html#waitlist-credit">Waitlist credit terms</a> and our <a href="/privacy.html">Privacy Policy</a>. One credit per person. No cash value. Early Bird is a trade name of NGASSA Holdings, LLC.';
  var ERR = {
    invalid_name: "Please enter your first name, using letters only.",
    invalid_email: "Please check your email address.",
    invalid_phone: "Please enter a 10-digit US or Canadian mobile number.",
    cant_text: "We can't text that number. Please check it.",
    opted_out: "This number has turned off our texts. Reply START to our last text, then try again.",
    wait: "Please wait a moment, then send again.",
    too_many_codes: "Too many codes for this number. Please try again in an hour.",
    busy: "We can't send codes right now. Please try again later.",
    send_failed: "We couldn't send the text. Please try again in a minute.",
    invalid_city: "Please pick a city.",
    too_many_tries: "Too many tries from here. Please try again in an hour.",
    waitlist_closed: "The waitlist is closed for now."
  };
  var IC = {
    clock: '<path d="M12 7v5l3 2"/><circle cx="12" cy="12" r="8.5"/>',
    bell: '<path d="M6 16V11a6 6 0 0 1 12 0v5l1.5 2h-15z"/><path d="M10 20.5a2 2 0 0 0 4 0"/>',
    ticket: '<path d="M3.5 7h17v3.5a2 2 0 0 0 0 4V18h-17v-3.5a2 2 0 0 0 0-4z"/><path d="M14.5 8.5v1.5M14.5 12v1.5M14.5 15.5v1"/>',
    table: '<path d="M4 9.5h16"/><path d="M6.5 9.5 5 19M17.5 9.5 19 19M9 9.5V6.5h6v3"/>',
    check: '<path d="m6 12.5 4 4 8-9"/>'
  };
  var ico = function (k) { return '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + IC[k] + "</svg>"; };
  var esc = function (s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); };
  var reduced = function () { return !!(window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches); };
  var cfg = function () { return window.EB_CONFIG || {}; };
  // web-events-01: tells assets/js/ev.js how the form went (codes and field names only; ev.js is on some pages only)
  var evt = function (el, type, d) { try { el.dispatchEvent(new CustomEvent(type, { bubbles: true, detail: d || {} })); } catch (e) {} };

  function rpc(fn, args) {
    var C = cfg();
    return fetch(C.url + "/rest/v1/rpc/" + fn, {
      method: "POST",
      headers: { apikey: C.key, Authorization: "Bearer " + C.key, "Content-Type": "application/json", "Content-Profile": "api", "Accept-Profile": "api" },
      body: JSON.stringify(args || {})
    }).then(function (r) {
      return r.json().catch(function () { return null; }).then(function (b) {
        if (!r.ok) { var e = new Error((b && b.message) || "request_failed"); e.code = (b && b.message) || "request_failed"; throw e; }
        return b;
      });
    });
  }
  function device() {
    try {
      var id = localStorage.getItem("eb.web.device");
      if (!id) {
        id = (function () { var c = window.crypto; if (c && c.randomUUID) return c.randomUUID(); if (c && c.getRandomValues) { var b = c.getRandomValues(new Uint8Array(16)), h = ""; b[6] = (b[6] & 15) | 64; b[8] = (b[8] & 63) | 128; for (var i = 0; i < 16; i++) { h += (b[i] + 256).toString(16).slice(1); if (i === 3 || i === 5 || i === 7 || i === 9) h += "-"; } return h; } return "xxxxxxxx-xxxx-4xxx-8xxx-xxxxxxxxxxxx".replace(/x/g, function () { return ((Math.random() * 16) | 0).toString(16); }); })().toLowerCase();
        localStorage.setItem("eb.web.device", id);
      }
      return id;
    } catch (e) { return null; }
  }
  // Signed in on this site (Find's own session): fill in name and email. Nothing is sent until Join.
  function me() {
    try {
      var s = JSON.parse(localStorage.getItem("eb.web.session") || "null");
      if (!s || s.url !== cfg().url || !s.user) return {};
      var m = s.user.user_metadata || {};
      var fn = String(m.first_name || m.given_name || String(m.full_name || m.name || "").split(" ")[0] || "").trim();
      return { email: String(s.user.email || ""), name: /^[A-Za-z][A-Za-z' -]{0,29}$/.test(fn) ? fn : "" };
    } catch (e) { return {}; }
  }
  // Days from today (Los Angeles) to the planned start. Not shown to guests (no-date-01).
  function daysToGo() {
    try {
      var p = new Intl.DateTimeFormat("en-US", { timeZone: "America/Los_Angeles", year: "numeric", month: "numeric", day: "numeric" }).formatToParts(new Date());
      var g = function (t) { return Number(p.filter(function (x) { return x.type === t; })[0].value); };
      return Math.round((Date.UTC(LAUNCH[0], LAUNCH[1] - 1, LAUNCH[2]) - Date.UTC(g("year"), g("month") - 1, g("day"))) / 86400000);
    } catch (e) { return null; }
  }
  var dayMonth = function (iso) { var p = String(iso || "").split("-"); return p.length === 3 ? Number(p[2]) + " " + MONTHS[Number(p[1]) - 1] : ""; };
  var dayFull = function (iso) { var p = String(iso || "").split("-"); return p.length === 3 ? Number(p[2]) + " " + MONTHS[Number(p[1]) - 1] + " " + p[0] : ""; };

  /* ── the places strip: one search per page ── */
  var placesP = null;
  function photoOf(v) {
    var m = (v.mosaic || []).filter(function (x) { return x && x.url && x.kind !== "food"; })[0];
    var u = (m && m.url) || v.photo || "";
    if (!u) { var f = (v.mosaic || []).filter(function (x) { return x && x.url && x.kind === "food"; })[0]; u = (f && f.url) || (v.dish_photos || [])[0] || ""; }
    return /^https:\/\//.test(u) ? u : "";
  }
  function places() {
    if (placesP) return placesP;
    var q = function (off) { return rpc("search_venues", { p_lat: 34.018, p_lng: -118.445, p_radius_km: 9, p_limit: 50, p_offset: off, p_sort: "featured" }).catch(function () { return []; }); };
    placesP = Promise.all([q(0), q(50)]).then(function (pages) {
      var seen = {}, main = [], rest = [];
      [].concat(pages[0] || [], pages[1] || []).forEach(function (v) {
        if (!v || !v.slug || seen[v.slug] || NEVER[v.slug] || DEMO.test(v.name || "")) return;
        seen[v.slug] = 1;
        if (v.preview !== true || v.can_book) return;   // pre-listed only (not joined yet)
        if (!westLA(v)) return;
        var ph = photoOf(v); if (!ph) return;
        main.push({ slug: v.slug, name: v.name, photo: ph, area: String(v.area || ""), cuisine: (v.cuisines || [])[0] || "" });
      });
      return main.slice(0, 6);   // west-la-01: West LA places that haven't joined
    });
    return placesP;
  }
  var card = function (p) {
    var where = [p.area || "West LA", p.cuisine].filter(Boolean).map(esc).join(" · ");
    return '<div class="card fcard pre" role="listitem"><a class="pre-a" href="/book/#/r/' + esc(p.slug) + '"><div class="ph"><img src="' + esc(p.photo) + '" alt="" loading="lazy" decoding="async" onerror="this.remove()"></div>' +
      '<div class="row"><div class="name">' + esc(p.name) + '</div></div><div class="row sub"><div class="where">' + where + "</div></div></a>" +
      '</div>';
  };

  /* ── the box ── */
  var n = 0;
  function html(o) {
    var id = "wlb" + (++n), d = daysToGo(), H = o.h1 ? "h1" : "h2", who = me();
    var chip = "";   // no-date-01: no countdown
    var cityOpts = Object.keys(CITIES).map(function (k) { return '<option value="' + k + '"' + (k === o.city ? " selected" : "") + ">" + CITIES[k] + "</option>"; }).join("");
    var more = o.more ? '<details class="wlb-more"><summary>More options</summary><div class="wlb-more-in">' +
      '<label class="wlb-f" for="' + id + '-city">City<select id="' + id + '-city" name="city">' + cityOpts + "</select></label>" +
      '<label class="wlb-f" for="' + id + '-other" hidden>Which city? <small>(optional)</small><input type="text" id="' + id + '-other" name="city_other" autocomplete="address-level2" maxlength="60"></label>' +
      '<label class="wlb-check" for="' + id + '-show"><input type="checkbox" id="' + id + '-show" name="show_name"><span>Show my first name on the waitlist</span></label>' +
      "</div></details>" : "";
    return '<div class="wlbox" role="region" data-set="waitlist-box-01" aria-labelledby="' + id + '-h">' +
      '<img class="wlb-bird" src="' + BIRD + '" alt="" width="96" height="79" decoding="async">' +
      '<div class="wlb-grid"><div class="wlb-main">' + chip +
        "<" + H + ' class="wlb-h" id="' + id + '-h">Coming to West LA in February 2027</' + H + ">" +
        '<p class="wlb-sub">Join the waitlist to hear when we open. Up to 50% off.</p>' +
      '</div><div class="wlb-side">' +
        '<div class="wlb-ticket" role="img" aria-label="$10 Early Bird credit for the first 1,000 people"><div class="wlb-amt">$10</div>' +
          '<div class="wlb-tt"><b>Early Bird credit</b><span>First 1,000 people</span></div></div>' +
      "</div></div>" +
      '<ul class="wlb-perks"><li><span class="wlb-pi">' + ico("bell") + "</span>First to know</li><li><span class=\"wlb-pi\">" + ico("ticket") + "</span>$10 credit</li><li><span class=\"wlb-pi\">" + ico("table") + "</span>Up to 50% off</li></ul>" +   // simp-web-guest-01 (simp-14)
      '<div class="wlb-body"><form class="wlb-form" novalidate data-ev-form="waitlist">' +
        '<div class="wlb-row">' +
          '<label class="wlb-in" for="' + id + '-name"><span class="wlb-vh">First name</span><input type="text" id="' + id + '-name" name="first_name" autocomplete="given-name" maxlength="30" required placeholder="First name" value="' + esc(who.name || "") + '"></label>' +
          '<label class="wlb-in" for="' + id + '-email"><span class="wlb-vh">Email</span><input type="email" id="' + id + '-email" name="email" autocomplete="email" inputmode="email" maxlength="254" required placeholder="Email" value="' + esc(who.email || "") + '"></label>' +
          '<label class="wlb-in" for="' + id + '-phone"><span class="wlb-vh">Mobile number</span><input type="tel" id="' + id + '-phone" name="phone" autocomplete="tel-national" inputmode="tel" maxlength="20" required placeholder="Mobile number"></label>' +   // phone-code-01 (1104)
          '<button class="btn wlb-go" type="submit">Join</button>' +
        "</div>" + more +
        '<label class="wlb-check" for="' + id + '-news"><input type="checkbox" id="' + id + '-news" name="marketing" checked><span>Email me new deals</span></label>' +
        '<div class="wlb-msg" role="alert"></div>' +
        '<p class="wlb-fine">Deals are on food and drink. Booking fee applies.</p>' +
        '<p class="wlb-fine">We\'ll text you a code to check your number. Msg &amp; data rates may apply.</p>' +
        '<p class="wlb-fine">' + LEGAL + "</p>" +
        (o.more ? '<p class="wlb-count" hidden></p>' : "") +
      '</form>' +
      // phone-code-01 (owner 17 Dec 2026: "do the pin theing please to verify the number is real"): the code step
      '<form class="wlb-code" hidden novalidate><p class="wlb-lead" id="' + id + '-ch"></p>' +
        '<div class="wlb-crow"><label class="wlb-in" for="' + id + '-code"><span class="wlb-vh">6-digit code</span><input type="text" id="' + id + '-code" name="code" autocomplete="one-time-code" inputmode="numeric" pattern="[0-9]*" maxlength="6" placeholder="6-digit code" aria-describedby="' + id + '-ch"></label>' +
        '<button class="btn wlb-cgo" type="submit">Confirm</button></div>' +
        '<div class="wlb-cmsg" role="alert"></div>' +
        '<p class="wlb-cacts"><button class="linklike wlb-again" type="button">Send again</button><button class="linklike wlb-change" type="button">Change number</button></p>' +
      '</form><div class="wlb-done" hidden aria-live="polite" tabindex="-1"></div></div>' +
      '<div class="wlb-want"><h3 class="wlb-ph" id="' + id + '-wh">Restaurants you want</h3><p class="wlb-wsub">Tell us where you like to eat.</p>' +
        '<form class="wlb-wform" novalidate><label class="wlb-in" for="' + id + '-want"><span class="wlb-vh">Restaurant name</span><input type="text" id="' + id + '-want" name="want" maxlength="80" autocomplete="off" enterkeyhint="done" placeholder="Restaurant name"></label>' +
        '<button class="btn line wlb-wgo" type="submit">Add</button></form><div class="wlb-wmsg" role="alert"></div><ul class="wlb-wlist" aria-labelledby="' + id + '-wh"></ul></div>' +   // want-01 (owner 17 Dec 2026)
      // simp-web-guest-01 (simp-29): no App Store line here; the Home launch card keeps the only one
      "</div>";
  }

  var STATS = null;
  function mount(el) {
    if (el.getAttribute("data-wlb-on")) return;
    el.setAttribute("data-wlb-on", "1");
    var city = el.getAttribute("data-city"); if (!CITIES[city]) city = "santa-monica";
    var o = { src: el.getAttribute("data-src") || null, city: city, more: el.hasAttribute("data-more"), h1: el.hasAttribute("data-h1") };
    el.innerHTML = html(o);
    var box = el.querySelector(".wlbox"), f = box.querySelector(".wlb-form"), q = function (s) { return box.querySelector(s); };
    var utm = function (k) { return (location.search.match(new RegExp("[?&]utm_" + k + "=([A-Za-z0-9_.-]{1,40})")) || [])[1]; };   // speed-01: ?utm_source=instagram counts too
    var src = (location.search.match(/[?&]src=([A-Za-z0-9_.-]{1,60})/) || [])[1] || (utm("source") ? (utm("source") + (utm("medium") ? "-" + utm("medium") : "")).slice(0, 60) : null) || o.src;
    if (!src || /^(home|find|waitlist|share_tap)$/.test(src)) src = (window.ebFirstSrc && window.ebFirstSrc(src)) || src;   // funnel-utm-01: first touch beats our own page tags
    var cityEl = q('select[name="city"]');

    if (o.more) {
      var count = function () {
        var el2 = q(".wlb-count"), slug = cityEl ? cityEl.value : city;
        var c = STATS && (STATS.cities || []).filter(function (x) { return x.slug === slug; })[0];
        if (c && c.shown && c.count >= 500) {   /* invite-only-book-05: small counts never show */ el2.innerHTML = "<b>" + Number(c.count).toLocaleString("en-US") + "</b> people in " + esc(c.name) + " are waiting."; el2.hidden = false; }
        else { el2.hidden = true; el2.textContent = ""; }
      };
      cityEl.addEventListener("change", function () { q('input[name="city_other"]').parentNode.hidden = cityEl.value !== "other"; count(); });
      (STATS ? Promise.resolve(STATS) : rpc("waitlist_stats")).then(function (s) { STATS = s; count(); }).catch(function () {});
    }

    wants(box, src);

    var cf = q(".wlb-code"), sent = null, timer = null;
    var codeErr = function (t) { q(".wlb-cmsg").innerHTML = t ? '<p class="wlb-err">' + esc(t) + "</p>" : ""; };
    var shown = function (d) { return "(" + d.slice(0, 3) + ") " + d.slice(3, 6) + "-" + d.slice(6); };
    var again = function (sec) {   // "Send again" waits, with the seconds on the button
      var b = q(".wlb-again"), left = sec; clearInterval(timer);
      var tick = function () { if (left <= 0) { clearInterval(timer); b.disabled = false; b.textContent = "Send again"; return; } b.disabled = true; b.textContent = "Send again in " + left + "s"; left--; };
      tick(); timer = setInterval(tick, 1000);
    };
    function sendCode(a, onErr) {
      var C = cfg(), base = C.functionsUrl || (C.url + "/functions/v1");
      return fetch(base + "/send-sms/waitlist", { method: "POST", headers: { apikey: C.key, Authorization: "Bearer " + C.key, "Content-Type": "application/json" },
        body: JSON.stringify({ phone: a.phone, email: a.email, device: device() }) })
        .then(function (r) { return r.json().catch(function () { return {}; }); })
        .then(function (r) {
          if (r && r.ok) return r;
          if (r && r.reason === "already") { done(box, { state: "already" }, true); return null; }
          evt(f, "ev:form-error", { error: (r && r.reason) || "send_failed" });
          onErr((r && r.reason === "wait" && r.wait ? "Please wait " + r.wait + " seconds, then send again." : ERR[r && r.reason]) || ERR.send_failed);
          return null;
        }, function () { onErr("No connection. Check your internet, then try again."); return null; });
    }
    function showCode(r) {
      q('[id$="-ch"]').innerHTML = "We texted a 6-digit code to <b>" + esc(shown(sent.digits)) + "</b>. It works for " + esc(r.minutes || 10) + " minutes." +
        (r.stub_code ? ' <span class="wlb-test">Test code: ' + esc(r.stub_code) + "</span>" : "");   // LOCAL stub only
      f.hidden = true; cf.hidden = false; codeErr(""); again(30);
      var ci = q('input[name="code"]'); ci.value = ""; ci.focus();
    }
    f.addEventListener("submit", function (e) {
      e.preventDefault();
      var msg = q(".wlb-msg"), go = q(".wlb-go"), nameEl = q('input[name="first_name"]'), emailEl = q('input[name="email"]');
      var phoneEl = q('input[name="phone"]'), otherEl = q('input[name="city_other"]'), showEl = q('input[name="show_name"]');
      var name = nameEl.value.trim(), email = emailEl.value.trim(), c = cityEl ? cityEl.value : city;
      var digits = phoneEl.value.replace(/\D/g, "").replace(/^1(?=\d{10}$)/, "");
      msg.innerHTML = "";
      var bad = function (k, el, field) { msg.innerHTML = '<p class="wlb-err">' + ERR[k] + "</p>"; evt(f, "ev:form-error", { error: k, field: field }); el.focus(); };
      if (!name) return bad("invalid_name", nameEl, "first_name");
      if (!/^[^@\s]+@[^@\s]+\.[A-Za-z]{2,}$/.test(email)) return bad("invalid_email", emailEl, "email");
      if (!/^[2-9]\d{9}$/.test(digits)) return bad("invalid_phone", phoneEl, "phone");
      sent = { digits: digits, args: {
        p_first_name: name, p_email: email, p_city: c, p_phone: digits,
        p_marketing: q('input[name="marketing"]').checked, p_sms: false, p_show_name: !!(showEl && showEl.checked),
        p_city_other: c === "other" && otherEl ? (otherEl.value.trim() || null) : null, p_device: device(), p_src: src } };
      go.disabled = true; go.textContent = "Sending code…";
      sendCode({ phone: digits, email: email }, function (t) { msg.innerHTML = '<p class="wlb-err">' + esc(t) + "</p>"; })
        .then(function (r) { go.disabled = false; go.textContent = "Join"; if (r) showCode(r); });
    });
    cf.addEventListener("submit", function (e) {
      e.preventDefault();
      var ci = q('input[name="code"]'), v = ci.value.replace(/\D/g, ""), cgo = q(".wlb-cgo");
      codeErr(""); if (!/^\d{6}$/.test(v)) { codeErr("Please enter the 6-digit code from the text."); ci.focus(); return; }
      cgo.disabled = true; cgo.textContent = "Checking…";
      var a = {}; for (var k in sent.args) a[k] = sent.args[k]; a.p_code = v;
      rpc("waitlist_join", a).then(function (r) {
        cgo.disabled = false; cgo.textContent = "Confirm";
        var st = r && r.state;
        if (st === "wrong_code") { codeErr(r.left > 0 ? "That code isn't right. " + r.left + (r.left === 1 ? " try" : " tries") + " left." : "That code isn't right. Please send a new code."); ci.select(); return; }
        if (st === "code_locked") { codeErr("Too many wrong tries. Please send a new code."); return; }
        if (st === "code_expired") { codeErr("That code has ended. Please send a new code."); return; }
        evt(f, "ev:form-submit"); clearInterval(timer); cf.hidden = true; done(box, r, true);
      }).catch(function (err) {
        cgo.disabled = false; cgo.textContent = "Confirm"; evt(f, "ev:form-error", { error: err.code || "request_failed" });
        codeErr(ERR[err.code] || (err.code ? "That didn't go through. Please try again in a minute." : "No connection. Check your internet, then try again."));
      });
    });
    q(".wlb-again").addEventListener("click", function () {
      var b = q(".wlb-again"); b.disabled = true; codeErr("");
      sendCode({ phone: sent.digits, email: sent.args.p_email }, function (t) { codeErr(t); b.disabled = false; b.textContent = "Send again"; })
        .then(function (r) { if (r) showCode(r); });
    });
    q(".wlb-change").addEventListener("click", function () {
      clearInterval(timer); cf.hidden = true; f.hidden = false; codeErr("");
      var pe = q('input[name="phone"]'); pe.focus(); pe.select();
    });
  }

  /* want-01 (owner 17 Dec 2026: "a way to add restraunts you want on early bird please"): names typed here are private (api 1101) */
  function wants(box, src) {
    var w = box.querySelector(".wlb-want"), f = w.querySelector("form"), inp = f.querySelector("input"), go = f.querySelector("button"), msg = w.querySelector(".wlb-wmsg"), ul = w.querySelector("ul"), list = [];
    var W = { invalid_name: "Please type a restaurant's name.", limit_reached: "You can add up to 20.", too_many_requests: "Too many tries from here. Please try again in an hour.", invalid_device: "Your browser is blocking storage, so we can't save this." };
    var say = function (t) { msg.innerHTML = t ? '<p class="wlb-err">' + esc(t) + "</p>" : ""; };
    var draw = function () { ul.innerHTML = list.map(function (x) { return "<li><span>" + esc(x.name) + '</span><button type="button" data-id="' + esc(x.id) + '" aria-label="Remove ' + esc(x.name) + '">&times;</button></li>'; }).join(""); };
    var dev = device(); if (dev) rpc("my_restaurant_requests", { p_device: dev }).then(function (r) { list = (r || []).concat(list.filter(function (x) { return !(r || []).some(function (y) { return y.id === x.id; }); })); draw(); }).catch(function () {});
    var pre = new URLSearchParams(location.search).get("want"); if (pre) inp.value = pre.replace(/\s+/g, " ").trim().slice(0, 80);   // from a restaurant's page: filled in, sent only on Add
    f.addEventListener("submit", function (e) {
      e.preventDefault(); var v = inp.value.trim(); say(""); if (v.length < 2) { say(W.invalid_name); inp.focus(); return; }
      go.disabled = true;
      rpc("request_restaurant", { p_device: dev, p_name: v, p_src: src }).then(function (r) {
        if (!list.some(function (x) { return x.id === r.id; })) list.unshift(r); draw(); inp.value = ""; inp.focus(); go.disabled = false; evt(f, "ev:want-add");
      }).catch(function (err) { go.disabled = false; say(W[err.code] || (err.code ? "That didn't go through. Please try again." : "No connection. Check your internet, then try again.")); });
    });
    ul.addEventListener("click", function (e) { var b = e.target.closest("button"); if (!b) return; b.disabled = true; say("");
      rpc("unrequest_restaurant", { p_device: dev, p_id: b.getAttribute("data-id") }).then(function () { list = list.filter(function (x) { return x.id !== b.getAttribute("data-id"); }); draw(); inp.focus(); }).catch(function () { b.disabled = false; say("That didn't go through. Please try again."); }); });
  }

  function done(box, r, phone) {
    var d = box.querySelector(".wlb-done"), h;
    if (r && r.state === "already") {
      h = '<p class="wlb-ok">' + ico("check") + "<b>You're already on the list</b></p><p class=\"wlb-lead\">We've got you. Your place in line hasn't changed.</p>" +
        '<p class="wlb-fine">Didn\'t get our email? Write to <a href="mailto:support@eatearlybird.com">support@eatearlybird.com</a>.</p>';
    } else {
      r = r || {};
      var money = "$" + Math.round((r.credit_cents || 1000) / 100), cap = Number(r.cap || 1000).toLocaleString("en-US");
      h = '<p class="wlb-ok">' + ico("check") + "<b>You're on the list.</b></p>" +
        (r.in_first ? '<p class="wlb-big">Your ' + money + " credit is saved for you.</p>" : "") +
        (r.position >= 500 ? '<p class="wlb-pos">#' + esc(Number(r.position).toLocaleString("en-US")) + " in line" + (r.city !== "other" && r.city_name ? " for " + esc(r.city_name) : "") + "</p>" : "") +
        (r.test ? '<span class="wlb-test">Test entry: not counted</span>' : "") +
        '<p class="wlb-fine">' + (r.in_first
          ? "You're one of the first " + cap + ". The credit goes into the Early Bird account that uses this email" + (phone ? " or phone number" : "") +
            ", on 18 January 2027. Use it by " + esc(dayFull(r.credit_until)) + ". It's for booking fees and has no cash value."
          : "The " + money + " credit is for the first " + cap + " people, and those places are taken. You keep your place in line.") + "</p>" +
        '<p class="wlb-lead">We\'ve emailed you a confirmation from hello@eatearlybird.com.</p>' +
        '<div class="wlb-acts"><button class="btn line" type="button" data-wlb-share data-ev="share">Tell a friend</button><a class="wlb-terms" href="/terms.html#waitlist-credit">Waitlist credit terms</a></div>';
    }
    d.innerHTML = h;
    var sh = d.querySelector("[data-wlb-share]");
    if (sh) sh.onclick = function () {
      var url = "https://eatearlybird.com/waitlist/?src=share", text = "Early Bird is coming to West LA. Join the waitlist:";
      if (navigator.share) navigator.share({ title: "Early Bird waitlist", text: text, url: url }).catch(function () {});
      else if (navigator.clipboard) navigator.clipboard.writeText(url).then(function () { sh.textContent = "Link copied"; }).catch(function () {});
    };
    box.querySelector(".wlb-form").hidden = true; d.hidden = false;
    box.classList.add("is-done");
    d.focus({ preventScroll: true });
    var top = box.getBoundingClientRect().top;
    if (top < 0 || top > innerHeight * 0.6) box.scrollIntoView({ behavior: reduced() ? "auto" : "smooth", block: "start" });
  }

  function scan() { var els = document.querySelectorAll("[data-wlbox]:not([data-wlb-on])"); for (var i = 0; i < els.length; i++) mount(els[i]); }
  var queued = false;
  function later() { if (queued) return; queued = true; (window.requestAnimationFrame || setTimeout)(function () { queued = false; scan(); }); }
  window.EBWaitlistBox = { mount: mount, scan: scan };
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", scan); else scan();
  if (window.MutationObserver) new MutationObserver(later).observe(document.documentElement, { childList: true, subtree: true });
})();
