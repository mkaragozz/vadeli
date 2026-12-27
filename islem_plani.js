/* 🎯 İşlem planı (Coin sayfası): günlük grafikteki destek/direnç seviyelerinden dört senaryo.
 *   Alım  : (1) direnci günlük kapanışla kırarsa  (2) destek bölgesine inip tutunursa
 *   Short : (3) desteği günlük kapanışla kırarsa  (4) direnç bölgesine çıkıp geçemezse
 * Kırılım senaryolarının başarı oranı, Fırsatlar'daki araştırmanın gerçek ölçümüdür (yüzlerce coin, yıllarca günlük veri).
 * Bölgeden dönüş senaryoları için ayrı bir ölçüm yok; ekranda bu açıkça yazar. Emir gönderilmez. */
import { el, acilir } from "./tarama.js";
import { seviyeler } from "./formasyon.js";

const fm = (x) => (x == null || !isFinite(x) ? "-" : x >= 1000 ? x.toLocaleString("tr-TR", { maximumFractionDigits: 2 })
  : x >= 1 ? x.toLocaleString("tr-TR", { maximumFractionDigits: 4 }) : x.toLocaleString("tr-TR", { maximumSignificantDigits: 4 }));
const yz = (x) => (x == null || !isFinite(x) ? "-" : (x > 0 ? "+" : "") + (x * 100).toFixed(1).replace(".", ",") + "%");

/** Saf hesap (test edilebilir). m = kapanmış günlük mumlar {h,l,c}. */
export function planHesapla(m) {
  const sv = seviyeler(m, 3);
  if (!sv.fiyat || !isFinite(sv.atr)) return null;
  const a = sv.atr, f = sv.fiyat;
  const [r1, r2] = sv.direncler.map((x) => x.fiyat), [s1, s2] = sv.destekler.map((x) => x.fiyat);
  const p = { fiyat: f, atr: a };
  if (r1) {
    const stop = r1 - a;
    p.longKirilim = { seviye: r1, stop, hedef: Math.max(r2 ?? 0, r1 + (r1 - stop)) };   // hedef en az stop mesafesi kadar (1:1)
    const ust = r1 + 0.25 * a;
    p.shortBolge = { alt: r1 - 0.25 * a, ust, stop: r1 + 0.75 * a, hedef: s1 ?? r1 - a, icinde: f >= r1 - 0.25 * a };
  }
  if (s1) {
    const stop = s1 + a;
    p.shortKirilim = { seviye: s1, stop, hedef: Math.min(s2 ?? Infinity, s1 - (stop - s1)) };
    p.longBolge = { alt: s1 - 0.25 * a, ust: s1 + 0.25 * a, stop: s1 - 0.75 * a, hedef: r1 ?? s1 + a, icinde: f <= s1 + 0.25 * a };
  }
  return p;
}

/** Kartı kurar; geçmiş başarı oranları sonradan (istatistik dosyası gelince) doldurulur. */
export function planKart(sembol, m1, durum) {
  const p = planHesapla(m1);
  const baslik = el("h3", { class: "kart-baslik" }, "🎯 İşlem planı (günlük grafik)");
  if (!p || (!p.longKirilim && !p.longBolge)) return el("div", { class: "kart" }, baslik, el("p", { class: "soluk" }, "Bu coin için yeterli destek/direnç seviyesi yok (geçmiş kısa olabilir)."));
  const f = p.fiyat, uz = (x) => yz(x / f - 1), gz = (x, giris) => yz(x / giris - 1);   // uz: şu anki fiyata uzaklık; gz: girişe göre
  const istIc = { long: el("small", { class: "plan-ist" }, "⏳"), short: el("small", { class: "plan-ist" }, "⏳") };
  const istYer = { long: acilir("📜 Geçmişte bu tür kırılımlar ne yaptı?", istIc.long), short: acilir("📜 Geçmişte bu tür kırılımlar ne yaptı?", istIc.short) };
  const alarmBtn = (seviye, yon, not) => el("button", { type: "button", class: "kucuk ikincil plan-alarm", onclick: async (e) => {
    const A = await import("./analiz.js");
    A.alarmEkle({ sembol, seviye, yon, tf: "1d", not }); A.alarmIzle();
    e.target.textContent = "✓ Alarm kuruldu"; e.target.disabled = true;
  } }, `🔔 ${fm(seviye)} için alarm`);
  // Kapalıyken tek satır: başlık + giriş → hedef; dokununca açıklama, stop, geçmiş ve alarm düğmesi
  const senaryo = (sinif, ikon, baslikM, metin, satirlar, ek) => el("details", { class: "plan-senaryo " + sinif },
    el("summary", {}, el("b", {}, `${ikon} ${baslikM}`),
      el("small", { class: "plan-kisa" }, `${satirlar[0][1]} → hedef ${satirlar[2][1].split(" (")[0]} · stop ${satirlar[1][1].split(" (")[0].replace(/ (altı|üstü)$/, "")}`)),
    el("p", {}, metin),
    el("div", { class: "plan-satirlar" }, ...satirlar.map(([ad, deger, s]) => el("div", {}, el("span", {}, ad), el("b", { class: s || "" }, deger)))), ...ek);
  const L = [], S = [];
  if (p.longKirilim) { const k = p.longKirilim; L.push(senaryo("long", "📈", "Kırılımla alım",
    `Günlük mum ${fm(k.seviye)} $ (${uz(k.seviye)}) direncinin üstünde kapanırsa alım düşünülebilir.`,
    [["Giriş", `${fm(k.seviye)} üstü`], ["Stop", `${fm(k.stop)} (${gz(k.stop, k.seviye)})`, "negatif"], ["Hedef", `${fm(k.hedef)} (${gz(k.hedef, k.seviye)})`, "pozitif"]],
    [istYer.long, alarmBtn(k.seviye, "yukari", "Direnç kırılımı (alım)")])); }
  if (p.longBolge) { const b = p.longBolge; L.push(senaryo("long", "🟢", "Alım bölgesi (geri çekilmede)",
    b.icinde ? `Fiyat şu an ${fm(b.alt)} – ${fm(b.ust)} $ destek bölgesinde. Günlük kapanışla bölgenin üstünde tutunursa alım düşünülebilir.`
      : `Fiyat ${fm(b.alt)} – ${fm(b.ust)} $ destek bölgesine (${uz(b.ust)}) inip günlük kapanışla tutunursa alım düşünülebilir.`,
    [["Bölge", `${fm(b.alt)} – ${fm(b.ust)}`], ["Vazgeç / stop", `${fm(b.stop)} altı (${gz(b.stop, b.ust)})`, "negatif"], ["Hedef", `${fm(b.hedef)} (${gz(b.hedef, b.ust)})`, "pozitif"]],
    [acilir("ℹ️ Not", el("small", { class: "plan-ist" }, "Bölgeden dönüşün geçmiş başarı oranı ayrıca ölçülmedi; destek kırılırsa plan geçersiz.")),
      b.icinde ? null : alarmBtn(b.ust, "asagi", "Destek bölgesi (alım)")])); }
  if (p.shortKirilim) { const k = p.shortKirilim; S.push(senaryo("short", "📉", "Kırılımla short",
    `Günlük mum ${fm(k.seviye)} $ (${uz(k.seviye)}) desteğinin altında kapanırsa short düşünülebilir.`,
    [["Giriş", `${fm(k.seviye)} altı`], ["Stop", `${fm(k.stop)} (${gz(k.stop, k.seviye)})`, "negatif"], ["Hedef", `${fm(k.hedef)} (${gz(k.hedef, k.seviye)})`, "pozitif"]],
    [istYer.short, alarmBtn(k.seviye, "asagi", "Destek kırılımı (short)")])); }
  if (p.shortBolge) { const b = p.shortBolge; S.push(senaryo("short", "🔴", "Short bölgesi (tepkide)",
    b.icinde ? `Fiyat şu an ${fm(b.alt)} – ${fm(b.ust)} $ direnç bölgesinde. Üstünde kapanamazsa short düşünülebilir.`
      : `Fiyat ${fm(b.alt)} – ${fm(b.ust)} $ direnç bölgesine (${uz(b.alt)}) çıkıp üstünde kapanamazsa short düşünülebilir.`,
    [["Bölge", `${fm(b.alt)} – ${fm(b.ust)}`], ["Vazgeç / stop", `${fm(b.stop)} üstü (${gz(b.stop, b.alt)})`, "negatif"], ["Hedef", `${fm(b.hedef)} (${gz(b.hedef, b.alt)})`, "pozitif"]],
    [acilir("ℹ️ Not", el("small", { class: "plan-ist" }, "Bölgeden dönüşün geçmiş başarı oranı ayrıca ölçülmedi; direnç kırılırsa plan geçersiz.")),
      b.icinde ? null : alarmBtn(b.alt, "yukari", "Direnç bölgesi (short)")])); }
  const baglam = durum === 1
    ? "Yükseliş eğilimi: alım senaryoları trendle aynı yönde, short daha riskli."
    : "Düşüş eğilimi: short senaryoları trendle aynı yönde; alım için kırılımı beklemek daha güvenli.";
  // Geçmiş ölçüm: günlük destek/direnç kırılımında 1:1 hedefe ulaşma oranı (rastgele girişle karşılaştırmalı)
  import("./analiz.js").then(async (A) => {
    await A.istatistikYukle();
    for (const [yon, yer, ad] of [[1, istIc.long, "direnç kırılımlarında"], [-1, istIc.short, "destek kırılımlarında"]]) {
      const x = A.ist("dd_kirilim", "1d", yon, "1:1"), h = A.ist("dd_kirilim_hacim", "1d", yon, "1:1");
      if (!x) continue;
      yer.textContent = `📜 Geçmişte günlük ${ad} (${x.n.toLocaleString("tr-TR")} olay) fiyatın stoptan önce stop mesafesi kadar kâra ulaşma oranı %${Math.round(x.isabet * 100)}, rastgele girişte %${Math.round(x.rastgele * 100)}.`
        + (h ? ` Kırılım yüksek hacimle gelirse %${Math.round(h.isabet * 100)}.` : "");
    }
  }).catch(() => {});
  return el("div", { class: "kart plan-kart" }, baslik,
    el("p", { class: "soluk" }, `Son kapanış ${fm(f)} $. ${baglam}`),
    el("div", { class: "plan-grup" }, el("h4", { class: "pozitif" }, "Alım (long)"), ...L),
    el("div", { class: "plan-grup" }, el("h4", { class: "negatif" }, "Short"), ...S),
    acilir("ℹ️ Nasıl hesaplanır?", "Stop ve hedef yüzdeleri giriş fiyatına göredir; başlıklardaki yüzdeler şu anki fiyata uzaklıktır. Seviyeler son 200 günün tepe ve diplerinden hesaplanır. Stop seviyesine ulaşılırsa plan geçersizdir. Alarmlar yalnız uygulama açıkken kontrol edilir. Yatırım tavsiyesi değildir."));
}
