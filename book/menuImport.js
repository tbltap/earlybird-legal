const i18n = { phrase(key, html, ...args) {
  if (globalThis.window?.EB?.i18n?.phrase) return window.EB.i18n.phrase(key, html, ...args);
  let i=0; return key.replace(/%@/g, () => args[i++]);
} };
import { menuFields, menuPrice, readPrice, printedTail, isPrintedMarker } from "./locale.js?v=global04";
import { columns } from "./menuColumns.js?v=global04";

// Parse quoted fields strictly. Never collapse malformed input such as
// "1"2 into a different menu price. Only the header selects the delimiter.
function parseCsv(text, tr) {
  const fail = () => { throw new Error(tr("Check the price")); };
  const first = text.split(/[\r\n]/, 1)[0].replace(/"(?:[^"]|"")*"/g, "");
  const sep = first.includes("\t") ? "\t" : first.includes(";") ? ";" : ",";
  const rows = [];
  let row = [], field = "", quoted = false, closed = false;
  const push = () => { row.push(field); field = ""; closed = false; };
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (quoted) {
      if (ch === '"' && text[i+1] === '"') { field += '"'; i++; }
      else if (ch === '"') { quoted = false; closed = true; }
      else field += ch;
    } else if (ch === sep) push();
    else if (ch === "\n" || ch === "\r") {
      if (ch === "\r" && text[i+1] === "\n") i++;
      push(); rows.push(row); row = [];
    } else if (closed) {
      if (ch !== " ") fail();
    } else if (ch === '"') {
      if (field.trim()) fail();
      field = ""; quoted = true;
    } else field += ch;
  }
  if (quoted) fail();
  if (field || row.length || closed) { push(); rows.push(row); }
  return rows.filter(r => r.some(x => x.trim()));
}

export function menuFromCsv(text, ctx, tr) {
  const rows = parseCsv(text.replace(/^\uFEFF/, ""),tr);
  if (rows.length < 2) throw new Error(i18n.phrase("That file has no dishes in it.", false));
  const normalize = name => name.trim().normalize("NFC").toLowerCase();
  const head = rows[0].map(normalize);
  const ci = Object.create(null);
  for (const [i, value] of head.entries()) {
    if (!Object.hasOwn(columns, value)) continue;
    const key = columns[value];
    if (Object.hasOwn(ci, key)) throw new Error(tr("Check the price"));
    ci[key] = i;
  }
  if (ci.name === undefined || ci.price === undefined) throw new Error(tr("The first row needs the column names: name, description, price, section. Add them and try again."));
  const dollarHeader = head[ci.price].includes("$");
  const sections = new Map(), noPrice = [];
  rows.slice(1).forEach((r, k) => {
    const name = (r[ci.name] || "").trim(); if (!name) return;
    const currency = r[ci.currency]?.trim().toUpperCase();
    const raw = r[ci.price]?.trim() || "";
    const amount = dollarHeader && !raw.includes("$") ? "$" + raw : raw;
    const agrees = !currency || currency === ctx?.currency?.toUpperCase();
    const price = agrees && !printedTail(name) && r.length === head.length ? readPrice(amount, ctx) : null;
    if (!price) { noPrice.push(k + 2); return; }
    const sec = (r[ci.section] || "").trim() || "Menu";
    if (!sections.has(sec)) sections.set(sec, []);
    sections.get(sec).push({ name: name.slice(0,120), description: (r[ci.description] || "").trim().slice(0,500), ...menuFields(price) });
  });
  const out = [...sections].map(([name, items]) => ({ name: name.slice(0,80), items }));
  if (!out.length) throw new Error(i18n.phrase("No dishes with a name and a price were found.", false));
  return { sections: out, noPrice };
}

// Pasted menu text may retain a PDF's column gaps. Require each dish to have
// its own name and one complete amount, keeping ambiguous lines for review.
const weight = /(?!\p{Nd}+(?:[.,٫]\p{Nd}+)?\s*(?:CL\$|L£)$)\p{Nd}+(?:[.,٫]\p{Nd}+)?\s*(?:uncji\s+płynu\s+amerykańskich|uncji\s+płynu\s+amerykańskiej|uncje\s+płynu\s+amerykańskie|uncja\s+płynu\s+amerykańska|engelske\s+fluid\s+ounces|engelsk\s+fluid\s+ounce|амер\.\s+жидкая\s+унция|амер\.\s+жидкие\s+унции|амер\.\s+жидких\s+унций|амер\.\s+жидкой\s+унции|ಫ್ಲೂಯ್ಡ್\s+ಔನ್ಸ್‌ಗಳು|de\s+uncii\s+lichide|மில்லிலிட்டர்கள்|skysčio\s+uncijos|أونصتان\s+سائلتان|திரவ\s+அவுன்ஸ்கள்|ద్రవరూప\s+ఔన్సులు|aoxơ\s+chất\s+lỏng|onces\s+liquides|onzas\s+líquidas|skysčio\s+uncija|skysčio\s+uncijų|unces\s+líquides|šķidruma\s+unces|ам\.\s+жидк\.\s+унц\.|рідинних\s+унцій|рідинної\s+унції|אונקיות\s+נוזלים|אונקיית\s+נוזלים|ಫ್ಲೂಯ್ಡ್\s+ಔನ್ಸ್|folyadékuncia|oncia\s+liquida|onças\s+fluidas|tekutých\s+uncí|uncie\s+lichidă|uncii\s+lichide|vedelikuuntsi|šķidruma\s+unce|šķidruma\s+unču|ουγγιές\s+όγκου|χιλιοστόλιτρα|χιλιοστόλιτρο|рідинна\s+унція|рідинні\s+унції|унца\s+течности|унце\s+течности|унци\s+течности|கிலோகிராம்கள்|மில்லிலிட்டர்|ద్రవరూప\s+ఔన్సు|మిల్లీలీటర్లు|ಮಿಲಿಲೀಟರ್‌ಗಳು|ഫ്ലൂയിഡ്\s+ഔൺസ്|Flüssigunzen|de\s+kilograme|de\s+mililitri|fluid\s+ounces|flytande\s+uns|milliliitrit|mil·lilitres|once\s+liquide|onza\s+líquida|tekutej\s+unce|tekućih\s+unci|unça\s+líquida|vedelikuunts|ουγγιά\s+όγκου|أونصات\s+سائلة|फ़्लूइड\s+आउंस|ফ্লুইড\s+আউন্স|திரவ\s+அவுன்ஸ்|కిలోగ్రాములు|ಕಿಲೋಗ್ರಾಂಗಳು|മില്ലിലിറ്റർ|Flüssigunze|auns\s+cecair|centiliters|centilitres|chilogrammi|chilogrammo|dutých\s+uncí|fluid\s+ounce|kilogrammaa|kilogrammes|milliliiter|milliliters|millilitraa|millilitres|mil·lilitre|nesteunssia|onça\s+fluida|quilogramas|tekoča\s+unča|tekoče\s+unče|tekoči\s+unči|tekočih\s+unč|tekutá\s+unca|tekuté\s+unce|tekuća\s+unca|tekuće\s+unce|χιλιόγραμμα|χιλιόγραμμο|миллилитров|течна\s+унция|течни\s+унции|أونصة\s+سائلة|પ્રવાહી\s+ઔંસ|మిల్లీలీటరు|ฟลูอิดออนซ์|Milliliter|centiliter|centilitre|kilogramai|kilogramas|kilogramma|kilogramme|kilogrammi|kilogramos|kilogramov|kilogramów|mililitara|mililitrai|mililitras|mililitros|mililitrov|mililitrów|milligrams|milliliter|millilitra|millilitre|millilitri|millilitro|nesteunssi|quilograma|quilograms|skysčio\s+oz|væskeunser|килограмма|кілограмів|милилитара|миллилитра|мілілітрів|рід\.\s+унцій|рід\.\s+унція|рід\.\s+унції|فلوئڈ\s+اونس|फ्लूइड\s+औंस|அவுன்ஸ்கள்|கிலோகிராம்|பவுண்டுகள்|லிட்டர்கள்|కిలోగ్రాము|Kilogramm|dutá\s+unce|duté\s+unce|fl\s+oz\s+am\.|kilograma|kilograme|kilogrami|kilogramm|kilogramo|kilograms|kilogramu|kilogramy|kilogramů|kilogramų|mililitar|mililiter|mililitra|mililitre|mililitri|mililitro|mililitrs|mililitru|mililitry|mililitrů|mililitrų|milligram|quilogram|væskeunse|γραμμάρια|γραμμάριο|килограма|килограмм|кілограма|кілограми|милилитар|милилитра|милилитър|миллилитр|мілілітра|мілілітри|اونس\s+سیال|میلی‌لیتر|किलोग्राम|किलोग्रॅम|কিলোগ্রাম|মিলিলিটার|ਕਿਲੋਗ੍ਰਾਮ|કિલોગ્રામ|கிராம்கள்|ಔನ್ಸ್‌ಗಳು|ಕಿಲೋಗ್ರಾಂ|ಪೌಂಡ್‌ಗಳು|ಮಿಲಿಲೀಟರ್|ಲೀಟರ್‌ಗಳು|കിലോഗ്രാം|มิลลิลิตร|de\s+grame|de\s+litri|de\s+livre|de\s+uncii|fl\s+oz\s+US|kilogram|mililita|mililitr|militrov|mārciņas|sıvı\s+ons|килограм|кілограм|мілілітр|מיליליטר|كيلوغرام|ملی\s+لیٹر|کلو\s+گرام|कि॰ग्रा॰|मिलीलीटर|ਕਿ\.ਗ੍ਰਾ\.|ਮਿਲੀਲਿਟਰ|પ્ર\.\s+ઔંસ|મિલિલીટર|தி\.\s+அவு\.|కి\.గ్రా\.|గ్రాములు|ಗ್ರಾಂಗಳು|കി\.ഗ്രാം|ഫ്ലൂ\.\s+ഔ\.|กิโลกรัม|fl\.\s+oz\.|grammaa|grammes|kilôgam|liitrit|lliures|mililít|mārciņa|mārciņu|uncijos|ουγγιές|рід\.ун\.|אונקיות|קילוגרם|أونصة\s+س|کیلوگرم|मि॰\s+ली॰|ਤਰਲ\s+ਔਂਸ|அவுன்ஸ்|தி\.அவு\.|பவுண்டு|லிட்டர்|ఔన్సులు|కి\.గ్రా|పౌండ్లు|లీటర్లు|Ratili|fl\.\s+oz|funtov|funtów|gramai|gramas|gramma|gramme|grammi|grammo|gramos|gramov|gramów|libbra|libbre|libier|libras|liiter|litara|liters|litraa|litrai|litras|litres|litros|litrov|litrów|livres|lliura|ounces|paunaa|pounds|ratili|svarai|svaras|uncija|uncijų|unssia|λίβρες|ουγγιά|грамма|грамів|литара|литров|літрів|фунтов|фунтів|אונקיה|غرامات|غرامان|غرامًا|مليلتر|किग्रा|किग्रॅ|পাউন্ড|ਤ\.\s+ਔਂਸ|ਮਿ\.ਲਿ\.|કિગ્રા|પાઉન્ડ|கி\.கி\.|கிராம்|గ్రాము|ద్ర\.ఔ\.|మి\.లీ\.|ಫ್ಲೂ\.ಔ|പൗണ്ട്|മി\.ലി\.|ലിറ്റർ|ミリリットル|Aunsi|Gramm|Liter|Pfund|Unzen|aunsi|fl\s+oz|fl\.oz|funta|funte|funti|funty|grama|grame|grami|gramm|gramo|grams|gramu|gramy|gramů|gramų|liber|libra|libre|libry|liter|litra|litre|litri|litro|litrs|litru|litry|litrů|litrų|livre|livră|naela|onces|oncia|onzas|onças|ounce|pauna|pound|svaro|svarų|unces|uncia|uncie|uncii|uncja|uncje|uncji|unser|unssi|untsi|λίβρα|λίτρα|λίτρο|грама|грами|грамм|литар|литра|литър|літра|літри|унции|унций|унция|унцій|унція|унції|фунта|фунте|фунти|פאונד|أونصة|رطلان|رطلًا|ग्राम|ग्रा॰|ग्रॅम|पाउंड|আউন্স|গ্রাম|লিটার|ਗ੍ਰਾ\.|ਗ੍ਰਾਮ|ગ્રામ|ఔన్సు|గ్రా\.|పౌండు|లీటరు|ಔನ್ಸ್|ಗ್ರಾಂ|ಪೌಂಡ್|ಮಿ\.ಲೀ|ಲೀಟರ್|ഗ്രാം|ปอนด์|ออนซ์|キログラム|液量オンス|액량\s+온스|Unze|aoxơ|auns|floz|font|funt|gram|kilo|lita|litr|nael|once|onsa|onza|onça|paun|pund|unca|unce|unci|uncí|unse|unts|unça|unča|unče|unči|unču|κιλά|κιλό|λίτ\.|грам|литр|літр|унц\.|унца|унце|унци|фунт|ליטר|اونس|غرام|لیتر|لیٹر|ملتر|پوند|پونڈ|گرام|ग्रा|ग्रॅ|पौंड|मिली|लीटर|কেজি|ਪੌਂਡ|ਲਿਟਰ|ગ્રા|લિટર|அவு\.|பவு\.|மிலி|గ్రా|ಕೆಜಿ|ಗ್ರಾ|ഔൺസ്|กรัม|ลิตร|リットル|밀리리터|킬로그램|gam|lbs|lít|ons|pao|uns|unč|γρ\.|ун\.|фнт|גרם|גר׳|מ״ל|ק״ג|رطل|كغم|لتر|ونس|گرم|औंस|औं॰|ली॰|ਔਂਸ|ਲਿ\.|ઔંસ|கி\.|லி\.|పౌ\.|లీ\.|ಪೌಂ|ലി\.|กก\.|มล\.|オンス|グラム|ポンド|千毫升|液盎司|파운드|cc|cl|dl|gr|kg|lb|mL|mg|ml|oz|λ\.|λβ|гр|кг|кл|мл|ל׳|جم|كغ|مل|ली|લિ|ఔ\.|లీ|ಲೀ|ഔ\.|പൗ|ก\.|ล\.|キロ|ミリ|公升|公斤|千克|毫升|盎司|그램|리터|미리|온스|킬로|L|g|l|г|л|غ|ل|ಔ|ഔ|ℓ|㎎|㎏|㎖|克|升|磅)(?![\p{L}\p{M}]|\.\p{L})/iu;
const cjk = /[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Hangul}]$/u;
const digits = /\p{Nd}/u;
const unitOrNumber = /[\p{Sc}\p{N}]/u;
const badRange = /\p{Nd}\s*[-–—+%]|\b(?:from|starting at|up to|per person|for two|discount|tax|kcal|calories|service charge|total)\b|@|https?:/iu;
const held = line => ({name:line.slice(0,120),description:""});
function readDish(line,ctx) {
  if (!line || line.length>450 || badRange.test(line) || /(?:(?![\u200c\u200d])\p{Cf}|\p{Nl}|\p{No})/u.test(line)) return null;
  const portion = line.match(weight);
  const start = portion ? portion.index + portion[0].length : 0;
  if (portion) {
    const left = line.slice(0,portion.index).trim();
    if (!/\p{L}/u.test(left) || unitOrNumber.test(left) || printedTail(left) ||
        weight.test(line.slice(start)) || /[|×%]|(?:^|\s)(?:per|à|por|par|pro)\s/iu.test(line)) return null;
  }
  const body = line.slice(start);
  const digit = body.search(digits);
  if (digit<0) return null;
  const before = body.slice(0,digit);
  // Never split at a single period. It may belong to Rs., K.D., a decimal,
  // or another marker. Parsing is limited to boundaries before the first digit.
  const splits = [...before.matchAll(/\s+|\.{2,}|[:·…_]+|(?=\p{Sc})/gu)]
    .map(m=>[start+m.index,start+m.index+m[0].length]);
  if (!portion && cjk.test(before) && /(?:円|元|원|人民币)$/u.test(line)) splits.push([digit,digit]);
  for (const [end,priceStart] of splits) {
    const name = line.slice(0,end).replace(/(?:\s|[:·…_]|\.{2,})+$/gu,"");
    // Once the portion ends, another word may begin a different column.
    if (portion && end>start && /[\p{L}\p{N}\p{Sc}]/u.test(line.slice(start,end))) continue;
    const bare = portion ? name.replace(weight,"").trim() : name;
    if (!/\p{L}/u.test(bare) || unitOrNumber.test(bare) || printedTail(bare) ||
        /[\/|+–—-]$/u.test(name) || name.length>120) continue;
    if (end===priceStart && /(?:^|\s)[A-Z]{1,3}$/.test(name)) continue;
    const raw = line.slice(priceStart);
    if (/^(?:19|20)\d{2}$/.test(raw)) continue;
    const price = readPrice(raw,ctx);
    if (price) return {name,description:"",...menuFields(price)};
  }
  return null;
}

function dishesOnLine(line,ctx) {
  if (line.length>2000 || /[\u202A-\u202E]/u.test(line)) return [held(line)];
  const clean = line.replace(/[\u061c\u200e\u200f\u2066-\u2069]/gu,"");
  const columns = clean.split(/ {3,}|\t+/u).map(c=>c.trim()).filter(Boolean);
  if (columns.length===1) return [readDish(clean,ctx)||held(line)];
  const pairs=[];
  let pending="";
  for(const cell of columns) {
    // A standalone currency belongs to its adjacent price, even if that
    // prevents a foreign amount from parsing under the venue currency.
    const marker = !digits.test(cell) && (printedTail(cell) || /\p{Sc}/u.test(cell));
    if (marker && !pending && pairs.length) {
      pairs[pairs.length-1] += " "+cell;
      continue;
    }
    pending += (pending ? " " : "") + cell;
    if (digits.test(pending.replace(weight,""))) {
      pairs.push(pending);
      pending="";
    }
  }
  if (pending || !pairs.length) return [held(line)];
  if (pairs.length===1) return [readDish(pairs[0],ctx)||held(line)];
  // A detached amount, size, or unit could change either neighboring dish.
  // Hold the row when one side lacks an independent, identifiable name.
  if (pairs.some(s=> {
    const before = s.replace(weight,"").split(/\p{Nd}/u,1)[0].trim();
    return !/\p{L}/u.test(before) || isPrintedMarker(before) || weight.test("1 "+before) ||
      /^(?:small|medium|large|cup|bowl|glass|bottle|s|m|l|sm|lg|小|大)$/iu.test(before);
  })) return [held(line)];
  return pairs.map(s=>readDish(s,ctx)||held(s));
}

export function typedMenu(text,ctx) {
  // Only visible text pasted by the owner belongs in this importer. Don't
  // treat a raw PDF stream or HTML (including hidden elements) as a menu.
  if (/%PDF-\d+\.\d+/iu.test(text) || /<(?:!doctype|\/?[a-z][\w:-]*\b)[^>]*>/iu.test(text)) return [];
  const out=[];
  let cur={name:"Menu",items:[]};
  for (const raw of text.split(/[\r\n\f]+/u)) {
    const line=raw.trim();
    if (!line) continue;
    if (!digits.test(line) || /[:：]$/u.test(line)) {
      if(cur.items.length)out.push(cur);
      cur={name:line.replace(/[:：]$/u,"").slice(0,80),items:[]};
      continue;
    }
    cur.items.push(...dishesOnLine(line,ctx));
  }
  if(cur.items.length)out.push(cur);
  return out;
}

// save_menu stores one price per dish. Keep all size labels and prices
// independently selectable, and never invent a default variant.
export function reviewSections(menu) {
  const printed = String(menu.printed_currency || "").trim().toUpperCase();
  const conflict = !!printed && printed !== String(menu.currency || "").toUpperCase();
  const hold = item => conflict ? {...item,price_minor:null,price:null} : item;
  return menu.sections.map(s => ({ ...s, items: s.items.flatMap(item => {
    if (!item.variants?.length) return [hold(item)];
    return item.variants.map(v => ({
      name: v.label ? item.name + " · " + v.label : item.name, description: item.description,
      price_raw: v.price_raw, price_minor: !conflict && !printedTail(item.name) && v.label ? v.price_minor : null, currency: v.currency, page: item.page
    }));
  }) }));
}

export function reviewedItem(item, ctx) {
  const parsed = item.correction === undefined ? menuPrice(item, ctx) : readPrice(item.correction, ctx);
  return { name: item.name, description: item.description || "", ...(parsed ? menuFields(parsed) : {}) };
}
