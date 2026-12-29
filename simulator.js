/* 🧪 İşlem simülatörü (telefon): seçilen coinde, seçilen yöntemle geçmişi baştan oynar.
 * Kural yarışmayla (bilgisayar/vadeli/yarisma.py, DENEYLER.md §12-13) birebir aynı: sinyal mumun kapanışında, giriş sonraki
 * mumun açılışında, stop 1,5×ATR(14), hedef k×stop, 50 mumda sonuçlanmayan sayılmaz, maliyet %0,15/yön, üst üste binme yok.
 * Her işlem 100 $'lık kaldıraçsız pozisyon: kazanç $ = 100 × (yön × (çıkış/giriş − 1) − 2 × maliyet).
 * "Ayna" yöntemi büyük bir geçmiş kütüphanesi istediği için telefonda yoktur.
 */
import { el, acilir, spotAl } from "./tarama.js";
import { ema, atr } from "./strateji.js";
import { sinyaller, trend, AILE } from "./formasyon.js";
import { veriAl } from "./veri_dosya.js";

export const STOP_ATR = 1.5, UFUK = 50, MALIYET = 0.0015, POZISYON = 100;
export const YONTEMLER = {
  Y1: "Şu anki yöntem", Y2: "Teyitli formasyonlar", Y4: "Kaos (Hurst + entropi)", Y5: "Korku endeksi",
  Y6: "Hacim patlaması", Y7: "Eski kırılım stratejisi", Y0: "Her fırsatta gir (rastgele taban)",
};
const TF_MS = { "4h": 4 * 3600e3, "1d": 86400e3, "1w": 7 * 86400e3 };
const UST = { "4h": "1d", "1d": "1w" };
const MUM_GRAFIK = Object.keys(AILE).filter((k) => AILE[k] === "mum" || AILE[k] === "grafik");

// ------------------------------------------------------------------ ölçüler (bilgisayar/vadeli/meta.py ile aynı tanım)
/** Hurst üssü, varyans ölçekleme: τ = 1…10, son 100 mum, ortalama çıkarılmaz. */
export function hurst(c, pencere = 100) {
  const n = c.length, lp = c.map(Math.log), out = new Array(n).fill(NaN);
  const lt = [...Array(10)].map((_, i) => Math.log(i + 1)), lm = lt.reduce((a, b) => a + b) / 10;
  const xm = lt.map((x) => x - lm), sxx = xm.reduce((a, b) => a + b * b, 0);
  const kare = [...Array(10)].map((_, k) => lp.map((v, t) => (t > k ? (v - lp[t - k - 1]) ** 2 : NaN)));
  for (let t = 0; t < n; t++) {
    const Y = [];
    for (let k = 0; k < 10; k++) {
      if (t - pencere + 1 < k + 1) { Y.length = 0; break; }
      let s = 0;
      for (let j = t - pencere + 1; j <= t; j++) s += kare[k][j];
      Y.push(Math.log(Math.sqrt(s / pencere)));
    }
    if (Y.length === 10 && Y.every(Number.isFinite)) {
      const ym = Y.reduce((a, b) => a + b) / 10;
      out[t] = xm.reduce((a, x, k) => a + x * (Y[k] - ym), 0) / sxx;
    }
  }
  return out;
}

/** Permütasyon entropisi (Bandt-Pompe, sıra 3), 0-1; son 100 mumdaki 98 desen. */
export function permEntropi(c, pencere = 100) {
  const n = c.length, out = new Array(n).fill(NaN), desen = new Array(n).fill(-1);
  for (let i = 2; i < n; i++) {
    const w = [c[i - 2], c[i - 1], c[i]];
    const sira = [0, 1, 2].sort((a, b) => w[a] - w[b] || a - b);   // kararlı argsort
    desen[i] = sira[0] + sira[1] * 3 + sira[2] * 9;
  }
  // bilgisayar sürümüyle birebir: pencere − 2 = 98 satırlık kayan pencere (ilk iki satırda desen yok), olasılıklar geçerli desen sayısına bölünür
  const say = new Map(), m = pencere - 2;
  for (let i = 0; i < n; i++) {
    if (desen[i] >= 0) say.set(desen[i], (say.get(desen[i]) || 0) + 1);
    const eski = i - m;
    if (eski >= 0 && desen[eski] >= 0) say.set(desen[eski], say.get(desen[eski]) - 1);
    if (i >= m - 1) {
      let top = 0, h = 0;
      for (const v of say.values()) top += v;
      for (const v of say.values()) if (v > 0) { const p = v / top; h -= p * Math.log(p); }
      out[i] = h / Math.log(6);
    }
  }
  return out;
}

/** Büyük zaman diliminin yalnız TAMAMLANMIŞ mumundaki değeri küçük mumun kapanışına hizalar. */
function hizala(kT, kMs, bT, bMs, deger) {
  const out = new Array(kT.length).fill(0);
  let j = -1;
  for (let i = 0; i < kT.length; i++) {
    const kapanis = kT[i] + kMs;
    while (j + 1 < bT.length && bT[j + 1] + bMs <= kapanis) j++;
    out[i] = j >= 0 ? deger[j] : 0;
  }
  return out;
}

// ------------------------------------------------------------------ işlem yürütme
/** Satır i'de sinyal: giriş i+1 açılışı. Döner {durum 1/0/-1, cikis, son (mum sayısı), giris, stop, hedef}. */
export function yuru(m, i, yon, k, a) {
  const { o, h, l } = m, n = o.length;
  if (i + 1 >= n || !Number.isFinite(a[i])) return null;
  const giris = o[i + 1], mesafe = STOP_ATR * a[i], stop = giris - yon * mesafe, hedef = giris + yon * k * mesafe;
  for (let j = 1; j <= UFUK && i + j < n; j++) {
    const x = i + j, ac = o[x];
    const bos = j > 1 && (yon === 1 ? ac <= stop : ac >= stop);
    const sv = yon === 1 ? l[x] <= stop : h[x] >= stop;
    const hv = yon === 1 ? h[x] >= hedef : l[x] <= hedef;
    if (sv || bos) return { durum: 0, cikis: bos ? ac : stop, son: j, giris, stop, hedef, i };
    if (hv) return { durum: 1, cikis: hedef, son: j, giris, stop, hedef, i };
  }
  // 50 mumda ne hedef ne stop: 50. mumun kapanışından çıkılır ve sayılır (DENEYLER §15); süresi daha dolmamışsa sürüyor.
  if (i + UFUK < n && m.c) return { durum: -1, cikis: m.c[i + UFUK], son: UFUK + 1, giris, stop, hedef, i, doldu: true };
  return { durum: -1, cikis: null, son: UFUK + 1, giris, stop, hedef, i };
}

/** Sinyal dizisinden üst üste binmeden işlemler (son ve sonuçlanmamış olanlar dahil). */
export function islemler(m, sinyal, yon, k) {
  const a = atr(m.h, m.l, m.c, 14), out = [];
  let bos = -1;
  for (let i = 0; i < sinyal.length; i++) {
    if (!sinyal[i] || i < bos) continue;
    const x = yuru(m, i, yon, k, a);
    if (!x) continue;
    bos = i + x.son;
    const getiri = x.cikis != null ? yon * (x.cikis / x.giris - 1) - 2 * MALIYET : null;
    out.push({ ...x, t: m.t[i + 1], dolar: getiri == null ? null : POZISYON * getiri, R: x.cikis != null ? (yon * (x.cikis - x.giris) - 2 * MALIYET * x.giris) / (STOP_ATR * a[i]) : null });
  }
  return out;
}

/** Yöntemin long/short sinyal dizileri. ek = {ust (bir üst zaman dilimi mumları), btc, korku, ozet}. */
export function yontemSinyali(kod, m, tf, yon, ek) {
  const n = m.c.length, { c, v } = m;
  const evren = c.map((_, i) => {   // yarışmadaki gibi: ≥ 200 mum geçmiş ve son 30 günün ort. günlük hacmi ≥ 1 milyon $
    const g = tf === "4h" ? 6 : 1;
    if (i < 199 || i < 30 * g - 1) return false;
    let s = 0;
    for (let j = i - 30 * g + 1; j <= i; j++) s += v[j];
    return s / 30 >= 1e6;
  });
  const L = yon === 1;
  let sinyal;
  const trendTeyit = () => {
    const tr = trend(c), tu = ek.ust ? hizala(m.t, TF_MS[tf], ek.ust.t, TF_MS[UST[tf]], trend(ek.ust.c)) : new Array(n).fill(0);
    return c.map((_, i) => (L ? tr[i] === 1 && tu[i] === 1 : tr[i] === -1 && tu[i] === -1));
  };
  if (kod === "Y0") sinyal = new Array(n).fill(true);
  else if (kod === "Y1" || kod === "Y2") {
    const S = sinyaller(m), teyit = trendTeyit(), yi = L ? 0 : 1;
    if (kod === "Y2") sinyal = c.map((_, i) => teyit[i] && MUM_GRAFIK.some((ad) => S[ad]?.[yi]?.[i]));
    else {
      const kabul = ek.ozet?.kabul_y1?.[tf]?.[L ? "long" : "short"] || [];
      sinyal = c.map((_, i) => kabul.some((ad) => {
        const temel = ad.replace(/\+2tf$/, ""), s = S[temel]?.[yi]?.[i];
        return ad.endsWith("+2tf") ? s && teyit[i] : s;
      }));
    }
  } else if (kod === "Y4") {
    const H = hurst(c), PE = permEntropi(c), e = ek.ozet?.esik?.[tf] || { H: 0.5, PE: 0.965 };
    sinyal = c.map((_, i) => i >= 20 && H[i] >= e.H && PE[i] < e.PE && (L ? c[i] > c[i - 20] : c[i] < c[i - 20]));
  } else if (kod === "Y5") {
    const g = new Map((ek.korku || []).map(([gun, deger]) => [gun, deger]));
    sinyal = m.t.map((t) => { const d = g.get(Math.floor(t / 86400e3)); return d != null && (L ? d <= 20 : d >= 80); });
  } else if (kod === "Y6") {
    sinyal = c.map((_, i) => {
      if (i < 20) return false;
      let s = 0;
      for (let j = i - 20; j < i; j++) s += v[j];
      return v[i] >= 3 * (s / 20) && (L ? c[i] > m.o[i] : c[i] < m.o[i]);
    });
  } else if (kod === "Y7") {
    const e200 = ema(c, 200);
    const btcYon = ek.btc ? (() => { const be = ema(ek.btc.c, 200), harita = new Map(ek.btc.t.map((t, j) => [t, Math.sign(ek.btc.c[j] - be[j])])); return m.t.map((t) => harita.get(t) ?? NaN); })() : new Array(n).fill(NaN);
    const du = c.map((_, i) => (i < 20 ? NaN : Math.max(...m.h.slice(i - 20, i))));
    const da = c.map((_, i) => (i < 20 ? NaN : Math.min(...m.l.slice(i - 20, i))));
    sinyal = c.map((_, i) => i > 20 && (L
      ? c[i] > du[i] && !(c[i - 1] > du[i - 1]) && c[i] > e200[i] && btcYon[i] === 1
      : c[i] < da[i] && !(c[i - 1] < da[i - 1]) && c[i] < e200[i] && btcYon[i] === -1));
  }
  return sinyal.map((s, i) => !!s && evren[i]);
}

// ------------------------------------------------------------------ veri
async function mumlar(sembol, tf) {
  const ham = await spotAl(`/api/v3/klines?symbol=${encodeURIComponent(sembol)}&interval=${tf}&limit=1000`);
  const simdi = Date.now(), k = ham.filter((x) => x[6] < simdi);
  return { t: k.map((x) => x[0]), o: k.map((x) => +x[1]), h: k.map((x) => +x[2]), l: k.map((x) => +x[3]), c: k.map((x) => +x[4]), v: k.map((x) => +x[7]) };
}

let OZET = null, COIN = null;
export async function ozetAl() {
  if (OZET) return OZET;
  // Önce GitHub otomatiğinin her gün güncellediği dosya, olmazsa uygulamayla gelen kopya
  try { const r = await veriAl("yarisma_ozet.json", { dal: "simulator", tazeDk: 30 }); if (r?.veri?.hucreler) return (OZET = r.veri); } catch { /* yerel kopya */ }
  const r = await fetch(new URL("yarisma_ozet.json", import.meta.url), { cache: "no-cache" });
  return (OZET = await r.json());
}
export async function coinSonuclari() {
  if (COIN) return COIN;
  try { const r = await veriAl("simulator_coin.json", { dal: "simulator", tazeDk: 30 }); if (r?.veri?.c) return (COIN = r.veri); } catch { /* yerel kopya */ }
  const r = await fetch(new URL("simulator_coin.json", import.meta.url), { cache: "no-cache" });
  return (COIN = await r.json());
}

export async function simuleEt(sembol, { kod, tf, yon, k }) {
  const gerek = [mumlar(sembol, tf), ozetAl()];
  if (kod === "Y1" || kod === "Y2") gerek.push(mumlar(sembol, UST[tf])); else gerek.push(null);
  if (kod === "Y7") gerek.push(mumlar("BTCUSDT", tf)); else gerek.push(null);
  if (kod === "Y5") gerek.push(veriAl("vadeli.json").then((x) => x.veri.korku.gecmis)); else gerek.push(null);
  const [m, ozet, ust, btc, korku] = await Promise.all(gerek);
  const sinyal = yontemSinyali(kod, m, tf, yon, { ust, btc, korku, ozet });
  return { m, liste: islemler(m, sinyal, yon, k) };
}

// ------------------------------------------------------------------ ekran
const fiyatY = (x) => (x >= 10 ? x.toLocaleString("tr-TR", { maximumFractionDigits: 2 }) : x >= 1 ? x.toLocaleString("tr-TR", { maximumFractionDigits: 4 }) : x.toPrecision(4).replace(".", ","));
const dolarY = (x) => `${x > 0 ? "+" : x < 0 ? "−" : ""}${Math.abs(x).toLocaleString("tr-TR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })} $`;
const tarihY = (t, tf) => new Date(t).toLocaleString("tr-TR", tf === "4h" ? { day: "numeric", month: "short", year: "2-digit", hour: "2-digit", minute: "2-digit" } : { day: "numeric", month: "short", year: "numeric" });

/** Birikim çizgisi (100 $'lık işlemlerin toplamı). */
function birikim(liste) {
  const d = liste.filter((x) => x.dolar != null);
  if (d.length < 2) return null;
  let s = 0;
  const y = [0, ...d.map((x) => (s += x.dolar))], mn = Math.min(...y), mx = Math.max(...y), W = 300, Hh = 70;
  const px = (i) => (i / (y.length - 1)) * W, py = (v) => Hh - 4 - ((v - mn) / (mx - mn || 1)) * (Hh - 8);
  const ns = "http://www.w3.org/2000/svg", svg = document.createElementNS(ns, "svg");
  svg.setAttribute("viewBox", `0 0 ${W} ${Hh}`); svg.setAttribute("class", "sim-cizgi"); svg.setAttribute("preserveAspectRatio", "none");
  const sifir = document.createElementNS(ns, "line");
  Object.entries({ x1: 0, x2: W, y1: py(0), y2: py(0), class: "sim-sifir" }).forEach(([k, v]) => sifir.setAttribute(k, v));
  const yol = document.createElementNS(ns, "polyline");
  yol.setAttribute("points", y.map((v, i) => `${px(i).toFixed(1)},${py(v).toFixed(1)}`).join(" "));
  yol.setAttribute("class", s >= 0 ? "sim-yol pozitif" : "sim-yol negatif");
  svg.append(sifir, yol);
  return svg;
}

/** Coin sayfasındaki simülatör kartı. */
export function simulatorKart(sembol, { acik = false } = {}) {
  const ayar = (() => { try { return { kod: "Y1", tf: "1d", yon: 1, k: 1, ...JSON.parse(localStorage.getItem("simulator:ayar") || "{}") }; } catch { return { kod: "Y1", tf: "1d", yon: 1, k: 1 }; } })();
  const yaz = () => { try { localStorage.setItem("simulator:ayar", JSON.stringify(ayar)); } catch { /* yok */ } };
  const sonuc = el("div", { class: "sim-sonuc" });
  const seg = (ad, secenek) => el("div", { class: "bolumler sim-seg" }, ...secenek.map(([deger, yazi]) =>
    el("button", { type: "button", class: ayar[ad] === deger ? "secili" : "", onclick: (e) => {
      ayar[ad] = deger; yaz();
      e.currentTarget.parentElement.querySelectorAll("button").forEach((b) => b.classList.remove("secili"));
      e.currentTarget.classList.add("secili");
    } }, yazi)));
  const yontem = el("select", { class: "input", "aria-label": "Yöntem", onchange: (e) => { ayar.kod = e.target.value; yaz(); } },
    ...Object.entries(YONTEMLER).map(([k, ad]) => el("option", { value: k, ...(k === ayar.kod ? { selected: "" } : {}) }, ad)));
  const dugme = el("button", { type: "button", class: "tara-sekme sim-dugme", onclick: calistir }, "▶ Simüle et");
  const kart = el("details", { class: "kart simulator", ...(acik ? { open: "" } : {}) },
    el("summary", {}, "🧪 İşlem simülatörü"),
    el("p", { class: "soluk sim-aciklama" }, `${sembol.replace(/USDT$/, "")} geçmişinde seçtiğin yöntemle her işleme 100 $ girilseydi ne olurdu?`),
    el("label", { class: "sim-etiket" }, "Yöntem", yontem),
    seg("yon", [[1, "▲ Long (yükseliş)"], [-1, "▼ Short (düşüş)"]]),
    seg("tf", [["1d", "Günlük"], ["4h", "4 saatlik"]]),
    seg("k", [[1, "Hedef 1:1"], [2, "Hedef 1:2"], [3, "Hedef 1:3"], [4, "Hedef 1:4"]]),
    dugme, sonuc,
    acilir("ℹ️ Nasıl hesaplanıyor?",
      el("p", {}, "Son 1000 mumda yöntemin sinyal verdiği her yerde, bir sonraki mumun açılışında 100 $'lık işleme girilir (kaldıraçsız). Stop: ortalama oynaklığın (ATR) 1,5 katı. Hedef: stop mesafesinin 1, 2, 3 ya da 4 katı (1:1 … 1:4)."),
      el("p", {}, "Önceki işlem kapanmadan yenisi açılmaz. 50 mumda ne hedef ne stop gelirse 50. mumun kapanışından çıkılır (\"⌛ Süre doldu\") ve toplama girer; süresi henüz dolmayan son işlem \"⏳ Sürüyor\" yazar ve toplama girmez. Komisyon ve kayma (%0,15 + %0,15) düşülmüştür."),
      el("p", {}, "Hacmi günde 1 milyon $'ın altındaki dönemlerde işlem açılmaz. \"Ayna\" yöntemi büyük bir geçmiş kütüphanesi istediği için telefonda yoktur.")));
  if (acik) setTimeout(calistir, 0);

  async function calistir() {
    if (dugme.disabled) return;
    dugme.disabled = true; dugme.textContent = "⏳ Hesaplanıyor…";
    sonuc.replaceChildren(el("p", { class: "soluk" }, "Geçmiş mumlar alınıyor…"));
    try {
      const { liste } = await simuleEt(sembol, ayar);
      const [ozet, coin] = await Promise.all([ozetAl().catch(() => null), coinSonuclari().catch(() => null)]);
      ciz(liste, ozet, coin);
    } catch (e) {
      sonuc.replaceChildren(el("p", { class: "negatif" }, "Geçmiş fiyatlar alınamadı (Binance'e ulaşılamadı). Biraz sonra tekrar dene."));
    } finally { dugme.disabled = false; dugme.textContent = "▶ Simüle et"; }
  }

  function ciz(liste, ozet, coin) {
    const son20 = liste.slice(-20);
    const biten = son20.filter((x) => x.dolar != null), kaz = biten.filter((x) => x.durum === 1).length;
    const dol = biten.filter((x) => x.durum === -1).length;
    const top = biten.reduce((s, x) => s + x.dolar, 0);
    const tumBiten = liste.filter((x) => x.dolar != null), tumTop = tumBiten.reduce((s, x) => s + x.dolar, 0);
    if (!liste.length) {
      sonuc.replaceChildren(el("p", { class: "soluk" }, "Bu yöntem bu coinde son 1000 mumda hiç sinyal vermedi (ya da hacim düşüktü)."));
      return;
    }
    const satir = (x) => {
      const sonucY = x.durum === 1 ? "✅ Hedef" : x.durum === 0 ? "❌ Stop" : x.doldu ? "⌛ Süre doldu" : "⏳ Sürüyor";
      return el("div", { class: "sim-islem " + (x.durum === 1 ? "kazandi" : x.durum === 0 ? "kaybetti" : "acik") },
        el("div", { class: "sim-ust" }, el("span", {}, tarihY(x.t, ayar.tf)), el("b", {}, sonucY),
          el("b", { class: x.dolar > 0 ? "pozitif" : x.dolar < 0 ? "negatif" : "soluk" }, x.dolar == null ? "–" : dolarY(x.dolar))),
        el("div", { class: "sim-alt" },
          el("span", {}, "Giriş ", el("b", {}, fiyatY(x.giris))),
          el("span", { class: "negatif" }, "Stop ", el("b", {}, fiyatY(x.stop))),
          el("span", { class: "pozitif" }, "Hedef ", el("b", {}, fiyatY(x.hedef)))));
    };
    const anahtar = `${ayar.tf}|${ayar.kod}|${ayar.yon === 1 ? "long" : "short"}`;
    const c = coin?.c?.[anahtar]?.[sembol];
    const kal = ozet?.kalicilik?.[anahtar];
    sonuc.replaceChildren(
      el("div", { class: "sim-ozet " + (top > 0 ? "pozitif-zemin" : top < 0 ? "negatif-zemin" : "") },
        el("div", {}, el("span", {}, `Son ${son20.length} işlem`), el("b", {}, `${kaz} ✅ · ${biten.length - kaz - dol} ❌${dol ? ` · ${dol} ⌛` : ""}`)),
        el("div", {}, el("span", {}, "Toplam (100 $/işlem)"), el("b", { class: top > 0 ? "pozitif" : top < 0 ? "negatif" : "" }, dolarY(top))),
        el("div", {}, el("span", {}, "Hedefe ulaşma"), el("b", {}, biten.length ? `%${Math.round((kaz / biten.length) * 100)}` : "–"))),
      birikim(son20),
      liste.length > 20 ? el("small", { class: "soluk" }, `Son 1000 mumdaki tüm ${liste.length} işlem: toplam ${dolarY(tumTop)}`) : null,
      el("div", { class: "sim-liste" }, ...[...son20].reverse().map(satir)),
      c ? el("p", { class: "sim-not" }, `📋 Büyük testte (2025'ten bu yana, hedef 1:1) bu coin bu yöntemle: ${c[0]} işlem, ${c[1]} kazanç, toplam ${dolarY(c[3])}.`) : null,
      kal ? el("p", { class: "sim-uyari" }, kal.kalici
        ? `✅ Bu yöntemde geçmişte kazanan coinler sonraki dönemde de daha iyi sonuç verdi; ama bu 30 denemenin yalnız 3'ünde çıktı, şans olabilir.`
        : `⚠️ Dikkat: bu yöntemde 2019–2024'te kazandıran ${kal.kazanan_coin} coin, 2025'ten sonra diğerlerinden daha iyi sonuç vermedi (100 ₺ riske işlem başına ${dolarR(kal.kazanan_test_r)}, diğerleri ${dolarR(kal.diger_test_r)}). Bir coinin geçmişte kazandırmış olması tek başına yeterli değil.`) : null);
  }
  return kart;
}
const dolarR = (r) => `${r > 0 ? "+" : r < 0 ? "−" : ""}${Math.abs(Math.round(r * 100))} ₺`;
