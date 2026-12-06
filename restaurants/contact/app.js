(function (root, factory) {
  "use strict";
  var api = factory();
  if (typeof module === "object" && module.exports) module.exports = api;
  root.EarlyBirdRestaurantInquiry = api;
  if (root.document) api.bind(root.document, root);
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  "use strict";

  // Config-driven (PM, 29 Nov) so the local stack can test it; production value unchanged.
  var ENDPOINT = ((typeof window !== "undefined" && window.EB_CONFIG && window.EB_CONFIG.url) || "https://xopcdblqmmrvyocqomqz.supabase.co") + "/functions/v1/restaurant-inquiry";
  // This is Supabase's public browser key. It identifies the project but grants no private database access.
  var PUBLIC_KEY = "sb_publishable_TW9FPHv3ijsOZx4QPTIsdA_hSWFafW4";
  var HELP = ["listing", "menu", "offers", "bookings", "photos", "owner_setup", "other"];
  var METHODS = ["phone", "sms", "email", "either"];
  var STEP_FIELDS = [
    ["restaurant_name"],
    ["submitter_name", "phone", "email", "preferred_contact_method", "sms_consent"],
    ["consent", "confirmation_email_consent", "website", "idempotency_key"]
  ];
  // contact-form-smooth (owner, 3 Dec): only the restaurant name, your name, phone, email, how to reach you and the
  // agreement are asked for. The server still needs a city, a role, one "help" choice and a table count, so the form
  // sends plain defaults when they are skipped: "Not given", "Not given", Create or claim my listing, 1 table.
  var NOT_GIVEN = "Not given";
  var startedAt = Date.now();
  var idempotencyKey = "";

  function text(value, max) {
    return String(value == null ? "" : value).replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/g, "").trim().slice(0, max);
  }

  function normalizePhone(value) {
    var raw = text(value, 30);
    var digits = raw.replace(/\D/g, "");
    if (digits.length === 10) return "+1" + digits;
    if (digits.length >= 8 && digits.length <= 15 && raw.charAt(0) === "+") return "+" + digits;
    if (digits.length === 11 && digits.charAt(0) === "1") return "+" + digits;
    return "";
  }

  function validEmail(value) {
    var email = text(value, 254).toLowerCase();
    return email.length >= 5 && email.length <= 254 && /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email);
  }

  function validLink(value) {
    var link = text(value, 300);
    if (!link) return true;
    if (/^@[A-Za-z0-9._-]{2,64}$/.test(link)) return true;
    try {
      var url = new URL(link);
      return (url.protocol === "https:" || url.protocol === "http:") && !!url.hostname && !/\s/.test(link);
    } catch (_) { return false; }
  }

  // The link box never blocks (owner, 3 Dec): a bare domain (metheratabar.com, www.x.com, instagram.com/x) gets https://,
  // an @handle stays as it is, and anything else goes into the notes word for word so nothing typed is lost.
  function normalizeLink(value) {
    var link = text(value, 300);
    if (!link) return { link: "", note: "" };
    if (/^@[A-Za-z0-9._-]{2,64}$/.test(link)) return { link: link, note: "" };
    var candidate = link;
    if (!/^[a-z][a-z0-9+.-]*:\/\//i.test(candidate) && /^[^\s\/@:]+\.[a-z]{2,}(?::\d+)?(?:[\/?#]\S*)?$/i.test(candidate)) candidate = "https://" + candidate;
    try {
      var url = new URL(candidate);
      var clean = url.toString();
      if ((url.protocol === "https:" || url.protocol === "http:") && url.hostname.indexOf(".") > 0 && !url.username && !url.password && !/\s/.test(candidate) && clean.length <= 300) return { link: clean, note: "" };
    } catch (_) { /* goes to the notes */ }
    return { link: "", note: "Website or social: " + link };
  }

  function wholeNumber(value) {
    var raw = String(value == null ? "" : value).trim();
    if (!/^-?\d+$/.test(raw)) return NaN;
    var parsed = Number(raw);
    return Number.isSafeInteger(parsed) ? parsed : NaN;
  }

  function tablesLabel(value) {
    var count = wholeNumber(value);
    if (!Number.isInteger(count) || count < 1) count = 1;
    return count + (count === 1 ? " table each day" : " tables each day");
  }

  function completionCopy(result) {
    var body = result && typeof result === "object" ? result : {};
    var duplicate = body.duplicate === true;
    var emailSent = body.customer_email === "sent";
    var smsSent = body.customer_sms === "sent";
    var neutral = "Your request is safely received. Someone from our team will review it and follow up by your selected method.";
    if (duplicate) {
      return {
        lede: "Your request was already safely received. Someone from our team will review it and follow up by your selected method.",
        next: "We won't send another confirmation, but our team will follow up by your selected method."
      };
    }
    if (body.customer_email === "pending" || body.customer_sms === "pending") {
      return {
        lede: neutral,
        next: "A person will review your listing and incentivized tables, then follow up by your selected method."
      };
    }
    if (emailSent && smsSent) {
      return {
        lede: "Someone from our team will review your request immediately. Check your email and texts—we've sent your confirmation and next steps.",
        next: "We sent a confirmation by email and text. A person will review your listing and incentivized tables with you."
      };
    }
    if (emailSent) {
      return {
        lede: "Someone from our team will review your request immediately. Check your email—we've sent your confirmation and next steps.",
        next: "We sent a confirmation by email. A person will review your listing and incentivized tables with you."
      };
    }
    if (smsSent) {
      return {
        lede: "Someone from our team will review your request immediately. Check your texts—we've sent your confirmation and next steps.",
        next: "We sent a confirmation by text. A person will review your listing and incentivized tables with you."
      };
    }
    return {
      lede: neutral,
      next: "A person will review your listing and incentivized tables, then follow up by your selected method."
    };
  }

  function makeIdempotencyKey(cryptoObject) {
    if (cryptoObject && typeof cryptoObject.randomUUID === "function") return cryptoObject.randomUUID();
    var bytes = new Uint8Array(16);
    if (cryptoObject && typeof cryptoObject.getRandomValues === "function") cryptoObject.getRandomValues(bytes);
    else for (var i = 0; i < bytes.length; i++) bytes[i] = Math.floor(Math.random() * 256);
    bytes[6] = (bytes[6] & 15) | 64;
    bytes[8] = (bytes[8] & 63) | 128;
    var hex = Array.prototype.map.call(bytes, function (b) { return b.toString(16).padStart(2, "0"); }).join("");
    return hex.slice(0, 8) + "-" + hex.slice(8, 12) + "-" + hex.slice(12, 16) + "-" + hex.slice(16, 20) + "-" + hex.slice(20);
  }

  function buildPayload(values, now, formStartedAt, requestKey) {
    var help = Array.isArray(values.help_wanted) ? values.help_wanted.filter(function (v, i, a) { return HELP.indexOf(v) >= 0 && a.indexOf(v) === i; }) : [];
    if (!help.length) help = ["listing"];
    var choice = text(values.city_choice, 100);
    var city = choice && choice !== "other" ? choice : text(values.city, 100);
    if (city.length < 2) city = NOT_GIVEN;
    var role = text(values.submitter_role, 80);
    if (role.length < 2) role = NOT_GIVEN;
    var tables = wholeNumber(values.tables_per_day);
    if (!Number.isInteger(tables) || tables < 1 || tables > 500) tables = 1;
    var method = METHODS.indexOf(values.preferred_contact_method) >= 0 ? values.preferred_contact_method : "";
    var submittedAt = Number(now || Date.now());
    var beganAt = Number(formStartedAt || startedAt);
    var site = normalizeLink(values.website_social);
    var notes = text(values.notes, 1200);
    if (site.note) notes = text(notes ? notes + "\n" + site.note : site.note, 1200);
    return {
      restaurant_name: text(values.restaurant_name, 120),
      city: city,
      address: text(values.address, 200),
      website_social: site.link,
      owner_operator_name: text(values.owner_operator_name, 120),
      submitter_name: text(values.submitter_name, 120),
      submitter_role: role,
      phone: normalizePhone(values.phone),
      email: text(values.email, 254).toLowerCase(),
      preferred_contact_method: method,
      preferred_contact_time: "",
      tables_per_day: tables,
      help_wanted: help,
      notes: notes,
      consent: values.consent === true || values.consent === "true" || values.consent === "on",
      confirmation_email_consent: values.consent === true || values.consent === "true" || values.consent === "on",
      sms_consent: values.sms_consent === true || values.sms_consent === "true" || values.sms_consent === "on",
      website: text(values.website, 200),
      elapsed_ms: Math.max(0, Math.round(submittedAt - beganAt)),
      idempotency_key: text(requestKey || idempotencyKey, 80)
    };
  }

  function validate(payload, now) {
    var errors = {};
    if (payload.restaurant_name.length < 2) errors.restaurant_name = "Add the restaurant's name.";
    if (payload.submitter_name.length < 2) errors.submitter_name = "Add your name.";
    if (!payload.phone) errors.phone = "Add a phone number, like (310) 555-0123. Outside the U.S. or Canada, start with +.";
    if (!validEmail(payload.email)) errors.email = "Add an email, like you@restaurant.com.";
    if (METHODS.indexOf(payload.preferred_contact_method) < 0) errors.preferred_contact_method = "Pick one way to reach you.";
    if (payload.preferred_contact_method === "sms" && !payload.sms_consent) errors.sms_consent = "Tick the box to get texts, or pick another way to reach you.";
    if (!payload.consent) errors.consent = "Tick the box so we can reply to you.";
    if (!payload.confirmation_email_consent) errors.confirmation_email_consent = "Please agree so we can send your confirmation email.";
    if (payload.website) errors.website = "Invalid submission.";
    if (!Number.isFinite(payload.elapsed_ms) || payload.elapsed_ms > 24 * 60 * 60 * 1000) errors.elapsed_ms = "Please reload the page and try again.";
    if (!/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(payload.idempotency_key)) errors.idempotency_key = "Please reload the page and try again.";
    return errors;
  }

  function validateStep(payload, step) {
    var all = validate(payload);
    var allowed = STEP_FIELDS[step] || [];
    var errors = {};
    allowed.forEach(function (field) { if (all[field]) errors[field] = all[field]; });
    return errors;
  }

  function valuesFromForm(form) {
    var data = new FormData(form), values = {};
    data.forEach(function (value, key) {
      if (key === "help_wanted") { (values.help_wanted || (values.help_wanted = [])).push(value); }
      else values[key] = value;
    });
    return values;
  }

  function firstError(errors) {
    var order = ["restaurant_name", "submitter_name", "phone", "email", "preferred_contact_method", "sms_consent", "consent", "confirmation_email_consent", "elapsed_ms", "idempotency_key"];
    for (var i = 0; i < order.length; i++) if (errors[order[i]]) return { field: order[i], message: errors[order[i]] };
    return null;
  }

  function bind(document, window) {
    document.documentElement.classList.remove("no-js");
    var form = document.getElementById("inquiry-form");
    if (!form) return;
    var status = document.getElementById("form-status");
    var button = document.getElementById("submit-button");
    // Cloudflare Turnstile (security check H2): an invisible check, shown only if Cloudflare wants a click. Off when the
    // site key is empty. Its token goes with the request and the server checks it; a token works once.
    // If the check fails (blocked script, Cloudflare error, refused or expired token) the form says so and shows a
    // "Try again" button; pressing Send while the check is still running sends by itself once it passes (3 Dec).
    var tsKey = (window.EB_CONFIG && window.EB_CONFIG.turnstileSiteKey) || "", tsToken = "", tsId = null;
    var tsBox = document.getElementById("ts-box"), tsFailed = false, tsWaiting = false, tsTimer = null, tsScript = null;
    if (!tsBox) tsKey = "";
    var tsHelp = document.createElement("div");
    tsHelp.className = "ts-help"; tsHelp.id = "ts-help"; tsHelp.hidden = true; tsHelp.setAttribute("role", "alert");
    var tsHelpText = document.createElement("p");
    var tsRetry = document.createElement("button");
    tsRetry.type = "button"; tsRetry.id = "ts-retry"; tsRetry.className = "ts-retry"; tsRetry.textContent = "Try again";
    tsHelp.appendChild(tsHelpText); tsHelp.appendChild(tsRetry);
    function tsShowHelp(message) {
      tsWaiting = false; if (tsTimer) { window.clearTimeout(tsTimer); tsTimer = null; }
      status.className = "status"; status.textContent = "";
      tsHelpText.textContent = message; tsHelp.hidden = false;
    }
    function tsHideHelp() { tsHelp.hidden = true; }
    function tsLoad() {
      if (tsScript) tsScript.remove();
      tsScript = document.createElement("script");
      tsScript.src = "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit&onload=ebTsReady"; tsScript.async = true; tsScript.defer = true;
      tsScript.onerror = function () { tsFailed = true; tsScript = null; if (tsWaiting || !tsHelp.hidden) tsShowHelp("We couldn't load the quick security check. Check your connection, then tap Try again."); };
      document.head.appendChild(tsScript);
    }
    var tsReset = function () {
      tsToken = "";
      if (window.turnstile && tsId !== null) { try { window.turnstile.reset(tsId); tsFailed = false; } catch (e) { tsFailed = true; } }
      else if (window.turnstile) { tsFailed = false; window.ebTsReady(); }
      else { tsFailed = false; tsLoad(); }
    };
    if (tsKey) {
      window.ebTsReady = function () {
        try {
          tsId = window.turnstile.render("#ts-box", { sitekey: tsKey, appearance: "interaction-only",
            callback: function (t) { tsToken = t; tsFailed = false; tsHideHelp(); if (tsWaiting) { tsWaiting = false; if (tsTimer) { window.clearTimeout(tsTimer); tsTimer = null; } if (form.requestSubmit) form.requestSubmit(button); else button.click(); } },
            "expired-callback": function () { tsToken = ""; },
            "error-callback": function () { tsToken = ""; tsFailed = true; if (tsWaiting || !tsHelp.hidden) tsShowHelp("The quick security check didn't finish. Tap Try again."); return true; } });
        } catch (e) { tsFailed = true; }
      };
      tsLoad();
    }
    var nextButton = document.getElementById("next-button");
    var backButton = document.getElementById("back-button");
    var actions = document.getElementById("step-actions");
    var viewport = document.getElementById("step-viewport");
    var steps = Array.prototype.slice.call(form.querySelectorAll(".form-step"));
    var progress = form.querySelector("[role=progressbar]");
    var notes = document.getElementById("notes");
    var helpError = document.getElementById("help-error");
    var tablesError = document.getElementById("tables-error");
    var tablesInput = form.elements.tables_per_day;
    var tablesDecrement = document.getElementById("tables-decrement");
    var tablesIncrement = document.getElementById("tables-increment");
    var currentStep = 0;
    if (tsKey) { actions.parentNode.insertBefore(tsHelp, actions); tsRetry.addEventListener("click", function () { tsHideHelp(); tsReset(); status.className = "status busy"; status.textContent = "Checking again…"; tsWaiting = true; if (tsTimer) window.clearTimeout(tsTimer); tsTimer = window.setTimeout(function () { if (tsWaiting && !tsToken) tsShowHelp("The quick security check is taking too long. Tap Try again."); }, 15000); }); }
    startedAt = Date.now();
    idempotencyKey = makeIdempotencyKey(window.crypto);

    function clearStatus() {
      status.className = "status";
      status.textContent = "";
      helpError.textContent = "";
      if (tablesError) tablesError.textContent = "";
      Array.prototype.forEach.call(form.querySelectorAll('[id^="err-"]'), function (el) { el.textContent = ""; });
      Array.prototype.forEach.call(form.querySelectorAll('[aria-invalid="true"]'), function (el) { el.removeAttribute("aria-invalid"); });
    }

    function markInline(field, message) {
      var inline = document.getElementById("err-" + field);
      if (!inline) return null;
      inline.textContent = message;
      var box = form.elements[field];
      if (box && box.setAttribute && !box.length) box.setAttribute("aria-invalid", "true");
      return inline;
    }

    function focusProblem(problem, allErrors) {
      // web-events-01: the field that failed a check, for assets/js/ev.js (its name only)
      try { form.dispatchEvent(new window.CustomEvent("ev:form-error", { bubbles: true, detail: { error: "check", field: problem.field } })); } catch (e) {}
      if (allErrors) Object.keys(allErrors).forEach(function (f) { if ((STEP_FIELDS[currentStep] || []).indexOf(f) >= 0) markInline(f, allErrors[f]); });
      var inline = markInline(problem.field, problem.message);
      if (inline) {
        /* shown under its own box */
      } else {
        status.className = "status error";
        status.textContent = problem.message;
      }
      var target = problem.field === "preferred_contact_method"
        ? form.querySelector('[name="preferred_contact_method"]')
        : problem.field === "help_wanted"
          ? form.querySelector('[name="help_wanted"]')
          : form.elements[problem.field];
      if (target && target.focus) { target.focus(); if (inline && inline.scrollIntoView) inline.scrollIntoView({ block: "center" }); } else status.focus();
    }

    function syncTablesButtons() {
      if (!tablesInput) return;
      var value = wholeNumber(tablesInput.value);
      if (tablesDecrement) tablesDecrement.disabled = Number.isInteger(value) && value <= 1;
      if (tablesIncrement) tablesIncrement.disabled = Number.isInteger(value) && value >= 500;
    }

    function changeTablesBy(delta) {
      if (!tablesInput) return;
      var value = wholeNumber(tablesInput.value);
      if (!Number.isInteger(value)) value = 1;
      tablesInput.value = String(Math.min(500, Math.max(1, value + delta)));
      clearStatus();
      syncTablesButtons();
      tablesInput.focus();
    }

    function showStep(next, shouldFocus) {
      if (next < 0 || next >= steps.length || next === currentStep) return;
      var previous = steps[currentStep];
      var incoming = steps[next];
      tsWaiting = false; if (tsTimer) { window.clearTimeout(tsTimer); tsTimer = null; } tsHideHelp();
      var reduceMotion = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      var fromHeight = viewport.getBoundingClientRect().height;
      if (!reduceMotion) viewport.style.height = fromHeight + "px";
      previous.hidden = true;
      incoming.hidden = false;
      incoming.classList.add("is-entering");
      currentStep = next;
      document.getElementById("step-number").textContent = String(currentStep + 1);
      document.getElementById("step-name").textContent = incoming.getAttribute("data-title") || "";
      document.getElementById("progress-fill").style.width = String(((currentStep + 1) / steps.length) * 100) + "%";
      progress.setAttribute("aria-valuenow", String(currentStep + 1));
      Array.prototype.forEach.call(form.querySelectorAll(".progress-steps li"), function (li, i) { li.classList.toggle("is-on", i <= currentStep); li.classList.toggle("is-now", i === currentStep); });
      backButton.hidden = currentStep === 0;
      nextButton.hidden = currentStep === steps.length - 1;
      button.hidden = currentStep !== steps.length - 1;
      actions.classList.toggle("show-back", currentStep > 0);
      clearStatus();
      var finish = function () {
        incoming.classList.remove("is-entering");
        viewport.style.height = "auto";
      };
      if (reduceMotion) finish();
      else {
        var toHeight = incoming.offsetHeight;
        window.requestAnimationFrame(function () {
          viewport.style.height = toHeight + "px";
          window.requestAnimationFrame(function () { incoming.classList.remove("is-entering"); });
        });
        window.setTimeout(finish, 380);
      }
      if (shouldFocus) {
        var card = form.closest(".form-card");
        if (card && card.scrollIntoView) card.scrollIntoView({ behavior: reduceMotion ? "auto" : "smooth", block: "start" });
        var legend = incoming.querySelector("legend");
        if (legend) { legend.setAttribute("tabindex", "-1"); window.setTimeout(function () { legend.focus(); }, reduceMotion ? 0 : 260); }
      }
    }

    function advance() {
      clearStatus();
      var payload = buildPayload(valuesFromForm(form));
      var stepErrors = validateStep(payload, currentStep);
      var problem = firstError(stepErrors);
      if (problem) { focusProblem(problem, stepErrors); return; }
      showStep(currentStep + 1, true);
    }

    notes.addEventListener("input", function () { document.getElementById("notes-count").textContent = String(notes.value.length); });
    if (tablesInput) {
      tablesInput.addEventListener("input", syncTablesButtons);
      syncTablesButtons();
    }
    if (tablesDecrement) tablesDecrement.addEventListener("click", function () { changeTablesBy(-1); });
    if (tablesIncrement) tablesIncrement.addEventListener("click", function () { changeTablesBy(1); });
    form.addEventListener("input", clearStatus);
    var cityOther = document.getElementById("city");
    Array.prototype.forEach.call(form.querySelectorAll('input[name="city_choice"]'), function (radio) {
      radio.addEventListener("change", function () {
        if (!cityOther) return;
        cityOther.hidden = radio.value !== "other";
        if (radio.value === "other") cityOther.focus(); else cityOther.value = "";
      });
    });
    // Enter on a text box moves on like Continue (iPhone's "next" key), not a silent submit of a half-done step
    form.addEventListener("keydown", function (event) {
      if (event.key !== "Enter" || !event.target || event.target.tagName !== "INPUT" || event.target.type === "checkbox" || event.target.type === "radio") return;
      if (currentStep < steps.length - 1) { event.preventDefault(); advance(); }
    });
    nextButton.addEventListener("click", advance);
    backButton.addEventListener("click", function () { showStep(currentStep - 1, true); });

    form.addEventListener("submit", function (event) {
      event.preventDefault();
      if (currentStep < steps.length - 1) { advance(); return; }
      clearStatus();
      var payload = buildPayload(valuesFromForm(form));
      var errors = validate(payload);
      var problem = firstError(errors);
      if (problem) {
        var stepWithProblem = STEP_FIELDS.findIndex(function (fields) { return fields.indexOf(problem.field) >= 0; });
        if (stepWithProblem >= 0 && stepWithProblem !== currentStep) showStep(stepWithProblem, false);
        focusProblem(problem, errors);
        return;
      }
      if (payload.elapsed_ms < 3100) {
        status.className = "status busy"; status.textContent = "Sending your request…";
        window.setTimeout(function () { if (form.requestSubmit) form.requestSubmit(button); else button.click(); }, 3100 - payload.elapsed_ms);
        return;
      }

      if (tsKey) {
        if (!tsToken) {
          if (tsFailed || !window.turnstile) { tsShowHelp(tsFailed ? "The quick security check didn't finish. Tap Try again." : "We couldn't load the quick security check. Check your connection, then tap Try again."); tsRetry.focus(); return; }
          tsHideHelp(); tsWaiting = true;
          status.className = "status busy"; status.textContent = "Checking you're a real person… this sends by itself in a moment.";
          if (tsTimer) window.clearTimeout(tsTimer);
          tsTimer = window.setTimeout(function () { if (tsWaiting && !tsToken) { tsShowHelp("The quick security check is taking too long. Tap Try again."); tsRetry.focus(); } }, 15000);
          return;
        }
        tsHideHelp();
        payload.turnstile_token = tsToken;
      }
      delete payload.sms_consent;   // the form's own check (Text needs the tick); the server texts only when the method is Text
      button.disabled = true;
      status.className = "status busy";
      status.textContent = "Sending your request…";
      var controller = window.AbortController ? new window.AbortController() : null;
      var timer = controller ? window.setTimeout(function () { controller.abort(); }, 12000) : null;
      window.fetch(ENDPOINT, {
        method: "POST",
        signal: controller && controller.signal,
        headers: { "Content-Type": "application/json", "apikey": PUBLIC_KEY },
        body: JSON.stringify(payload),
        credentials: "omit",
        referrerPolicy: "strict-origin-when-cross-origin"
      }).then(function (response) {
        return response.json().catch(function () { return {}; }).then(function (body) { return { response: response, body: body }; });
      }).then(function (result) {
        if (!result.response.ok || result.body.ok !== true || !result.body.reference_id) {
          var error = new Error(result.response.status === 429 ? "rate_limited" : result.body && result.body.reason === "captcha" ? "captcha" : "request_failed");
          error.status = result.response.status; throw error;
        }
        if (timer) window.clearTimeout(timer);
        var copy = completionCopy(result.body);
        document.getElementById("pitch-caps").textContent = "Request received";
        document.getElementById("pitch-title").textContent = "Thanks.";
        document.getElementById("pitch-emphasis").textContent = "We'll take it from here.";
        document.getElementById("pitch-lede").textContent = copy.lede;
        document.getElementById("success-restaurant").textContent = payload.restaurant_name;
        document.getElementById("success-tables").textContent = tablesLabel(payload.tables_per_day);
        document.getElementById("success-next").textContent = copy.next;
        document.getElementById("reference-id").textContent = text(result.body.reference_id, 80);
        form.hidden = true;
        var success = document.getElementById("success");
        success.hidden = false; success.focus();
        try { form.dispatchEvent(new window.CustomEvent("ev:form-submit", { bubbles: true })); } catch (e) {}   // web-events-01: server said ok
      }).catch(function (error) {
        if (timer) window.clearTimeout(timer);
        try { form.dispatchEvent(new window.CustomEvent("ev:form-error", { bubbles: true, detail: { error: (error && error.message) || "request_failed" } })); } catch (e) {}
        if (error && error.message === "captcha") { tsShowHelp("The security check ran out. Tap Try again and we'll send it."); tsRetry.focus(); return; }
        status.className = "status error";
        status.textContent = error && (error.message === "rate_limited" || error.status === 429)
          ? "We've received several requests from this connection. Please wait and try again later."
          : "We couldn't send your request right now. Please try again in a moment.";
        status.focus();
      }).then(function () { button.disabled = false; if (tsKey) tsReset(); });
    });
  }

  return { ENDPOINT: ENDPOINT, HELP: HELP.slice(), METHODS: METHODS.slice(), STEP_FIELDS: STEP_FIELDS.map(function (fields) { return fields.slice(); }), text: text, normalizePhone: normalizePhone, validEmail: validEmail, validLink: validLink, normalizeLink: normalizeLink, wholeNumber: wholeNumber, tablesLabel: tablesLabel, completionCopy: completionCopy, makeIdempotencyKey: makeIdempotencyKey, buildPayload: buildPayload, validate: validate, validateStep: validateStep, firstError: firstError, bind: bind };
});
