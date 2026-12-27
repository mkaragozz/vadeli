/* Tarama (#/tarama) ve Analiz (#/analiz) ekranlarını ilk açılışta kurar. Telefon ve bilgisayar panosu ortak. */
import { ekranKur as taramaKur } from "./tarama.js";
import { ekranKur as analizKur, alarmIzle, alarmlar } from "./analiz.js";
import { ekranKur as firsatKur } from "./firsat.js";
import { ekranKur as coinKur } from "./coin.js";
import { ekranKur as haberKur } from "./haberler.js";
import { nabizKur } from "./nabiz.js";

const kurulu = {};
async function istatistikAl() {
  try { const r = await fetch(new URL("tarama_istatistik.json", import.meta.url), { cache: "no-cache" }); return r.ok ? r.json() : null; }
  catch { return null; }
}
async function kontrol() {
  const h = location.hash || "#/firsat";  // varsayılan ekran
  if ((h.startsWith("#/tarama") || h.startsWith("#/piyasa")) && !kurulu.tarama && document.getElementById("taramaKok")) {
    kurulu.tarama = taramaKur(document.getElementById("taramaKok"), {});
    const ist = await istatistikAl();
    if (ist) kurulu.tarama.istatistik(ist);
  }
  if ((h.startsWith("#/firsat") || document.getElementById("firsatAyarKok")) && !kurulu.firsat && document.getElementById("firsatKok")) {
    kurulu.firsat = firsatKur(document.getElementById("firsatKok"));
  }
  if ((h.startsWith("#/tarama") || h.startsWith("#/piyasa")) && !kurulu.nabiz && document.getElementById("nabizKok")) {
    kurulu.nabiz = true; nabizKur(document.getElementById("nabizKok"));
  }
  if (h.startsWith("#/haberler") && !kurulu.haber && document.getElementById("haberKok")) {
    kurulu.haber = haberKur(document.getElementById("haberKok"));
  }
  if (h.startsWith("#/coin") && !kurulu.coin && document.getElementById("coinKok")) {
    kurulu.coin = coinKur(document.getElementById("coinKok"));
  }
  if (h.startsWith("#/analiz") && !kurulu.analiz && document.getElementById("analizKok")) analizKurulum();
}
function analizKurulum() {
  if (!kurulu.analiz) kurulu.analiz = analizKur(document.getElementById("analizKok"));
}
// Ortak kısa bildirim (her iki arayüzde #bildirim kutusu var)
document.addEventListener("analiz-bildirim", (e) => {
  const t = document.getElementById("bildirim");
  if (!t) return;
  t.textContent = e.detail; t.classList.remove("gizli");
  clearTimeout(t._z); t._z = setTimeout(() => t.classList.add("gizli"), 6000);
});
window.addEventListener("hashchange", kontrol);
// Telefonda gelişmiş sinyal listesi yalnız açılınca kurulur (50 coini tarar)
document.getElementById("analizAc")?.addEventListener("toggle", (e) => { if (e.target.open) analizKurulum(); });
kontrol();
if (alarmlar().some((x) => x.durum !== "teyit" && x.durum !== "iptal")) alarmIzle(); // bekleyen alarm varsa hangi sekmede olursa olsun izle
