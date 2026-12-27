/* Coin sayfası ek bölümleri (3. aşama): hacim, dağıtım evresi uyarısı, Bitcoin'le ilişki, vadeli verileri,
 * emir defteri duvarları ve bu coinle ilgili son haberler. Her bölüm kendi verisini alır; biri gelmezse diğerleri görünür. */
import { el, spotAl } from "./tarama.js";
import { hacimDurumu, dagitim, btcIliski, duvarlar } from "./piyasa_veri.js";
import { coinVadeli, usd, vadeliKart } from "./nabiz.js";
import { veriAl, coinHaberleri, once } from "./veri_dosya.js";

const yz = (x, n = 1) => (x == null || !isFinite(x) ? "-" : (x > 0 ? "+" : "") + (x * 100).toFixed(n).replace(".", ",") + "%");
const oran = (x) => (x == null ? "-" : "%" + Math.round(x * 100));
const fiyatM = (x) => (x == null || !isFinite(x) ? "-" : x >= 1000 ? x.toLocaleString("tr-TR", { maximumFractionDigits: 2 })
  : x >= 1 ? x.toLocaleString("tr-TR", { maximumFractionDigits: 4 }) : x.toPrecision(4).replace(".", ","));
const sayi = (x, n = 2) => (x == null || !isFinite(x) ? "-" : x.toFixed(n).replace(".", ","));
const bekleyen = (ad) => el("div", { class: "kart" }, el("h3", { class: "kart-baslik" }, ad), el("p", { class: "soluk" }, "⏳ hesaplanıyor…"));

// Emir defteri duvarlarının ilk görüldüğü an (sayfa açıkken; "ne kadar süredir duruyor")
const duvarGecmis = new Map();
let defterZamanlayici = null;

export function ekKur(sembol, m1) {
  const baz = sembol.replace(/USDT$/, "");
  const kok = el("div", { class: "coin-ek" });
  const hacimK = hacimKarti(m1), dagK = dagitimKarti(m1);
  const btcK = bekleyen("🔗 Bitcoin'le ilişki"), vadK = bekleyen("📊 Vadeli verileri"), defK = bekleyen("🧱 Emir defteri"), habK = el("div");
  kok.replaceChildren(...[dagK, hacimK, btcK, vadK, defK, habK].filter(Boolean));
  // Bitcoin ilişkisi
  if (baz === "BTC") btcK.replaceChildren(el("h3", { class: "kart-baslik" }, "🔗 Bitcoin'le ilişki"), el("p", { class: "soluk" }, "Bu coin Bitcoin'in kendisi."));
  else spotAl("/api/v3/klines?symbol=BTCUSDT&interval=1d&limit=1000").then((b) => {
    const kapali = b.filter((x) => x[6] < Date.now());
    btcK.replaceChildren(...btcIcerik(btcIliski(m1.t, m1.c, kapali.map((x) => x[0]), kapali.map((x) => +x[4]))));
  }).catch(() => btcK.replaceChildren(el("h3", { class: "kart-baslik" }, "🔗 Bitcoin'le ilişki"), el("p", { class: "soluk" }, "Bitcoin verisi alınamadı.")));
  // Vadeli
  coinVadeli(baz).then((v) => {
    if (!v || (!v.hl && !v.ar)) { vadK.replaceChildren(...vadeliIcerik(v)); return; }
    let fd = null;                                         // arşiv günündeki fiyat değişimi (para girişini fiyatla birlikte yorumlamak için)
    const i = v.gun ? m1.t.findIndex((t) => new Date(t).toISOString().slice(0, 10) === v.gun) : -1;
    if (i > 0) fd = m1.c[i] / m1.c[i - 1] - 1;
    const k = vadeliKart("📊 Vadeli verileri", { fonlama8s: v.hl?.fonlama8s, hacim: v.hacim, oi_usd: v.ar?.oi_usd ?? v.hl?.oi_usd, oi_degisim: v.ar?.oi_degisim, fiyat_degisim: fd,
      ls_hesap: v.ar?.ls_hesap, ls_buyuk: v.ar?.ls_buyuk, alici_satici: v.ar?.alici_satici },
      `Fonlama: ${once(v.guncelleme)} · Diğerleri: ${v.gun || "-"} günü (1 gün gecikmeli). Bu veriler GitHub'da toplanır, çünkü internet sağlayıcın vadeli borsalarını engelliyor.`
      + (v.ar ? "" : " Long/short verisi yalnız en büyük coinler için toplanır."));
    vadK.replaceChildren(...k.childNodes);
  }).catch(() => vadK.remove());
  // Emir defteri (sayfa açıkken 30 saniyede bir yenilenir)
  clearInterval(defterZamanlayici);
  const defterYenile = () => spotAl(`/api/v3/depth?symbol=${encodeURIComponent(sembol)}&limit=1000`).then((o) => {
    if (!kok.isConnected) { clearInterval(defterZamanlayici); return; }
    defK.replaceChildren(...defterIcerik(sembol, o, m1.c[m1.c.length - 1], defterYenile));
  }).catch(() => { if (!defK.querySelector(".defter")) defK.replaceChildren(el("h3", { class: "kart-baslik" }, "🧱 Emir defteri"), el("p", { class: "soluk" }, "Emir defteri alınamadı.")); });
  defterYenile();
  defterZamanlayici = setInterval(() => { if (document.visibilityState === "visible" && location.hash.startsWith("#/coin")) defterYenile(); }, 30000);
  // Haberler
  veriAl("haberler.json").then(() => habK.replaceChildren(haberIcerik(baz))).catch(() => {});
  return kok;
}

// ------------------------------------------------------------------ hacim
function hacimKarti(m) {
  const h = hacimDurumu(m.v, m.c);
  if (!h) return null;
  const rozet = h.rozet.length ? h.rozet : [{ ad: "😐 Hacim normal", acik: `Dünkü hacim son 20 günün ortalamasının ${sayi(h.patlama, 1)} katı · son 7 gün / 30 gün: ${sayi(h.hafta, 1)}` }];
  const yon = h.fiyat7 >= 0 ? "pozitif" : "negatif";
  return el("div", { class: "kart" }, el("h3", { class: "kart-baslik" }, "📦 Hacim"),
    el("div", { class: "hacim-rozetler" }, ...rozet.map((r) => el("div", { class: "hacim-rozet " + (r.kod || "") }, el("b", {}, r.ad), el("small", {}, r.acik)))),
    el("p", { class: "not" }, "Fiyat yönü: ", el("b", { class: yon }, `7 günde ${yz(h.fiyat7)}`), " · ",
      h.rozet.some((r) => r.kod !== "kuruma") ? (h.fiyat7 >= 0 ? "artan hacimle yükseliş: alıcılar güçlü." : "artan hacimle düşüş: satış baskısı güçlü.") : "hacimde dikkat çeken bir değişim yok."));
}

// ------------------------------------------------------------------ dağıtım evresi
function dagitimKarti(m) {
  const d = dagitim(m);
  if (!d || !d.simdi) return null;
  const gecmis = d.olay >= 3
    ? `Bu coinin geçmişinde aynı durum ${d.olay} kez görüldü; ${d.cokus} tanesinde (${oran(d.oran)}) fiyat 20 gün içinde %15'ten fazla düştü` +
      (d.ortGun ? ` (ortalama ${Math.round(d.ortGun)} günde)` : "") + `. Herhangi bir günde bu oran ${oran(d.normal)}.`
    : `Bu coinin geçmişinde bu durum ${d.olay} kez görüldü; güvenilir oran için az.`;
  return el("div", { class: "kart dagitim-kart" },
    el("h3", { class: "kart-baslik" }, "⚠️ Dağıtım evresi olabilir"),
    el("p", {}, "Fiyat yükseldi, hacim önce arttı sonra durdu, fiyat şimdi dar bir bantta yatay gidiyor. Büyük alıcılar mallarını satıyor olabilir."),
    el("p", {}, "Bant: ", el("b", {}, `${fiyatM(d.bantAlt)} – ${fiyatM(d.bantUst)} $`), ". ",
      el("b", { class: "negatif" }, `${fiyatM(d.bantAlt)} $ altı`), " kapanış çöküş başlangıcı sayılabilir: long'da stop, short için giriş noktası."),
    el("p", { class: "not" }, "📜 " + gecmis));
}

// ------------------------------------------------------------------ Bitcoin ilişkisi
function btcIcerik(b) {
  const bas = el("h3", { class: "kart-baslik" }, "🔗 Bitcoin'le ilişki");
  if (!b.sinif) return [bas, el("p", { class: "soluk" }, "Karşılaştırma için yeterli ortak gün yok.")];
  const sat = (g) => b[g] ? el("tr", {}, el("td", {}, `${g} gün`), el("td", {}, el("b", {}, sayi(b[g].r))), el("td", {}, `BTC %1 → %${sayi(b[g].beta, 1)}`)) : null;
  const yorum = { birlikte: "Bitcoin düşerse bu coin de büyük olasılıkla düşer. Birden çok böyle coinde işlem açmak riski dağıtmaz.",
    kismen: "Bitcoin'den etkilenir ama kendi hareketleri de var.", bagimsiz: "Bitcoin'den çok kendi haberleri ve hacmiyle hareket ediyor.",
    ters: "Bitcoin yükselirken düşme eğiliminde (nadir görülür)." }[b.sinif];
  return [bas, el("p", {}, el("b", { class: "btc-rozet " + b.sinif }, b.ad)), el("p", { class: "not" }, b.acik + ". " + yorum),
    el("table", { class: "ctablo kucuk" }, el("thead", {}, el("tr", {}, el("th", {}, "Dönem"), el("th", {}, "İlişki"), el("th", {}, "Hareket"))),
      el("tbody", {}, sat("30"), sat("90"), sat("365"))),
    el("p", { class: "not" }, "İlişki: 1 = tam birlikte, 0 = ilgisiz, −1 = tam ters (günlük getirilerin korelasyonu).")];
}

// ------------------------------------------------------------------ vadeli
function vadeliIcerik(v) {
  const bas = el("h3", { class: "kart-baslik" }, "📊 Vadeli verileri");
  if (!v || (!v.hl && !v.ar)) return [bas, el("p", { class: "soluk" }, "Bu coin için vadeli verisi yok (vadeli piyasada olmayabilir ya da en büyük coinler arasında değil).")];
  const { hl, ar } = v;
  const s = [];
  if (hl) s.push(["Fonlama oranı (8 saat)", yz(hl.fonlama8s, 4), hl.fonlama8s > 0.0003 ? "Long'lar çok kalabalık" : hl.fonlama8s >= 0 ? "Long'lar short'lara ödüyor" : "Short'lar long'lara ödüyor"],
    ["Açık pozisyon (Hyperliquid)", usd(hl.oi_usd), ""]);
  if (ar) s.push(["Açık pozisyon (Binance)", usd(ar.oi_usd), `1 günde ${yz(ar.oi_degisim)}`],
    ["Long/short hesap oranı", sayi(ar.ls_hesap), ar.ls_hesap > 2 ? "Küçük yatırımcı çok long: ters harekete dikkat" : ar.ls_hesap > 1 ? "Long hesaplar çoğunlukta" : "Short hesaplar çoğunlukta"],
    ["Büyük oyuncular long/short", sayi(ar.ls_buyuk), ""]);
  return [bas, el("div", { class: "nabiz-izgara" }, ...s.map(([a, b, c]) => el("div", { class: "nabiz-oge" }, el("span", {}, a), el("b", {}, b), c ? el("small", {}, c) : null))),
    el("p", { class: "not" }, `Fonlama: ${once(v.guncelleme)} · Binance: ${v.gun || "-"} günü (1 gün gecikmeli). Bu veriler GitHub'da toplanır, çünkü internet sağlayıcın vadeli borsalarını engelliyor.`)];
}

// ------------------------------------------------------------------ emir defteri
function defterIcerik(sembol, o, sonKapanis, yenile) {
  const fiyat = (+o.bids?.[0]?.[0] + +o.asks?.[0]?.[0]) / 2 || sonKapanis;
  const d = duvarlar(o.bids || [], o.asks || [], fiyat);
  const simdi = Date.now();
  const sure = (w, yon) => {
    const k = `${sembol}:${yon}:${w.anahtar}`;
    if (!duvarGecmis.has(k)) duvarGecmis.set(k, simdi);
    const dk = (simdi - duvarGecmis.get(k)) / 60e3;
    return dk < 1 ? "yeni göründü" : `${Math.round(dk)} dk'dır duruyor`;
  };
  // ekranda artık olmayan duvarları unut (kalkan duvar → bir sonraki görülüşte süre sıfırdan başlar)
  const gorulen = new Set([...d.alisDuvar.map((w) => `${sembol}:a:${w.anahtar}`), ...d.satisDuvar.map((w) => `${sembol}:s:${w.anahtar}`)]);
  for (const k of [...duvarGecmis.keys()]) if (k.startsWith(sembol + ":") && !gorulen.has(k)) duvarGecmis.delete(k);
  const sat = (w, yon) => el("tr", {}, el("td", {}, el("b", { class: yon === "a" ? "pozitif" : "negatif" }, `${fiyatM(w.fiyat)} $`), el("small", {}, yz(w.uzak))),
    el("td", {}, usd(w.deger)), el("td", { class: "soluk" }, sure(w, yon)));
  const denge = d.denge;
  return [el("h3", { class: "kart-baslik" }, "🧱 Emir defteri (Binance spot)"),
    el("div", { class: "defter" },
      denge != null ? el("div", { class: "denge" },
        el("div", { class: "denge-cubuk" }, el("i", { style: `width:${Math.round(denge * 100)}%` })),
        el("small", {}, `Fiyatın ±%2 yakınında alış ${usd(d.alis2)} · satış ${usd(d.satis2)} → `,
          el("b", { class: denge >= 0.5 ? "pozitif" : "negatif" }, denge >= 0.6 ? "alıcılar ağır basıyor" : denge <= 0.4 ? "satıcılar ağır basıyor" : "denge"))) : null,
      el("p", { class: "defter-baslik pozitif" }, "🟢 Alış duvarları (destek olabilir)"),
      d.alisDuvar.length ? el("table", { class: "ctablo kucuk" }, el("tbody", {}, ...d.alisDuvar.map((w) => sat(w, "a")))) : el("p", { class: "soluk" }, "Fiyatın %5 altına kadar belirgin duvar yok."),
      el("p", { class: "defter-baslik negatif" }, "🔴 Satış duvarları (direnç olabilir)"),
      d.satisDuvar.length ? el("table", { class: "ctablo kucuk" }, el("tbody", {}, ...d.satisDuvar.map((w) => sat(w, "s")))) : el("p", { class: "soluk" }, "Fiyatın %5 üstüne kadar belirgin duvar yok."),
      el("div", { class: "defter-alt" }, el("small", { class: "soluk" }, "30 saniyede bir yenilenir"), el("button", { type: "button", class: "tara-sekme yenile-kucuk", onclick: yenile }, "Yenile"))),
    el("details", { class: "ayrinti" }, el("summary", {}, "ℹ️ Duvar nedir? Sahte olabilir mi?"),
      el("p", { class: "not" }, "Duvar: bir fiyat seviyesinde biriken, çevresindekilerin en az 4 katı büyüklükte bekleyen emirler. ",
        "⚠️ Büyük emirler fiyat yaklaşınca geri çekilebilir (sahte duvar). Uzun süredir duran duvar daha güvenilirdir; \"yeni göründü\" yazan duvara güvenme. ",
        "Binance yalnız fiyata yakın en çok 1000 emri verir; veriler spot piyasadandır (vadeli emir defteri engelli)."))];
}

// ------------------------------------------------------------------ haberler
function haberIcerik(baz) {
  const l = coinHaberleri(baz) || [];
  if (!l.length) return el("div", { class: "kart" }, el("h3", { class: "kart-baslik" }, "📰 Haberler"), el("p", { class: "soluk" }, `Son 3 günde ${baz} ile ilgili önemli haber yok.`));
  return el("div", { class: "kart" }, el("h3", { class: "kart-baslik" }, `📰 Son 3 günde ${l.length} önemli haber`),
    ...l.slice(0, 5).map((h) => el("p", { class: "coin-haber" }, el("a", { href: h.link, target: "_blank", rel: "noopener" }, h.baslik_tr || h.baslik_en),
      el("small", { class: "soluk" }, ` · ${once(h.tarih)} · ${h.kaynak[0]}`))),
    el("a", { class: "not", href: "#/haberler" }, "Tüm haberler →"));
}
