/* 🫀 Piyasa nabzı (Piyasa sekmesinin üstü): Korku ve Açgözlülük Endeksi + Bitcoin vadeli verileri.
 * Veri GitHub otomatiğinden (vadeli.json): korku endeksi alternative.me, fonlama ve açık pozisyon Hyperliquid,
 * long/short oranı Binance arşivi (1 gün gecikmeli). Endeksin geçmişte bu seviyedeyken BTC'nin 30 gün sonra
 * ne yaptığı, BTC günlük mumlarından (Binance spot) hesaplanır. */
import { el, spotAl, acilir } from "./tarama.js";
import { veriAl, once } from "./veri_dosya.js";
import { korkuEtiket, korkuSonrasi, lsYuzde, oiYorum, vadeliOzet, genelVadeli, korkuDagilim, korkuBolge, KORKU_BOLGE, korkuDonemler } from "./piyasa_veri.js";
import { yuzde, ondalik } from "./sayi.js";

const yz = yuzde;
const oran = (x) => (x == null ? "-" : "%" + Math.round(x * 100));
export const usd = (x) => { if (x == null || !isFinite(x)) return "-"; const a = Math.abs(x);
  return a >= 1e9 ? (x / 1e9).toFixed(2).replace(".", ",") + " milyar $" : a >= 1e6 ? (x / 1e6).toFixed(1).replace(".", ",") + " milyon $" : Math.round(x).toLocaleString("tr-TR") + " $"; };
const sayi = (x, n = 2) => ondalik(x, n);

/** Yarım daire ibreli gösterge (0-100) */
export function ibre(deger, { mini = false, renk = "currentColor" } = {}) {
  const NS = "http://www.w3.org/2000/svg";
  const s = (ad, oz) => { const e = document.createElementNS(NS, ad); for (const [k, v] of Object.entries(oz)) e.setAttribute(k, v); return e; };
  const svg = s("svg", { viewBox: "0 0 200 115", class: mini ? "ibre ibre-mini" : "ibre", role: "img", "aria-label": `Korku ve açgözlülük endeksi ${deger}` });
  const RENK = ["#e5484d", "#f0883e", "#c9b458", "#7cc47f", "#30a46c"];
  const yay = (a0, a1, r) => { const p = (a) => [100 + r * Math.cos(Math.PI * (1 - a)), 100 - r * Math.sin(Math.PI * (1 - a))];
    const [x0, y0] = p(a0), [x1, y1] = p(a1); return `M${x0} ${y0} A${r} ${r} 0 0 1 ${x1} ${y1}`; };
  [[0, .25], [.25, .45], [.45, .55], [.55, .75], [.75, 1]].forEach(([a, b], i) => svg.appendChild(s("path", { d: yay(a + .005, b - .005, 80), stroke: RENK[i], "stroke-width": 16, fill: "none" })));
  const a = Math.PI * (1 - Math.max(0, Math.min(100, deger)) / 100);
  svg.appendChild(s("line", { x1: 100, y1: 100, x2: 100 + 62 * Math.cos(a), y2: 100 - 62 * Math.sin(a), stroke: renk, "stroke-width": mini ? 7 : 4, "stroke-linecap": "round" }));
  svg.appendChild(s("circle", { cx: 100, cy: 100, r: mini ? 9 : 6, fill: renk }));
  if (mini) return svg;
  const t = s("text", { x: 100, y: 88, "text-anchor": "middle", "font-size": 26, "font-weight": 700, fill: "currentColor" }); t.textContent = deger;
  svg.appendChild(t);
  return svg;
}

/** Bitcoin günlük kapanışları: 3 sayfa (≈8 yıl, endeks geçmişinin tamamı), her sayfa için 2 deneme. */
async function btcGunluk() {
  let hepsi = [], bitis = null;
  for (let sayfa = 0; sayfa < 3; sayfa++) {
    let m = null;
    for (let d = 0; d < 2 && !m; d++) {
      try { m = await spotAl(`/api/v3/klines?symbol=BTCUSDT&interval=1d&limit=1000${bitis ? `&endTime=${bitis}` : ""}`); }
      catch (e) { if (d === 1) { if (hepsi.length) return hepsi; throw e; } await new Promise((r) => setTimeout(r, 1500)); }
    }
    if (!m?.length) break;
    hepsi = [...m, ...hepsi];
    bitis = m[0][0] - 1;
    if (m.length < 1000) break;
  }
  return hepsi;
}

const AYLAR = ["Ocak", "Şubat", "Mart", "Nisan", "Mayıs", "Haziran", "Temmuz", "Ağustos", "Eylül", "Ekim", "Kasım", "Aralık"];
/** {bas, bit, gun} → "22 Eylül 2026" ya da "3 – 5 Mart 2026 (3 gün)" ya da "28 Şubat – 2 Mart 2026 (3 gün)" */
function aralikTR({ bas, bit, gun }) {
  const a = new Date(bas * 864e5), b = new Date(bit * 864e5);
  const g = (d) => d.getUTCDate(), ay = (d) => AYLAR[d.getUTCMonth()], yil = (d) => d.getUTCFullYear();
  if (gun === 1) return `${g(a)} ${ay(a)} ${yil(a)}`;
  const sol = yil(a) !== yil(b) ? `${g(a)} ${ay(a)} ${yil(a)}` : ay(a) !== ay(b) ? `${g(a)} ${ay(a)}` : `${g(a)}`;
  return `${sol} – ${g(b)} ${ay(b)} ${yil(b)} (${gun} gün)`;
}
const tarihTR = (gun, uzun = false) => new Date(gun * 864e5).toLocaleDateString("tr-TR", uzun ? { day: "2-digit", month: "2-digit", year: "numeric", weekday: "short" } : { day: "numeric", month: "long", year: "numeric" });

/** 📅 Geçmiş veriler: Bu ay · Son 1 yıl · Tüm zamanlar (kapalı başlar, dokununca açılır) */
function korkuGecmisi(gecmis) {
  if (!gecmis?.length) return null;
  const ic = el("div", { class: "kg-ic" });
  let sekme = "ay";
  const sek = (k, ad) => el("button", { type: "button", "data-k": k, onclick: () => { sekme = k; ciz(); } }, ad);
  const sekmeler = el("div", { class: "bolumler kg-sekme" }, sek("ay", "Bu ay"), sek("yil", "Son 1 yıl"), sek("tum", "Tüm zamanlar"));
  function dagilim(sonGun, basGun = null) {
    const d = korkuDagilim(gecmis, sonGun, basGun);
    if (!d) return [el("p", { class: "soluk" }, "Veri yok.")];
    const enCok = Math.max(...d.bolgeler.map((b) => b.gun));
    return [el("small", { class: "soluk" }, `${tarihTR(d.bas)} – ${tarihTR(d.bit)} · ${d.toplam.toLocaleString("tr-TR")} gün`),
      ...[...d.bolgeler].map((b, i) => ({ b, i })).reverse().map(({ b, i }) => {
        const satir = [ibre((b.alt + b.ust) / 2, { mini: true, renk: b.renk }),
          el("div", { class: "kg-bolge-ic" },
            el("div", { class: "kg-bolge-ust" }, el("b", { style: `color:${b.renk}` }, b.ad, el("small", { class: "kg-puan" }, ` ${b.alt}–${b.ust}`)), el("span", {}, `${b.gun.toLocaleString("tr-TR")} gün · %${b.gun && b.oran < 0.01 ? (b.oran * 100).toFixed(1).replace(".", ",") : Math.round(b.oran * 100)}`)),
            el("div", { class: "kg-cubuk" }, el("i", { style: `width:${b.gun ? Math.max(1, b.oran * 100) : 0}%;background:${b.renk}` })))];
        const sinif = "kg-bolge" + (b.gun === enCok ? " en-cok" : "");
        if (!b.gun) return el("div", { class: sinif }, ...satir);
        // Dokununca: hangi tarihlerde? Ardışık günler tek aralık
        const liste = el("div", { class: "kg-donem" });
        const det = el("details", { class: sinif + " kg-acilir" }, el("summary", {}, ...satir), liste);
        det.addEventListener("toggle", () => { if (det.open && !liste.childNodes.length) donemCiz(liste, korkuDonemler(gecmis, i, sonGun, basGun), b.renk); });
        return det;
      }),
      el("div", { class: "kg-ozet" },
        el("div", {}, el("span", {}, "Ortalama"), el("b", {}, Math.round(d.ort)), el("small", {}, korkuEtiket(Math.round(d.ort)).ad)),
        el("div", {}, el("span", {}, "En düşük"), el("b", { class: "negatif" }, d.min[1]), el("small", {}, tarihTR(d.min[0]))),
        el("div", {}, el("span", {}, "En yüksek"), el("b", { class: "pozitif" }, d.max[1]), el("small", {}, tarihTR(d.max[0]))))];
  }
  function donemCiz(kutu, donem, renk, adet = 6) {
    const enUzun = donem.reduce((m, x) => (x.gun > m.gun ? x : m), donem[0]);
    kutu.replaceChildren(
      donem.length > 1 ? el("small", { class: "soluk" }, `${donem.length} ayrı dönem · en uzunu ${aralikTR(enUzun)}`) : null,
      ...donem.slice(0, adet).map((x) => el("div", { class: "kg-donem-satir" }, el("i", { style: `background:${renk}` }), el("span", {}, aralikTR(x)))),
      donem.length > adet ? el("button", { type: "button", class: "kucuk ikincil", onclick: () => donemCiz(kutu, donem, renk, adet + 20) }, `Daha eski dönemler (${donem.length - adet})`) : null);
  }
  function ciz() {
    sekmeler.querySelectorAll("button").forEach((b) => b.classList.toggle("secili", b.dataset.k === sekme));
    const son = Math.max(...gecmis.map((x) => x[0])), t = new Date(son * 864e5);
    const ayBasi = Math.floor(Date.UTC(t.getUTCFullYear(), t.getUTCMonth(), 1) / 864e5);   // içinde bulunulan ayın 1'i
    ic.replaceChildren(...(sekme === "ay" ? dagilim(null, ayBasi) : dagilim(sekme === "yil" ? 365 : null)));
  }
  ciz();
  return el("details", { class: "kg" }, el("summary", {}, "📅 Geçmiş veriler"), sekmeler, ic);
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
        korkuGecmisi(f.gecmis),
        el("details", { class: "ayrinti" }, el("summary", {}, "ℹ️ Bu nedir?"),
          el("p", { class: "not" }, "0 = aşırı korku, 100 = aşırı açgözlülük. Fiyat oynaklığı, hacim, sosyal medya ve Bitcoin hakimiyetinden hesaplanır (alternative.me, günde 1 kez). ",
            "Aşırı korku çoğu zaman dibe yakın, aşırı açgözlülük tepeye yakın dönemlerde görülür; ama tek başına al-sat sinyali değildir."))));
      // Geçmiş: endeks bu aralıktayken 30 gün sonra BTC
      btcGunluk().then((m) => {
        const t = m.map((x) => x[0]), c = m.map((x) => +x[4]);
        const [alt, ust] = ARALIK.find(([a, b]) => f.deger >= a && f.deger <= b);
        const r = korkuSonrasi(f.gecmis, t, c, alt, ust, 30);
        gecmisYer.textContent = r.n >= 10
          ? `📜 Geçmişte endeks ${alt}-${ust} arasındayken (${r.n.toLocaleString("tr-TR")} gün) Bitcoin 30 gün sonra ${oran(r.p)} oranında daha yüksekteydi (ortanca ${yz(r.medyan)}).`
          : "📜 Bu seviye için geçmişte yeterli gün yok.";
      }).catch(() => { gecmisYer.textContent = "📜 Geçmiş karşılaştırma şu an hesaplanamadı (Binance'ten Bitcoin fiyatı alınamadı). Sayfayı yenileyince tekrar denenir."; });
    }
    // 2) Bitcoin ve genel piyasa vadeli verileri (sayılar + sade yorum + kısa özet)
    const hl = v.hyperliquid?.BTC, ar = v.binance_arsiv?.coin?.BTC, gun = v.binance_arsiv?.gun;
    const vadeliYer = {};
    const notMetin = `Fonlama: ${once(v.guncelleme)}. Diğerleri: ${gun || "-"} günü (Binance arşivi 1 gün gecikmeli yayınlar). İnternet sağlayıcın vadeli borsalarını engellediği için bu veriler GitHub'da toplanır.`;
    if (hl || ar) {
      const yer = el("div", {});
      const ciz = (fiyatDeg) => yer.replaceChildren(vadeliKart("📊 Bitcoin vadeli verileri", {
        fonlama8s: hl?.fonlama8s, hacim: v.vadeli_hacim?.coin?.BTC, oi_usd: ar?.oi_usd, oi_degisim: ar?.oi_degisim, fiyat_degisim: fiyatDeg,
        ls_hesap: ar?.ls_hesap, ls_buyuk: ar?.ls_buyuk, alici_satici: ar?.alici_satici }, notMetin));
      ciz(null);
      vadeliYer.btc = yer;
      if (ar && gun) spotAl("/api/v3/klines?symbol=BTCUSDT&interval=1d&limit=10").then((m) => {   // arşiv günündeki BTC fiyat değişimi
        const i = m.findIndex((x) => new Date(x[0]).toISOString().slice(0, 10) === gun);
        if (i > 0) ciz(+m[i][4] / +m[i - 1][4] - 1);
      }).catch(() => {});
    }
    const g = genelVadeli(v);
    if (g) vadeliYer.genel = (vadeliKart(`🌐 Tüm piyasa vadeli verileri`, {
      fonlama8s: g.fonlama8s, hacim: v.vadeli_hacim?.genel, oi_usd: g.oi_ar, oi_degisim: g.oi_degisim, fiyat_degisim: null,
      ls_hesap: g.ls_hesap, ls_buyuk: g.ls_buyuk, alici_satici: g.alici_satici,
      ek: { fonlama: g.fonlama_pozitif != null ? `Coinlerin %${Math.round(g.fonlama_pozitif * 100)}'ünde long'lar ödüyor (${g.coin_hl} coin, Hyperliquid)` : null,
        buyuk: `${g.coin_ar} büyük coinin ${g.buyuk_long_coin} tanesinde büyük oyuncular long ağırlıklı` } },
      `En büyük ${g.coin_ar} vadeli coinin (Binance) ve ${g.coin_hl} coinin (Hyperliquid) verisi, büyüklüğe göre ağırlıklı ortalama. ` + notMetin));
    // Bitcoin ve tüm piyasa aynı yerde; üstteki seçimle biri gösterilir (alt alta tekrar etmesin)
    if (vadeliYer.btc && vadeliYer.genel) {
      const alan = el("div", {}, vadeliYer.btc);
      const sec = el("div", { class: "bolumler vadeli-sec" }, ...[["btc", "Bitcoin"], ["genel", "Tüm piyasa"]].map(([k, ad]) =>
        el("button", { type: "button", class: k === "btc" ? "secili" : "", onclick: (e) => {
          sec.querySelectorAll("button").forEach((b) => b.classList.toggle("secili", b === e.currentTarget)); alan.replaceChildren(vadeliYer[k]); } }, ad)));
      kutu.push(sec, alan);
    } else if (vadeliYer.btc || vadeliYer.genel) kutu.push(vadeliYer.btc || vadeliYer.genel);
    if (!kutu.length) kutu.push(el("div", { class: "kart" }, el("p", { class: "soluk" }, "Piyasa nabzı verisi henüz hazır değil.")));
    kok.replaceChildren(el("details", { class: "nabiz", open: true }, el("summary", {}, el("b", {}, "🫀 Piyasa nabzı"), k.eski ? el("small", { class: "soluk" }, " · son kayıt (internet yok)") : null), ...kutu));
  })();
}

/** Vadeli verileri kartı: her kutuda sayı + ne demek olduğu; altta "Kısaca" özeti ve açıklama. */
/** "%59 long · %41 short": long yeşil, short kırmızı; eşitse ikisi de normal yazı renginde. Altında oran çubuğu. */
function lsDeger(x) {
  const esit = x.long === x.short;
  return el("span", { class: "ls-deger" },
    el("span", { class: esit ? "" : "pozitif" }, `%${x.long} long`), el("span", { class: "soluk" }, " · "),
    el("span", { class: esit ? "" : "negatif" }, `%${x.short} short`),
    el("span", { class: "ls-cubuk" + (esit ? " esit" : ""), "aria-hidden": "true" },
      el("i", { class: "ls-l", style: `width:${x.long}%` }), el("i", { class: "ls-s", style: `width:${x.short}%` })));
}

function hacimYorum(h) {
  const x = h.d3;
  return x >= 0.25 ? "İlgi belirgin artıyor" : x >= 0.05 ? "İlgi artıyor" : x <= -0.25 ? "İlgi belirgin azalıyor" : x <= -0.05 ? "İlgi azalıyor" : "İlgi aynı seviyede";
}

export function vadeliKart(baslik, d, notMetin) {
  const ek = d.ek || {};
  const f = d.fonlama8s, h = lsYuzde(d.ls_hesap), b = lsYuzde(d.ls_buyuk), o = oiYorum(d.oi_degisim, d.fiyat_degisim);
  const fonYorum = f == null ? "" : f > 0.0003 ? "Long'lar çok kalabalık (aşırı iyimserlik)" : f > 0 ? "Long'lar short'lara ödüyor (normal iyimserlik)"
    : f < -0.0001 ? "Short'lar kalabalık: ani yükselişte short sıkışması olabilir" : "Short'lar long'lara ödüyor (karamsarlık)";
  const yon = (x, kim) => (x.long >= 55 ? `${kim} yükselişe oynuyor` : x.long <= 45 ? `${kim} düşüşe oynuyor` : `${kim} kararsız`);
  const ozet = vadeliOzet(d);
  if (d.hacim) ozet.splice(Math.min(2, ozet.length), 0, `Vadeli işlem hacmi son 3 günde ${yz(d.hacim.d3, 0)}, son 1 haftada ${yz(d.hacim.d7, 0)} değişti: ${hacimYorum(d.hacim).toLowerCase()}.`);
  return el("div", { class: "kart" },
    el("h3", { class: "kart-baslik" }, baslik),
    el("div", { class: "nabiz-izgara" },
      f != null ? oge("Fonlama oranı (8 saat)", yz(f, 4), [fonYorum, ek.fonlama].filter(Boolean).join(" · "), f >= 0 ? "pozitif" : "negatif") : null,
      d.hacim ? oge("Vadeli işlem hacmi", `1 günde ${yz(d.hacim.d1, 0)}`, `3 günde ${yz(d.hacim.d3, 0)} · 1 haftada ${yz(d.hacim.d7, 0)} · ${hacimYorum(d.hacim)}`,
        d.hacim.d3 >= 0 ? "pozitif" : "negatif", `Dünkü hacim: ${usd(d.hacim.dun)}`) : null,
      o ? oge("Vadeliye para girişi (1 gün)", yz(d.oi_degisim), o.metin, o.kod === "sabit" ? "" : d.oi_degisim > 0 ? "pozitif" : "negatif",
        d.oi_usd ? `Açık pozisyon toplamı: ${usd(d.oi_usd)}` : null) : null,
      h ? oge("Long/short hesap oranı", lsDeger(h), `Oran ${sayi(d.ls_hesap)} · ${yon(h, "Küçük yatırımcıların çoğu")}`) : null,
      b ? oge("Büyük oyuncular long/short", lsDeger(b), [`Oran ${sayi(d.ls_buyuk)} · ${yon(b, "Büyük oyuncular")}`, ek.buyuk].filter(Boolean).join(" · ")) : null,
      d.alici_satici != null ? oge("Alıcı/satıcı hacmi", sayi(d.alici_satici), d.alici_satici >= 1 ? "Piyasa alımları ağır basmış" : "Piyasa satışları ağır basmış",
        d.alici_satici >= 1 ? "pozitif" : "negatif") : null),
    ozet.length ? el("div", { class: "vadeli-ozet" }, el("b", {}, "🧭 Kısaca"), el("ul", {}, ...ozet.map((x) => el("li", {}, x)))) : null,
    el("details", { class: "ayrinti" }, el("summary", {}, "ℹ️ Bu sayılar ne demek?"),
      el("p", { class: "not" }, "Fonlama: vadelide fiyatı spota bağlı tutmak için taraflar birbirine 8 saatte bir küçük bir ücret öder. Artıdaysa long'lar öder, yani alıcılar daha istekli."),
      el("p", { class: "not" }, "Vadeli işlem hacmi: vadelide bir günde el değiştiren para. \"3 günde +%30\" demek, son 3 günün toplam hacmi ondan önceki 3 günden %30 fazla demektir. Hacim artıyorsa ilgi artıyor, fiyat hareketleri daha güvenilir; azalıyorsa piyasa durgunlaşıyor."),
      el("p", { class: "not" }, "Vadeliye para girişi: açık duran sözleşmelerin toplamındaki değişim. Tek başına yön söylemez; fiyatla birlikte okunur. Fiyat ve para girişi birlikte artıyorsa hareket güçlüdür; fiyat artıp para çıkıyorsa yükselişi short'ların kapanması itiyordur ve zayıftır."),
      el("p", { class: "not" }, "Long/short oranı: hesapların ya da pozisyonların ne kadarının yükselişe (long), ne kadarının düşüşe (short) oynadığı. Büyük oyuncular en büyük %20 hesaptır."),
      el("p", { class: "not" }, "Önemli: kalabalığın bir tarafa yığılması o yönün kazanacağı anlamına gelmez. Tersine, herkes aynı taraftaysa ters yönde küçük bir hareket zorunlu kapanmalarla büyüyebilir. Bu bilgiler yön tahmini değil, risk göstergesidir.")),
    acilir("ℹ️ Veriler nereden, ne zaman?", el("p", { class: "not" }, notMetin)));
}

function oge(ad, deger, aciklama, sinif = "", alt = null) {
  return el("div", { class: "nabiz-oge" }, el("span", {}, ad), el("b", { class: sinif }, deger), aciklama ? el("small", {}, aciklama) : null,
    alt ? el("small", { class: "soluk nabiz-alt" }, alt) : null);
}

/** Bir coinin vadeli verileri (Coin sayfası için) */
export async function coinVadeli(baz) {
  try {
    const k = await veriAl("vadeli.json");
    const v = k.veri;
    return { hl: v.hyperliquid?.[baz] || null, ar: v.binance_arsiv?.coin?.[baz] || null, hacim: v.vadeli_hacim?.coin?.[baz] || null, gun: v.binance_arsiv?.gun, guncelleme: v.guncelleme };
  } catch { return null; }
}
