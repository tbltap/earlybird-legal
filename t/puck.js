// A table puck opens the restaurant menu, serves as proof for check-in, and links to restaurant perks.
(function () {
  "use strict";
  var CFG = window.EB_CONFIG, APP = document.getElementById("app"), BAR = document.getElementById("bar");
  // guest-paths-01 (owner 25 Dec 2026, "i like all of them build then get live"): "See the app" opens the App Store (was the home page, waitlist-only-01). The venuu.menu Worker copy is not changed here.
  var SKEY = "eb.web.session", APP_LINK = "https://apps.apple.com/app/eat-early-bird/id6837489878";
  // a function: on venuu.menu its links point at eatearlybird.com (ebu, below)
  function smsLine() { return 'Early Bird texts 1 sign-in code per request. Msg &amp; data rates may apply. Reply STOP to opt out, HELP for help. By continuing you agree to the <a href="' + ebu("/terms.html") + '" target="_blank" rel="noopener">Terms</a> and <a href="' + ebu("/privacy.html") + '" target="_blank" rel="noopener">Privacy Policy</a>.'; }

  var esc = function (s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); };
  var money = function (c) { return c == null ? "" : (c % 100 === 0 ? "$" + c / 100 : "$" + (c / 100).toFixed(2)); };
  var store = {
    get: function (k) { try { return localStorage.getItem(k); } catch (e) { return null; } },
    set: function (k, v) { try { v == null ? localStorage.removeItem(k) : localStorage.setItem(k, v); } catch (e) { /* private mode */ } }
  };
  function deviceId() {
    var id = store.get("eb.web.device");
    if (!id) {
      id = (function () { var c = window.crypto; if (c && c.randomUUID) return c.randomUUID(); if (c && c.getRandomValues) { var b = c.getRandomValues(new Uint8Array(16)), h = ""; b[6] = (b[6] & 15) | 64; b[8] = (b[8] & 63) | 128; for (var i = 0; i < 16; i++) { h += (b[i] + 256).toString(16).slice(1); if (i === 3 || i === 5 || i === 7 || i === 9) h += "-"; } return h; } return "xxxxxxxx-xxxx-4xxx-8xxx-xxxxxxxxxxxx".replace(/x/g, function () { return ((Math.random() * 16) | 0).toString(16); }); })().toLowerCase();
      store.set("eb.web.device", id);
    }
    return id;
  }

  // The puck: /t/#<VENUE>/<token> (from 404.html) or /t/<VENUE>/<token> (a host that serves this page there).
  var path = (location.hash.replace(/^#\/?/, "") || location.pathname.replace(/^\/t\/?/, "")).split("?")[0].replace(/\/+$/, "");
  // A restaurant's name link (0426, lockdown step 3): venuu.menu/<name> -> eatearlybird.com/m/<name> -> /t/#m/<name>. The same
  // page by name: no puck, so never a check-in; a visit counts in the scan log; joining uses the name.
  // venuu.menu/<name> serves this same page itself (owner 30 Nov: the address stays venuu.menu/<name>): its Worker sets
  // window.EB_MENU_NAME and a <base> pointing here, so the page runs in name mode on venuu.menu. There the address is
  // left as the guest opened it (venuu.menu/zinque stays venuu.menu/zinque, even when the page's own name is longer).
  var VM = typeof window.EB_MENU_NAME === "string" && /^[A-Za-z0-9_-]{1,80}$/.test(window.EB_MENU_NAME) ? window.EB_MENU_NAME : null;
  // venuu.menu (owner rule): guests stay on venuu.menu for the menu, rewards and receipt; only booking leaves ("Book on Early
  // Bird"). Its Worker serves this page with no <base>, so anything that lives on eatearlybird.com gets its full address (ebu).
  // Off venuu.menu every address stays as it was.
  var ON_VM = window.EB_ON_VENUU === true || !!VM || window.EB_MENU_MODE === "rewards" || location.host === "venuu.menu";   // EB_ON_VENUU: set by the Worker on every page it serves (also on a test host)
  var EBO = "https://eatearlybird.com";
  var ebu = function (p) { return ON_VM ? EBO + p : p; };
  // venuu.menu/<name> or a place card on venuu.menu: the place's own venuu.menu address (its link name, else its slug)
  var vmHref = function (x) { return location.origin + "/" + encodeURIComponent(x.link || x.slug); };
  // "My rewards" (venuu.menu/rewards: the Worker sets EB_MENU_MODE = "rewards"): no restaurant, no check-in, no scan counted;
  // signed out the phone-code sign-in, signed in the Venuu cash and "Your places".
  var RM = window.EB_MENU_MODE === "rewards";
  // "Book on Early Bird" (venuu.menu only): the restaurant's own Early Bird page when it has one, else the booking site.
  var bookBtn = function (v) { return '<a class="btn" href="' + esc(EBO + (v && v.page && v.slug ? "/restaurant/" + encodeURIComponent(v.slug) + "/" : "/book/")) + '">Book on Early Bird</a>'; };
  var SLUG = !RM && (VM || (/^m\/[A-Za-z0-9_-]{1,80}$/.test(path) ? path.slice(2) : null)) || null;
  var PUCK = !RM && !SLUG && /^[A-Za-z0-9._~-]+(\/[A-Za-z0-9._~-]+)*$/.test(path) ? "https://venuu.menu/t/" + path : null;

  /* ── sign-in: Supabase Auth, the same calls as the booking site ── */
  var Auth = {
    session: function () { try { var s = JSON.parse(store.get(SKEY) || "null"); return s && s.url === CFG.url ? s : null; } catch (e) { return null; } },
    save: function (s) {
      var prev = this.session(), o = s ? Object.assign({}, s, { url: CFG.url }) : null;
      if (o && !o.expires_at && o.expires_in) o.expires_at = Math.floor(Date.now() / 1000) + o.expires_in;
      store.set(SKEY, o ? JSON.stringify(o) : null);
      // 0421: a guest who just signed in on this phone gets this phone's earlier scans (and web bookings) in their account
      if (!o) store.set(TKEY, null);
      if (o && o.access_token && o.user && (!prev || !prev.user || prev.user.id !== o.user.id)) {
        setTimeout(function () { rpc("link_device", { p_device: deviceId() }).catch(function () {}); }, 0);
      }
    },
    call: function (p, body) {
      return fetch(CFG.url + "/auth/v1/" + p, { method: "POST", headers: { "Content-Type": "application/json", apikey: CFG.key }, body: JSON.stringify(body) })
        .then(function (r) { return r.json().catch(function () { return {}; }).then(function (j) { if (!r.ok) throw authError(j, r.status); return j; }); },
              function () { throw new Error("No connection. Check your internet and try again."); });
    },
    callAs: function (p, body, method) {
      return Auth.token().then(function (t) {
        return fetch(CFG.url + "/auth/v1/" + p, { method: method || "POST", headers: { "Content-Type": "application/json", apikey: CFG.key, Authorization: "Bearer " + t }, body: JSON.stringify(body) })
          .then(function (r) { return r.json().catch(function () { return {}; }).then(function (j) { if (!r.ok) throw authError(j, r.status); return j; }); },
                function () { throw new Error("No connection. Check your internet and try again."); });
      });
    },
    token: function () {
      var s = Auth.session();
      if (!s) return Promise.resolve(null);
      if (s.expires_at * 1000 - Date.now() > 60000) return Promise.resolve(s.access_token);
      return Auth.call("token?grant_type=refresh_token", { refresh_token: s.refresh_token })
        .then(function (n) { Auth.save(n); return n.access_token; }, function (e) { if (e.status && e.status < 500 && e.status !== 429) Auth.save(null); return Auth.session() && Auth.session().access_token; });
    }
  };
  function authError(j, status) {
    var code = j.error_code || j.error || "", m = String(j.msg || j.error_description || j.message || "").toLowerCase(), e;
    if (code === "otp_expired" || m.indexOf("expired or is invalid") >= 0) e = new Error("That code is wrong or has expired.");
    else if (code.indexOf("over_") === 0 || status === 429 || m.indexOf("rate limit") >= 0) e = new Error("Too many tries. Wait a minute and try again.");
    else if (code === "validation_failed" && m.indexOf("phone") >= 0) e = new Error("Check your phone number and try again.");
    else if (m.indexOf("payload sent to hook") >= 0) e = new Error("You've used today's text codes for this number. Try again tomorrow.");   // the 2-a-day limit (0411), as on the booking site
    else if (code === "sms_send_failed" || code === "phone_provider_disabled") e = new Error("Couldn't send a text right now. Try again in a minute.");
    else if (code === "otp_disabled" || code === "user_not_found" || m.indexOf("signups not allowed") >= 0) e = new Error("We couldn't find Venuu rewards with that email. Use your mobile number instead.");
    else if (code === "email_exists" || m.indexOf("email_in_use") >= 0 || m.indexOf("already been registered") >= 0) e = new Error("That email is already on another account.");
    else if (code === "validation_failed" && m.indexOf("email") >= 0) e = new Error("Check your email and try again.");
    else e = new Error("That didn't go through. Try again in a minute.");   // errfirst-puck-01
    e.status = status; return e;
  }
  // 0411 (owner, 29 Nov 2026: "2 web 2 app"): say this is the WEB surface just before asking for a text code, the same call
  // as book/core.js. Fail safe: a missing function, any error or a slow answer (4 s) changes nothing; the code is sent as before.
  // L6 (30 Nov 2026): its answer decides the words when the hook refuses (codes left = "couldn't send", none = the cap).
  function smsRequest(phone) {
    return Promise.race([rpc("sms_request", { p_phone: phone, p_surface: "web" }), new Promise(function (r) { setTimeout(function () { r(null); }, 4000); })]).then(function (x) { return x || null; }, function () { return null; });
  }
  function sendTextCode(phone) {
    return smsRequest(phone).then(function (r) {
      if (r && r.ok === false) throw new Error(r.reason === "too_many_requests" ? "Too many tries. Wait a minute and try again." : "You've used today's text codes for this number. Try again tomorrow.");
      return Auth.call("otp", { phone: phone, create_user: true, channel: "sms" }).catch(function (e) {
        if (r && r.ok === true && /today's text codes/.test(e.message)) throw new Error("We couldn't send a code right now. Try again in a minute, or use email instead.");
        throw e;
      });
    });
  }
  // A photo that fails never leaves a grey box: the last hero photo gone -> the plain no-photo header; the last menu tile
  // gone -> the "From the menu" row goes too (puck-round-01).
  window.ebHeroGone = function (img) {
    var h = img.closest(".pk-hero"); img.remove();
    if (h && !h.querySelector(".hp")) { var n = h.querySelector(".hname"); h.className = "pk-hero none"; h.innerHTML = ""; if (n) { n.classList.add("plain"); h.appendChild(n); } }
  };
  window.ebTileGone = function (img) {
    var t = img.closest(".rc"), reel = t && t.parentNode; if (t) t.remove();
    if (reel && !reel.querySelector(".rc")) { var hd = reel.previousElementSibling; reel.remove(); if (hd && hd.classList.contains("reelh")) hd.remove(); }
  };
  function rpc(fn, params) {
    return Auth.token().then(function (t) {
      return fetch(CFG.url + "/rest/v1/rpc/" + fn, {
        method: "POST", body: JSON.stringify(params || {}),
        headers: { apikey: CFG.key, Authorization: "Bearer " + (t || CFG.key), "Content-Type": "application/json", "Content-Profile": "api", "Accept-Profile": "api" }
      }).then(function (r) { return r.json().catch(function () { return null; }).then(function (j) { if (!r.ok) { var e = new Error((j && j.message) || "error"); e.code = j && j.message; throw e; } return j; }); },
              function () { throw new Error("No connection. Check your internet and try again."); });
    });
  }
  // web-termssaved87 (1 Jan 2027): who continued under the "By continuing you agree" line and signed in is recorded once, as
  // in book/core.js (saveTerms, the same note in this browser). A failed call is tried again on the next page.
  var TKEY = "eb.web.terms", agreed = false, savingTerms = false;
  function termsSeen() {
    var s = Auth.session();
    if (agreed && s && s.user && s.user.id) { store.set(TKEY, JSON.stringify({ uid: s.user.id, at: Date.now() })); saveTerms(); }
  }
  function saveTerms() {
    var mine = function () {
      var n = null, s = Auth.session(), raw = store.get(TKEY), age; if (!raw) return null;
      try { n = JSON.parse(raw); } catch (e) { /* not ours */ }
      age = Date.now() - (n && n.at);
      if (!n || !(age > -3600000 && age < (n.v ? 168 : 1) * 3600000)) { store.set(TKEY, null); return null; }   // 7 days with the version, else 1 hour; then erased
      return n.uid && s && s.user && s.user.id === n.uid ? n : null;
    }, n = mine();
    if (savingTerms || !n) return;
    savingTerms = true;
    rpc("guest_terms_status", {}).then(function (s) {
      var m = mine();
      if (!s || !s.current_version || !m || m.uid !== n.uid) return;
      if (s.accepted_version === s.current_version || (n.v && n.v !== s.current_version)) { store.set(TKEY, null); return; }
      n.v = s.current_version; store.set(TKEY, JSON.stringify(n));
      return rpc("accept_guest_terms", { p_version: n.v, p_source: "web" }).then(function () { var k = mine(); if (k && k.uid === n.uid) store.set(TKEY, null); });
    }).catch(function () {}).then(function () { savingTerms = false; });
  }
  function normalisePhone(raw) {
    var t = String(raw || "").trim(), d = t.replace(/\D/g, "");
    if (t.charAt(0) === "+") return d.length >= 8 && d.length <= 15 ? "+" + d : null;
    if (d.length === 10) return "+1" + d;
    if (d.length === 11 && d.charAt(0) === "1") return "+" + d;
    return null;
  }

  var pretty = function (p) { var m = /^\+1(\d{3})(\d{3})(\d{4})$/.exec(p || ""); return m ? "(" + m[1] + ") " + m[2] + "-" + m[3] : p; };

  /* ── the page ── */
  // P: api.puck_page (venue, menu, today's booking, name/email/Join state).
  // C: receipt availability and the server’s current consent wording.
  var PERKS_TITLE = "Restaurant perks", PERKS_LINE = "Rewards from your bill and feedback";
  var stayWeb = false;
  // Release switches (frozen 29 Nov 2026). Off until proven on live: SHOW_EMAIL = sign in with an emailed code and "Add your
  // email" (need the live auth email templates, card stack-keeper-01); SHOW_APP = "Open in the Early Bird app" (needs the app
  // release with /t/ links). Off hides them completely; nothing else changes.
  var SHOW_EMAIL = false, SHOW_APP = false;
  // web-menu01 (owner, 27 Dec 2026, "Yes, build it"): the menu first, check-in one line; a tap opens the same sign-in as before.
  var MENU_FIRST = true, ciOpen = false;
  // restaurant messages: on once the server is live (0438; it also gives join_venue, the name-link join, the same two choices)
  var MSGS = !!(window.EB_FEATURES && window.EB_FEATURES.messages);
  var P = null, C = null, step = "start", phone = "", name = "", email = "", emailStep = "", share = false, msgsOn = true, textsOn = false, msg = "", checkMsg = "", receiptMsg = "", emailMsg = "", sending = false;

  function load() {
    if (!RM && !PUCK && !SLUG) { APP.innerHTML = '<div class="pk-unset"><h1>Scan the puck again</h1><p class="muted">This link is missing the puck’s code. Point your camera at the QR code on the check-in puck.</p></div>'; return; }
    if (!RM) countScan();
    reload().catch(function (e) {
      APP.innerHTML = '<div class="pk-unset"><p class="muted">' + esc(e.message === "error" ? (RM ? "We couldn't load your rewards. Try again in a moment." : "We couldn't load the menu. Try again in a moment.") : e.message) + '</p><button class="btn light" onclick="location.reload()">Try again</button></div>';
    });
  }
  // One scan counted per browser session per code (api.puck_seen, 0404: a number per code per day, nothing about who).
  function countScan() {
    try { var k = "eb.t.seen." + (PUCK || "m/" + SLUG); if (sessionStorage.getItem(k)) return; sessionStorage.setItem(k, "1"); } catch (e) {}
    if (SLUG) { rpc("menu_scan", { p_slug: SLUG, p_device: deviceId() }).catch(function () {}); return; }
    rpc("puck_scan", { p_puck: PUCK, p_device: deviceId() }).catch(function () { return rpc("puck_seen", { p_puck: PUCK }); }).catch(function () {});   // 0421: count + this device's scan (older server: count only)
  }
  // CHECKS: whether this code can check a booking in (0404: table pucks and menu stickers Early Bird sent; never a
  // sticker the restaurant printed itself). Unknown on an older server: treated as yes, as before.
  var CHECKS = true;
  function reload() {
    // My rewards: the cash answer for everyone, the places (api.my_venuu_cash_places, as book/views/account.js) once signed in
    if (RM) return Auth.token().then(function (t) {
      return Promise.all([rpc("my_venuu_cash", {}).catch(function () { return null; }),
                          t ? rpc("my_venuu_cash_places", {}).catch(function () { return []; }) : Promise.resolve([])])
        .then(function (r) { C = r[0]; P = { ok: true, signed_in: !!t, places: r[1] || [] }; render(); });
    });
    return Promise.all([SLUG ? rpc("menu_page", { p_slug: SLUG, p_device: deviceId() }) : rpc("puck_page", { p_puck: PUCK, p_device: deviceId() }),
                        rpc("my_venuu_cash", {}).catch(function () { return null; }),
                        SLUG ? Promise.resolve(false) : rpc("code_checks_in", { p_puck: PUCK }).catch(function () { return true; })])
      .then(function (r) {
        P = r[0]; C = r[1]; CHECKS = r[2] !== false;
        // an old or Venuu spelling: show the restaurant's own name in the address
        if (SLUG && P && P.canonical_slug && P.canonical_slug !== SLUG) { SLUG = P.canonical_slug; if (!ON_VM) { try { history.replaceState(null, "", "/t/#m/" + SLUG); } catch (e) {} } }
        render();
        autoCheckIn();
      });
  }
  // Host-stand puck (owner, 3 Dec 2026: "scan the venuu puck at the host stand for check in"): a scan checks today's booking
  // in by itself, no tap (api.check_in_puck: same window and try limits), then shows the voucher. Once per page load; a
  // refusal (too early, expired) shows the server's sentence with the Check in button. A checked-in booking shows the voucher.
  var autoTried = false, checking = false, voucher = null;
  function autoCheckIn() {
    if (autoTried || !PUCK || !P || !P.ok || !P.booking || !canCheck()) return;
    if (P.booking.status !== "confirmed" && P.booking.status !== "redeemed") return;
    autoTried = true; checking = P.booking.status === "confirmed"; render();
    rpc("check_in_puck", { p_device: deviceId(), p_booking: P.booking.id, p_puck: PUCK }).then(function (r) {
      checking = false;
      if (r && r.ok && r.booking) { voucher = r.booking; P.booking.status = "redeemed"; checkMsg = ""; }
      else checkMsg = (r && r.message) || "We couldn't check you in. Try again.";
      render();
    }, function (e) { checking = false; checkMsg = e.code === "too_many_attempts" ? "Too many tries. Wait a few minutes and try again." : "We couldn't check you in. Try again."; render(); });
  }
  // The check-in voucher: % off, guests, place, table time, checked-in time (from the booking check_in_puck returns).
  function voucherBox(b, tbl) {
    var v = voucher, place = (v && v.venue && v.venue.name) || P.venue.name, rows = tbl;
    if (v) {
      var hm = String(v.time || "").split(":"), h = Number(hm[0]), when = hm.length > 1 ? ((h % 12) || 12) + ":" + hm[1] + (h >= 12 ? " PM" : " AM") : "";
      rows = v.diners + (v.diners === 1 ? " guest" : " guests") + (when ? " · table at " + when : "");
    }
    var at = "";
    try { if (v && v.redeemed_at) at = new Date(v.redeemed_at).toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit", timeZone: (v.venue && v.venue.timezone) || undefined }); } catch (e) { at = ""; }
    return '<div class="pk-checkin done pk-voucher" role="status"><div><b class="ok">✓ You’re checked in</b>' + (at ? '<span class="pk-at"> at ' + esc(at) + "</span>" : "") +
      (v && v.discount ? '<div class="pk-off">' + esc(v.discount) + "% off food and drink</div>" : "") +
      '<div class="pk-vrow"><b>' + esc(place) + "</b></div>" + '<div class="pk-vrow"><span>' + esc(rows) + "</span></div>" +
      '<div class="small pk-checknote">Nothing to show the staff. Enjoy your meal.</div></div></div>';
  }
  var cashOn = function () { return !!(C && C.mode === "cash" && C.receipts_enabled && C.rate_bps > 0); };
  var receiptsOn = function () { return !!(C && C.mode === "cash" && C.receipts_enabled && C.rate_bps > 0); };
  var pct = function () { var p = C.rate_bps / 100; return (p % 1 === 0 ? p : p.toFixed(1)) + "%"; };

  function render() {
    if (RM) return renderMine();
    // 0448: a name several places share ("zinque") -> "Which Zinque?": each row opens that place (owner 30 Nov: a name
    // shows one specific place; a shared bare name never guesses)
    if (!P.ok && P.reason === "choose" && (P.choices || []).length) {
      var nm = (P.choices[0] && P.choices[0].name) || P.name || "";
      document.title = "Which " + nm + "? | Early Bird";
      APP.innerHTML = '<div class="pk-unset">' + brand() + "<h1>Which " + esc(nm) + "?</h1>" +
        '<p class="muted">More than one place has this name. Pick yours.</p>' +
        P.choices.map(function (c) {
          var href = VM ? location.origin + "/" + encodeURIComponent(c.link) : "/t/#m/" + encodeURIComponent(c.link);
          return '<a class="btn light" style="display:block;text-align:left;white-space:normal;line-height:1.3;margin-top:12px" href="' + esc(href) + '">' +
            '<b style="display:block">' + esc(c.name) + "</b>" +
            (c.area || c.address ? '<span class="small muted" style="display:block;font-weight:400;margin-top:4px">' + esc([c.area, c.address].filter(Boolean).join(" · ")) + "</span>" : "") + "</a>";
        }).join("") + "</div>" + footer(null, "");
      BAR.hidden = true; return;
    }
    if (!P.ok) {
      document.title = "Early Bird";
      APP.innerHTML = '<div class="pk-unset">' + brand() + '<h1>' + (P.reason === "not_linked" ? "This puck isn’t set up yet" : P.reason === "not_found" ? "We can’t find this place" : "Scan the puck again") + '</h1><p class="muted">' + esc(P.message) + '</p>' +
        // a guest at an unlinked puck can still find the restaurant (0407: until each puck is paired)
        (P.reason === "not_linked" || P.reason === "not_found" ? (ON_VM ? bookBtn(null) : '<a class="btn" href="/book/">Find this restaurant on Early Bird</a>') : "") + '</div>' + footer(null, "");
      BAR.hidden = true; return;
    }
    var v = P.venue;
    document.title = v.name + " menu | Early Bird";
    var h = "";
    // The name on the photo, over a soft blur (owner, 29 Nov 2026: "i want the name of the place to be over the header with a
    // blur and the address and things arent required on that thing"). No photo: the name on the page colour.
    var addr = String(v.address || "").replace(/,\s*(United States|USA)$/i, "");
    var nameCls = v.name.length > 22 ? " long" : "";
    // More than one venue photo: a slow cross-fading carousel (owner, 29 Nov 2026: "can we have it so the venu photos auto
    // scroll once more than one loads"); it starts once two have loaded, pauses on touch and when the tab is hidden, and
    // never moves with reduce-motion. The name and blur band stay fixed on top.
    var shots = (v.photos && v.photos.length ? v.photos : (v.photo ? [v.photo] : [])).slice(0, 6);
    h += shots.length
      ? '<header class="pk-hero">' + shots.map(function (u, k) {
          return '<img class="hp' + (k === 0 ? " on" : "") + '" src="' + esc(u) + '" alt="" ' + (k === 0 ? 'fetchpriority="high"' : 'loading="eager"') + ' onerror="ebHeroGone(this)">';
        }).join("") +
        (shots.length > 1 ? '<div class="hdots" aria-hidden="true">' + shots.map(function (u, k) { return '<i' + (k === 0 ? ' class="on"' : "") + "></i>"; }).join("") + "</div>" : "") +
        '<div class="hband"><h1 class="hname' + nameCls + '">' + esc(v.name) + "</h1></div></header>"
      : '<header class="pk-hero none"><h1 class="hname plain' + nameCls + '">' + esc(v.name) + "</h1></header>";
    // Two columns from 1024: the place on the left (photo, name, check-in), the menu and rewards on the right.
    h = '<div class="pk-grid"><div class="pk-id">' + h + '<div class="pk-under">' +   // owner, 30 Nov: no Early Bird mark at the top of the listing (the footer keeps it)

      (addr ? '<p class="muted addr">' + esc(addr) + "</p>" : "") + checkInBox() +
      '</div></div><div class="pk-main">' + menu();
    // puck-web-01 (coordinator, 3 Dec 2026): Venuu is its own app; on eatearlybird.com no rewards / receipt section and no perks bar
    if (ON_VM) h += '<section id="rewards" class="rewards">' + rewards(v) + "</section>";
    h += offers() + "</div></div>";
    // The bottom of the page (owner, 29 Nov 2026: the Early Bird mark "white not color … at the bottom"): a dark footer with
    // the white mark (img/bird-white.png, the brand's own white file) and the address, small.
    h += footer(v, addr);
    APP.innerHTML = h;
    // The shared App Store / Google Play badges (book/shell.js), above the address.
    import(ebu("/book/shell.js?v=20261218su16")).then(function (m) { var el = APP.querySelector(".pk-apps"); if (el && m.badgesHtml) el.innerHTML = m.badgesHtml(); }).catch(function () {});
    bind();
    startCarousel();
    BAR.hidden = true;   // puck-web-02 (coordinator, 3 Dec 2026): no "Restaurant perks" bar anywhere
  }
  function footer(v, addr) {
    var mainLinks = ON_VM ? "" : '<a href="/">Early Bird home</a>';
    var helpTarget = ON_VM ? ' target="_blank" rel="noopener"' : "";
    var location = v && addr ? '<div class="fvenue"><span>' + esc(v.name) + '</span><address>' + esc(addr) + '</address></div>' : "";
    return '<footer class="pk-foot"><div class="finner"><div class="ftop"><div class="fidentity">' +
      '<div class="fmark"><img src="' + ebu("/img/logo-icon.svg?v=20261220bls1") + '" alt="Early Bird" width="60" height="60" style="width:60px;height:60px;border-radius:13px"></div>' +
      location + '</div><nav class="flinks" aria-label="Footer">' + mainLinks +
      '<a href="' + ebu("/support.html") + '"' + helpTarget + '>Help</a>' +
      '<a href="' + ebu("/terms.html") + '" target="_blank" rel="noopener">Terms</a>' +
      '<a href="' + ebu("/privacy.html") + '" target="_blank" rel="noopener">Privacy Policy</a></nav>' +
      '<div class="pk-apps"></div></div>' +
      (v ? '<p class="fscan">This page remembers this phone’s scans so we can show your visits.</p>' : "") +
      '</div></footer>';
  }
  var CAROUSEL = null;
  function startCarousel() {
    if (CAROUSEL) { clearInterval(CAROUSEL); CAROUSEL = null; }
    var hero = document.querySelector(".pk-hero"); if (!hero) return;
    var imgs = Array.prototype.slice.call(hero.querySelectorAll(".hp")), dots = Array.prototype.slice.call(hero.querySelectorAll(".hdots i"));
    if (imgs.length < 2) return;
    if (window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    var i = 0, held = false;
    hero.addEventListener("touchstart", function () { held = true; }, { passive: true });
    hero.addEventListener("touchend", function () { setTimeout(function () { held = false; }, 2500); }, { passive: true });
    var tick = function () {
      if (held || document.hidden) return;
      var live = imgs.filter(function (im) { return im.isConnected && im.complete && im.naturalWidth > 0; });
      if (live.length < 2) return;                                  // only once two have loaded
      var cur = live.indexOf(imgs[i]); var next = live[(cur + 1) % live.length];
      imgs.forEach(function (im) { im.classList.toggle("on", im === next); });
      i = imgs.indexOf(next);
      dots.forEach(function (d, k) { d.classList.toggle("on", k === i); });
    };
    CAROUSEL = setInterval(tick, 5000);
  }
  function brand() { return '<div class="pk-brand"><img src="' + ebu("/img/logo-boxes.svg?v=20261220bls1") + '" alt="Early Bird" width="76" height="30" style="width:76px;height:auto"></div>'; }

  // Check-in without the app (owner, 30 Nov 2026: "if u scan a puck and dont have the app i want our cookies to do the check in
  // from that or for the menu scan"): the sign-in stays in this browser (eb.web.session), so a later scan finds the booking.
  // A puck checks in by its code (check_in_puck); a name link is public, so it checks in by location (api.check_in, as
  // book/views/bookings.js). Only at a restaurant on Early Bird (venue.page), the only places with bookings.
  var canCheck = function () { return SLUG ? true : CHECKS; };
  var ciAsk = function () { return !RM && P && P.ok && !P.signed_in && !P.booking && P.venue.page && canCheck(); };
  function checkInBox() {
    var b = P.booking;
    if (!b) {
      if (!P.venue.page || !canCheck()) return "";
      // signed out: the same phone-code steps as Venuu rewards, here above the menu (the rewards box then points up here)
      if (!P.signed_in && MENU_FIRST && !ciOpen) return '<button type="button" id="ciopen" style="display:flex;align-items:center;justify-content:space-between;gap:12px;width:100%;margin:28px 0 0;padding:14px 16px;font:inherit;font-size:15px;text-align:left;color:var(--ink);background:var(--card);border:1px solid var(--line);border-radius:20px;cursor:pointer"><span>Have a booking here today?</span><b style="flex:none;text-decoration:underline">Check in</b></button>';
      if (!P.signed_in) return '<div class="pk-box pk-ciask"><h2>Have a booking here today?</h2><div class="muted">Sign in to check in.</div>' +
        signIn(msg ? '<div class="err" role="alert">' + esc(msg) + "</div>" : "", "Text me a code") + "</div>";
      return '<p class="muted small pk-nobook">You don’t have an Early Bird booking here today.</p>';
    }
    var tbl = "Table for " + b.party_size + " at " + esc(b.time);
    if (b.status === "redeemed") return voucherBox(b, tbl);
    if (checking) return '<div class="pk-checkin"><div><b>Checking you in…</b><br><span>' + tbl + "</span></div></div>";
    if (!canCheck()) return '<div class="pk-checkin"><div><b>Your table today</b><br><span>' + tbl +
      '</span><div class="small pk-checknote">This code shows the menu and rewards. To check in, scan the Venuu puck at the host stand, or tap Check in in the Early Bird app.</div></div></div>';
    return '<div class="pk-checkin"><div><b>Your table today</b><br><span>' + tbl + '</span></div>' +
      '<button class="btn" id="checkin">Check in</button>' + (checkMsg ? '<div class="err">' + esc(checkMsg) + "</div>" : "") + "</div>";
  }

  // A photo menu, as in the app (owner, 29 Nov 2026: "follow the visual style of the menu in the app and have the images
  // prominently as it is a photo menu"): "From the menu" (the dishes with photos as big cards), section tabs, then each
  // section under a serif caps rule, rows with the dish photo, name, description and price.
  function menu() {
    var secs = (P.menu || []).filter(function (s) { return s.items && s.items.length; });
    if (!secs.length) return '<div class="pk-box"><h2>Menu</h2><p class="muted" style="margin:0">' + esc(P.venue.name) + " hasn’t added its menu yet.</p></div>";
    var withPhoto = [];
    secs.forEach(function (s, k) { s.items.forEach(function (i) { if (i.photo && withPhoto.length < 12) withPhoto.push({ i: i, k: k }); }); });
    var h = "";
    if (withPhoto.length) {
      h += '<div class="reelh">From the menu</div><div class="reel">' + withPhoto.map(function (w, k) {
        var i = w.i;
        // the first tiles load at once; a photo that fails removes its tile (never a grey box)
        return '<div class="rc" role="button" tabindex="0" data-k="' + w.k + '" aria-label="' + esc(i.name) + ', in ' + esc(secs[w.k].name) + '"><img src="' + esc(i.photo) + '" alt="" loading="' + (k < 4 ? "eager" : "lazy") + '" onerror="ebTileGone(this)"><b>' + esc(i.name) + "</b>" +
          (i.price_cents ? '<span>' + money(i.price_cents) + "</span>" : "") + "</div>";
      }).join("") + "</div>";
    }
    h += '<div class="menuwrap">';   // the tabs stick only while the menu is on screen
    if (secs.length > 1) {
      h += '<nav class="mtabs" aria-label="Menu sections">' + secs.map(function (s, k) {
        return '<a href="javascript:void 0" data-sec="sec' + k + '"' + (k === 0 ? ' class="on"' : "") + ">" + esc(s.name) + "</a>";
      }).join("") + "</nav>";
    }
    // Sections start closed (owner, 29 Nov 2026: "the menu sections i thing should be collapsed with one image from the items
    // in the section so they can acordian"): one row each with the name, how many dishes and the first dish photo there is
    // (none: no picture, never a grey box); a tap opens it in place, another closes it; several can be open.
    return h + secs.map(function (s, k) {
      var pic = null; s.items.some(function (i) { if (i.photo) { pic = i.photo; return true; } return false; });
      var open = OPEN[k] ? " open" : "";
      return '<div class="sec' + open + '" id="sec' + k + '"><button type="button" class="sech" data-k="' + k + '" aria-expanded="' + (OPEN[k] ? "true" : "false") + '" aria-controls="secb' + k + '">' +
        (pic ? '<img src="' + esc(pic) + '" alt="" loading="lazy" onerror="this.remove()">' : "") +
        '<span class="sn"><b>' + esc(s.name) + '</b><span>' + s.items.length + (s.items.length === 1 ? " dish" : " dishes") + '</span></span><span class="chev" aria-hidden="true">›</span></button>' +
        '<div class="secb" id="secb' + k + '" role="region" aria-label="' + esc(s.name) + '"><div class="seci">' + s.items.map(function (i) {
        return '<div class="dish">' + (i.photo ? '<img src="' + esc(i.photo) + '" alt="" loading="lazy" onerror="this.remove()">' : "") +
          '<div class="t"><b>' + esc(i.name) + "</b>" + (i.description ? '<div class="d">' + esc(i.description) + "</div>" : "") + "</div>" +
          (i.price_cents ? '<div class="p">' + money(i.price_cents) + "</div>" : "") + "</div>";
      }).join("") + "</div></div></div>";
    }).join("") + "</div>";
  }
  var OPEN = {};
  // Open (and keep open) a section; `go` scrolls it to the top under the sticky tabs.
  function setSection(k, open, go) {
    OPEN[k] = open;
    var el = document.getElementById("sec" + k); if (!el) return;
    el.classList.toggle("open", open);
    var b = el.querySelector(".sech"); if (b) b.setAttribute("aria-expanded", open ? "true" : "false");
    if (go) window.scrollTo({ top: el.getBoundingClientRect().top + window.scrollY - 56, behavior: "smooth" });
  }

  // Local spots, like the app's "Places near you" on the Venuu card (owner: "the carousel of seeing it at local spots and
  // have local spot pics like we do in the app"): the nearest Early Bird restaurants with their own photo, drifting past.
  function localSpots() {
    var n = (P.nearby || []).filter(function (x) { return x.photo; });
    if (n.length < 2) return "";
    var card = function (x) { return '<a class="ls" href="' + (ON_VM ? esc(vmHref(x)) : "/book/#/r/" + encodeURIComponent(x.slug)) + '"><img src="' + esc(x.photo) + '" alt="" loading="lazy" onerror="var t=this.closest(\'.ls\');if(t)t.remove()"><b>' + esc(x.name) + "</b></a>"; };
    return '<div class="lsh">PLACES NEAR YOU</div><div class="lsw"><div class="lst">' + n.map(card).join("") + "</div></div>";
  }

  // Venuu rewards, as the app has them (owner, 29 Nov 2026: "it needs to be called venuu rewards and show the same venuu
  // rewards we built in the app"): the Venuu card (Features/Discover/DiscoverIntroSheet.swift VenuuCardArt), the rate
  // line (VenuuCash.rulesLine), the notice (VenuuCashNotice.line), the balance (RewardsView balanceCard) and "How it
  // works" (RewardsView howItWorks), word for word, from the same server answer (api.my_venuu_cash).
  function venuuCard() {
    var n = P.signed_in && P.has_name && P.card_name ? P.card_name.toUpperCase() : "YOUR NAME";
    return '<div class="vcard" role="img" aria-label="The Venuu card"><div><div class="vname">venuu</div><div class="vmember">MEMBER</div></div>' +
      '<img src="' + ebu("/img/venuu-glass-mark.png") + '" alt=""><div class="vholder">' + esc(n) + "</div></div>";
  }
  var rulesLine = function () {
    var caps = [];
    if (C.max_per_receipt_cents) caps.push(money(C.max_per_receipt_cents) + " a receipt");
    if (C.max_per_month_cents) caps.push(money(C.max_per_month_cents) + " a month");
    return pct() + " back on food and drink" + (caps.length ? ", up to " + caps.join(" and ") : "");
  };
  // The short version (owner, 29 Nov 2026: "keep the visuals but condense the words and explanations so the product is
  // clear to guests … the benifits and the simplicity"): the card and the places row, one benefit line, three short
  // points; the limits, the can't-spend-yet notice, terms and how it works sit under "How it works". Same words as the app
  // (VenuuRewards.benefitLine / points).
  // Owner, 30 Nov 2026: "the venuu rewards just says one stampcard for all your favorite local places … see more": the lead
  // and "See more" (opens the details below); then the places that take Venuu cash, closed until tapped (filled after render).
  function offerLine() {
    return "<h2>" + PERKS_TITLE + '</h2><p class="muted">' + PERKS_LINE + "</p>";
  }

  // This restaurant's rewards first (owner: "the ui is more about how that restrautns rewards"): the Venuu cash rate here,
  // and once signed in what this guest has here (earned, receipts being checked, its offers: the "Your places" row for it).
  function here(v) {
    var mine = (P.places || []).filter(function (p) { return p.slug === v.slug || (v.id && p.venue_id === v.id); })[0], h = "";
    if (cashOn()) h += '<div class="lead">Snap your receipt here: ' + esc(rulesLine()) + ".</div>";
    if (mine) {
      var bits = [];
      if (mine.earned_cents > 0) bits.push("You’ve earned $" + (mine.earned_cents / 100).toFixed(2) + " here");
      if (mine.checking > 0) bits.push(mine.checking === 1 ? "1 receipt being checked" : mine.checking + " receipts being checked");
      h += (bits.length ? '<div class="muted small" style="margin-top:8px">' + esc(bits.join(" · ")) + "</div>" : "") +
        (mine.offers || []).map(function (o) { return '<div class="ypo" style="margin-top:8px">🎁 ' + esc(o.title) + "</div>"; }).join("");
    }
    return h ? '<div class="pk-box"><h2>' + esc(v.name) + " rewards</h2>" + h + "</div>" : "";
  }
  // "Your places" (owner, 29 Nov: "see all the places you have rewards at specifically"), the app's words
  // (VenuuPlaces.swift): Venuu cash earned at each place (one balance; this is what was earned there) and rewards waiting.
  function places() {
    if (!cashOn() && !(P.places || []).length) return "";
    var list = P.places || [];
    var h = '<div class="yp"><div class="yph">Your places</div>';
    if (!list.length) return h + '<div class="muted small">Snap a receipt at a place to start earning there.</div></div>';
    return h + list.map(function (p) {
      var bits = [];
      if (p.earned_cents > 0) bits.push("Earned $" + (p.earned_cents / 100).toFixed(2) + " here");   // the app's Credit.format
      if (p.checking > 0) bits.push(p.checking === 1 ? "1 receipt being checked" : p.checking + " receipts being checked");
      return '<a class="ypr" href="' + (ON_VM ? esc(vmHref(p)) : "/book/#/r/" + encodeURIComponent(p.slug)) + '"><b>' + esc(p.name) + "</b>" +
        (bits.length ? '<span class="muted small">' + esc(bits.join(" · ")) + "</span>" : "") +
        (p.offers || []).map(function (o) { return '<span class="ypo">🎁 ' + esc(o.title) + "</span>"; }).join("") + "</a>";
    }).join("") + "</div>";
  }
  function howItWorks() {
    if (!cashOn()) return "";
    var b = [
      "Snap the printed receipt from a restaurant on Early Bird, within " + C.max_age_days + " days of your visit.",
      rulesLine() + "." + (!C.max_per_receipt_cents && !C.max_per_month_cents ? " No limit on how much you earn." : ""),
      "Clear receipts are added in seconds. If something needs a closer look, a person checks it and we let you know.",
      (C.valid_days > 0 ? "Venuu cash lasts " + C.valid_days + " days. " : "") +
        "You can’t spend Venuu cash at restaurants or on Early Bird booking fees. It has no cash value.",
      "To read a receipt we send the photo to Anthropic, our AI provider, only after you agree. Photos are private to you and Early Bird’s team, and deleted 30 days after the receipt is checked."];
    return '<details class="pk-how" id="how"><summary>See more</summary><ul>' + b.map(function (x) { return "<li>" + esc(x) + "</li>"; }).join("") + "</ul>" +
      '<p class="tiny"><a href="' + ebu("/venuu-cash.html") + '" target="_blank" rel="noopener">Venuu Cash Terms</a></p></details>';
  }

  // The signed-out steps (number, code, password; email when SHOW_EMAIL), shared by the puck page and My rewards.
  function signIn(err, label) {
    var h = "";
    if (step === "email" || step === "ecode") {
      h += step === "email"
        ? '<input class="field" id="lemail" type="email" inputmode="email" autocomplete="email" placeholder="Your email" aria-label="Your email" value="' + esc(email) + '">' +
          '<button class="btn" id="lsend">Email me a code</button><button class="btn light" id="usephone">Use my mobile number</button>' + err
        : '<div class="muted small" style="margin-top:12px">We emailed a code to ' + esc(email) + '.</div>' +
          '<input class="field" id="lcode" inputmode="numeric" autocomplete="one-time-code" maxlength="6" placeholder="6-digit code" aria-label="6-digit code">' +
          '<button class="btn" id="lverify">Sign in</button><button class="btn light" id="usephone">Use my mobile number</button>' + err;
      return h;
    }
    if (step === "pw") {
      h += '<div class="muted small" style="margin-top:12px">Your Early Bird password for ' + esc(pretty(phone)) + '.</div>' +
        '<input class="field" id="pw" type="password" autocomplete="current-password" placeholder="Password" aria-label="Password">' +
        '<button class="btn" id="pwgo">Sign in</button><button class="btn light" id="tocode">Text me a code instead</button>' + err;
      return h;
    }
    if (step === "code") {
      h += '<div class="muted small" style="margin-top:12px">We texted a code to ' + esc(pretty(phone)) + '.</div>' +
        '<input class="field" id="code" inputmode="numeric" autocomplete="one-time-code" maxlength="6" placeholder="6-digit code" aria-label="6-digit code">' +
        '<button class="btn" id="verify">Continue</button>' +
        '<button class="linkbtn" id="usepw">Use my password instead</button><button class="btn light" id="back">Use a different number</button>' + err;
    } else {
      h += '<input class="field" id="phone" type="tel" inputmode="tel" autocomplete="tel" placeholder="Your mobile number" aria-label="Your mobile number" value="' + esc(phone) + '">' +
        '<button class="btn" id="send">' + esc(label || "Get Venuu rewards") + "</button>" + err + '<div class="tiny">' + smsLine() + "</div>" +
        (SHOW_EMAIL ? '<button class="linkbtn" id="useemail">Sign in with your email</button>' : "");
    }
    return h;
  }
  function balance() {
    return '<div class="pk-bal"><div class="muted small">Venuu cash</div><div class="amt">' + money(C.balance_cents || 0) + "</div>" +
      (C.held_cents ? '<div class="muted small">' + money(C.held_cents) + " more if the receipts being checked go through</div>" : "") + "</div>";
  }
  // My rewards (venuu.menu/rewards): the Venuu card, then signed out the same phone-code sign-in, signed in the balance and
  // "Your places" (links stay on venuu.menu), then How it works and the footer. No restaurant, no bar.
  function renderMine() {
    document.title = "Your Venuu rewards | Early Bird";
    var err = msg ? '<div class="err" role="alert">' + esc(msg) + "</div>" : "";
    var h = '<div class="pk-box"><h2>Your Venuu rewards</h2>' + venuuCard();
    if (!P.signed_in) h += signIn(err);
    else h += (cashOn() ? balance() : "") + places();
    APP.innerHTML = '<div class="pk-unset">' + brand() + '<section id="rewards" class="rewards">' + h + howItWorks() + "</div></section></div>" + footer(null, "");
    BAR.hidden = true;
    bind();
  }
  function rewards(v) {
    var h = '<div class="pk-box">' + offerLine();
    var err = msg ? '<div class="err" role="alert">' + esc(msg) + "</div>" : "";
    // The app's Join wording (Features/Restaurant/VenuePageSections.swift, JoinVenueSheet).
    // contact-share-off-01 (owner 11 Dec 2026: "Yes, start the alerts and switch off sharing"; 0794): restaurants see first names
    // only, so the contact-sharing box and the texts box are gone. share and textsOn stay false.
    var tick = '<div class="tiny" style="color:var(--ink)">' + esc(v.name) + " sees your first name, birthday month and how often you visit, and reaches you through Early Bird only. You can leave any time.</div>" +
      (MSGS ? '<label class="share"><input type="checkbox" id="msgs"' + (msgsOn ? " checked" : "") + '><span><b style="color:var(--ink)">Get messages from ' + esc(v.name) + '</b><br>In the Early Bird app. Mute or stop any time.</span></label>' : "");
    if (!P.signed_in) {
      // Number first (owner, 29 Nov 2026: "if it is a known guest their number then they enter their password or pin"): the
      // same screen and the same "we texted a code" for everyone, so a stranger never learns whether a number has an
      // account. After the code (or the account's own password) the page asks only what this guest hasn't done yet.
      // the sign-in is already in the check-in box above (one set of fields on the page)
      h += ciAsk() && (!MENU_FIRST || ciOpen) ? '<p class="muted small" style="margin-top:12px">Sign in above with your mobile number to get Venuu rewards.</p>' : signIn(err);
      return h + "</div>";
    }
    // A restaurant that isn't on Early Bird (venue.page false): no restaurant to join and nothing shared with it; Venuu
    // rewards is Early Bird's own, so a new guest only adds a name, then snaps receipts (live 9db4c79, coordinator, 29 Nov 2026).
    if (!v.page && !P.has_name) {
      h += '<input class="field" id="name" autocomplete="name" placeholder="Your name" aria-label="Your name" value="' + esc(name) + '">' +
        '<button class="btn" id="savename">Continue</button>' + err;
      return h + "</div>";
    }
    if (v.page && (!P.has_name || !P.member)) {
      // Joining this restaurant: the consent is shown here, at the moment of joining (a known guest skips the name).
      h += (P.has_name ? "" : '<input class="field" id="name" autocomplete="name" placeholder="Your name" aria-label="Your name" value="' + esc(name) + '">') +
        tick + '<button class="btn" id="join">' + (P.has_name ? "Join " + esc(v.name) : "Continue") + "</button>" + err;
      return h + "</div>";
    }
    // The app is on their phone: open it there first, or carry on here (the receipt works on the page too).
    if (SHOW_APP && P.has_app && !stayWeb) {
      h += '<a class="btn" id="openapp" href="earlybird://v/' + encodeURIComponent(v.slug) + '">Open in the Early Bird app</a>' +
        '<button class="btn light" id="stayweb">Continue here</button>';
      return h + "</div>";
    }
    if (receiptsOn() && (C.ai_consent || C.ai_consent_text)) {
      var consent = C.ai_consent ? "" : '<p class="tiny">' + esc(C.ai_consent_text) + "</p>";
      h += consent + '<label class="btn" id="snap-label" for="snap"' + (sending ? ' aria-disabled="true" style="opacity:.55"' : "") + ">" +
        (sending ? "Sending…" : C.ai_consent ? "Snap a receipt" : "Agree and snap a receipt") + "</label>" +
        '<input type="file" id="snap" accept="image/*" capture="environment" hidden' + (sending ? " disabled" : "") + ">" +
        (receiptMsg ? '<div class="small" style="margin-top:10px" role="status">' + esc(receiptMsg) + "</div>" : "");
    }
    h += "</div>";
    // Step two: email.
    if (SHOW_EMAIL && !P.has_email) {
      var eerr = emailMsg ? '<div class="err" role="alert">' + esc(emailMsg) + "</div>" : "";
      h += '<div class="pk-box"><h2>Add your email</h2><div class="muted">To get your rewards and log in fast next time.</div>' +
        (emailStep === "code"
          ? '<div class="muted small" style="margin-top:12px">We emailed a code to ' + esc(email) + '.</div>' +
            '<input class="field" id="ecode" inputmode="numeric" autocomplete="one-time-code" maxlength="6" placeholder="6-digit code" aria-label="6-digit code">' +
            '<button class="btn" id="everify">Confirm my email</button><button class="btn light" id="eback">Use a different email</button>' + eerr
          : '<input class="field" id="email" type="email" inputmode="email" autocomplete="email" placeholder="you@example.com" aria-label="Your email" value="' + esc(email) + '">' +
            '<button class="btn" id="save-email">Email me a code</button>' + eerr) + "</div>";
    }
    return h;
  }

  // 4. Claim offers in the app or online.
  function offers() {
    return '<div class="pk-box"><h2>Claim offers at all your favourite local spots</h2><div class="muted">In the Early Bird app or online.</div>' +
      '<a class="btn" href="' + APP_LINK + '" target="_blank" rel="noopener">See the app</a>' +
      (ON_VM ? bookBtn(P.venue) : '<a class="btn light" href="/book/">Browse offers online</a>') + "</div>";
  }

  /* ── the receipt: the app's flow on the web (upload to the private receipts bucket → submit_receipt → receipt-check) ── */
  function shrink(file) {
    return new Promise(function (ok, bad) {
      var img = new Image(), url = URL.createObjectURL(file);
      img.onload = function () {
        var s = Math.min(1, 2000 / Math.max(img.width, img.height)), c = document.createElement("canvas");
        c.width = Math.round(img.width * s); c.height = Math.round(img.height * s);
        c.getContext("2d").drawImage(img, 0, 0, c.width, c.height); URL.revokeObjectURL(url);
        c.toBlob(function (b) { b ? ok(b) : bad(new Error("That photo can’t be used. Try another.")); }, "image/jpeg", 0.85);
      };
      img.onerror = function () { URL.revokeObjectURL(url); bad(new Error("That photo can’t be used. Try another.")); };
      img.src = url;
    });
  }
  function rid() { var a = new Uint8Array(18); crypto.getRandomValues(a); return Array.prototype.map.call(a, function (x) { return "abcdefghijklmnopqrstuvwxyz0123456789"[x % 36]; }).join(""); }
  var RECEIPT_ERR = { not_signed_in: "Sign in again to send your receipt.", invalid_path: "That didn’t upload. Try again.", photo_not_uploaded: "That didn’t upload. Try again.",
                      terms_required: "Open Early Bird and accept the Terms first, then send your receipt." };
  function sendReceipt(file) {
    var s = Auth.session(); if (!s || !s.user) { receiptMsg = RECEIPT_ERR.not_signed_in; render(); return; }
    sending = true; receiptMsg = ""; render();
    var path = s.user.id + "/" + rid() + ".jpg", id = null;
    (C.ai_consent ? Promise.resolve() : rpc("set_receipt_ai_consent", { p_agree: true }))
      .then(function () { return shrink(file); })
      .then(function (blob) {
        if (blob.size > 5 * 1024 * 1024) throw new Error("That photo is too large. Try again a little further back.");
        return Auth.token().then(function (t) {
          return fetch(CFG.url + "/storage/v1/object/receipts/" + path, { method: "POST", body: blob,
            headers: { apikey: CFG.key, Authorization: "Bearer " + t, "Content-Type": "image/jpeg", "x-upsert": "false" } });
        });
      })
      .then(function (r) { if (!r.ok) throw new Error(RECEIPT_ERR.photo_not_uploaded); return rpc("submit_receipt", { p_path: path, p_device_read: { reader: "web" } }); })
      .then(function (r) {
        id = r && r.id;
        if (!id) return r;                                     // not taken (the server's sentence says why)
        if (r.status !== "checking") return r;
        var fn = (CFG.functionsUrl || CFG.url + "/functions/v1") + "/receipt-check";
        return Auth.token().then(function (t) {
          return fetch(fn, { method: "POST", headers: { apikey: CFG.key, Authorization: "Bearer " + t, "Content-Type": "application/json" },
                             body: JSON.stringify({ receipt_id: id, tz_offset_minutes: new Date().getTimezoneOffset() }) })
            .then(function (x) { return x.ok ? x.json() : r; }, function () { return r; });
        });
      })
      .then(function (r) {
        if (!id || (r && r.status === "refused")) receiptMsg = "We couldn’t accept that receipt.";
        else if (r && r.status === "checking") receiptMsg = "We’re checking your receipt.";
        else receiptMsg = "Receipt submitted.";
      })
      .catch(function (e) { receiptMsg = RECEIPT_ERR[e.code] || "That didn’t send. Try again."; })
      .then(function () { sending = false; return reload(); });
  }

  function splitName(n) { var t = String(n || "").trim().replace(/\s+/g, " "), i = t.indexOf(" "); return i < 0 ? [t, ""] : [t.slice(0, i), t.slice(i + 1)]; }
  function joinHere() {
    var nm = splitName(name);
    var args = { p_first: P.has_name ? null : nm[0], p_last: P.has_name ? null : nm[1], p_share: share };
    if (SLUG) args.p_slug = SLUG; else args.p_puck = PUCK;
    if (MSGS) { args.p_messages = msgsOn; args.p_texts = textsOn; }
    return rpc(SLUG ? "join_venue" : "join_puck", args)
      .then(function () { step = "start"; msg = ""; return reload(); }, function (e) { if (e.code === "name_required") throw new Error("Add your name."); if (e.code === "phone_required") throw new Error("Texts need a mobile number on your account."); throw e; })
      .then(function () { var r = document.getElementById("rewards"); if (r) r.scrollIntoView({ block: "start" }); });
  }

  function busy(btn, on, text) { if (btn) { btn.disabled = on; if (text) btn.textContent = text; } }
  function bind() {
    var q = function (id) { return document.getElementById(id); };
    Array.prototype.forEach.call(document.querySelectorAll(".mtabs a"), function (a) {
      a.onclick = function () {
        Array.prototype.forEach.call(document.querySelectorAll(".mtabs a"), function (x) { x.classList.toggle("on", x === a); });
        setSection(Number(a.getAttribute("data-sec").slice(3)), true, true);
      };
    });
    Array.prototype.forEach.call(document.querySelectorAll(".sech"), function (b) {
      b.onclick = function () { var k = Number(b.getAttribute("data-k")); setSection(k, !OPEN[k], false); };
    });
    Array.prototype.forEach.call(document.querySelectorAll(".rc[data-k]"), function (c) {
      var go = function () { setSection(Number(c.getAttribute("data-k")), true, true); };
      c.onclick = go; c.onkeydown = function (e) { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); go(); } };
    });
    if (q("share")) q("share").onchange = function () { share = this.checked; };
    if (q("msgs")) q("msgs").onchange = function () { msgsOn = this.checked; };
    if (q("texts")) q("texts").onchange = function () { textsOn = this.checked; };
    if (q("name")) q("name").oninput = function () { name = this.value; };
    var tooMany = function (e) { return e.code === "too_many_attempts" ? "Too many tries. Wait a few minutes and try again." : "We couldn't check you in. Try again."; };
    if (q("ciopen")) q("ciopen").onclick = function () { ciOpen = true; render(); var f = q("code") || q("pw") || q("phone"); if (f) f.focus({ preventScroll: true }); };
    if (q("checkin") && !PUCK) q("checkin").onclick = function () {
      // a name link: by location (api.check_in checks the time window and the distance to the restaurant)
      var btn = this, nogeo = function () { checkMsg = "Turn on location to check in, or scan the Venuu puck at the host stand."; render(); };
      if (!navigator.geolocation) { nogeo(); return; }
      busy(btn, true, "Checking in…");
      navigator.geolocation.getCurrentPosition(function (pos) {
        rpc("check_in", { p_device: deviceId(), p_booking: P.booking.id, p_lat: pos.coords.latitude, p_lng: pos.coords.longitude }).then(function (r) {
          checkMsg = r && r.ok ? "" : (r && r.message) || "We couldn't check you in. Try again.";
          return reload();
        }, function (e) { checkMsg = tooMany(e); render(); });
      }, nogeo, { timeout: 10000, maximumAge: 60000 });
    };
    if (q("checkin") && PUCK) q("checkin").onclick = function () {
      busy(this, true, "Checking in…");
      rpc("check_in_puck", { p_device: deviceId(), p_booking: P.booking.id, p_puck: PUCK }).then(function (r) {
        checkMsg = r && r.ok ? "" : (r && r.message) || "We couldn't check you in. Try again.";
        if (r && r.ok && r.booking) voucher = r.booking;
        return reload();
      }, function (e) { checkMsg = e.code === "too_many_attempts" ? "Too many tries. Wait a few minutes and try again." : "We couldn't check you in. Try again."; render(); });
    };
    var sendCode = function (btn) {
      busy(btn, true, "Sending…");
      return sendTextCode(phone).then(function () { agreed = true; step = "code"; msg = ""; render(); var c = q("code"); if (c) c.focus(); },
        function (e) { msg = e.message; render(); });
    };
    if (q("send")) q("send").onclick = function () {
      var p = normalisePhone(q("phone").value); msg = "";
      if (!p) { msg = "Check your phone number and try again."; phone = q("phone").value; render(); return; }
      phone = p; sendCode(this);
    };
    if (q("usepw")) q("usepw").onclick = function () { step = "pw"; msg = ""; render(); var w = q("pw"); if (w) w.focus(); };
    if (q("tocode")) q("tocode").onclick = function () { sendCode(this); };
    if (q("pwgo")) q("pwgo").onclick = function () {
      var pw = q("pw").value; msg = "";
      if (!pw) { msg = "Enter your password."; render(); return; }
      busy(this, true, "Signing in…");
      Auth.call("token?grant_type=password", { phone: phone, password: pw }).then(function (j) {
        if (!j.access_token) throw new Error("That password doesn't match. Text me a code instead.");
        Auth.save(j); termsSeen(); step = "start"; return reload();
      }).catch(function (e) { msg = e.status === 400 ? "That password doesn't match. Text me a code instead." : e.message; render(); });
    };
    if (q("stayweb")) q("stayweb").onclick = function () { stayWeb = true; render(); };
    Array.prototype.forEach.call(document.querySelectorAll(".howlink"), function (a) {
      // One "See more" (pucks, 30 Nov): when the link is on the page, the details hide their own label and the link opens and
      // closes them; without the link (e.g. no Venuu cash here) the details keep their own "See more" toggle.
      var d0 = document.getElementById("how"); if (d0) d0.classList.add("linked");
      a.onclick = function (e) { e.preventDefault(); var d = document.getElementById("how"); if (!d) return;
        d.open = !d.open; a.textContent = d.open ? "See less" : "See more"; a.setAttribute("aria-expanded", d.open ? "true" : "false");
        if (d.open) d.scrollIntoView({ behavior: "smooth", block: "center" }); };
      a.setAttribute("aria-controls", "how"); a.setAttribute("aria-expanded", "false");
    });
    if (q("back")) q("back").onclick = function () { step = "start"; msg = ""; render(); };
    if (q("code")) q("code").oninput = function () { this.value = this.value.replace(/\D/g, "").slice(0, 6); if (this.value.length === 6) q("verify").click(); };
    if (q("verify")) q("verify").onclick = function () {
      var c = q("code").value.replace(/\D/g, ""); msg = "";
      if (c.length !== 6) { msg = "Enter the 6-digit code."; render(); return; }
      busy(this, true, "Checking…");
      Auth.call("verify", { type: "sms", phone: phone, token: c }).then(function (j) {
        if (!j.access_token) throw new Error("That code is wrong or has expired.");
        Auth.save(j); termsSeen(); step = "start";
        return reload();
      }).catch(function (e) { msg = e.message === "error" ? "That didn't go through. Try again in a minute." /* errfirst-puck-01 */ : e.message; render(); });
    };
    if (q("savename")) q("savename").onclick = function () {
      var nm = splitName(name);
      if (!nm[0]) { msg = "Add your name."; render(); return; }
      busy(this, true, "Saving…");
      rpc("save_profile", { p_first: nm[0], p_last: nm[1] })
        .then(function () { step = "start"; msg = ""; return reload(); })
        .catch(function (e) { msg = e.message === "error" ? "That didn't save. Try again." : e.message; render(); });
    };
    if (q("join")) q("join").onclick = function () {
      if (!P.has_name && !String(name).trim()) { msg = "Add your name."; render(); return; }
      busy(this, true, "Joining…");
      joinHere().catch(function (e) { msg = e.message === "error" ? "We couldn't join you. Try again." : e.message; render(); });
    };
    if (q("snap")) q("snap").onchange = function () { var f = this.files && this.files[0]; this.value = ""; if (f) sendReceipt(f); };
    var okEmail = function (e) { return /^[^@\s]+@[^@\s]+\.[^@\s.]+$/.test(e); };
    // Step two: the email goes on the account through Auth (a code to the new address; 0402 refuses one in use).
    if (q("save-email")) q("save-email").onclick = function () {
      var e = q("email").value.trim().toLowerCase(); emailMsg = ""; email = e;
      if (!okEmail(e)) { emailMsg = "Check your email and try again."; render(); return; }
      busy(this, true, "Sending…");
      Auth.callAs("user", { email: e }, "PUT").then(function () { emailStep = "code"; render(); var c = q("ecode"); if (c) c.focus(); },
        function (x) { emailMsg = x.message; render(); });
    };
    if (q("eback")) q("eback").onclick = function () { emailStep = ""; emailMsg = ""; render(); };
    if (q("ecode")) q("ecode").oninput = function () { this.value = this.value.replace(/\D/g, "").slice(0, 6); if (this.value.length === 6) q("everify").click(); };
    if (q("everify")) q("everify").onclick = function () {
      var c = q("ecode").value.replace(/\D/g, ""); emailMsg = "";
      if (c.length !== 6) { emailMsg = "Enter the 6-digit code."; render(); return; }
      busy(this, true, "Checking…");
      Auth.call("verify", { type: "email_change", email: email, token: c })
        .then(function (j) { if (j.access_token) Auth.save(j); return rpc("save_profile", { p_email: email }).catch(function () {}); })
        .then(function () { emailStep = ""; return reload(); }, function (x) { emailMsg = x.message; render(); });
    };
    // A returning guest: sign in with an emailed code.
    if (q("useemail")) q("useemail").onclick = function () { step = "email"; msg = ""; render(); var e = q("lemail"); if (e) e.focus(); };
    if (q("usephone")) q("usephone").onclick = function () { step = "start"; msg = ""; render(); };
    if (q("lsend")) q("lsend").onclick = function () {
      var e = q("lemail").value.trim().toLowerCase(); msg = ""; email = e;
      if (!okEmail(e)) { msg = "Check your email and try again."; render(); return; }
      busy(this, true, "Sending…");
      Auth.call("otp", { email: e, create_user: false }).then(function () { step = "ecode"; render(); var c = q("lcode"); if (c) c.focus(); },
        function (x) { msg = x.message; render(); });
    };
    if (q("lcode")) q("lcode").oninput = function () { this.value = this.value.replace(/\D/g, "").slice(0, 6); if (this.value.length === 6) q("lverify").click(); };
    if (q("lverify")) q("lverify").onclick = function () {
      var c = q("lcode").value.replace(/\D/g, ""); msg = "";
      if (c.length !== 6) { msg = "Enter the 6-digit code."; render(); return; }
      busy(this, true, "Checking…");
      Auth.call("verify", { type: "email", email: email, token: c }).then(function (j) {
        if (!j.access_token) throw new Error("That code is wrong or has expired.");
        Auth.save(j); step = "start"; return reload();
      }).catch(function (x) { msg = x.message; render(); });
    };
  }

  document.getElementById("bar-btn").addEventListener("click", function (e) {
    e.preventDefault(); var r = document.getElementById("rewards"); if (r) r.scrollIntoView({ behavior: "smooth", block: "start" });
  });
  // The bar stays pinned the whole time (owner, 30 Nov 2026: "the card i dont want it to drop whe u scroll down please");
  // the footer's bottom padding (puck.css) keeps the last lines clear of it.
  // a different puck code in the address (same page, only the #… changes) loads that place
  window.addEventListener("hashchange", function () { location.reload(); });
  load(); saveTerms();
})();
