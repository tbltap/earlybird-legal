// Read a single printed price. Currency comes from the restaurant, never the
// reader's phone or a guess based on language, punctuation or a dollar sign.
// Supported retail ISO 4217 codes. Keep the same list across old browsers,
// Edge, mobile and SQL. Intl accepts even made-up three-letter codes, and its
// cash display defaults can differ from accounting precision (e.g. IQD).
export const menuCurrencies = Object.freeze((
  "AED AFN ALL AMD AOA ARS AUD AWG AZN BAM BBD BDT BHD BIF BMD BND BOB BRL BSD BTN BWP BYN BZD " +
  "CAD CDF CHF CLP CNY COP CRC CUP CVE CZK DJF DKK DOP DZD EGP ERN ETB EUR FJD FKP GBP GEL GHS " +
  "GIP GMD GNF GTQ GYD HKD HNL HTG HUF IDR ILS INR IQD IRR ISK JMD JOD JPY KES KGS KHR KMF KPW " +
  "KRW KWD KYD KZT LAK LBP LKR LRD LSL LYD MAD MDL MGA MKD MMK MNT MOP MRU MUR MVR MWK MXN MYR " +
  "MZN NAD NGN NIO NOK NPR NZD OMR PAB PEN PGK PHP PKR PLN PYG QAR RON RSD RUB RWF SAR SBD SCR " +
  "SDG SEK SGD SHP SLE SOS SRD SSP STN SVC SYP SZL THB TJS TMT TND TOP TRY TTD TWD TZS UAH UGX " +
  "USD UYU UZS VES VND VUV WST XAF XCD XCG XOF XPF YER ZAR ZMW ZWG"
).split(" "));
const supported = new Set(menuCurrencies);
const zeroDigits = new Set("BIF CLP DJF GNF ISK JPY KMF KRW PYG RWF UGX VND VUV XAF XOF XPF".split(" "));
const threeDigits = new Set("BHD IQD JOD KWD LYD OMR TND".split(" "));

function checkedCode(code) {
  if (typeof code !== "string" || !/^[A-Za-z]{3}$/.test(code)) return null;
  const upper = code.toUpperCase();
  return supported.has(upper) ? upper : null;
}

export function currencyDigits(code) {
  const currency = checkedCode(code);
  if (!currency) return null;
  return zeroDigits.has(currency) ? 0 : threeDigits.has(currency) ? 3 : 2;
}

// Decimal digit blocks in Unicode are consecutive groups of ten. Do not use
// NFKC here: it can turn superscript footnotes and circled list numbers into money.
function decimalDigit(ch) {
  const n = ch.codePointAt(0);
  if (n < 128) return ch;
  let start = n;
  while (/\p{Nd}/u.test(String.fromCodePoint(start - 1))) start--;
  return String((n - start) % 10);
}

function normalise(s) {
  return s.replace(/[\u061c\u200e\u200f\u2066-\u2069]/gu, "")
    .replace(/[\uFF01-\uFF5E]/gu, (ch) => String.fromCodePoint(ch.codePointAt(0) - 0xfee0))
    .replace(/￥/gu, "¥").replace(/￦/gu, "₩")
    .replace(/\p{Nd}/gu, decimalDigit).replace(/\p{Zs}/gu, " ")
    .replace(/[’ʼ]/gu, "'").trim();
}

// Spellings that vary across menu printers, in addition to CLDR's symbols.
const aliases = {
  USD: ["US$", "$US"], CAD: ["C$", "CA$", "$CA"], AUD: ["A$", "AU$"],
  SGD: ["S$", "SG$"], NZD: ["NZ$"], HKD: ["HK$"], MXN: ["MX$"], TWD: ["NT$"],
  BRL: ["R$"], CHF: ["Fr.", "Fr", "SFr."], INR: ["Rs.", "Rs"],
  JPY: ["円", "JP¥"], CNY: ["元", "人民币", "RMB", "CN¥"], KRW: ["원"],
  IDR: ["Rp", "Rp."], VND: ["đ", "đồng"], KWD: ["د.ك", "د.ك.", "KD", "K.D."],
  AED: ["د.إ", "د.إ."], SAR: ["ر.س", "ر.س."], EGP: ["ج.م", "ج.م."],
  BHD: ["د.ب", "د.ب."], OMR: ["ر.ع", "ر.ع."], JOD: ["د.أ", "د.أ."],
};

const conventionsCache = new Map();
function conventions(currency, locale) {
  if (locale != null && (typeof locale !== "string" || !locale || locale.length > 80)) return null;
  const key = currency + "/" + (locale ?? "");
  if (conventionsCache.has(key)) return conventionsCache.get(key);
  try {
    if (locale && !Intl.NumberFormat.supportedLocalesOf(locale).length) return null;
    const markers = new Set([currency, ...(aliases[currency] ?? [])].map(s => s.toUpperCase()));
    const options = { style: "currency", currency };
    for (const lang of new Set(["en", locale || "en"])) {
      for (const currencyDisplay of ["symbol", "narrowSymbol"]) {
        const part = new Intl.NumberFormat(lang, { ...options, currencyDisplay })
          .formatToParts(1).find(p => p.type === "currency");
        if (part) markers.add(normalise(part.value).toUpperCase());
      }
    }
    // Arabic decimal/group characters are explicit. Use the Latin numbering
    // system to resolve a dot/comma when a menu uses those instead.
    const parts = new Intl.NumberFormat(locale || "en", {
      numberingSystem: "latn", minimumFractionDigits: 1,
    }).formatToParts(12345678);
    const group = normalise(parts.find(p => p.type === "group")?.value ?? "") || " ";
    const decimal = parts.find(p => p.type === "decimal")?.value;
    const indian = locale ? parts.filter(p => p.type === "integer").at(-2)?.value.length === 2
      : ["INR", "BDT", "NPR", "PKR", "LKR"].includes(currency);
    const rules = { markers, group, decimal, indian };
    if (conventionsCache.size >= 512) conventionsCache.clear();
    conventionsCache.set(key, rules);
    return rules;
  } catch {
    return null;
  }
}

function ungroup(s, indian) {
  if (/^\d+$/.test(s)) return s;
  const sep = s.match(/[., '٬]/)?.[0];
  if (!sep || s.startsWith("0")) return null;
  const groups = s.split(sep);
  if (!groups.every(g => /^\d+$/.test(g)) || groups.at(-1).length !== 3) return null;
  const middle = groups.slice(1, -1);
  const western = groups[0].length <= 3 && middle.every(g => g.length === 3);
  const southAsian = indian && groups[0].length <= 2 && middle.every(g => g.length === 2);
  return western || southAsian ? groups.join("") : null;
}

function amountParts(number, digits, rules, hasLocale) {
  const pos = Math.max(number.lastIndexOf("."), number.lastIndexOf(","), number.lastIndexOf("٫"));
  if (pos < 0) return [ungroup(number, rules.indian), ""];
  const mark = number[pos];
  const left = number.slice(0, pos), right = number.slice(pos + 1);
  const whole = ungroup(number, rules.indian);
  const fraction = !left.includes(mark) && /^\d+$/.test(right) && right.length <= digits;
  if (whole !== null && fraction) {
    // e.g. KWD 1.250 is 1.25 or 1250, depending on the document locale.
    if (!hasLocale) return null;
    if (mark === rules.group) return [whole, ""];
    if (mark !== rules.decimal) return null;
  }
  if (fraction) return [ungroup(left, rules.indian), right];
  if (whole === null || (hasLocale && mark === rules.decimal)) return null;
  return [whole, ""];
}

function exactDecimal(minor, digits) {
  const v = String(minor).padStart(digits + 1, "0");
  return digits ? v.slice(0, -digits) + "." + v.slice(-digits) : v;
}

/** A verified currency is mandatory. locale identifies the printed number
 * convention, if known. Reject conflicting markers, ranges, guesses and rounding.
 * @param {string} text
 * @param {{currency:string, locale?:string|null}} context
 * @returns {{minor:number,currency:string,digits:number,decimal:string}|null}
 */
export function parseMenuMoney(text, context) {
  const currency = checkedCode(context?.currency);
  if (!currency || typeof text !== "string" || text.length > 128 || /\p{Cc}/u.test(text)) return null;
  const digits = currencyDigits(currency);
  const rules = conventions(currency, context.locale);
  if (!rules) return null;
  const source = normalise(text);
  const start = source.search(/\d/);
  if (start < 0) return null;
  const end = source.search(/\D*$/);
  const prefix = source.slice(0, start).trim().toUpperCase();
  const suffix = source.slice(end).trim().toUpperCase();
  if ((prefix && !rules.markers.has(prefix)) || (suffix && !rules.markers.has(suffix))) return null;
  if (prefix && suffix && (prefix === suffix || (prefix !== currency && suffix !== currency))) return null;
  const parts = amountParts(source.slice(start, end), digits, rules, !!context.locale);
  if (!parts || parts[0] == null) return null;
  const minor = Number(parts[0] + parts[1].padEnd(digits, "0"));
  if (!Number.isSafeInteger(minor)) return null;
  return { minor, currency, digits, decimal: exactDecimal(minor, digits) };
}

/** The display locale changes formatting only. Never convert a menu price. */
export function formatMenuMoney(minor, context) {
  const currency = checkedCode(context?.currency);
  if (!currency || !Number.isSafeInteger(minor) || minor < 0) return null;
  try {
    const digits = currencyDigits(currency);
    const formatter = new Intl.NumberFormat(context.locale ?? "en", {
      style: "currency", currency, minimumFractionDigits: digits, maximumFractionDigits: digits,
    });
    return formatter.format(exactDecimal(minor, digits));
  } catch {
    return null;
  }
}
