/* 🧮 İşlem hesaplayıcı (basit): giriş, stop, tutar, kaldıraç → stopta ne kaybedersin, 1:1-1:4 hedeflerde ne kazanırsın,
 * likidasyon nerede; hesap ve risk ayarına göre ne kadarlık pozisyon açmalısın. Emir göndermez. */
import { el } from "./tarama.js";
import { likidasyon } from "./strateji.js";

export const MALIYET = 0.003;   // al + sat: komisyon + kayma (pozisyon büyüklüğü üzerinden)
const MMR = 0.005;              // Binance vadeli bakım teminatı (küçük pozisyonlar için tipik)

/** Saf hesap. yon: 1 al (long), -1 sat (short). tutar: teminat (USDT). Hatalı girişte {hata}. */
export function islemHesap({ yon, giris, stop, tutar, kaldirac = 1, hesap = 0, risk = 0 }) {
  if (!(giris > 0) || !(stop > 0) || !(tutar > 0) || !(kaldirac >= 1)) return { hata: "Giriş, stop ve tutar sıfırdan büyük olmalı." };
  if (yon === 1 && stop >= giris) return { hata: "Alımda (yükseliş) stop, giriş fiyatının ALTINDA olmalı." };
  if (yon === -1 && stop <= giris) return { hata: "Satışta (düşüş) stop, giriş fiyatının ÜSTÜNDE olmalı." };
  const mesafe = Math.abs(giris - stop), stopYuzde = mesafe / giris, poz = tutar * kaldirac;
  const kayip = poz * (stopYuzde + MALIYET);
  const hedefler = [1, 2, 3, 4].map((k) => ({ k, fiyat: giris + yon * k * mesafe, yuzde: k * stopYuzde, kazanc: poz * (k * stopYuzde - MALIYET) }));
  const liq = kaldirac > 1 ? likidasyon(giris, yon, kaldirac, MMR) : null;
  const liqOnce = liq != null && (yon === 1 ? liq >= stop : liq <= stop);   // likidasyon stoptan önce gelir
  const riskUsdt = hesap > 0 && risk > 0 ? hesap * risk / 100 : null;
  const onerilenPoz = riskUsdt ? riskUsdt / (stopYuzde + MALIYET) : null;
  return { mesafe, stopYuzde, poz, kayip, kayipHesap: hesap > 0 ? kayip / hesap : null, hedefler, liq, liqOnce, riskUsdt, onerilenPoz,
    onerilenTeminat: onerilenPoz ? onerilenPoz / kaldirac : null };
}

const fiyatM = (x) => (x == null || !isFinite(x) ? "-" : x >= 1000 ? x.toLocaleString("tr-TR", { maximumFractionDigits: 2 })
  : x >= 1 ? String(+x.toPrecision(5)) : String(+x.toPrecision(4)));
const yz = (x) => (x == null || !isFinite(x) ? "-" : (x > 0 ? "+" : "") + (x * 100).toFixed(1).replace(".", ",") + "%");
const para = (x) => (x == null || !isFinite(x) ? "-" : Math.abs(x).toLocaleString("tr-TR", { maximumFractionDigits: Math.abs(x) >= 100 ? 0 : 2 }) + " $");

/** Hesaplayıcı kutusu. ayar(): {hesap, risk} döndürür. Döner {kutu, doldur({yon, giris, stop, sembol})}. */
export function hesaplayici(ayar) {
  const d = { yon: 1, giris: "", stop: "", tutar: 100, kaldirac: 1, sembol: "" };
  try { Object.assign(d, JSON.parse(localStorage.getItem("hesaplayici") || "{}")); } catch { /* yok */ }
  const kaydet = () => { try { localStorage.setItem("hesaplayici", JSON.stringify(d)); } catch { /* dolu */ } };
  const sonuc = el("div", { class: "hs-sonuc" });
  const baslik = el("summary", {}, "🧮 İşlem hesaplayıcı");
  const yonBtn = (v, t) => el("button", { type: "button", "data-y": v, class: "hs-yon", onclick: () => { d.yon = v; kaydet(); ciz(); } }, t);
  const yonlar = el("div", { class: "bolumler hs-yonlar" }, yonBtn(1, "📈 Al (yükseliş)"), yonBtn(-1, "📉 Sat (düşüş)"));
  const alan = (ad, etiket, ek = {}) => el("label", {}, etiket, el("input", { type: "number", inputmode: "decimal", step: "any", min: "0", value: d[ad], "data-a": ad, ...ek,
    oninput: (e) => { d[ad] = e.target.value === "" ? "" : +e.target.value; kaydet(); hesapla(); } }));
  const kalSec = el("select", { "aria-label": "Kaldıraç", onchange: (e) => { d.kaldirac = +e.target.value; kaydet(); hesapla(); } },
    [1, 2, 3, 5, 10, 20].map((k) => el("option", { value: k }, k === 1 ? "Kaldıraçsız (1x)" : `${k}x kaldıraç`)));
  const kutu = el("details", { class: "kart hesaplayici" }, baslik,
    yonlar,
    el("div", { class: "form hs-form" }, alan("giris", "Giriş fiyatı"), alan("stop", "Stop fiyatı"), alan("tutar", "Yatıracağın tutar (USDT)"),
      el("label", {}, "Kaldıraç", kalSec)),
    sonuc,
    el("p", { class: "not" }, "Kayıp ve kazançlara komisyon + kayma (%0,3) dahildir. Likidasyon yaklaşık değerdir (izole teminat, bakım oranı %0,5)."));

  function ciz() {
    kutu.querySelectorAll(".hs-yon").forEach((b) => b.classList.toggle("secili", +b.dataset.y === d.yon));
    kutu.querySelectorAll("input[data-a]").forEach((i) => { i.value = d[i.dataset.a]; });
    kalSec.value = String(d.kaldirac);
    baslik.textContent = d.sembol ? `🧮 İşlem hesaplayıcı · ${d.sembol}` : "🧮 İşlem hesaplayıcı";
    hesapla();
  }
  function hesapla() {
    const { hesap, risk } = ayar();
    if (d.giris === "" || d.stop === "") { sonuc.replaceChildren(el("p", { class: "soluk" }, "Giriş ve stop fiyatını yaz; sonuç burada görünür.")); return; }
    const r = islemHesap({ yon: d.yon, giris: +d.giris, stop: +d.stop, tutar: +d.tutar, kaldirac: d.kaldirac, hesap, risk });
    if (r.hata) { sonuc.replaceChildren(el("p", { class: "negatif" }, "⚠️ " + r.hata)); return; }
    sonuc.replaceChildren(...[   // replaceChildren boş değeri "null" yazısına çevirir: boşlar ayıklanır
      el("div", { class: "hs-ozet" },
        el("div", {}, el("span", {}, "Pozisyon"), el("b", {}, para(r.poz)), el("i", {}, d.kaldirac > 1 ? `${para(+d.tutar)} × ${d.kaldirac}` : "kaldıraçsız")),
        el("div", { class: "kotu" }, el("span", {}, "Stopta kayıp"), el("b", {}, "−" + para(r.kayip)),
          el("i", {}, `fiyat ${yz(-d.yon * r.stopYuzde)}` + (r.kayipHesap != null ? ` · hesabın %${(r.kayipHesap * 100).toFixed(1).replace(".", ",")}` : "")))),
      el("table", { class: "hs-tablo" },
        el("thead", {}, el("tr", {}, el("th", {}, "Hedef"), el("th", {}, "Fiyat"), el("th", {}, "Kazanç"))),
        el("tbody", {}, ...r.hedefler.map((h) => el("tr", {}, el("td", {}, el("b", {}, `1:${h.k}`)),
          el("td", {}, fiyatM(h.fiyat), el("small", {}, yz(d.yon * h.yuzde))), el("td", { class: "pozitif" }, "+" + para(h.kazanc)))))),
      r.liq != null ? el("p", { class: r.liqOnce ? "negatif hs-uyari" : "soluk" },
        r.liqOnce ? `⛔ Likidasyon (${fiyatM(r.liq)}) stoptan önce geliyor: stop çalışmadan teminatın tamamı gider. Kaldıracı düşür.`
          : `Likidasyon yaklaşık ${fiyatM(r.liq)} · stop ondan önce geliyor ✓`) : null,
      r.onerilenPoz ? el("p", { class: "hs-oneri" }, `💡 Ayarındaki risk (hesabın %${String(risk).replace(".", ",")}'i = ${para(r.riskUsdt)}) için bu stopla en fazla `,
        el("b", {}, `${para(r.onerilenPoz)} pozisyon`), d.kaldirac > 1 ? ` (teminat ${para(r.onerilenTeminat)})` : "", " açmalısın.",
        r.poz > r.onerilenPoz * 1.05 ? el("span", { class: "negatif" }, " Şu anki tutar bunun üstünde.") : null) : null].filter(Boolean));
  }
  ciz();
  return {
    kutu,
    doldur({ yon, giris, stop, sembol }) {
      Object.assign(d, { yon, giris: +(+giris).toPrecision(6), stop: +(+stop).toPrecision(6), sembol: sembol || "" }); kaydet();
      kutu.open = true; ciz();
      kutu.scrollIntoView({ behavior: "smooth", block: "start" });
    },
    yenile: hesapla,
  };
}
