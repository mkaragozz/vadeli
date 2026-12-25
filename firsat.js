/* 🎯 Fırsatlar (telefon ve bilgisayar panosu ortak): spot + vadeli, kısa / orta / uzun vadede yükseliş (LONG) ve
 * düşüş (SHORT) fırsatları; giriş, stop, üç kâr alma noktası (TP1 1:1, TP2 1:2, TP3 sonraki seviye), her biri için
 * geçmişteki gerçek tutma oranı, "1'e kaç" oranı ve maliyetler düşülmüş beklenen kazanç; kaldıraç, pozisyon, teminat.
 *
 * Olasılık ve beklenen kazanç UYDURULMAZ: bilgisayar sürümündeki araştırmanın (bilgisayar/vadeli/formasyon.py,
 * DENEYLER.md §4-7) aynı sinyal + aynı hedef tanımı için ölçtüğü geçmiş değerlerdir (formasyon_istatistik.json):
 *   isabet = hedefin stoptan önce gelme oranı, ort_r = 1 birim riske karşı ortalama net kazanç (spot maliyetleriyle).
 * Emir göndermez. Yatırım tavsiyesi değildir.
 */
import { tara, el } from "./tarama.js";
import { TF, tfTara, ist, istatistikYukle, alarmEkle, alarmIzle } from "./analiz.js";
import { riskHesapla } from "./strateji.js";
import * as F from "./formasyon.js";
import * as H from "./hesap.js";
import { coinIkon } from "./coin_ikon.js";

export const VADE = {
  kisa: { ad: "Kısa", alt: "4 saatlik · 1-5 gün", tfler: ["4h"] },
  orta: { ad: "Orta", alt: "günlük / 3 günlük · 1-4 hafta", tfler: ["1d", "3d"] },
  uzun: { ad: "Uzun", alt: "haftalık · 1-6 ay", tfler: ["1w"] },
};
const TEYIT = { "4h": "1d", "3d": "1w" };           // teyitli istatistik (+2tf): küçük TF sinyali + büyük TF trendi aynı yönde
const TF_VADE = { "4h": "kisa", "1d": "orta", "3d": "orta", "1w": "uzun" };
const YAKIN_ATR = 1.5;                              // bekleyen kırılım: seviyeye en çok 1,5 ATR kala gösterilir
const AYAR_ANAHTAR = "firsat:ayar";
const MALIYET_TEK = 0.0015;                         // spot: komisyon + kayma, yön başına (araştırmayla aynı)
const GENEL_MALIYET = 0.05;                         // genel hesaplayıcı: maliyetin risk içindeki tipik payı (%5)

// ------------------------------------------------------------------ hesap
function etiketi(st) { return !st ? "yok" : st.dogrulanmis ? "dogrulanmis" : st.umut ? "umut" : "deneysel"; }
const ETIKET_SIRA = { dogrulanmis: 3, umut: 2, deneysel: 1, yok: 0 };

/** Bir sinyal anahtarı için üç hedefin istatistiği; teyitli (+2tf) anahtar varsa ve yeterli olay içeriyorsa o kullanılır. */
function istatistikler(ad, tf, yon, teyitli) {
  const al = (anahtar, k) => {
    const x = ist(anahtar, tf, yon, k);
    return x && x.n >= 30 ? x : null;
  };
  return ["1:1", "1:2", "1:3", "seviye"].map((k) => (teyitli && al(ad + "+2tf", k)) || al(ad, k));
}

function hedefSatiri(adi, fiyat, giris, stop, yon, st) {
  if (fiyat == null || !isFinite(fiyat) || !st) return null;
  const rr = Math.abs(fiyat - giris) / Math.abs(giris - stop);
  if (!(rr > 0) || Math.sign(fiyat - giris) !== yon) return null;
  return { adi, fiyat, stop, rr, k: /1:(\d)/.test(adi) ? +adi.match(/1:(\d)/)[1] : rr, p: st.isabet, rastgele: st.rastgele, ev: st.ort_r, n: st.n,
    etiket: etiketi(st), maliyet: 2 * MALIYET_TEK / (Math.abs(giris - stop) / giris) };
}

/** Taranmış tek coin + tek zaman dilimi → fırsat listesi (hemen gir + bekleyen kırılım). */
export function firsatlar(sembol, tf, x, ustTrend) {
  const out = [];
  if (!x) return out;
  // 1) Sinyal oluşmuş: hemen gir (giriş = son kapanış; gerçek giriş sonraki mumun açılışı)
  for (const sg of x.sinyaller) {
    const h = sg.yon === 1 ? x.hedef_l : x.hedef_s;
    if (!h) continue;
    const teyitli = TEYIT[tf] && x.trend === sg.yon && ustTrend === sg.yon;
    const [s11, s12, s13, ssv] = istatistikler(sg.ad, tf, sg.yon, teyitli);
    const hedefler = [hedefSatiri("TP1 · 1:1", h.h11, h.giris, h.stop, sg.yon, s11),
      hedefSatiri("TP2 · 1:2", h.h12, h.giris, h.stop, sg.yon, s12),
      hedefSatiri("TP3 · 1:3", h.h13, h.giris, h.stop, sg.yon, s13),
      h.sev_hedef ? hedefSatiri(sg.yon === 1 ? "TP4 · sonraki direnç" : "TP4 · sonraki destek", h.sev_hedef, h.giris, h.sev_stop, sg.yon, ssv) : null].filter(Boolean);
    if (hedefler.length) out.push({ sembol, tf, vade: TF_VADE[tf], tip: "hemen", yon: sg.yon, ad: sg.ad, teyitli, giris: h.giris, stop: h.stop, hedefler });
  }
  // 2) Bekleyen kırılım: en yakın direnç (LONG) / destek (SHORT) 1,5 ATR içindeyse "kırılınca gir"
  const sv = x.sv;
  if (sv && sv.atr > 0) {
    for (const yon of [1, -1]) {
      const sev = yon === 1 ? sv.d : sv.s;
      if (!sev || !sev.length) continue;
      const g = sev[0];
      if (Math.abs(g - sv.fiyat) > YAKIN_ATR * sv.atr) continue;
      const m = F.STOP_ATR * sv.atr;
      const stop = g - yon * m;
      const [s11, s12, s13, ssv] = istatistikler("dd_kirilim", tf, yon, false);
      const sonraki = sev[1];
      // TP3'ün geçmiş oranı seviye tanımlı stopla ölçüldü (formasyon.py seviye_hedefleri): karşı taraftaki en yakın
      // seviyenin 0,25 ATR ötesi, girişe en az 0,5 en çok 3 ATR; yoksa 1,5 ATR.
      const karsi = (yon === 1 ? sv.s : sv.d).filter((z) => yon * (g - z) >= 0.5 * sv.atr);
      const stop3 = karsi.length ? (yon === 1 ? Math.max(karsi[0] - 0.25 * sv.atr, g - 3 * sv.atr) : Math.min(karsi[0] + 0.25 * sv.atr, g + 3 * sv.atr)) : stop;
      const hedefler = [hedefSatiri("TP1 · 1:1", g + yon * m, g, stop, yon, s11),
        hedefSatiri("TP2 · 1:2", g + yon * 2 * m, g, stop, yon, s12),
        hedefSatiri("TP3 · 1:3", g + yon * 3 * m, g, stop, yon, s13),
        sonraki ? hedefSatiri(yon === 1 ? "TP4 · sonraki direnç" : "TP4 · sonraki destek", sonraki, g, stop3, yon, ssv) : null].filter(Boolean);
      if (hedefler.length) out.push({ sembol, tf, vade: TF_VADE[tf], tip: "bekleyen", yon, ad: "dd_kirilim", giris: g, stop, hedefler, fiyat: sv.fiyat });
    }
  }
  for (const f of out) {
    f.enIyi = f.hedefler.reduce((a, b) => (b.ev > a.ev ? b : a));
    f.etiket = f.hedefler.reduce((a, b) => (ETIKET_SIRA[b.etiket] > ETIKET_SIRA[a] ? b.etiket : a), "yok");
  }
  return out;
}

// ------------------------------------------------------------------ biçim
const fiyatM = (x) => (x == null || !isFinite(x) ? "-" : x >= 1000 ? x.toLocaleString("tr-TR", { maximumFractionDigits: 2 })
  : x >= 1 ? String(+x.toPrecision(5)) : String(+x.toPrecision(4)));
const yz = (x, n = 1) => (x == null || !isFinite(x) ? "-" : (x > 0 ? "+" : "") + (x * 100).toFixed(n) + "%");
const oran = (x) => (x == null || !isFinite(x) ? "-" : "%" + Math.round(x * 100));
const usd = (x) => (x == null || !isFinite(x) ? "-" : x >= 1e4 ? Math.round(x).toLocaleString("tr-TR") : x >= 100 ? x.toFixed(0) : x.toFixed(2));
const ETIKET_AD = { dogrulanmis: "★ doğrulanmış", umut: "◆ umut verici", deneysel: "🧪 deneysel", yok: "" };
const $$ = (s, k = document) => [...k.querySelectorAll(s)];

function ayarOku() {
  const v = { hesap: 1000, risk: 0.5, kaldirac: 5, vade: "hepsi", yon: "", tip: "", pazar: "", minHacim: 1e7, islem: 10, esik: 50 };
  try { return { ...v, ...JSON.parse(localStorage.getItem(AYAR_ANAHTAR) || "{}") }; } catch { return v; }
}
function ayarYaz(a) { try { localStorage.setItem(AYAR_ANAHTAR, JSON.stringify(a)); } catch { /* yok */ } }

// ------------------------------------------------------------------ ekran
export function ekranKur(kok) {
  const a = ayarOku();
  const d = { veri: {}, evren: null, liste: [] };  // liste: süzülmüş fırsatlar (hesaplayıcı ortalaması için)
  const durum = el("p", { class: "soluk" });
  const icerik = el("div");

  const sayi = (ad, etiket, min, max, adim) => el("label", {}, etiket,
    el("input", { type: "number", class: "input", value: a[ad], min, max, step: adim, inputmode: "decimal",
      onchange: (e) => { const v = +e.target.value; if (v >= min && v <= max) { a[ad] = v; ayarYaz(a); ciz(); } else e.target.value = a[ad]; } }));
  /** İşlem başı risk: elle yazılır ya da − / + ile değiştirilir (%0,5 … %50). */
  const riskAyar = () => {
    const giris = el("input", { type: "number", class: "input", value: a.risk, min: 0.1, max: 50, step: 0.5, inputmode: "decimal",
      onchange: (e) => yaz(+e.target.value) });
    const uyari = el("small", { class: "negatif" });
    const yaz = (v) => {
      if (!(v >= 0.1 && v <= 50)) { giris.value = a.risk; return; }
      a.risk = Math.round(v * 100) / 100; giris.value = a.risk; ayarYaz(a);
      uyari.textContent = a.risk > 5 ? "⚠️ %5 üstü risk çok tehlikelidir: birkaç kayıp üst üste gelirse hesap hızla erir." : "";
      ciz();
    };
    const adim = (yon) => yaz(yon > 0 ? (a.risk < 1 ? a.risk + 0.1 : a.risk < 5 ? a.risk + 0.5 : a.risk + 1) : (a.risk <= 1 ? a.risk - 0.1 : a.risk <= 5 ? a.risk - 0.5 : a.risk - 1));
    uyari.textContent = a.risk > 5 ? "⚠️ %5 üstü risk çok tehlikelidir: birkaç kayıp üst üste gelirse hesap hızla erir." : "";
    return el("label", { class: "risk-satir" }, "İşlem başı risk % (kaybeden işlemde hesabın ne kadarı gider)",
      el("div", { class: "risk-ayar" }, el("button", { type: "button", class: "kucuk ikincil", onclick: (e) => { e.preventDefault(); adim(-1); } }, "−"),
        giris, el("button", { type: "button", class: "kucuk ikincil", onclick: (e) => { e.preventDefault(); adim(1); } }, "+")), uyari);
  };
  const ayarKutu = el("details", { class: "kart firsat-ayar" }, el("summary", {}, "⚙️ Hesap ve risk ayarları"),
    el("div", { class: "form" }, sayi("hesap", "Hesap (USDT)", 10, 1e8, "any"), riskAyar(),
      sayi("kaldirac", "Kaldıraç tavanı (x)", 1, 50, 1), sayi("esik", "Öneri için en az kazanma olasılığı %", 30, 90, 1)),
    el("p", { class: "not" }, "Kaldıraç, stop her zaman likidasyon mesafesinin en fazla yarısında kalacak şekilde hesaplanır. Kaldıraç riski değil, yalnız bağlanan teminatı değiştirir: risk = stop mesafesi × pozisyon."));

  const btn = (grup, deger, metin) => el("button", { "data-g": grup, "data-v": deger, onclick: () => { a[grup] = deger; ayarYaz(a); ciz(); } }, metin);
  const vadeler = el("div", { class: "bolumler firsat-vade" }, btn("vade", "hepsi", "Hepsi"), btn("vade", "kisa", "Kısa"), btn("vade", "orta", "Orta"), btn("vade", "uzun", "Uzun"));
  const sec = (grup, secenekler) => el("select", { onchange: (e) => { a[grup] = e.target.value; ayarYaz(a); ciz(); } },
    secenekler.map(([v, t]) => el("option", { value: v }, t)));
  const yonSec = sec("yon", [["", "Yükseliş + düşüş"], ["1", "Yalnız yükseliş (LONG)"], ["-1", "Yalnız düşüş (SHORT)"]]);
  const tipSec = sec("tip", [["", "Hemen + bekleyen"], ["hemen", "Yalnız hemen girilebilir"], ["bekleyen", "Yalnız kırılınca gir"]]);
  const pazarSec = sec("pazar", [["", "Spot + vadeli"], ["vadeli", "Vadelide olanlar"], ["spot", "Yalnız spot"]]);
  const hacimSec = el("select", { onchange: (e) => { a.minHacim = +e.target.value; ayarYaz(a); d.veri = {}; yukle(); } },
    [[1e6, "Hacim ≥ 1M $"], [1e7, "≥ 10M $"], [5e7, "≥ 50M $"], [0, "Hepsi"]].map(([v, t]) => el("option", { value: v }, t)));
  const yenile = el("button", { class: "kucuk ikincil", onclick: () => { d.veri = {}; yukle(true); } }, "↻");
  const bilgi = el("details", { class: "bilgi" }, el("summary", {}, "Olasılık ve beklenen kazanç ne demek?"),
    el("p", {}, "Olasılık: bu sinyal ve bu hedef için geçmişte (181 coin, 2019/2021-2026) fiyatın stoptan önce hedefe ulaşma oranı. ",
      "Yanındaki 'rastgele', aynı kurallarla rastgele girişin oranıdır; fark ne kadar büyükse sinyal o kadar işe yarar. ",
      "1:X: riske ettiğin her 1 birime karşı hedefte kazanacağın. ",
      "Beklenen: komisyon ve kayma düşüldükten sonra 1 birim riske karşı geçmişteki ortalama net kazanç (+0,10 = riske ettiğin her 100 TL'ye ortalama +10 TL). ",
      "Eksi ise geçmişte zarar ettirmiştir. Liste beklenen kazanca göre sıralıdır. Hiçbiri kâr garantisi değildir."));
  const hesapKutu = el("details", { class: "kart hesap-kutu" }, el("summary", {}, "💰 Hedef hesaplayıcı: kaç işlemde param 2 kat olur?"));
  hesapKutu.addEventListener("toggle", () => { if (hesapKutu.open) hesapCiz(); });
  const serit = el("div", { class: "serit" });
  const ayarYeri = document.getElementById("firsatAyarKok");
  if (ayarYeri) {
    ayarKutu.open = true; ayarKutu.querySelector("summary").textContent = "⚙️ Hesap, risk ve fırsat ayarları";
    ayarYeri.replaceChildren(ayarKutu);
  }
  const ayarYolu = ayarYeri ? el("a", { class: "ayar-yolu", href: "#/ben" }, "⚙️ Ayarlar") : null;
  const suzgec = el("details", { class: "suzgec" }, el("summary", {}, "🔽 Süzgeç"),
    el("div", { class: "filtre" }, yonSec, tipSec, pazarSec, hacimSec), bilgi);
  kok.replaceChildren(serit, ...(ayarYeri ? [] : [ayarKutu]), hesapKutu, vadeler, suzgec,
    el("div", { class: "durum-satir" }, durum, yenile, ayarYolu), icerik);

  /** Üstteki özet şeridi: Bitcoin fiyatı, piyasanın genel yönü, uygun fırsat sayısı. */
  function seritCiz(liste) {
    const st = d.evren?.satirlar || [];
    const btc = st.find((x) => x.sembol === "BTCUSDT");
    const kripto = st.filter((x) => x.tur === "kripto" && x.hacim24 >= a.minHacim && Number.isFinite(x.d24));
    const artan = kripto.filter((x) => x.d24 > 0).length, oran2 = kripto.length ? artan / kripto.length : null;
    const yon = oran2 == null ? ["-", ""] : oran2 >= 0.6 ? ["Yükselişte", "pozitif"] : oran2 <= 0.4 ? ["Düşüşte", "negatif"] : ["Kararsız", ""];
    const kutu = (baslik, deger, alt, sinif) => el("div", {}, el("span", {}, baslik), el("b", {}, deger), el("i", { class: sinif || "" }, alt));
    serit.replaceChildren(
      kutu("Bitcoin", btc ? `${fiyatM(btc.fiyat)} $` : "…", btc ? `${btc.d24 >= 0 ? "▲" : "▼"} ${yz(btc.d24)}` : "", btc ? (btc.d24 >= 0 ? "pozitif" : "negatif") : ""),
      kutu("Piyasa yönü", yon[0], oran2 == null ? "" : `${artan}/${kripto.length} coin artıda`, yon[1]),
      kutu("Uygun fırsat", liste ? String(liste.filter((f) => f.oneri).length) : "…", `kazanma ≥ %${a.esik}`, "altin"));
  }

  async function yukle(zorla = false) {
    ciz();
    await istatistikYukle();
    try {
      durum.textContent = "Coin listesi alınıyor…";
      if (!d.evren || zorla) d.evren = await tara({ zorla });
      const ev = d.evren.satirlar.filter((x) => x.tur === "kripto" && x.hacim24 >= a.minHacim);
      const semboller = ev.map((x) => x.sembol);
      for (const tf of ["1w", "3d", "1d", "4h"]) {
        if (d.veri[tf] && !zorla) continue;
        d.veri[tf] = await tfTara(semboller, tf, (i, n) => { if (i % 10 === 0 || i === n) durum.textContent = `${TF[tf].ad}: ${i}/${n} coin taranıyor…`; }, zorla);
        ciz();
      }
    } catch (e) { durum.textContent = "Veri alınamadı: " + e.message; }
  }

  function listele() {
    const meta = new Map((d.evren?.satirlar || []).map((x) => [x.sembol, x]));
    const out = [];
    for (const [tf, v] of Object.entries(d.veri)) {
      for (const [s, x] of Object.entries(v || {})) {
        const ust = TEYIT[tf] ? d.veri[TEYIT[tf]]?.[s]?.trend : undefined;
        for (const f of firsatlar(s, tf, x, ust)) out.push({ ...f, meta: meta.get(s) || {} });
      }
    }
    for (const f of out) f.oneri = oneriSec(f);
    return out.filter((f) => (a.vade === "hepsi" || f.vade === a.vade) && (!a.yon || String(f.yon) === a.yon) && (!a.tip || f.tip === a.tip)
      && (!a.pazar || (a.pazar === "vadeli" ? f.meta.vadeli : !f.meta.vadeli)))
      .sort((x, y) => (!!y.oneri - !!x.oneri) || ((y.oneri || y.enIyi).ev - (x.oneri || x.enIyi).ev) || ETIKET_SIRA[y.etiket] - ETIKET_SIRA[x.etiket]);
  }

  /** Öneri kuralı (kullanıcı seçti): kazanma olasılığı eşiğin (varsayılan %50) üstünde ve geçmişte net kazandırmış hedefler
   *  arasından, beklenen net kazancı en yüksek olan. Hiçbiri yoksa null (uygun değil). */
  function oneriSec(f) {
    const aday = f.hedefler.filter((h) => h.p * 100 >= a.esik && h.ev > 0);
    return aday.length ? aday.reduce((x, y) => (y.ev > x.ev ? y : x)) : null;
  }

  /** Kartın başındaki öneri: hangi hedef, kazanma/kaybetme olasılığı, kazanırsan/kaybedersen, 10 işlemde ortalama net. */
  function oneriKutusu(f, riskUsdt) {
    const h = f.oneri, n = a.islem;
    if (!h) {
      const neden = f.hedefler.some((x) => x.p * 100 >= a.esik)
        ? `kazanma olasılığı %${a.esik}'i geçen hedefler geçmişte maliyetlerden sonra zarar ettirmiş`
        : `hiçbir hedefin kazanma olasılığı %${a.esik}'e ulaşmıyor (en yükseği ${oran(Math.max(...f.hedefler.map((x) => x.p)))})`;
      return el("div", { class: "oneri yok" }, el("b", {}, "⛔ Uygun değil"), el("span", {}, neden + "."), ikiKatSatirlari(f));
    }
    const kazan = riskUsdt * (h.rr - h.maliyet) / (1 + h.maliyet);
    const hedefAd = h.adi.split(" · ")[1];
    return el("div", { class: "oneri" },
      el("div", { class: "oneri-ust" }, el("b", {}, `✅ Öneri: ${hedefAd}`), el("span", {}, `${fiyatM(h.fiyat)} (${yz(h.fiyat / f.giris - 1)})`)),
      el("div", { class: "oneri-izgara" },
        el("div", { class: "pozitif" }, el("span", {}, "Kazanma"), el("b", {}, oran(h.p)), el("i", {}, `+${usd(kazan)} $`)),
        el("div", { class: "negatif" }, el("span", {}, "Kaybetme"), el("b", {}, oran(1 - h.p)), el("i", {}, `−${usd(riskUsdt)} $`)),
        el("div", {}, el("span", {}, `${n} işlemde ort.`), el("b", { class: h.ev > 0 ? "pozitif" : "negatif" }, `${h.ev > 0 ? "+" : ""}${usd(h.ev * riskUsdt * n)} $`),
          el("i", {}, `≈ ${Math.round(h.p * n)} kazanç / ${n - Math.round(h.p * n)} kayıp`))),
      h.stop !== f.stop ? el("p", { class: "not" }, `Bu hedef için stop: ${fiyatM(h.stop)}.`) : null,
      ikiKatSatirlari(f));
  }

  /** Sade 2 kat hesabı (kullanıcı istedi): işlem başı %10 risk, 10 işlem; 1:1 / 1:2 / 1:3 için kazanma olasılığı,
   *  2 kat için kaç kazanç gerektiği, bunun olasılığı ve en erken kaçıncı işlemde 2 kat olunacağı. */
  function ikiKatSatirlari(f) {
    const n = a.islem, r = a.risk / 100;
    const satirlar = [1, 2, 3].map((k) => f.hedefler.find((h) => h.k === k && /1:\d/.test(h.adi) && h.p > 0)).filter(Boolean).map((h) => {
      const s = H.senaryo(n, h.k, r, h.p, h.maliyet), ilk = H.ilkIkiKat(n, h.k, r, h.p, h.maliyet);
      return el("li", {}, el("b", {}, `1:${h.k}`), ` → kazanma ${oran(h.p)} · `,
        s.gereken === null ? el("span", { class: "negatif" }, `${n} işlemde 2 kat olmaz`)
          : [`${n} işlemde `, el("b", {}, `${s.gereken} kazanç`), ` gerekir · olasılığı `, el("b", {}, `%${(s.ikiKat * 100).toFixed(1)}`),
            ilk.enErken ? ` · hiç kaybetmezsen en erken ${ilk.enErken}. işlemde 2 kat` : null]);
    });
    return satirlar.length ? el("div", { class: "iki-kat" }, el("span", {}, `💰 %${a.risk} riskle (ayarlardan değişir) ${n} işlemde 2 kat için:`), el("ul", {}, satirlar)) : null;
  }

  function kart(f) {
    const sat = f.yon === -1, vadeli = !!f.meta.vadeli, coin = f.sembol.replace(/USDT$/, "");
    const rk = riskHesapla(f.giris, f.stop, f.yon, { hesap: a.hesap, risk_yuzde: a.risk, max_kaldirac: a.kaldirac });
    const riskUsdt = a.hesap * a.risk / 100;
    const satir = (h) => el("tr", { class: h === f.oneri ? "en-iyi" : "" },
      el("td", {}, h.adi, h.etiket !== "deneysel" ? el("i", { class: "e-" + h.etiket }, h.etiket === "dogrulanmis" ? " ★" : " ◆") : null),
      el("td", {}, fiyatM(h.fiyat), el("small", {}, yz(h.fiyat / f.giris - 1))),
      el("td", {}, el("b", {}, oran(h.p)), el("small", {}, "rastgele " + oran(h.rastgele))),
      el("td", {}, "1:" + h.rr.toFixed(1)),
      el("td", { class: h.ev > 0 ? "pozitif" : "negatif" }, el("b", {}, (h.ev > 0 ? "+" : "") + h.ev.toFixed(2)), el("small", {}, `≈ ${h.ev > 0 ? "+" : ""}${usd(h.ev * riskUsdt)} $`)));
    const girisMetin = f.tip === "hemen" ? `~${fiyatM(f.giris)}` : `${sat ? "≤" : "≥"} ${fiyatM(f.giris)}`;
    return el("div", { class: `kart firsat ${sat ? "sat" : "al"}${f.oneri ? " oneri-var" : ""}` },
      el("div", { class: "ust-satir kbas" }, coinIkon(coin, 40),
        el("div", { class: "kad" }, el("b", { class: "coin-ad" }, coin),
          el("span", {}, `${VADE[f.vade].ad} vade · ${TF[f.tf].ad} · ${vadeli ? "Spot + Vadeli" : "Spot"}`)),
        el("span", { class: "yon-rozet " + (sat ? "sat" : "al") }, sat ? "SAT" : "AL")),
      f.etiket !== "yok" ? el("div", { class: "rozetler" },
        el("span", { class: f.etiket === "dogrulanmis" ? "yildiz" : f.etiket === "umut" ? "umut-rozet" : "ai-rozet deneysel" }, ETIKET_AD[f.etiket])) : null,
      oneriKutusu(f, riskUsdt),
      el("div", { class: "form-ad" }, f.tip === "hemen" ? (F.AD[f.ad] || f.ad) + (f.teyitli ? " · trend teyitli" : "")
        : `${sat ? "Destek" : "Direnç"} kırılımı bekleniyor (şu an ${fiyatM(f.fiyat)})`),
      el("div", { class: "fiyatlar" },
        el("div", {}, el("span", {}, f.tip === "hemen" ? "Giriş (hemen)" : "Giriş (kırılınca)"), el("b", {}, girisMetin)),
        el("div", {}, el("span", {}, "Stop"), el("b", { class: "negatif" }, fiyatM(f.stop)), el("i", {}, yz(f.stop / f.giris - 1))),
        el("div", {}, el("span", {}, "Risk"), el("b", {}, usd(rk.risk_usdt) + " $"), el("i", {}, `hesabın %${a.risk}`))),
      el("div", { class: "tablo-kap" }, el("table", { class: "hedef-tablo" },
        el("thead", {}, el("tr", {}, ["Hedef", "Fiyat", "Olasılık", "1'e", "Beklenen"].map((t) => el("th", {}, t)))),
        el("tbody", {}, f.hedefler.map(satir)))),
      f.hedefler.some((h) => h.stop !== f.stop) ? el("p", { class: "not" }, `TP4 kendi stopuyla ölçüldü: ${fiyatM(f.hedefler.find((h) => h.stop !== f.stop).stop)} (karşı taraftaki en yakın seviyenin hemen ötesi). TP4'ü seçersen stopu buraya koy.`) : null,
      vadeli || !sat ? el("div", { class: "kaldirac-kutu" },
        vadeli ? el("div", {}, el("span", {}, "Vadeli"), el("b", {}, `${rk.kaldirac}x kaldıraç`),
          el("i", {}, `pozisyon ${usd(rk.notional)} $ · teminat ${usd(rk.teminat)} $ · likidasyon ${fiyatM(rk.likidasyon)}`)) : null,
        !sat ? el("div", {}, el("span", {}, "Spot"), el("b", {}, `${usd(Math.min(rk.notional, a.hesap))} $ al`),
          el("i", {}, `${(Math.min(rk.notional, a.hesap) / f.giris).toPrecision(4)} ${coin} · kaldıraçsız`)) : null) : null,
      sat && !vadeli ? el("p", { class: "not" }, "Spotta açığa satış yok: elinde varsa sat, yoksa alma.") : null,
      f.tip === "bekleyen" ? el("button", { class: "kucuk ikincil", onclick: () => {
        alarmEkle({ sembol: f.sembol, seviye: f.giris, yon: sat ? "asagi" : "yukari", tf: f.tf, not: `Fırsat: ${sat ? "destek" : "direnç"} kırılımı` });
        alarmIzle(); document.dispatchEvent(new CustomEvent("analiz-bildirim", { detail: `🔔 Alarm kuruldu: ${coin} ${fiyatM(f.giris)}` }));
      } }, "🔔 Kırılınca haber ver") : null);
  }

  /** Listedeki fırsatların 1:1 / 1:2 / 1:3 için ortalama geçmiş tutma oranı (yoksa genel taban). */
  function ortalamaP() {
    const t = { 1: [], 2: [], 3: [] };
    for (const f of d.liste) for (const h of f.hedefler) if (t[h.k]) t[h.k].push(h.p);
    const v = { 1: 0.53, 2: 0.37, 3: 0.27 };
    for (const k of [1, 2, 3]) if (t[k].length >= 10) v[k] = t[k].reduce((x, y) => x + y, 0) / t[k].length;
    return v;
  }

  function hesapCiz() {
    const n = a.islem, P = ortalamaP(), m = GENEL_MALIYET;
    const riskler = [...new Set([a.risk, 1, 2, 5, 10, 20])].sort((x, y) => x - y);
    const islemSec = el("select", { onchange: (e) => { a.islem = +e.target.value; ayarYaz(a); hesapCiz(); } },
      [10, 20, 50, 100].map((v) => el("option", { value: v, selected: v === n || null }, `${v} işlem`)));
    const hucre = (s, enIyi) => el("td", { class: enIyi ? "en-iyi" : "" }, s.gereken === null ? el("span", { class: "soluk" }, "imkânsız")
      : [el("b", {}, "%" + (s.ikiKat * 100).toFixed(s.ikiKat < 0.01 ? 2 : 1)), el("small", {}, `${s.gereken}/${n} kazanç`),
        el("small", { class: s.yari > s.ikiKat ? "negatif" : "" }, `yarı %${(s.yari * 100).toFixed(1)}`)]);
    const satirlar = riskler.map((r) => {
      const ss = [1, 2, 3].map((k) => H.senaryo(n, k, r / 100, P[k], m));
      const en = Math.max(...ss.map((s) => s.ikiKat));
      return el("tr", { class: r === a.risk ? "benim" : "" }, el("td", {}, `%${r}${r === a.risk ? " (senin)" : ""}`), ss.map((s) => hucre(s, en > 0 && s.ikiKat === en)));
    });
    const ters = [1, 2, 3].map((k) => ({ k, t: H.tersHesap(n, k, P[k], m) }));
    const enTers = ters.reduce((x, y) => (y.t.ikiKat > x.t.ikiKat ? y : x));
    const yavas = [1, 2, 3].map((k) => ({ k, i: H.ikiKatIslem(k, a.risk / 100, P[k], m) }));
    hesapKutu.replaceChildren(hesapKutu.firstChild,
      el("div", { class: "filtre" }, islemSec, el("span", { class: "soluk" }, `Tutma oranları (listedeki fırsatların geçmiş ortalaması): 1:1 %${Math.round(P[1] * 100)} · 1:2 %${Math.round(P[2] * 100)} · 1:3 %${Math.round(P[3] * 100)}`)),
      el("h4", {}, `${n} işlemde paranın 2 katına çıkma olasılığı`),
      el("p", { class: "not" }, "Her hücrede: 2 kat olasılığı · kaç işlemin kazanması gerektiği · paranın yarıya düşme olasılığı (kırmızı: 2 kattan olası)."),
      el("div", { class: "tablo-kap" }, el("table", { class: "hesap-tablo" },
        el("thead", {}, el("tr", {}, el("th", {}, "Risk/işlem"), el("th", {}, "1:1"), el("th", {}, "1:2"), el("th", {}, "1:3"))), el("tbody", {}, satirlar))),
      el("h4", {}, "Ters hesap: 2 kat için en uygun risk"),
      el("ul", { class: "hesap-liste" }, ters.map(({ k, t }) => el("li", { class: t === enTers.t ? "en-iyi" : "" },
        `1:${k} → her işlemde %${(t.r * 100).toFixed(1)} risk: 2 kat olasılığı `, el("b", {}, `%${(t.ikiKat * 100).toFixed(1)}`),
        `, yarıya düşme %${(t.yari * 100).toFixed(1)}`, t === enTers.t ? " ← en yüksek olasılık" : ""))),
      el("h4", {}, `Senin riskinle (%${a.risk}) 2 kat için ortalama kaç işlem?`),
      el("ul", { class: "hesap-liste" }, yavas.map(({ k, i }) => el("li", {}, `1:${k} → `, i ? el("b", {}, `~${i} işlem`) : el("span", { class: "negatif" }, "olmaz (geçmiş ortalamaya göre bu oranda para büyümüyor)")))),
      el("p", { class: "not" }, `Varsayımlar: her işlemde o anki bakiyenin seçilen yüzdesi riske edilir; maliyet (komisyon + kayma) riskin %${m * 100}'i; işlemler birbirinden bağımsız. `,
        "Gerçekte aynı anda açılan işlemler birlikte kazanıp birlikte kaybeder; uç sonuçlar (2 kat da, yarıya düşme de) bu tablodan daha sık olabilir. ",
        "Yüksek risk, 2 kat olasılığını biraz artırırken yarıya düşme olasılığını çok daha hızlı artırır."));
  }

  function ciz() {
    $$("button", vadeler).forEach((b) => b.classList.toggle("secili", b.dataset.v === a.vade));
    yonSec.value = a.yon; tipSec.value = a.tip; pazarSec.value = a.pazar; hacimSec.value = String(a.minHacim);
    if (!Object.keys(d.veri).length) { seritCiz(null); icerik.replaceChildren(); return; }
    const l = listele();
    d.liste = l;
    if (hesapKutu.open) hesapCiz();
    const uygun = l.filter((f) => f.oneri).length;
    seritCiz(l);
    durum.textContent = `${l.length} fırsat · ${uygun} tanesi uygun (kazanma ≥ %${a.esik} ve geçmişte net kazandırmış) · ${Object.keys(d.veri).length}/4 zaman dilimi tarandı`;
    icerik.replaceChildren(l.length ? el("div", { class: "kartlar" }, l.slice(0, 80).map(kart)) : el("p", { class: "soluk" }, "Bu süzgeçle şu an fırsat yok."));
  }

  ciz();
  yukle();
  return { yenile: () => { d.veri = {}; yukle(true); } };
}
