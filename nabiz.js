/* 🫀 Piyasa nabzı (Piyasa sekmesinin üstü): Korku ve Açgözlülük Endeksi + Bitcoin vadeli verileri.
 * Veri GitHub otomatiğinden (vadeli.json): korku endeksi alternative.me, fonlama ve açık pozisyon Hyperliquid,
 * long/short oranı Binance arşivi (1 gün gecikmeli). Endeksin geçmişte bu seviyedeyken BTC'nin 30 gün sonra
 * ne yaptığı, BTC günlük mumlarından (Binance spot) hesaplanır. */
import { el, spotAl } from "./tarama.js";
import { veriAl, once } from "./veri_dosya.js";
import { korkuEtiket, korkuSonrasi } from "./piyasa_veri.js";

const yz = (x, n = 1) => (x == null || !isFinite(x) ? "-" : (x > 0 ? "+" : "") + (x * 100).toFixed(n).replace(".", ",") + "%");
const oran = (x) => (x == null ? "-" : "%" + Math.round(x * 100));
export const usd = (x) => { if (x == null || !isFinite(x)) return "-"; const a = Math.abs(x);
  return a >= 1e9 ? (x / 1e9).toFixed(2).replace(".", ",") + " milyar $" : a >= 1e6 ? (x / 1e6).toFixed(1).replace(".", ",") + " milyon $" : Math.round(x).toLocaleString("tr-TR") + " $"; };
const sayi = (x, n = 2) => (x == null || !isFinite(x) ? "-" : x.toFixed(n).replace(".", ","));

/** Yarım daire ibreli gösterge (0-100) */
export function ibre(deger) {
  const NS = "http://www.w3.org/2000/svg";
  const s = (ad, oz) => { const e = document.createElementNS(NS, ad); for (const [k, v] of Object.entries(oz)) e.setAttribute(k, v); return e; };
  const svg = s("svg", { viewBox: "0 0 200 115", class: "ibre", role: "img", "aria-label": `Korku ve açgözlülük endeksi ${deger}` });
  const RENK = ["#e5484d", "#f0883e", "#c9b458", "#7cc47f", "#30a46c"];
  const yay = (a0, a1, r) => { const p = (a) => [100 + r * Math.cos(Math.PI * (1 - a)), 100 - r * Math.sin(Math.PI * (1 - a))];
    const [x0, y0] = p(a0), [x1, y1] = p(a1); return `M${x0} ${y0} A${r} ${r} 0 0 1 ${x1} ${y1}`; };
  [[0, .25], [.25, .45], [.45, .55], [.55, .75], [.75, 1]].forEach(([a, b], i) => svg.appendChild(s("path", { d: yay(a + .005, b - .005, 80), stroke: RENK[i], "stroke-width": 16, fill: "none" })));
  const a = Math.PI * (1 - Math.max(0, Math.min(100, deger)) / 100);
  svg.appendChild(s("line", { x1: 100, y1: 100, x2: 100 + 62 * Math.cos(a), y2: 100 - 62 * Math.sin(a), stroke: "currentColor", "stroke-width": 4, "stroke-linecap": "round" }));
  svg.appendChild(s("circle", { cx: 100, cy: 100, r: 6, fill: "currentColor" }));
  const t = s("text", { x: 100, y: 88, "text-anchor": "middle", "font-size": 26, "font-weight": 700, fill: "currentColor" }); t.textContent = deger;
  svg.appendChild(t);
  return svg;
}

const ARALIK = [[0, 24], [25, 44], [45, 55], [56, 74], [75, 100]];

export function nabizKur(kok) {
  kok.replaceChildren(el("div", { class: "kart" }, el("p", { class: "soluk" }, "⏳ Piyasa nabzı alınıyor…")));
  (async () => {
    let k;
    try { k = await veriAl("vadeli.json"); } catch {
      kok.replaceChildren(el("div", { class: "kart" }, el("p", { class: "soluk" }, "Piyasa nabzı şu an alınamadı. İnternet bağlantını kontrol et."))); return;
    }
    const v = k.veri;
    const kutu = [];
    // 1) Korku ve açgözlülük
    if (v.korku) {
      const f = v.korku, e = korkuEtiket(f.deger);
      const gecmisYer = el("p", { class: "not" }, "⏳ Geçmişte bu seviyede BTC ne yapmış, hesaplanıyor…");
      kutu.push(el("div", { class: "kart nabiz-korku" },
        el("h3", { class: "kart-baslik" }, "😨 Korku ve Açgözlülük Endeksi"),
        el("div", { class: "korku-ic" }, ibre(f.deger),
          el("div", {}, el("b", { class: "korku-ad " + e.sinif }, e.ad),
            el("small", { class: "soluk" }, `dün ${f.dun ?? "-"} · 1 hafta önce ${f.hafta ?? "-"}`))),
        gecmisYer,
        el("details", { class: "ayrinti" }, el("summary", {}, "ℹ️ Bu nedir?"),
          el("p", { class: "not" }, "0 = aşırı korku, 100 = aşırı açgözlülük. Fiyat oynaklığı, hacim, sosyal medya ve Bitcoin hakimiyetinden hesaplanır (alternative.me, günde 1 kez). ",
            "Aşırı korku çoğu zaman dibe yakın, aşırı açgözlülük tepeye yakın dönemlerde görülür; ama tek başına al-sat sinyali değildir."))));
      // Geçmiş: endeks bu aralıktayken 30 gün sonra BTC
      spotAl("/api/v3/klines?symbol=BTCUSDT&interval=1d&limit=1000").then((m) => {
        const t = m.map((x) => x[0]), c = m.map((x) => +x[4]);
        const [alt, ust] = ARALIK.find(([a, b]) => f.deger >= a && f.deger <= b);
        const r = korkuSonrasi(f.gecmis, t, c, alt, ust, 30);
        gecmisYer.textContent = r.n >= 10
          ? `📜 Son ${Math.round(f.gecmis.length)} günde endeks ${alt}-${ust} arasındayken (${r.n} gün) Bitcoin 30 gün sonra ${oran(r.p)} oranında daha yüksekteydi (ortanca ${yz(r.medyan)}).`
          : "📜 Bu seviye için geçmişte yeterli gün yok.";
      }).catch(() => { gecmisYer.textContent = ""; });
    }
    // 2) Bitcoin vadeli
    const hl = v.hyperliquid?.BTC, ar = v.binance_arsiv?.coin?.BTC;
    if (hl || ar) {
      const fonYorum = !hl ? "" : hl.fonlama8s > 0.0003 ? "Long'lar çok kalabalık (aşırı iyimserlik)" : hl.fonlama8s > 0 ? "Long'lar short'lara ödüyor (normal iyimserlik)"
        : hl.fonlama8s < -0.0001 ? "Short'lar kalabalık: ani yükselişte short sıkışması olabilir" : "Short'lar long'lara ödüyor (karamsarlık)";
      const lsYorum = !ar?.ls_hesap ? "" : ar.ls_hesap > 2 ? "Küçük yatırımcılar çok long: ters yöne sert hareket riski" : ar.ls_hesap > 1 ? "Long hesaplar daha çok" : "Short hesaplar daha çok";
      kutu.push(el("div", { class: "kart" },
        el("h3", { class: "kart-baslik" }, "📊 Bitcoin vadeli verileri"),
        el("div", { class: "nabiz-izgara" },
          hl ? oge("Fonlama oranı (8 saat)", yz(hl.fonlama8s, 4), fonYorum, hl.fonlama8s >= 0 ? "pozitif" : "negatif") : null,
          hl ? oge("Açık pozisyon (Hyperliquid)", usd(hl.oi_usd), "Açık duran vadeli sözleşmelerin toplamı") : null,
          ar ? oge("Açık pozisyon (Binance)", usd(ar.oi_usd), `1 günde ${yz(ar.oi_degisim)}`, ar.oi_degisim >= 0 ? "pozitif" : "negatif") : null,
          ar?.ls_hesap ? oge("Long/short hesap oranı", sayi(ar.ls_hesap), lsYorum) : null,
          ar?.ls_buyuk ? oge("Büyük oyuncular long/short", sayi(ar.ls_buyuk), "En büyük hesapların pozisyon oranı") : null,
          ar?.alici_satici ? oge("Alıcı/satıcı hacmi", sayi(ar.alici_satici), ar.alici_satici >= 1 ? "Piyasa alımları ağır basmış" : "Piyasa satışları ağır basmış",
            ar.alici_satici >= 1 ? "pozitif" : "negatif") : null),
        el("p", { class: "not" }, `Fonlama ve Hyperliquid açık pozisyonu: ${once(v.guncelleme)}. Binance verileri: ${v.binance_arsiv?.gun || "-"} günü (Binance arşivi 1 gün gecikmeli yayınlar). `,
          "İnternet sağlayıcın vadeli borsalarını engellediği için bu veriler GitHub'da toplanır. Canlı likidasyon verisinin ücretsiz ve erişilebilir kaynağı olmadığı için gösterilmez.")));
    }
    if (!kutu.length) kutu.push(el("div", { class: "kart" }, el("p", { class: "soluk" }, "Piyasa nabzı verisi henüz hazır değil.")));
    kok.replaceChildren(el("details", { class: "nabiz", open: true }, el("summary", {}, el("b", {}, "🫀 Piyasa nabzı"), k.eski ? el("small", { class: "soluk" }, " · son kayıt (internet yok)") : null), ...kutu));
  })();
}

function oge(ad, deger, aciklama, sinif = "") {
  return el("div", { class: "nabiz-oge" }, el("span", {}, ad), el("b", { class: sinif }, deger), aciklama ? el("small", {}, aciklama) : null);
}

/** Bir coinin vadeli verileri (Coin sayfası için) */
export async function coinVadeli(baz) {
  try {
    const k = await veriAl("vadeli.json");
    const v = k.veri;
    return { hl: v.hyperliquid?.[baz] || null, ar: v.binance_arsiv?.coin?.[baz] || null, gun: v.binance_arsiv?.gun, guncelleme: v.guncelleme };
  } catch { return null; }
}
