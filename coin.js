/* 🪙 Coin sayfası (telefon): tek bir coin için kısa / orta / uzun vadede yükselme olasılığı, stop ve 1:1-1:4 hedefleri,
 * yatırım tutarına göre kazanç / kayıp ve "şu an alınır mı?" önerisi.
 *
 * Olasılıklar UYDURULMAZ: coinin KENDİ geçmiş mumlarında, bugünküyle aynı eğilimde (fiyat EMA50'nin üstünde / altında)
 * olunan her günden (4 saatlikte her mumdan) başlayarak ne olduğunu sayar:
 *   yükselme  = ufuk sonunda fiyat (maliyet düşülünce) girişten yüksek mi,
 *   hedef     = hedef fiyat stoptan ÖNCE geldi mi (aynı mumda ikisi de varsa kayıp sayılır, temkinli),
 *   beklenen  = kazanç / kayıp / süre dolunca kapanış ortalaması, alım-satım maliyeti düşülmüş.
 * Geçmiş geleceğin garantisi değildir; emir göndermez; yatırım tavsiyesi değildir.
 */
import { el, spotAl, acilir } from "./tarama.js";
import { ekKur } from "./coin_ek.js";
import { planKart } from "./islem_plani.js";
import { simulatorKart } from "./simulator.js";
import { dipKart } from "./dip.js";
import { ema, atr } from "./strateji.js";
import { coinIkon } from "./coin_ikon.js";

const MALIYET = 0.003;      // al + sat: komisyon + kayma (yön başına %0,15)
const ESIK = 0.51;          // öneri için en az kazanma olasılığı
const AZ_VERI = 40;         // bundan az geçmiş durum varsa "az veri" uyarısı
const AYAR = "coin:ayar";

export const VADELER = {
  kisa: { ad: "Kısa vade", alt: "1-5 gün", tf: "4h", yukUfuk: 6, yukAd: "1 gün sonra", islemUfuk: 30, stopAtr: 2 },
  orta: { ad: "Orta vade", alt: "1-4 hafta", tf: "1d", yukUfuk: 7, yukAd: "1 hafta sonra", islemUfuk: 28, stopAtr: 2 },
  uzun: { ad: "Uzun vade", alt: "1-4 ay", tf: "1d", yukUfuk: 30, yukAd: "1 ay sonra", islemUfuk: 120, stopAtr: 3 },
};

// ------------------------------------------------------------------ hesap (saf; test edilebilir)
/** m = {h, l, c} dizileri (kapanmış mumlar). Döner: bugünkü eğilim, yükselme olasılığı, stop ve 1:1-1:4 hedefleri. */
export function coinHesap(m, v) {
  const { h, l, c } = m, N = c.length;
  const e50 = ema(c, 50), a14 = atr(h, l, c, 14);
  const son = N - 1;
  if (N < 120 || !isFinite(e50[son]) || !isFinite(a14[son])) return null;
  const durum = c[son] > e50[son] ? 1 : -1;
  const bas = 60;
  // 1) Yükselme olasılığı
  let yA = 0, yN = 0, hA = 0, hN = 0, dA = 0, hD = 0;
  const getiri = [];
  for (let i = bas; i + v.yukUfuk < N; i++) {
    if (!isFinite(e50[i])) continue;
    const g = c[i + v.yukUfuk] / c[i] - 1 - MALIYET, ayni = (c[i] > e50[i] ? 1 : -1) === durum;
    hN++; if (g > 0) hA++; if (c[i + v.yukUfuk] < c[i] * (1 - MALIYET)) hD++;
    if (ayni) { yN++; if (g > 0) yA++; if (c[i + v.yukUfuk] < c[i] * (1 - MALIYET)) dA++; getiri.push(g); }
  }
  getiri.sort((x, y) => x - y);
  const yukselme = { p: yN ? yA / yN : null, pDusme: yN ? dA / yN : null, pDusmeHepsi: hN ? hD / hN : null, n: yN, pHepsi: hN ? hA / hN : null, medyan: getiri.length ? getiri[getiri.length >> 1] : null };
  // 2) Stop + hedefler (her k için: hedef stoptan önce mi geldi)
  const sonuc = [1, 2, 3, 4].map((k) => ({ k, kaz: 0, n: 0, topR: 0 }));
  for (let i = bas; i + 1 < N; i++) {
    if (!isFinite(e50[i]) || !isFinite(a14[i]) || (c[i] > e50[i] ? 1 : -1) !== durum) continue;
    const H = Math.min(v.islemUfuk, son - i);
    if (H < v.islemUfuk) break;                      // ufku tamamlanmamış son günler sayılmaz
    const g = c[i], sd = v.stopAtr * a14[i], maliyetR = MALIYET * g / sd;
    for (const s of sonuc) {
      const hedef = g + s.k * sd, stop = g - sd;
      let R = null;
      for (let j = i + 1; j <= i + H; j++) {
        if (l[j] <= stop) { R = -1; break; }          // aynı mumda ikisi de olduysa önce stop varsayılır
        if (h[j] >= hedef) { R = s.k; s.kaz++; break; }
      }
      if (R == null) R = (c[i + H] - g) / sd;          // süre doldu: o günkü kapanıştan çıkılır
      s.n++; s.topR += R - maliyetR;
    }
  }
  const giris = c[son], sd = v.stopAtr * a14[son];
  const stopFiyat = giris - sd;
  const hedefler = sonuc.map((s) => ({
    k: s.k, fiyat: giris + s.k * sd, yuzde: s.k * sd / giris, p: s.n ? s.kaz / s.n : null, n: s.n,
    evR: s.n ? s.topR / s.n : null, evYuzde: s.n ? (s.topR / s.n) * sd / giris : null,
  }));
  const aday = hedefler.filter((x) => x.p != null && x.p >= ESIK && x.evR > 0 && x.n >= AZ_VERI);
  const oneri = aday.length ? aday.reduce((a, b) => (b.evR > a.evR ? b : a)) : null;
  return { durum, giris, stop: stopFiyat, stopYuzde: sd / giris, yukselme, hedefler, oneri };
}

// ------------------------------------------------------------------ veri
async function mumAl(sembol, tf) {
  const ham = await spotAl(`/api/v3/klines?symbol=${encodeURIComponent(sembol)}&interval=${tf}&limit=1000`);
  const simdi = Date.now(), k = ham.filter((x) => x[6] < simdi);
  return { t: k.map((x) => x[0]), h: k.map((x) => +x[2]), l: k.map((x) => +x[3]), c: k.map((x) => +x[4]), v: k.map((x) => +x[7]) };
}
let LISTE = null;
async function coinListesi() {
  if (LISTE) return LISTE;
  try {
    const o = JSON.parse(localStorage.getItem("tarama:v3") || "null");
    if (o?.satirlar?.length && Date.now() - o.zaman < 6 * 3600e3) return (LISTE = [...o.satirlar].sort((a, b) => b.hacim24 - a.hacim24));
  } catch { /* yok */ }
  const t = await spotAl("/api/v3/ticker/24hr");
  LISTE = t.filter((x) => x.symbol.endsWith("USDT") && +x.quoteVolume > 0)
    .map((x) => ({ sembol: x.symbol, baz: x.symbol.slice(0, -4), fiyat: +x.lastPrice, d24: +x.priceChangePercent / 100, hacim24: +x.quoteVolume }))
    .sort((a, b) => b.hacim24 - a.hacim24);
  return LISTE;
}
export function sembolDuzelt(x) {
  let s = String(x || "").toUpperCase().replace(/[^A-Z0-9]/g, "");
  if (!s) return "";
  if (!s.endsWith("USDT")) s += "USDT";
  return s.slice(0, 20);
}

// ------------------------------------------------------------------ biçim
const fiyatM = (x) => (x == null || !isFinite(x) ? "-" : x >= 1000 ? x.toLocaleString("tr-TR", { maximumFractionDigits: 2 })
  : x >= 1 ? String(+x.toPrecision(5)) : String(+x.toPrecision(4)));
const yz = (x, n = 1) => (x == null || !isFinite(x) ? "-" : (x > 0 ? "+" : "") + (x * 100).toFixed(n).replace(".", ",") + "%");
const oran = (x) => (x == null || !isFinite(x) ? "-" : "%" + Math.round(x * 100));
const para = (x) => (x == null || !isFinite(x) ? "-" : (x > 0 ? "+" : x < 0 ? "−" : "") + Math.abs(x).toLocaleString("tr-TR", { maximumFractionDigits: Math.abs(x) >= 100 ? 0 : 2 }) + " $");

/** Son kapanışlardan küçük çizgi grafik (SVG). */
export function minikGrafik(kapanis, gen = 120, yuk = 36) {
  const x = kapanis.filter(isFinite);
  const NS = "http://www.w3.org/2000/svg", svg = document.createElementNS(NS, "svg");
  svg.setAttribute("viewBox", `0 0 ${gen} ${yuk}`); svg.setAttribute("class", "minik"); svg.setAttribute("aria-hidden", "true");
  if (x.length < 2) return svg;
  const en = Math.min(...x), eb = Math.max(...x), ara = eb - en || 1;
  const nokta = x.map((v, i) => `${(i / (x.length - 1) * gen).toFixed(1)},${(yuk - 2 - (v - en) / ara * (yuk - 4)).toFixed(1)}`).join(" ");
  const p = document.createElementNS(NS, "polyline");
  p.setAttribute("points", nokta); p.setAttribute("class", x[x.length - 1] >= x[0] ? "artis" : "dusus");
  svg.appendChild(p);
  return svg;
}

// ------------------------------------------------------------------ arayüz
function ayarOku() {
  try { const a = JSON.parse(localStorage.getItem(AYAR) || "{}"); return { tutar: a.tutar > 0 ? a.tutar : 100, son: Array.isArray(a.son) ? a.son.slice(0, 6) : [] }; }
  catch { return { tutar: 100, son: [] }; }
}
function ayarYaz(a) { try { localStorage.setItem(AYAR, JSON.stringify(a)); } catch { /* dolu */ } }

export function ekranKur(kok) {
  const a = ayarOku();
  const d = { sembol: null, sonuc: null, yukleniyor: false };
  const giris = el("input", { type: "search", list: "coinListe", placeholder: "Coin adı (ör. BTC)", maxlength: "20",
    "aria-label": "Coin ara", autocapitalize: "characters", enterkeyhint: "search",
    onkeydown: (e) => { if (e.key === "Enter") { e.preventDefault(); git(giris.value); } } });
  const liste = el("datalist", { id: "coinListe" });
  const cipler = el("div", { class: "cipler" });
  const icerik = el("div", { class: "coin-icerik" });
  kok.replaceChildren(
    el("div", { class: "kart arama-kart" },
      el("h3", { class: "kart-baslik" }, "🔍 Coin ara"),
      el("div", { class: "arama-satir" }, giris, liste, el("button", { class: "tara-dugme", onclick: () => git(giris.value) }, "🔍 Tara")),
      cipler),
    icerik);
  cipCiz();
  coinListesi().then((l) => { liste.replaceChildren(...l.slice(0, 400).map((x) => el("option", { value: x.baz }))); cipCiz(); }).catch(() => {});

  function cipCiz() {
    const populer = (LISTE || []).slice(0, 8).map((x) => x.baz);
    const hepsi = [...new Set([...a.son.map((s) => s.replace(/USDT$/, "")), ...(populer.length ? populer : ["BTC", "ETH", "SOL", "BNB", "XRP", "DOGE"])])].slice(0, 10);
    cipler.replaceChildren(...hepsi.map((b) => el("button", { class: "cip" + (d.sembol === b + "USDT" ? " secili" : ""), onclick: () => git(b) }, b)));
  }
  function git(x) {
    const s = sembolDuzelt(x);
    if (!s) { giris.focus(); return; }
    giris.value = s.replace(/USDT$/, "");
    const hedef = `#/coin?sembol=${s}`;
    if (location.hash === hedef) analiz(s, true); else location.hash = hedef;   // hashchange → analiz + grafik
  }
  function hashOku() {
    if (!location.hash.startsWith("#/coin")) return;
    const s = sembolDuzelt(new URLSearchParams(location.hash.split("?")[1] || "").get("sembol") || "");
    if (s && s !== d.sembol) { giris.value = s.replace(/USDT$/, ""); analiz(s); }
    else if (s && /[?&]sim=1/.test(location.hash)) {   // aynı coin, simülatör istendi: kartı aç ve göster
      const k = icerik.querySelector("details.simulator");
      if (k && !k.open) { k.open = true; k.querySelector(".sim-dugme")?.click(); }
      k?.scrollIntoView({ behavior: "smooth", block: "start" });
    }
    else if (!s && !d.sembol) bosCiz();
  }
  window.addEventListener("hashchange", hashOku);
  hashOku();

  function bosCiz() {
    icerik.replaceChildren(el("div", { class: "kart bos-kart" },
      el("div", { class: "yakinda-ikon" }, "🪙"),
      el("p", {}, "Bir coin seç ya da adını yazıp ", el("b", {}, "🔍 Tara"), "'ya bas."),
      el("p", { class: "soluk" }, "Kısa, orta ve uzun vadede yükselme olasılığını, stop ve kâr alma noktalarını, yatırdığın tutara göre kazanç ve kaybı gösterir.")));
  }

  async function analiz(sembol, zorla = false) {
    if (d.yukleniyor && !zorla) return;
    d.sembol = sembol; d.yukleniyor = true; cipCiz();
    icerik.replaceChildren(el("div", { class: "kart" }, el("p", { class: "soluk" }, `⏳ ${sembol.replace(/USDT$/, "")} inceleniyor… (geçmiş mumlar Binance'ten alınıyor)`)));
    try {
      const [m4, m1] = await Promise.all([mumAl(sembol, "4h"), mumAl(sembol, "1d")]);
      if (d.sembol !== sembol) return;
      const sonuc = {};
      for (const [k, v] of Object.entries(VADELER)) sonuc[k] = coinHesap(v.tf === "4h" ? m4 : m1, v);
      d.sonuc = { sembol, m1, m4, vade: sonuc };
      a.son = [sembol, ...a.son.filter((x) => x !== sembol)].slice(0, 6); ayarYaz(a); cipCiz();
      ciz();
    } catch (e) {
      icerik.replaceChildren(el("div", { class: "kart" }, el("p", {}, `❌ ${sembol} için veri alınamadı.`),
        el("p", { class: "soluk" }, /400/.test(e.message) ? "Bu isimde bir USDT çifti Binance spot'ta yok. Adı kontrol et." : "İnternet bağlantını kontrol edip tekrar dene.")));
    } finally { d.yukleniyor = false; }
  }

  function ciz() {
    const { sembol, m1, m4, vade } = d.sonuc, baz = sembol.replace(/USDT$/, "");
    const fiyat = m4.c[m4.c.length - 1], gun = m1.c[m1.c.length - 2], d24 = gun ? fiyat / gun - 1 : null;
    const durum = vade.orta?.durum ?? vade.kisa?.durum;
    const bilgi = LISTE?.find((x) => x.sembol === sembol);
    // Başlık
    const baslik = el("div", { class: "kart coin-baslik" },
      el("div", { class: "kbas" }, coinIkon(baz, 48),
        el("div", { class: "kad" }, el("b", { class: "coin-ad" }, baz), el("span", { class: "c-fiyat" }, `${fiyatM(fiyat)} $`),
          el("i", { class: "c-d24 " + ((bilgi?.d24 ?? d24) >= 0 ? "pozitif" : "negatif") }, `${(bilgi?.d24 ?? d24) >= 0 ? "▲" : "▼"} ${yz(bilgi?.d24 ?? d24)} · 24 saat`)),
        minikGrafik(m1.c.slice(-60))),
      el("p", { class: "durum-cumle " + (durum === 1 ? "pozitif" : "negatif") },
        durum === 1 ? "📈 Fiyat 50 günlük ortalamanın üstünde: yükseliş eğiliminde." : "📉 Fiyat 50 günlük ortalamanın altında: düşüş eğiliminde."),
      ortalamaSatiri(m1.c, fiyat),
      genelOneri(vade));
    // Yükselme olasılığı
    const kutu = (k) => {
      const r = vade[k], v = VADELER[k];
      if (!r || r.yukselme.p == null) return el("div", { class: "olas-kutu" }, el("span", {}, v.ad), el("b", {}, "-"), el("i", {}, "veri yetersiz"));
      const p = r.yukselme.p, pd = r.yukselme.pDusme, yatay = Math.max(0, 1 - p - pd);
      return el("div", { class: "olas-kutu olas-satir" },
        el("div", { class: "olas-sol" }, el("span", {}, v.ad), el("small", {}, v.yukAd)),
        el("div", { class: "olas-cift" },
          el("div", { class: p >= ESIK ? "pozitif" : "" }, el("em", {}, "▲ Yükselme"), el("b", {}, oran(p))),
          el("div", { class: pd >= ESIK ? "negatif" : "" }, el("em", {}, "▼ Düşme"), el("b", {}, oran(pd)))),
        el("div", { class: "olas-alt" },
          yatay >= 0.005 ? el("i", {}, `yatay ${oran(yatay)}`) : null,
          el("i", {}, `normalde ▲${oran(r.yukselme.pHepsi)} ▼${oran(r.yukselme.pDusmeHepsi)}`), r.yukselme.n < AZ_VERI ? el("i", { class: "uyari-metin" }, "az veri") : null));
    };
    const olas = el("div", { class: "kart" },
      el("h3", { class: "kart-baslik" }, "📊 Yükselme ve düşme olasılığı"),
      el("div", { class: "olas-izgara" }, kutu("kisa"), kutu("orta"), kutu("uzun")),
      acilir("ℹ️ Bu yüzdeler ne demek?",
        el("p", {}, "Geçmişte bugünkü gibi bir eğilimdeyken fiyatın o sürenin sonunda daha yukarıda (▲) ya da daha aşağıda (▼) olma oranı. Komisyon ve kayma (%0,3) düşülür: ondan az oynayanlar \"yatay\" sayılır, bu yüzden ▲ + ▼ toplamı %100'den biraz az olabilir."),
        el("p", {}, "Yeşil: yükselme %51 ve üstü. Kırmızı: düşme %51 ve üstü. Yüzdeler eksi değil; renk yalnız hangi tarafın ağır bastığını gösterir. \"normalde\": eğilime bakmadan tüm geçmiş.")));
    // Yatırım tutarı
    const tutar = el("input", { type: "number", min: "1", step: "10", value: String(a.tutar), inputmode: "decimal", "aria-label": "Yatırım tutarı (USDT)",
      oninput: () => { const t = +tutar.value; if (t > 0) { a.tutar = t; ayarYaz(a); vadeKartlari.replaceChildren(...Object.keys(VADELER).map(vadeKarti)); } } });
    const yatirim = el("div", { class: "kart yatirim-kart" },
      el("label", {}, "💵 Ne kadar yatıracaksın? (USDT)", tutar),
      el("div", { class: "hizli-tutar" }, ...[50, 100, 500, 1000].map((t) => el("button", { class: "cip", onclick: () => { tutar.value = t; tutar.dispatchEvent(new Event("input")); } }, `${t} $`))),
      el("p", { class: "not" }, "Kaldıraçsız (spot) alım varsayılır. Tutarlar komisyon ve kayma (%0,3) düşülmüş hâlidir."));
    const vadeKartlari = el("div", { class: "vade-kartlari" }, ...Object.keys(VADELER).map(vadeKarti));
    const ayrinti = el("details", { class: "kart ayrinti" }, el("summary", {}, "ℹ️ Bu hesaplar nasıl yapılıyor?"),
      el("p", { class: "not" }, `Kısa vade 4 saatlik, orta ve uzun vade günlük mumlarla (en fazla son 1000 mum) hesaplanır. Stop: kısa ve orta vadede 2, uzun vadede 3 ATR (ortalama günlük oynaklık) aşağısı. `,
        `Hedef 1:k = stop mesafesinin k katı yukarısı. Kazanma olasılığı: geçmişte bugünkü eğilimdeyken alınsaydı hedefin stoptan önce gelme oranı `,
        `(kısa 5 gün, orta 4 hafta, uzun 4 ay içinde; gelmezse süre sonunda satılır). Aynı mumda hem hedef hem stop varsa kayıp sayılır. `,
        `Öneri: kazanma olasılığı en az %51 ve maliyetler düşüldükten sonra ortalamada kazandırmış hedefler arasından en kârlısı. `,
        `Günler birbirine yakın olduğu için olaylar bağımsız değildir; sayılar kabaca okunmalı. Geçmiş geleceğin garantisi değildir.`));
    const simAc = new URLSearchParams(location.hash.split("?")[1] || "").get("sim") === "1";
    const sim = simulatorKart(sembol, { acik: simAc });
    icerik.replaceChildren(baslik, planKart(sembol, m1, durum), olas, sim, dipKart(sembol, m1), yatirim, vadeKartlari, ekKur(sembol, m1), ayrinti, el("p", { class: "alt-uyari" }, "Yatırım tavsiyesi değildir. Uygulama emir göndermez."));
    if (simAc) setTimeout(() => sim.scrollIntoView({ behavior: "smooth", block: "start" }), 50);
  }

  function genelOneri(vade) {
    const iyi = Object.entries(vade).filter(([, r]) => r?.oneri).map(([k, r]) => ({ k, r }))
      .sort((x, y) => y.r.oneri.evR - x.r.oneri.evR)[0];
    if (!iyi) return el("div", { class: "oneri yok" }, el("b", {}, "⏸ Şu an alım için uygun görünmüyor."),
      el("span", {}, " Hiçbir vadede kazanma olasılığı %51'i geçip geçmişte net kazandıran hedef yok."));
    const o = iyi.r.oneri;
    return el("div", { class: "oneri" }, el("b", {}, `✅ En uygun: ${VADELER[iyi.k].ad} · 1:${o.k}`),
      el("span", {}, ` kazanma ${oran(o.p)} · hedef ${fiyatM(o.fiyat)} $ (${yz(o.yuzde)}) · stop ${fiyatM(iyi.r.stop)} $ (${yz(-iyi.r.stopYuzde)})`));
  }

  function vadeKarti(k) {
    const r = d.sonuc.vade[k], v = VADELER[k];
    if (!r) return el("div", { class: "kart vade-kart" }, el("h3", { class: "kart-baslik" }, `${v.ad} · ${v.alt}`), el("p", { class: "soluk" }, "Bu coinin geçmişi bu vade için yeterli değil."));
    const T = a.tutar;
    const kayip = -T * (r.stopYuzde + MALIYET);
    const satir = (x) => {
      const zayif = x.p == null || x.p < ESIK || x.evR <= 0;
      return el("tr", { class: (r.oneri?.k === x.k ? "en-iyi" : "") + (zayif ? " zayif" : "") },
        el("td", {}, el("b", {}, `1:${x.k}`)),
        el("td", {}, `${fiyatM(x.fiyat)}`, el("small", {}, yz(x.yuzde))),
        el("td", {}, el("b", {}, oran(x.p)), x.n < AZ_VERI ? el("small", { class: "uyari-metin" }, "az veri") : el("small", {}, `${x.n} durum`)),
        el("td", { class: "pozitif" }, para(T * (x.yuzde - MALIYET))),
        el("td", { class: x.evYuzde > 0 ? "pozitif" : "negatif" }, para(T * x.evYuzde)));
    };
    return el("div", { class: "kart vade-kart" + (r.oneri ? " oneri-var" : "") },
      el("div", { class: "vade-bas" }, el("h3", { class: "kart-baslik" }, `${v.ad} · ${v.alt}`),
        r.oneri ? el("span", { class: "rozet-iyi" }, `✅ 1:${r.oneri.k}`) : el("span", { class: "rozet-bekle" }, "⏸ bekle")),
      el("div", { class: "stop-satir" }, el("span", {}, "🛑 Stop"), el("b", {}, `${fiyatM(r.stop)} $`),
        el("i", { class: "negatif" }, `${yz(-r.stopYuzde)} · ${para(kayip)}`)),
      el("table", { class: "ctablo" },
        el("thead", {}, el("tr", {}, el("th", {}, "Hedef"), el("th", {}, "Fiyat"), el("th", {}, "Kazanma"), el("th", {}, "Gelirse"), el("th", {}, "Ortalama"))),
        el("tbody", {}, ...r.hedefler.map(satir))),
      el("p", { class: "not" }, `"Gelirse": hedef gelirse ${T} $ için kazanç · "Ortalama": geçmişteki tüm sonuçların (kazanç, stop, süre dolması) maliyetler düşülmüş ortalaması.`));
  }
  return { analiz: git };
}

/** 50 / 100 / 200 günlük ortalamalar: fiyat üstünde mi altında mı, ne kadar uzakta? (yeterli geçmiş yoksa o ortalama yazılmaz) */
function ortalamaSatiri(kapanis, fiyat) {
  // Üstteki "50 günlük ortalama" cümlesiyle aynı yöntem: üssel ortalama (EMA), kapanmış son günlük mum (m1 zaten yalnız kapanmış mumlar)
  const l = kapanis, kap = l[l.length - 1];
  const o = [50, 100, 200].filter((n) => l.length >= n * 2).map((n) => {
    const e = ema(l, n), ma = e[e.length - 1], f = kap / ma - 1;
    return { n, ust: f > 0, f };
  }).filter((x) => isFinite(x.f));
  if (!o.length) return null;
  const alt = o.filter((x) => !x.ust).length;
  const yorum = alt === o.length ? `Fiyat ${o.map((x) => x.n).join(", ")} günlük ortalamaların hepsinin altında: güçlü düşüş eğilimi.`
    : alt === 0 ? `Fiyat ${o.map((x) => x.n).join(", ")} günlük ortalamaların hepsinin üstünde: güçlü yükseliş eğilimi.`
    : o.find((x) => x.n === 50)?.ust ? "Kısa vadede toparlanma var ama uzun vadeli ortalamaların altında: yükseliş henüz onaylanmadı."
    : "Uzun vadede yükseliş sürüyor ama kısa vadede zayıflama var.";
  return el("div", { class: "ortalama-satir" },
    el("div", { class: "ortalama-ciplar" }, ...o.map((x) => el("span", { class: "ortalama-cip " + (x.ust ? "pozitif" : "negatif") },
      `${x.ust ? "▲" : "▼"} ${x.n} gün `, el("small", {}, (x.f >= 0 ? "+" : "") + (x.f * 100).toFixed(0) + "%")))),
    el("small", { class: "soluk" }, yorum),
    acilir("ℹ️ Bu ne demek?", "Fiyat bir ortalamanın üstündeyse o vadede yükseliş, altındaysa düşüş eğilimi vardır. 50 gün kısa-orta, 200 gün uzun vadeyi gösterir. Yüzdeler, dünkü kapanışın o ortalamaya uzaklığıdır."));
}
