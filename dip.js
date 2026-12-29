/* 📉 Dipten alım (Aşama 4, DENEYLER.md §15 A): zirvesinden %50+ düşmüş coinler için
 * A) destekte dipten alım, B) dönüş teyidiyle alım — şu anki durum + geçmişte ne kadar tuttu (dip_ozet.json) + toparlanmama riski.
 * Kurallar bilgisayardaki vadeli/dip_alim.py ile aynıdır (tests: bilgisayar/tests/test_dip_alim.py).
 */
import { el, acilir } from "./tarama.js";
import { atr } from "./strateji.js";

export const DIP_ORAN = 0.5, ZIRVE_GUN = 365, DESTEK_GUN = 90, DESTEK_PAY = 0.03, DONUS_GUN = 20;
const KOD_AD = { DA: "A) Destekte alım", DB: "B) Dönüş teyidiyle", D0: "Rastgele dipte alım" };

/** m = {h, l, c} (kapanmış günlük mumlar, eskiden yeniye). Son gün için dip durumu; geçmiş yetersizse null. */
export function dipDurumu(m) {
  const { h, l, c } = m, t = c.length - 1;
  if (t < DESTEK_GUN + 14) return null;
  let zirve = -Infinity;
  for (let i = Math.max(0, t - ZIRVE_GUN + 1); i <= t; i++) zirve = Math.max(zirve, h[i]);
  let l90 = Infinity, h20 = -Infinity;
  for (let i = t - DESTEK_GUN; i < t; i++) l90 = Math.min(l90, l[i]);
  for (let i = t - DONUS_GUN; i < t; i++) h20 = Math.max(h20, h[i]);
  const a = atr(h, l, c, 14)[t];
  const dipte = c[t] <= DIP_ORAN * zirve;
  const A = dipte && l[t] <= (1 + DESTEK_PAY) * l90 && c[t] > l90;
  const B = dipte && c[t] > h20;
  const stopA = Math.min(Math.min(l[t], l90) - 0.5 * a, c[t] - 0.5 * a);
  return { dipte, zirve, dusus: 1 - c[t] / zirve, fiyat: c[t], l90, h20, atr: a, A, B,
    destekUzak: c[t] / l90 - 1, stopA, stopB: c[t] - 1.5 * a };
}

let OZET = null;
export async function dipOzetAl() {
  if (OZET) return OZET;
  const r = await fetch(new URL("dip_ozet.json", import.meta.url), { cache: "no-cache" });
  if (!r.ok) throw new Error(r.status);
  return (OZET = await r.json());
}

const yuzde = (x) => x == null ? "–" : `%${Math.round(x * 100)}`;
const tl = (r) => r == null ? "–" : `${r > 0 ? "+" : r < 0 ? "−" : ""}${Math.abs(Math.round(r * 100))} ₺`;
const fiyatY = (x) => (x >= 10 ? x.toLocaleString("tr-TR", { maximumFractionDigits: 2 }) : x >= 1 ? x.toLocaleString("tr-TR", { maximumFractionDigits: 4 }) : x.toPrecision(4).replace(".", ","));

/** Geçmiş sonuç tablosu + risk + açıklama (Coin kartı ve Fırsatlar bölümü ortak). */
export function gecmisBolumu(o) {
  const hk = Object.keys(o.h);
  const yaradi = hk.flatMap((k) => ["DA", "DB"].filter((kod) => o.h[k][kod]?.[9]).map((kod) => `${KOD_AD[kod]} ${k}`));
  const hepsiZarar = hk.every((k) => ["DA", "DB", "D0"].every((kod) => (o.h[k][kod]?.[3] ?? 0) < 0));
  const hukum = yaradi.length
    ? el("p", { class: "sim-not" }, `✅ Geçmişte işe yarayan: ${yaradi.join(", ")}.`)
    : el("p", { class: "sim-uyari" }, hepsiZarar
      ? "⚠️ 2025'ten bu yana dipteki coinleri almak, hangi yolla ve hangi hedefle olursa olsun, ortalamada zarar ettirdi. Hiçbir yol rastgele alımdan kesin olarak iyi değil."
      : "⚠️ Hiçbir yol önceden yazılan şartların hepsini geçemedi (kârlı, rastgeleden kesin iyi, iki yılda da iyi).");
  const satir = (kod) => el("tr", { class: kod === "D0" ? "taban" : "" }, el("td", {}, KOD_AD[kod]),
    ...hk.map((k) => { const x = o.h[k][kod]; return el("td", { class: x?.[3] > 0 ? "pozitif" : x?.[3] < 0 ? "negatif" : "" }, x ? tl(x[3]) : "–"); }));
  const isabet = (kod) => el("tr", {}, el("td", {}, el("small", {}, "hedefe ulaştı")), ...hk.map((k) => el("td", {}, el("small", {}, yuzde(o.h[k][kod]?.[1])))));
  const r = o.risk;
  return [hukum,
    el("div", { class: "tablo-kap" }, el("table", { class: "yr-tablo" },
      el("thead", {}, el("tr", {}, el("th", {}, "100 ₺ riske"), ...hk.map((k) => el("th", {}, k)))),
      el("tbody", {}, satir("DA"), isabet("DA"), satir("DB"), isabet("DB"), satir("D0")))),
    el("small", { class: "soluk" }, `Ocak 2025 – ${new Date(o.test_son + "T00:00:00Z").toLocaleDateString("tr-TR", { day: "numeric", month: "long", year: "numeric" })} arası, her işlemde 100 ₺ riske edilseydi işlem başına ortalama kazanç ya da kayıp (komisyon düşülmüş).`),
    el("div", { class: "sim-uyari" }, el("b", {}, "⚠️ Toparlanmama riski"),
      el("p", {}, `Geçmişte dibe düşen ${r.olay.toLocaleString("tr-TR")} coinde, sonraki 1 yıl içinde:`),
      el("ul", { class: "yr-notlar" },
        el("li", {}, `2 katına çıkan: %${Math.round(r.iki_kat * 100)}`),
        el("li", {}, `Yarı yarıya daha düşen: %${Math.round(r.yari * 100)}`),
        el("li", {}, `Borsadan çıkarılan: %${Math.round(r.cikti * 100)}`)),
      el("small", {}, "Bazıları önce düşüp sonra 2 katına çıktı; bu yüzden toplam %100'ü geçer.")),
    acilir("ℹ️ Nasıl hesaplandı?",
      el("p", {}, "\"Dipte\": fiyat son 1 yılın en yükseğinin yarısı ya da altında. A) Destekte alım: fiyat son 90 günün en düşüğüne %3 yaklaşıp onun üstünde kapanınca ertesi gün alınır; stop o desteğin biraz altına (yarım ATR) konur. B) Dönüş teyidiyle: kapanış son 20 günün en yükseğini aşınca ertesi gün alınır; stop 1,5 ATR."),
      el("p", {}, "Hedef stop mesafesinin 1-4 katı. 50 günde ne hedef ne stop gelirse 50. günün kapanışından çıkılır. 717 coinin geçmişi (borsadan çıkarılanlar dahil) kullanıldı; kurallar sonuçlar görülmeden yazıldı (2019-2024 ayar, 2025 sonrası sınav).")),
  ];
}

/** Coin sayfası kartı: coin dipteyse gösterilir; değilse null. */
export function dipKart(sembol, m1) {
  const d = dipDurumu(m1);
  if (!d?.dipte) return null;
  const baz = sembol.replace(/USDT$/, "");
  const ic = el("div", {}, el("p", { class: "soluk" }, "Yükleniyor…"));
  const kart = el("details", { class: "kart dip" },
    el("summary", {}, "📉 Dipten alım", el("small", { class: "soluk" }, ` · zirveden %${Math.round(d.dusus * 100)} aşağıda`)), ic);
  kart.addEventListener("toggle", async () => {
    if (!kart.open || kart.dataset.yuklendi) return;
    kart.dataset.yuklendi = "1";
    const durum = [
      el("p", {}, `${baz} son 1 yılın en yükseğinden (${fiyatY(d.zirve)}) %${Math.round(d.dusus * 100)} düşmüş.`),
      el("div", { class: "dip-durum" },
        el("div", { class: d.A ? "pozitif" : "" }, el("b", {}, d.A ? "✅ A) Destekte" : "A) Destekte: henüz değil"),
          el("small", {}, d.A ? `Fiyat 90 günlük desteğe (${fiyatY(d.l90)}) dayandı. Olası stop: ${fiyatY(d.stopA)}`
            : `90 günlük destek ${fiyatY(d.l90)} (fiyat %${Math.round(d.destekUzak * 100)} yukarıda)`)),
        el("div", { class: d.B ? "pozitif" : "" }, el("b", {}, d.B ? "✅ B) Dönüş teyidi var" : "B) Dönüş teyidi: henüz yok"),
          el("small", {}, d.B ? `20 günlük zirve (${fiyatY(d.h20)}) aşıldı. Olası stop: ${fiyatY(d.stopB)}`
            : `Teyit için günlük kapanış ${fiyatY(d.h20)} üstüne çıkmalı`))),
    ];
    try { ic.replaceChildren(...durum, ...gecmisBolumu(await dipOzetAl())); }
    catch { ic.replaceChildren(...durum, el("p", { class: "soluk" }, "Geçmiş sonuçlar şu an açılamadı.")); }
  });
  return kart;
}

/** Fırsatlar bölümü: taranmış coinlerden dipte olanlar (tara() sonucundaki dip alanı). */
export function dipAdaylariKart(evrenAl) {
  const ic = el("div", {}, el("p", { class: "soluk" }, "Yükleniyor…"));
  const kart = el("details", { class: "kart dip" }, el("summary", {}, "📉 Dipten alım adayları"), ic);
  kart.addEventListener("toggle", async () => {
    if (!kart.open) return;
    try {
      const [ev, o] = await Promise.all([evrenAl(), dipOzetAl().catch(() => null)]);
      const l = (ev?.satirlar || []).filter((x) => x.dip?.dipte && x.tur === "kripto" && x.hacim24 >= 1e6)
        .sort((a, b) => (b.dip.A + b.dip.B) - (a.dip.A + a.dip.B) || b.dip.dusus - a.dip.dusus);
      const satir = (x) => el("tr", {},
        el("td", {}, el("a", { href: `#/coin?sembol=${x.sembol}` }, x.baz)),
        el("td", { class: "negatif" }, `−%${Math.round(x.dip.dusus * 100)}`),
        el("td", {}, x.dip.A ? "✅" : "–"), el("td", {}, x.dip.B ? "✅" : "–"));
      ic.replaceChildren(
        el("p", { class: "soluk" }, `Zirvesinden %50+ düşmüş ${l.length} coin. A = destekte, B = dönüş teyidi var. Coine dokununca ayrıntısı açılır.`),
        l.length ? el("div", { class: "tablo-kap" }, el("table", { class: "yr-tablo" },
          el("thead", {}, el("tr", {}, el("th", {}, "Coin"), el("th", {}, "Zirveden"), el("th", {}, "A"), el("th", {}, "B"))),
          el("tbody", {}, ...l.slice(0, 40).map(satir)))) : el("p", {}, "Şu an dipte coin yok (ya da tarama yapılmadı)."),
        l.length > 40 ? el("small", { class: "soluk" }, `İlk 40 gösteriliyor (toplam ${l.length}).`) : null,
        ...(o ? gecmisBolumu(o) : []));
    } catch { ic.replaceChildren(el("p", { class: "soluk" }, "Liste şu an açılamadı. Önce yukarıdan Tara'ya bas.")); }
  });
  return kart;
}
