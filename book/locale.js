// Translation keys are UI source strings. Restaurant names, reviews, amounts and
// all server identifiers follow separate paths and never become translation keys.
import { currencyDigits, formatMenuMoney, parseMenuMoney } from "./globalMenuMoney.js?v=global07";

function matchLanguage(preferred, available) {
  const offered = new Set(available.filter(x => typeof x === "string" && /^[a-z]{2,3}(?:-[a-zA-Z]{2,4})?$/.test(x)));
  for (const tag of preferred) {
    try {
      const requested = new Intl.Locale(tag);
      const { language, baseName } = requested;
      const aliases = { tl: "fil", no: "nb" };
      const script = requested.maximize().script;
      const localized = language === "zh" ? "zh-" + script : aliases[language];
      // Do not substitute Gurmukhi for Shahmukhi or Cyrillic for Latin.
      for (const key of [baseName, localized, language]) {
        if (offered.has(key) && new Intl.Locale(key).maximize().script === script) {
          return { key, locale: requested.toString() };
        }
      }
    } catch { /* Skip an unsupported browser language preference. */ }
  }
  return null;
}

export function chooseLanguage(preferred, available) {
  return matchLanguage(preferred, available)?.key || "en";
}

export async function loadLanguage(preferred, fetcher = fetch) {
  let locale = "en-US";
  for (const tag of preferred) {
    try { locale = new Intl.Locale(tag).toString(); break; } catch { /* next */ }
  }
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 2500);
  const get = async name => {
    const path = new URL("./locales/" + name + ".json?v=global07", import.meta.url);
    const response = await fetcher(path, { signal: controller.signal, credentials: "omit", referrerPolicy: "no-referrer" });
    if (!response.ok) throw new Error("Missing translation");
    return response.json();
  };
  let language = "en", dictionary = Object.create(null);
  try {
    if (!matchLanguage([locale], ["en"])) {
      const matched = matchLanguage(preferred, await get("manifest"));
      const requested = matched?.key || "en";
      locale = matched?.locale || "en";
      if (requested !== "en") {
        const bundle = await get(requested);
        if (bundle && typeof bundle === "object" && !Array.isArray(bundle) && Object.keys(bundle).length) {
          dictionary = bundle;
          language = requested;
        }
      }
    }
  } catch { /* English remains usable even when a locale file is offline. */ }
  finally { clearTimeout(timeout); }

  // savings-web-03: "instant savings", not "% off" (owner). A language without the new words keeps its old ones.
  const before = {"How %@ looks to guests in the Early Bird app: on the map with %@% instant savings": "How %@ looks to guests in the Early Bird app: on the map with %@% off", "How much do guests save?": "How much off?", "%@% instant savings": "%@% off", "on food and drink at %@": "food and drink at %@", "INSTANT SAVINGS ON FOOD AND DRINK": "OFF FOOD AND DRINK", "instant savings on food and drink": "off food and drink", "%@% instant savings on food and drink": "%@% off food and drink", "Guests get it as instant savings on food and drink.": "Guests get the percent off food and drink.", "Instant savings on food and drink.": "Off food and drink.", "Instant savings on food and drink, at the hours you picked.": "Off food and drink, at the hours you picked.", "50% instant savings on food and drink": "50% off food and drink", "%@%@% instant savings on food and drink%@": "%@%@% off food and drink%@"};
  const tr = key => {
    if (!Object.prototype.hasOwnProperty.call(dictionary, key) && Object.prototype.hasOwnProperty.call(before, key)) return Object.prototype.hasOwnProperty.call(dictionary, before[key]) ? tr(before[key]) : key;
    const translated = Object.prototype.hasOwnProperty.call(dictionary, key) ? dictionary[key] : null;
    return typeof translated === "string" && translated.trim() ? translated : key;
  };
  const ui = key => tr(key).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  // The source owns the markup, attribute boundaries and order of expressions.
  // Insert only escaped text from the dictionary. Existing escaped values, icons
  // and links keep their original representation. A missing or invalid pattern
  // falls back to its original English wording, with the same dynamic values.
  const englishEndings = new Map([["%@ dish%@",[1]],["%@ star%@",[1]],["%@ time%@",[1]],["%@ guest%@",[1]],["%@ photo%@",[1]],["%@ place%@",[1]],["%@ table%@",[1]],["%@ visit%@",[1]],["%@ refund%@",[1]],["%@ report%@",[1]],["%@ review%@",[1]],["%@ %@ star%@",[2]],["%@ booking%@",[1]],["%@ payment%@",[1]],["%@ week%@ of",[1]],[", %@ table%@",[1]],[" · %@ photo%@",[1]],["%@ visit%@ · ",[1]],["%@, %@ star%@",[2]],["· %@ rating%@",[1]],["%@ dish%@ read",[1]],["Rate %@ star%@",[1]],["%@ DISH%@ MATCH",[1]],["%@ diner%@ came",[1]],["%@ image%@ · %@",[1]],["%@ restaurant%@",[1]],["%@ table%@ left",[1]],["%@ · %@ guest%@",[2]],["Add %@ friend%@",[1]],["All %@ dish%@%@",[1]],["%@ of %@ place%@",[2]],["%@ message%@ · %@",[1]],["%@ photo%@ added.",[1]],["%@ quiet hour%@%@",[1]],["%@ table%@ booked",[1]],["Delete %@ mark%@?",[1]],["Submit %@ photo%@",[1]],["from %@ friend%@.",[1]],["%@ question%@ left",[1]],["%@ week%@ of sales",[1]],["We read %@ dish%@.",[1]],["%@ dish%@ costed%@.",[1]],["%@ verified visit%@",[1]],["%@, %@ · %@ table%@",[3]],[", %@ table%@ booked",[1]],["See all %@ review%@",[1]],["Sent to %@ guest%@.",[1]],["%@ table%@ each time",[1]],["%@ guest%@ checked in",[1]],["%@ like%@ · %@ save%@",[1,3]],["%@ quiet hour%@ saved",[1]],["%@ line%@ · %@ columns",[1]],["%@ photo%@ missing: %@",[1]],["%@ sales over %@ day%@",[2]],["%@ · %@ restaurant%@%@",[2]],["%@ %@ · %@ table%@ left",[3]],["%@ photo%@ with this %@",[1]],["%@ booking%@ · %@ guests",[1]],["%@ image%@, newest first",[1]],["collected · %@ payment%@",[1]],["%@ booking%@ · %@ diner%@",[1,3]],["%@ founding place%@ left.",[1]],["%@ · %@% off · %@ table%@",[3]],["Shown as %@ · %@ friend%@",[2]],[" They took off %@ photo%@.",[1]],["+%@ more place%@ to review",[1]],["and %@ more time%@ in More",[1]],["%@ photo%@ with %@'s review",[1]],["%@ photo%@ with your review",[1]],["%@ · %@ diner%@ brought%@%@",[2]],["Setting up · %@ step%@ left",[1]],["%@ mark%@ saved on this phone",[1]],["Your %@ photo%@ of this place",[1]],["%@, %@ place%@. Show on the map",[2]],["On %@ day%@. They won't repeat.",[1]],["%@ phone%@ signed in to get them",[1]],["%@% off · %@ table%@ · %@ booked",[2]],["+%@ more time%@ with a deal today",[1]],["%@ in · %@ refunded · %@ payment%@",[3]],["%@ more character%@ to earn credit",[1]],["%@ place%@ you liked or want to try",[1]],["Showing %@%@ place%@ you can book%@",[2]],["%@ · %@ · %@ · up to %@ table%@ a time",[4]],["Last 30 days: %@ booking%@, %@ in fees",[1]],["%@ support conversation%@ in the inbox.",[1]],["Showing %@ place%@, closest times first",[1]],["%@ review%@ · no ratings from visits yet",[1]],["%@ dishes in %@ section%@ from your file.",[2]],["Submitted %@ photo%@. They lead %@'s listing.",[1]],["Next visit: snap your receipt within %@ day%@.",[1]],["Sum of the incentive tables at %@ restaurant%@",[1]],["%@ photo%@ from your website waiting for your OK",[1]],["%@ dish%@ · Changes show to guests straight away.",[1]],["Showing %@ place%@ with a deal starting in the next hour",[1]],["The listing shows %@ place photo%@ first; your picks lead.",[1]],["Their fee comes back as credit. Based on %@ real booking%@",[1]],["Based on %@ real booking%@ so far. %@ partner restaurant%@,",[1,3]],["Left out row%@ %@%@: no price. Add a price and upload again to include %@.",[0]],["%@ number%@ stopped since your last list. Remove them from your texting app.",[1]],["Live now until %@: %@ table%@ at %@% off%@. Guests near you can book and come in.",[2]],["%@ has %@ upcoming booking%@. Pause the incentive or hide it instead; it can be deleted once they're past or cancelled.",[2]],["Your menu is saved: %@ dish%@. Add a photo to any dish: food photos are what diners look at most. To change the whole menu, upload a new file.",[1]],["Your usual %@ offer table%@ run until %@. Add more now: the tables you pick here run instead, until they end. Then your usual tables come back.",[1]],["Based on %@ real booking%@ so far. %@ partner restaurant%@, %@ live listings, %@ on demo incentives. Fill rates come from the incentive setup's demand model: a typical 35% where there's no data yet, so early forecasts look alike across restaurants until real bookings come in. Low and high are the likely fill × 0.55 and × 1.45.",[1,3]]]);
  const phrase = (key, html, ...values) => {
    const candidate = tr(key);
    const translated = candidate !== key && !/[<>\p{Cc}\u202A-\u202E\u2066-\u2069]/u.test(candidate)
      && (candidate.match(/%@/g) || []).length === values.length;
    let pattern = translated ? candidate : key;
    if (html && translated) pattern = pattern.replace(/[&<>"']/g, c =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
    let i = 0;
    return pattern.replace(/%@/g, () => {
      const position = i++;
      const value = values[position];
      if (translated && (
        (key === "%@ %@ full price." && position === 1 && ["is","are"].includes(value)) ||
        (key === "Find offers %@ %@.%@" && position === 0 && value === "in")
      )) return "";
      if (translated && position === 3 && (value === "it" || value === "them") &&
          key === "Left out row%@ %@%@: no price. Add a price and upload again to include %@.") return "";
      if (translated && englishEndings.get(key)?.includes(position) &&
          ["", "s", "es", "S", "ES"].includes(value)) return "";
      // Do not insert direction controls into HTML supplied by the source.
      if (dir !== "rtl" || value == null || value === "" || (html && /[<>]/.test(String(value)))) return value;
      return "\u2068" + value + "\u2069";
    });
  };


  const dir = ["ar", "he", "fa", "ur"].includes(language) ? "rtl" : "ltr";
  // Resolve preferences from the browser, independently of the app translation.
  // Use a region override when supplied. An explicit measurement system wins.
  let region, system;
  for (const tag of preferred) {
    try {
      const requested = new Intl.Locale(tag);
      const settings = requested.toString().toLowerCase().split("-x-")[0].split("-u-")[1] || "";
      system ||= settings.match(/(?:^|-)ms-(metric|ussystem|uksystem)(?:-|$)/)?.[1];
      region ||= settings.match(/(?:^|-)rg-([a-z]{2})zzzz(?:-|$)/)?.[1].toUpperCase() || requested.region;
      if (region || system) break;
    } catch { /* Skip malformed browser preferences. */ }
  }
  region ||= new Intl.Locale(locale).maximize().region;
  const miles = system ? system !== "metric" : ["US", "GB", "LR", "MM"].includes(region);
  const unitFormats = new Map();
  function unitText(n, unit, precision) {
    const key = unit + precision;
    if (!unitFormats.has(key)) unitFormats.set(key, new Intl.NumberFormat(locale, {
      style: "unit", unit, unitDisplay: "short",
      minimumFractionDigits: precision, maximumFractionDigits: precision
    }));
    return unitFormats.get(key).format(n);
  }
  const distance = input => {
    if (typeof input !== "number" && !(typeof input === "string" && /^\d+(?:\.\d+)?$/.test(input))) return "";
    const km = Number(input);
    if (!Number.isFinite(km) || km < 0) return "";
    const value = miles ? km / 1.609344 : km;
    const nearest = (steps, micrometres) => {
      if (steps >= 1_000_000) return Math.round(steps);
      const n = Math.floor(steps);
      return km >= (2 * n + 1) * micrometres / 2_000_000_000 ? n + 1 : n;
    };
    if (value < 1) {
      if (miles) {
        const ft = value * 5280;
        const step = ft < 995 ? 10 : 100;
        return unitText(Math.max(10, nearest(ft / step, 304_800 * step) * step), "foot", 0);
      }
      const metres = Math.max(50, nearest(km * 20, 50_000_000) * 50);
      return metres < 1000 ? unitText(metres, "meter", 0) : unitText(1, "kilometer", 1);
    }
    const scale = value < 10 ? 10 : 1;
    const amount = nearest(value * scale, (miles ? 1_609_344_000 : 1_000_000_000) / scale);
    return unitText(amount / scale, miles ? "mile" : "kilometer", value < 10 ? 1 : 0);
  };
  // Times are restaurant wall-clock values. Never convert them to the diner's zone.
  const clock = new Intl.DateTimeFormat(locale, { timeZone: "UTC", hour: "numeric", minute: "2-digit" });
  const time = value => {
    const parts = /^([01]?\d|2[0-3]):([0-5]\d)(?::[0-5]\d)?$/.exec(/^24:00(?::00)?$/.test(value) ? "00:00" : value);
    if (!parts) return "";
    return clock.format(Date.UTC(2023, 0, 1, +parts[1], +parts[2]));
  };
  const weekdays = width => {
    const fmt = new Intl.DateTimeFormat(locale, { timeZone: "UTC", weekday: width });
    return Array.from({ length: 7 }, (_, day) => fmt.format(Date.UTC(2023, 0, 1 + day)));
  };
  const money = (amount, currency, compact = false) => {
    const minor = typeof amount === "string" && /^-?\d+$/.test(amount) ? Number(amount) : amount;
    if (!Number.isSafeInteger(minor)) return "";
    const digits = currencyDigits(currency);
    if (digits === null) return "";
    const factor = 10 ** digits;
    if (compact && minor % factor === 0) {
      return new Intl.NumberFormat(locale, { style: "currency", currency, minimumFractionDigits: 0, maximumFractionDigits: 0 }).format(minor / factor);
    }
    const formatted = formatMenuMoney(Math.abs(minor), { currency, locale });
    return formatted ? (minor < 0 ? "−" : "") + formatted : "";
  };
  // Substitute the numeric countdown and destination only after selecting
  // the complete sentence. Isolate the value from surrounding RTL text.
  const resend = seconds => seconds > 0
    ? tr("Resend in %@ s").replace("%@", () => seconds.toLocaleString(locale))
    : tr("Resend code");
  const sentTo = value => tr("Sent to %@.").replace("%@", () => "\u2068" + value + "\u2069");
  const phoneHint = tr("Start with + and your country code, then enter your phone number.");
  const number = (n, decimals) => {
    if (n == null || !Number.isFinite(Number(n))) return "";
    const options = decimals == null ? {} : { minimumFractionDigits: decimals, maximumFractionDigits: decimals };
    return Number(n).toLocaleString(locale, options);
  };
  return { language, dir, locale, tr, ui, phrase, number, distance, time, weekdays, money, phoneHint, resend, sentTo };
}

export function digitsOf(raw) {
  return String(raw ?? "").replace(/\p{Nd}/gu, char => {
    const value = char.codePointAt(0);
    let first = value;
    while (/\p{Nd}/u.test(String.fromCodePoint(first - 1))) first--;
    return String((value - first) % 10);
  });
}

// Browser language is not proof of the phone's numbering plan. Without a
// verified dialing region, require the country code even for ten-digit inputs.
export function normalisePhone(raw, verifiedRegion) {
  const text = digitsOf(raw).replace(/[\u061c\u200e\u200f\u2066-\u2069]/g, "").trim()
    .replace(/^＋/, "+").replace(/[\s().-]/g, "");
  if (/^\+[1-9]\d{7,14}$/.test(text) && !text.startsWith("+1")) return text;
  if (!text.startsWith("+1") && !["US","CA"].includes(verifiedRegion || "US")) return null;      // global12e: no region = US, as live
  const local = /^(?:\+?1)?([2-9]\d{9})$/.exec(text);
  return local ? "+1" + local[1] : null;
}

export function paymentMatches(hold, intent) {
  if (currencyDigits(hold?.currency) === null || !Number.isSafeInteger(hold?.amount_due_cents) || hold.amount_due_cents < 0) return false;
  if (!intent) return true;
  return intent.amount_cents === hold.amount_due_cents && typeof intent.currency === "string" &&
    intent.currency.toUpperCase() === hold.currency.toUpperCase();
}

export function menuContext(menu) {
  // Older responses are USD-only. A present but unresolved currency stays unresolved.
  if (!menu || typeof menu !== "object") return {currency:null,locale:undefined};
  const code = Object.hasOwn(menu,"menu_currency") ? menu.menu_currency : Object.hasOwn(menu,"currency") ? menu.currency : "USD";
  const currency = currencyDigits(code) === null ? null : code.toUpperCase();
  return {currency, locale: menu.menu_locale || menu.locale || undefined};
}

export function menuFields(parsed) {
  return { price_minor: parsed.minor, currency: parsed.currency, ...(parsed.currency === "USD" ? { price: parsed.decimal } : {}) };
}

// The same printed marker can denote several regional currencies. These
// aliases confirm an already known currency, never choose a currency.
const printed = Object.freeze({"$":["ARS","AUD","BBD","BMD","BND","BSD","BZD","CAD","CLP","COP","CUP","DOP","FJD","GYD","HKD","JMD","KYD","LRD","MXN","NAD","NZD","SBD","SGD","SRD","TTD","TWD","USD","UYU","XCD"],"$AR":["ARS"],"$AU":["AUD"],"$BM":["BMD"],"$BN":["BND"],"$BZ":["BZD"],"$C":["NIO"],"$CA":["CAD"],"$CL":["CLP"],"$CO":["COP"],"$EC":["XCD"],"$FJ":["FJD"],"$HK":["HKD"],"$LR":["LRD"],"$MX":["MXN"],"$NA":["NAD"],"$NZ":["NZD"],"$SB":["SBD"],"$SG":["SGD"],"$SR":["SRD"],"$T":["TOP"],"$TT":["TTD"],"$US":["USD"],"$UY":["UYU"],"$WS":["WST"],"A$":["AUD"],"AF":["AFN"],"AR":["MGA"],"AR$":["ARS"],"AU$":["AUD"],"BB$":["BBD"],"BDS$":["BBD"],"BM$":["BMD"],"BN$":["BND"],"BR":["BYN"],"BR$":["BRL"],"BR.":["BYN"],"BS":["BOB"],"BS$":["BSD"],"BZ$":["BZD"],"C$":["CAD","NIO"],"CA$":["CAD"],"CF":["KMF"],"CFPF":["XPF"],"CG":["XCG"],"CG.":["XCG"],"CL$":["CLP"],"CN¥":["CNY"],"CO$":["COP"],"CU$":["CUP"],"DB":["STN"],"DIN.":["RSD"],"DKR":["DKK"],"DKR.":["DKK"],"DO$":["DOP"],"EC$":["XCD"],"EG£":["EGP"],"EURO":["EUR"],"EUROS":["EUR"],"E£":["EGP"],"F CFA":["XAF","XOF"],"F.G.":["GNF"],"F.RW":["RWF"],"FC":["KMF"],"FCFA":["XAF","XOF"],"FCFP":["XPF"],"FG":["GNF"],"FJ$":["FJD"],"FL£":["FKP"],"FR":["CHF","RWF"],"FR.":["CHF"],"FT":["HUF"],"GH₵":["GHS"],"GS":["PYG"],"GY$":["GYD"],"HK$":["HKD"],"IKR":["ISK"],"JM$":["JMD"],"JP¥":["JPY"],"K":["MMK","ZMW"],"K.D.":["KWD"],"KD":["KWD"],"KM":["BAM"],"KR":["DKK","ISK","NOK","SEK"],"KR.":["DKK","ISK","NOK","SEK"],"KSH":["KES"],"KW":["ZMW"],"KY$":["KYD"],"KZ":["AOA"],"KČ":["CZK"],"KČ.":["CZK"],"L":["HNL","RON"],"L.E.":["EGP"],"LEI":["MDL","RON"],"LEJ":["RON"],"L£":["LBP"],"MX$":["MXN"],"NIS":["ILS"],"NKR":["NOK"],"NT$":["TWD"],"NZ$":["NZD"],"P":["BWP"],"Q":["GTQ"],"R":["ZAR"],"R$":["BRL"],"RB":["RUB"],"RD$":["DOP"],"RF":["RWF"],"RM":["MYR"],"RMB":["CNY"],"RMB.":["CNY"],"RP":["IDR"],"RP.":["IDR"],"RS":["INR","LKR","MUR","NPR","PKR"],"RS.":["INR","LKR","MUR","NPR","PKR"],"S$":["SGD"],"S/":["PEN"],"S/.":["PEN"],"SB$":["SBD"],"SFR.":["CHF"],"SI$":["SBD"],"SKR":["SEK"],"SR$":["SRD"],"STD":["STN"],"S£":["SYP"],"T$":["TOP"],"TL":["TRY"],"TSH":["TZS"],"TT$":["TTD"],"UK£":["GBP"],"US$":["USD"],"UY$":["UYU"],"ZK":["ZMW"],"ZL":["PLN"],"ZŁ":["PLN"],"£":["EGP","FKP","GBP","GIP","SHP","SSP","SYP"],"£E":["EGP"],"£FK":["FKP"],"£GB":["GBP"],"£GI":["GIP"],"£L":["LBP"],"£LB":["LBP"],"¥":["CNY","JPY"],"¥CN":["CNY"],"Đ":["VND"],"ĐỒNG":["VND"],"ГРН":["UAH"],"ГРН.":["UAH"],"КМ":["BAM"],"ЛВ":["BGN"],"ЛВ.":["BGN"],"Р":["BYN"],"Р.":["BYN"],"РУБ":["RUB"],"РУБ.":["RUB"],"ТМТ":["TMT"],"Щ.Д.":["USD"],"֏":["AMD"],"؋":["AFN"],"أ.م.":["MRU"],"ج.س.":["SDG"],"ج.م":["EGP"],"ج.م.":["EGP"],"د.أ":["JOD"],"د.أ.":["JOD"],"د.إ":["AED"],"د.إ.":["AED"],"د.ب":["BHD"],"د.ب.":["BHD"],"د.ت.":["TND"],"د.ج.":["DZD"],"د.ع.":["IQD"],"د.ك":["KWD"],"د.ك.":["KWD"],"د.ل.":["LYD"],"د.م.":["MAD"],"ر.إ.":["IRR"],"ر.س":["SAR"],"ر.س.":["SAR"],"ر.ع":["OMR"],"ر.ع.":["OMR"],"ر.ق":["QAR"],"ر.ق.":["QAR"],"ر.ي.":["YER"],"ریال":["IRR"],"فرانک CFA":["XOF"],"ل.س.":["SYP"],"ل.ل.":["LBP"],"लेई":["RON"],"৳":["BDT"],"રૂ.":["MUR"],"ಲೀ":["RON"],"฿":["THB"],"៛":["KHR"],"Ლ":["GEL"],"₡":["CRC"],"₦":["NGN"],"₩":["KPW","KRW"],"₪":["ILS"],"₫":["VND"],"€":["EUR"],"₭":["LAK"],"₮":["MNT"],"₱":["PHP"],"₲":["PYG"],"₴":["UAH"],"₵":["GHS"],"₸":["KZT"],"₹":["INR"],"₺":["TRY"],"₼":["AZN"],"₽":["RUB"],"₾":["GEL"],"⃀":["KGS"],"レイ":["RON"],"人民币":["CNY"],"元":["CNY","TWD"],"円":["JPY"],"원":["KRW"]});
const markerText = raw => String(raw ?? "").normalize("NFC").replace(/￥/gu,"¥").replace(/￦/gu,"₩").replace(/￡/gu,"£")
  .replace(/[\u061c\u200e\u200f\u2066-\u2069]/gu, "")
  .replace(/[\uFF01-\uFF5E]/gu,c=>String.fromCodePoint(c.codePointAt(0)-0xfee0))
  .replace(/\s+/gu," ").trim().toUpperCase();
function codes(label) {
  const marker = markerText(label);
  if (Object.hasOwn(printed,marker)) return printed[marker];
  return currencyDigits(marker) == null ? [] : [marker];
}

export function isPrintedMarker(value) { return codes(value).length > 0; }

export function printedTail(text) {
  const value = markerText(text).replace(/[\s:·…_.,;]+$/u,"");
  if (!value) return false;
  // Preserve measured litres in a dish name when CSV supplies its own amount.
  if (/\p{Nd}\s*(?:L|ಲೀ)$/u.test(value)) return false;
  const words = value.split(/[\s:·…_()]+/u);
  const last = words.filter(Boolean).at(-1);
  if (codes(last).length || codes(words.slice(-2).join(" ")).length) return true;
  // Some abbreviations only exist with a final dot, such as L.E. or DIN.
  return codes(last+".").length>0;
}

function printedPrice(text,ctx) {
  if (currencyDigits(ctx?.currency) == null || typeof text !== "string" ||
      text.length > 128 || /[\p{Cc}\u202A-\u202E]/u.test(text)) return null;
  const parts = text.trim().match(/^([^\p{Nd}]*)(\p{Nd}(?:.*\p{Nd})?)([^\p{Nd}]*)$/u);
  if (!parts) return null;
  const currency = ctx.currency.toUpperCase();
  const prefix = markerText(parts[1]), suffix = markerText(parts[3]);
  for (const mark of [prefix,suffix]) {
    const known = codes(mark);
    if (known.length && !known.includes(currency)) return null;
  }
  const exact = parseMenuMoney(text,ctx);
  if (exact || !!prefix === !!suffix) return exact;
  const only = prefix || suffix;
  if (!Object.hasOwn(printed,only) || !printed[only].includes(currency)) return null;
  return parseMenuMoney(parts[2],ctx);
}

// Match core.menu_minor limits before the confirmation screen.
export function readPrice(text, ctx) {
  const p = printedPrice(text, ctx);
  return p && p.minor <= (p.currency === "USD" ? 100000 : 2147483647) ? p : null;
}

export function menuPrice(item, ctx) {
  if (!item || !ctx || (Object.hasOwn(item, "currency") && item.currency == null)) return null;
  const code = item.currency ?? ctx.currency;
  if (currencyDigits(code) === null || currencyDigits(ctx.currency) === null || code.toUpperCase() !== ctx.currency.toUpperCase()) return null;
  const currency = code.toUpperCase();
  // No reparsing a formatted string or accepting a stale USD major-unit field on a foreign menu.
  if (item.price_minor != null) {
    if (item.price_raw != null && (printedTail(item.name) ||
        readPrice(item.price_raw,ctx)?.minor !== item.price_minor)) return null;
    if (!Number.isSafeInteger(item.price_minor) || item.price_minor < 0 ||
        item.price_minor > (currency === "USD" ? 100000 : 2147483647)) return null;
    const digits = currencyDigits(currency);
    const padded = String(item.price_minor).padStart(digits + 1, "0");
    const decimal = digits ? padded.slice(0, -digits) + "." + padded.slice(-digits) : padded;
    return { currency, minor: item.price_minor, decimal };
  }
  if (currency !== "USD" || item.price == null || "price_raw" in item || "price_minor" in item) return null;
  return readPrice(String(item.price), { currency, locale: "en-US" });
}

// A diner may be using a different decimal separator than the venue. Reopen
// the edit field in the same notation that this venue's parser will read.
export function editablePrice(item, ctx) {
  const price = menuPrice(item, ctx);
  if (!price) return "";
  try {
    const digits = currencyDigits(price.currency);
    const display = new Intl.NumberFormat(ctx.locale || "en", { useGrouping: false,
      minimumFractionDigits: digits, maximumFractionDigits: digits }).format(price.decimal);
    return parseMenuMoney(display,ctx)?.minor === price.minor ? display : "";
  } catch { return ""; }
}

// Legacy *_cents is a USD-only contract. Never reinterpret it using a venue's
// currency or a new item currency. Explicit unresolved or conflicting price
// metadata must not create a display price. This does not convert currencies.
export function dishAmounts(item, venueCurrency) {
  const blank = {minor:null, online:null, currency:null};
  if (!item || typeof item !== "object") return blank;
  const reported = item.currency;
  const tagged = item.price_minor != null;
  let currency;
  if (tagged) {
    if (Object.hasOwn(item, "currency") && reported == null) return blank;
    currency = reported ?? venueCurrency;
  } else {
    if (item.price_cents == null) return blank;
    currency = reported ?? "USD";
    if (currencyDigits(currency) === null || currency.toUpperCase() !== "USD") return blank;
  }
  if (currencyDigits(currency) === null) return blank;
  currency = currency.toUpperCase();
  if (venueCurrency != null && (currencyDigits(venueCurrency) === null || venueCurrency.toUpperCase() !== currency)) return blank;
  const amount = value => Number.isSafeInteger(value) && value > 0 && value <= 2147483647 ? value : null;
  const minor = amount(tagged ? item.price_minor : item.price_cents);
  if (minor == null) return blank;
  const online = amount(item.online_price_minor ?? (currency === "USD" ? item.online_price_cents : null));
  return {minor, online, currency};
}
