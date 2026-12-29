/* Tek tip çizgi simgeler (24×24, çizgi kalınlığı 1,8, rengi yazı rengi). Uygulamanın kendi çizimleri; dış kaynak yok.
 * simgele(kok): başlıklardaki (kart başlığı, açılır başlık, h3/h4) baştaki emojiyi aynı anlamdaki simgeyle değiştirir.
 * Böylece bütün sekmelerde aynı görünüm olur; yeni eklenen başlıklar da kendiliğinden dönüşür (izleyici). */
export const YOL = {
  yardim: '<circle cx="12" cy="12" r="9"/><path d="M9.6 9.2a2.5 2.5 0 0 1 4.8 1c0 1.7-2.4 2.2-2.4 3.6"/><circle cx="12" cy="17" r=".6" class="dolu"/>',
  gunes: '<circle cx="12" cy="12" r="4"/><path d="M12 2.5v2M12 19.5v2M4.6 4.6l1.4 1.4M18 18l1.4 1.4M2.5 12h2M19.5 12h2M4.6 19.4 6 18M18 6l1.4-1.4"/>',
  ay: '<path d="M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5z"/>',
  karma: '<circle cx="12" cy="12" r="9"/><path d="M12 3a9 9 0 0 1 0 18z" class="dolu"/>',
  otomatik: '<rect x="3" y="4" width="18" height="12" rx="2"/><path d="M8 20h8M12 16v4"/>',
  hesap: '<rect x="5" y="3" width="14" height="18" rx="2"/><path d="M8 7h8M8 11h.01M12 11h.01M16 11h.01M8 14.5h.01M12 14.5h.01M16 14.5v3M8 17.5h.01M12 17.5h.01"/>',
  deney: '<path d="M9 3h6M10 3v6l-5 9a2 2 0 0 0 1.7 3h10.6a2 2 0 0 0 1.7-3l-5-9V3"/><path d="M7.5 15h9"/>',
  dusus: '<path d="M3 7l6 6 4-4 8 8"/><path d="M15 17h6v-6"/>',
  yukselis: '<path d="M3 17l6-6 4 4 8-8"/><path d="M15 7h6v6"/>',
  hedef: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1.3" class="dolu"/>',
  coin: '<circle cx="12" cy="12" r="9"/><path d="M9.5 8h4a2 2 0 0 1 0 4h-4h4.5a2 2 0 0 1 0 4h-4.5zM11 6v2M11 16v2"/>',
  grafik: '<path d="M4 19V9M10 19V5M16 19v-7M21 19H3"/>',
  mum: '<path d="M7 3v4M7 15v6M17 3v3M17 14v7"/><rect x="5" y="7" width="4" height="8" rx="1"/><rect x="15" y="6" width="4" height="8" rx="1"/>',
  haber: '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="M7 9h6M7 13h10M7 16h8"/>',
  kisi: '<circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/>',
  ayar: '<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/>',
  canta: '<rect x="3" y="7" width="18" height="13" rx="2"/><path d="M9 7V5a2 2 0 0 1 2-2h2a2 2 0 0 1 2 2v2M3 12.5h18"/>',
  palet: '<path d="M12 3a9 9 0 1 0 0 18c1.1 0 1.8-.8 1.8-1.7 0-.5-.2-.9-.5-1.2-.3-.3-.5-.7-.5-1.2 0-.9.8-1.7 1.8-1.7H17a4 4 0 0 0 4-4C21 6.6 17 3 12 3z"/><circle cx="7.5" cy="11" r="1" class="dolu"/><circle cx="10" cy="7" r="1" class="dolu"/><circle cx="15" cy="7.5" r="1" class="dolu"/>',
  zil: '<path d="M6 9a6 6 0 0 1 12 0c0 6 2.5 7.5 2.5 7.5h-17S6 15 6 9"/><path d="M10.3 20a1.9 1.9 0 0 0 3.4 0"/>',
  kitap: '<path d="M4 4.5A1.5 1.5 0 0 1 5.5 3H20v15H5.5A1.5 1.5 0 0 0 4 19.5z"/><path d="M4 19.5A1.5 1.5 0 0 0 5.5 21H20v-3"/>',
  telefon: '<rect x="6" y="2.5" width="12" height="19" rx="2.5"/><path d="M11 18.5h2"/>',
  paylas: '<circle cx="18" cy="5" r="2.5"/><circle cx="6" cy="12" r="2.5"/><circle cx="18" cy="19" r="2.5"/><path d="M8.2 10.8l7.6-4.6M8.2 13.2l7.6 4.6"/>',
  kaydet: '<path d="M12 3v12M7 10l5 5 5-5"/><path d="M4 17v2a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-2"/>',
  bilgi: '<circle cx="12" cy="12" r="9"/><path d="M12 11v6"/><circle cx="12" cy="7.8" r=".6" class="dolu"/>',
  uyari: '<path d="M10.3 3.9 2.4 17.5A2 2 0 0 0 4.1 20.5h15.8a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0z"/><path d="M12 9.5v4"/><circle cx="12" cy="16.8" r=".6" class="dolu"/>',
  ara: '<circle cx="11" cy="11" r="7"/><path d="M20.5 20.5 16 16"/>',
  suzgec: '<path d="M3 5h18l-7 8.5V19l-4 2v-7.5z"/>',
  saat: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
  takvim: '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/>',
  banka: '<path d="M3 21h18M5 18V10M9.5 18V10M14.5 18V10M19 18V10M2.5 10 12 4l9.5 6z"/>',
  hacim: '<path d="M5 20v-6M9.5 20V9M14 20v-4M18.5 20V6"/>',
  bag: '<path d="M10 14a4.5 4.5 0 0 0 6.4 0l3-3a4.5 4.5 0 0 0-6.4-6.4l-1 1"/><path d="M14 10a4.5 4.5 0 0 0-6.4 0l-3 3a4.5 4.5 0 0 0 6.4 6.4l1-1"/>',
  katman: '<path d="M12 3 2.5 8 12 13l9.5-5z"/><path d="M2.5 12.5 12 17.5l9.5-5M2.5 17 12 22l9.5-5"/>',
  nabiz: '<path d="M3 12h4l2.5-6 4 12 2.5-6H21"/>',
  dunya: '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3a14 14 0 0 1 0 18M12 3a14 14 0 0 0 0 18"/>',
  gosterge: '<path d="M4 16a8 8 0 1 1 16 0"/><path d="M12 16l4-5"/><circle cx="12" cy="16" r="1.3" class="dolu"/>',
  liste: '<path d="M9 6h11M9 12h11M9 18h11"/><circle cx="4.5" cy="6" r=".8" class="dolu"/><circle cx="4.5" cy="12" r=".8" class="dolu"/><circle cx="4.5" cy="18" r=".8" class="dolu"/>',
  kupa: '<path d="M8 4h8v5a4 4 0 0 1-8 0zM8 6H5a3 3 0 0 0 3 4M16 6h3a3 3 0 0 1-3 4M12 13v4M8.5 21h7M10 17h4v4h-4z"/>',
  pusula: '<circle cx="12" cy="12" r="9"/><path d="m15.5 8.5-2 5-5 2 2-5z"/>',
  para: '<rect x="2.5" y="6" width="19" height="12" rx="2"/><circle cx="12" cy="12" r="2.8"/><path d="M6 9.5v5M18 9.5v5"/>',
  kalkan: '<path d="M12 3 4.5 6v6c0 4.4 3.2 7.8 7.5 9 4.3-1.2 7.5-4.6 7.5-9V6z"/>',
  onay: '<circle cx="12" cy="12" r="9"/><path d="m8 12.5 2.8 2.8L16 10"/>',
  ates: '<path d="M12 21c-3.9 0-6.5-2.6-6.5-6.2 0-3.4 2.5-5.4 3.6-8.3.5 1.8 1.6 3 2.7 3.5C12 7 13 4.5 15 3c-.3 2.7 3.5 5.3 3.5 10.3C18.5 17.6 16 21 12 21z"/>',
  robot: '<rect x="4" y="8" width="16" height="12" rx="3"/><path d="M12 4v4M9 13h.01M15 13h.01M9.5 16.5h5"/><circle cx="12" cy="3.5" r="1"/>',
  el: '<path d="M7 11.5V6a1.5 1.5 0 0 1 3 0v5M10 10.5V4.5a1.5 1.5 0 0 1 3 0v6M13 10.5V5.5a1.5 1.5 0 0 1 3 0v6.5M16 9.5a1.5 1.5 0 0 1 3 0V14a7 7 0 0 1-7 7h-.5a6.5 6.5 0 0 1-5.2-2.6L3.6 14.6a1.6 1.6 0 0 1 2.5-2L7 13.5"/>',
  kapat: '<path d="M6 6l12 12M18 6 6 18"/>',
  yenile: '<path d="M20 11a8 8 0 0 0-14.3-4.3L4 8.5M4 3.5v5h5M4 13a8 8 0 0 0 14.3 4.3l1.7-1.8M20 20.5v-5h-5"/>',
  cop: '<path d="M4 7h16M10 11v6M14 11v6M6 7l1 13a1 1 0 0 0 1 1h8a1 1 0 0 0 1-1l1-13M9 7V4h6v3"/>',
  yukle: '<path d="M12 15V3M7 8l5-5 5 5"/><path d="M4 17v2a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-2"/>',
  dur: '<path d="M8 3h8l5 5v8l-5 5H8l-5-5V8z"/><path d="M9 12h6"/>',
};

// Baştaki emoji → simge. Listede olmayan emoji başlıktan kaldırılır (karışık görünmesin).
const ESLE = {
  "🧮": "hesap", "🧪": "deney", "📉": "dusus", "📈": "yukselis", "🎯": "hedef", "🪙": "coin", "📊": "grafik", "📰": "haber",
  "🙂": "kisi", "👤": "kisi", "⚙️": "ayar", "⚙": "ayar", "💼": "canta", "🎨": "palet", "🔔": "zil", "📖": "kitap", "📚": "kitap",
  "📲": "telefon", "🔗": "bag", "💾": "kaydet", "ℹ️": "bilgi", "ℹ": "bilgi", "⚠️": "uyari", "⚠": "uyari", "🔍": "ara", "🔎": "ara",
  "🔽": "suzgec", "🕘": "saat", "⏰": "saat", "🕙": "saat", "📅": "takvim", "📆": "takvim", "🏛️": "banka", "🏛": "banka", "📦": "hacim",
  "🧱": "katman", "🫀": "nabiz", "❤️": "nabiz", "🌐": "dunya", "😨": "gosterge", "😱": "gosterge", "📋": "liste", "📜": "liste",
  "🏆": "kupa", "🧭": "pusula", "💵": "para", "💰": "para", "🛡️": "kalkan", "✅": "onay", "🔥": "ates", "🤖": "robot", "👋": "el",
  "🛑": "dur", "🔄": "yenile", "⏳": "saat", "⌛": "saat", "💤": "hacim", "🚀": "yukselis", "🧠": "robot", "🌡️": "gosterge", "🌡": "gosterge",
  "📥": "kaydet", "📤": "yukle", "📂": "yukle", "🗑️": "cop", "🗑": "cop", "🔐": "kalkan", "🔒": "kalkan", "➕": null, "▶": null, "🔙": null,
};
const BAS = /^\s*((?:\p{Emoji_Presentation}|\p{Extended_Pictographic}\uFE0F)\uFE0F?(?:\u200D\p{Extended_Pictographic}\uFE0F?)*)\s*/u;
const NS = "http://www.w3.org/2000/svg";

/** <svg class="ikon"> öğesi */
export function ikon(ad, sinif = "") {
  const s = document.createElementNS(NS, "svg");
  s.setAttribute("viewBox", "0 0 24 24");
  s.setAttribute("aria-hidden", "true");
  s.setAttribute("class", ("ikon " + sinif).trim());
  s.innerHTML = YOL[ad] || YOL.bilgi;
  return s;
}

const BASLIK = ".kart-baslik, summary, h3, h4, .nb-adim > b";
// Renkli emoji (Emoji_Presentation ya da FE0F ile emoji gösterimli): ™ ↗ ★ ▲ ▼ gibi düz işaretlere dokunulmaz.
const EMO = /(?:\p{Emoji_Presentation}|\p{Extended_Pictographic}\uFE0F)(?:\uFE0F)?(?:\u200D\p{Extended_Pictographic}\uFE0F?)*/gu;
const ATLA = new Set(["SCRIPT", "STYLE", "TEXTAREA", "INPUT", "svg", "SVG", "CODE"]);

/** Bir metin düğümünü temizler: ilk içerikse baştaki emoji simgeye döner, geri kalan emojiler kaldırılır. */
function metinDuzelt(d) {
  const v = d.nodeValue;
  if (!v || !EMO.test(v)) return;
  EMO.lastIndex = 0;
  const ust = d.parentElement;
  if (!ust || ATLA.has(ust.tagName) || ust.closest("svg, [data-simgesiz]")) return;
  const m = v.match(BAS);
  let simge = null, kalan = v;
  if (m && ilkIcerik(d)) {
    simge = ESLE[m[1]] || ESLE[m[1].replace(/\uFE0F/g, "")] || null;
    kalan = v.slice(m[0].length);
  }
  kalan = kalan.replace(EMO, "").replace(/ {2,}/g, " ").replace(/\( /g, "(").replace(/ \)/g, ")");
  if (/^\s/.test(v) && !/^\s/.test(kalan) && !simge) kalan = " " + kalan;
  d.nodeValue = kalan;
  if (simge && ust.tagName !== "OPTION") {
    const baslik = ust.closest(BASLIK);
    d.parentNode.insertBefore(ikon(simge, baslik && !ust.closest("button, a") ? "baslik-ikon" : "ic-ikon"), d);
  }
}
/** Düğüm, ait olduğu bloğun ilk görünür içeriği mi? (başta simge göstermek için) */
function ilkIcerik(d) {
  let n = d;
  while (n && n.parentElement) {
    let o = n.previousSibling;
    while (o && ((o.nodeType === 3 && !o.nodeValue.trim()) || (o.nodeType === 1 && o.tagName.toLowerCase() === "svg"))) o = o.previousSibling;
    if (o) return false;
    const u = n.parentElement;
    if (getComputedStyle(u).display !== "inline") return true;
    n = u;
  }
  return true;
}
export function simgele(kok = document.body) {
  if (kok.nodeType === 3) { metinDuzelt(kok); return; }
  if (kok.nodeType !== 1 || ATLA.has(kok.tagName)) return;
  const w = document.createTreeWalker(kok, NodeFilter.SHOW_TEXT);
  const l = []; let d;
  while ((d = w.nextNode())) if (EMO.test(d.nodeValue)) { l.push(d); EMO.lastIndex = 0; }
  EMO.lastIndex = 0;
  l.forEach(metinDuzelt);
}
export function simgeIzle() {
  simgele(document.body);
  new MutationObserver((l) => {
    for (const k of l) {
      if (k.type === "characterData") simgele(k.target);
      else for (const n of k.addedNodes) simgele(n);
    }
  }).observe(document.body, { childList: true, subtree: true, characterData: true });
}
