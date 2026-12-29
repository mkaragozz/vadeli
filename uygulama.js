/* BORSA VERİ ANALİSTİ: telefon sürümü (kabuk: sekmeler, Coin grafiği, Pozisyonlarım, kurulum). Tüm veri textContent ile basılır (HTML kaçışı); kayıtlar yalnızca bu cihazda. */
import { benKur, kilavuzAc, selamCiz, tanitimKur } from "./ben.js";
import { simgeIzle } from "./ikon.js";
import * as B from "./binance.js";
import * as S from "./strateji.js";

const $ = (s, k = document) => k.querySelector(s);
const $$ = (s, k = document) => [...k.querySelectorAll(s)];
function el(etiket, oz = {}, ...cocuk) {
  const e = document.createElement(etiket);
  for (const [k, v] of Object.entries(oz || {})) {
    if (v === undefined || v === null || v === false) continue;
    if (k === "class") e.className = v;
    else if (k.startsWith("on")) e.addEventListener(k.slice(2), v);
    else e.setAttribute(k, v === true ? "" : String(v));
  }
  for (const c of cocuk.flat()) if (c !== null && c !== undefined && c !== false) e.appendChild(c instanceof Node ? c : document.createTextNode(String(c)));
  return e;
}
const fmt = {
  f(x) { if (x == null || !isFinite(x)) return "-"; const a = Math.abs(x);
    return a >= 1000 ? x.toLocaleString("tr-TR", { maximumFractionDigits: 2 }) : a >= 1 ? String(+x.toPrecision(6)) : String(+x.toPrecision(5)); },
  d: (x, n = 2) => (x == null || !isFinite(x) ? "-" : Number(x).toFixed(n)),
  y: (x, n = 1) => (x == null || !isFinite(x) ? "-" : (x * 100).toFixed(n) + "%"),
  usd(x) { if (x == null || !isFinite(x)) return "-"; const a = Math.abs(x);
    return a >= 1e9 ? (x / 1e9).toFixed(2) + "B" : a >= 1e6 ? (x / 1e6).toFixed(1) + "M" : a >= 1e3 ? (x / 1e3).toFixed(1) + "K" : x.toFixed(0); },
  zaman: (ms) => new Date(ms).toLocaleString("tr-TR", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" }),
};
const kv = (k, v, sinif) => el("div", {}, el("span", {}, k), el("b", { class: sinif || "" }, v));
const isaret = (x) => (x > 0 ? "pozitif" : x < 0 ? "negatif" : "");
function toast(m, sure = 4000) { const t = $("#bildirim"); t.textContent = m; t.classList.remove("gizli"); clearTimeout(toast.z); toast.z = setTimeout(() => t.classList.add("gizli"), sure); }

// ------------------------------------------------------------------ yerel kayıt (yalnızca bu cihaz)
const depo = {
  al(k, v) { try { const x = localStorage.getItem("vadeli." + k); return x == null ? v : JSON.parse(x); } catch { return v; } },
  koy(k, v) { try { localStorage.setItem("vadeli." + k, JSON.stringify(v)); } catch { /* özel mod */ } },
};
const ayar = () => ({ hesap: 1000, risk_yuzde: 1, max_kaldirac: 5, sembol_sayisi: 50, ...depo.al("ayar", {}) });
const P = S.VARSAYILAN;
const L = S.TF_MS[P.tf];

// ------------------------------------------------------------------ veri (yalnızca gerektiğinde: grafik ve kayıtlı pozisyonlar)
const d = { evren: [], satir: new Map() };
const OPS = { ...P, oi_teyit: false, btc_filtre: false };
async function satirAl(sembol, zorla = false) {
  if (!zorla && d.satir.has(sembol)) return d.satir.get(sembol);
  const satir = S.hazirla(await B.mumlar(sembol, P.tf, 1000), OPS, null);
  d.satir.set(sembol, satir);
  return satir;
}
async function sembolListesi() {
  if (d.evren.length) return;
  try {
    const onbellek = depo.al("evren", null);
    if (onbellek && Date.now() - onbellek.t < 24 * 3600e3) d.evren = onbellek.liste;
    else { d.evren = await B.evren(100); depo.koy("evren", { t: Date.now(), n: 100, liste: d.evren }); }
    $("#sembolListe").replaceChildren(...d.evren.map((e) => el("option", { value: e.sembol })));
  } catch { /* liste yoksa elle yazılır */ }
}

// ------------------------------------------------------------------ yönlendirme (eski adresler yeni sekmelere gider)
const ESKI = { analiz: "coin", grafik: "coin", tarama: "piyasa", sinyaller: "firsat", pozisyonlar: "ben", ayarlar: "ben" };
function rota() {
  const h = location.hash.replace(/^#\/?/, "") || "firsat";
  const [ham, q] = h.split("?");
  return { ad: ESKI[ham] || ham, p: new URLSearchParams(q || "") };
}
function ekranYenile() {
  const { ad, p } = rota();
  const hedef = $("#s-" + ad) ? ad : "firsat";
  $$(".ekran").forEach((e) => e.classList.add("gizli"));
  $("#s-" + hedef).classList.remove("gizli");
  $$("#sekmeler a").forEach((a) => a.classList.toggle("secili", a.dataset.sekme === hedef));
  if (hedef === "coin") { sembolListesi(); grafikAc(p.get("sembol")); }
  if (hedef === "ben") { pozCiz(p); benKur(); if (p.get("k")) { kilavuzAc(p.get("k")); return; } }
  if (hedef === "firsat") selamCiz();
  window.scrollTo(0, 0);
}
window.addEventListener("hashchange", ekranYenile);

// ------------------------------------------------------------------ alt menü: ekrana dokununca saklanır, en alta dokununca çıkar (yalnız telefonda)
(() => {
  const menu = $("#sekmeler"); if (!menu) return;
  const dar = matchMedia("(max-width: 700px)");
  const tut = document.createElement("button");            // ekranın en altında ince, görünmez dokunma şeridi + küçük çizgi
  tut.type = "button"; tut.id = "menuTut"; tut.className = "menu-tut"; tut.setAttribute("aria-label", "Menüyü göster");
  tut.innerHTML = '<span class="menu-tut-cizgi"></span>';
  document.body.appendChild(tut);
  const gizle = (g) => { const x = g && dar.matches; menu.classList.toggle("menu-gizli", x); tut.classList.toggle("gorunur", x); };
  tut.addEventListener("click", (e) => { e.stopPropagation(); gizle(false); });
  menu.addEventListener("click", (e) => { e.stopPropagation(); if (e.target.closest("a")) setTimeout(() => gizle(true), 350); });
  document.addEventListener("click", (e) => {                // sayfada herhangi bir yere dokunma
    if (!dar.matches || menu.contains(e.target) || tut.contains(e.target)) return;
    gizle(true);
  });
  let son = scrollY;
  addEventListener("scroll", () => {                         // aşağı kaydırınca da saklanır; kendiliğinden geri gelmez
    const y = scrollY;
    if (y - son > 12 && y > 80) gizle(true);
    if (Math.abs(y - son) > 12) son = y;
  }, { passive: true });
  dar.addEventListener?.("change", () => gizle(false));
})();

// ------------------------------------------------------------------ grafik
let grafik = null;
function grafikOlustur() {
  if (grafik) return grafik;
  const koyu = getComputedStyle(document.documentElement).colorScheme.includes("dark");
  const chart = LightweightCharts.createChart($("#grafik"), { autoSize: true,
    layout: { background: { color: "transparent" }, textColor: koyu ? "#c9d1d9" : "#1f2328" },
    grid: { vertLines: { color: koyu ? "#1f2a35" : "#eef1f4" }, horzLines: { color: koyu ? "#1f2a35" : "#eef1f4" } },
    timeScale: { timeVisible: true, secondsVisible: false }, localization: { locale: "tr-TR" } });
  grafik = { chart, cizgi: [],
    mum: chart.addCandlestickSeries({ upColor: "#26a69a", downColor: "#ef5350", borderVisible: false, wickUpColor: "#26a69a", wickDownColor: "#ef5350" }),
    ema: chart.addLineSeries({ color: "#f0883e", lineWidth: 2, priceLineVisible: false, lastValueVisible: false }) };
  return grafik;
}
$("#gSembol").addEventListener("change", () => { const s = $("#gSembol").value.trim().toUpperCase(); if (s) location.hash = `#/grafik?sembol=${encodeURIComponent(s)}`; });

// ------------------------------------------------------------------ TradingView penceresi (isteğe bağlı; seçim cihazda saklanır)
let tvSembol = null;
function tvCiz(sembol) {
  $("#tvBag").href = `https://www.tradingview.com/chart/?symbol=${encodeURIComponent("BINANCE:" + sembol + ".P")}`;
  if (depo.al("grafikTuru", "uygulama") !== "tv" || tvSembol === sembol + document.documentElement.dataset.tema) return;
  tvSembol = sembol + document.documentElement.dataset.tema;
  const t = document.documentElement.dataset.tema;
  const koyu = t === "koyu" || t === "karma" || (!t && matchMedia("(prefers-color-scheme: dark)").matches);
  const q = new URLSearchParams({ frameElementId: "tvGrafik", symbol: "BINANCE:" + sembol + ".P", interval: "240", hidesidetoolbar: "1",
    symboledit: "1", saveimage: "0", studies: "[]", theme: koyu ? "dark" : "light", style: "1", timezone: "Europe/Istanbul", locale: "tr",
    withdateranges: "1", allow_symbol_change: "1" });
  $("#tvKutu").replaceChildren(el("iframe", { src: "https://s.tradingview.com/widgetembed/?" + q, title: "TradingView grafiği",
    loading: "lazy", referrerpolicy: "no-referrer", allowfullscreen: true }));
}
function grafikTuru(tur) {
  depo.koy("grafikTuru", tur);
  document.querySelectorAll(".gt-dugme").forEach((b) => b.classList.toggle("secili", b.dataset.tur === tur));
  const tv = tur === "tv";
  $("#grafik").classList.toggle("gizli", tv); $("#grafikBilgi").classList.toggle("gizli", tv);
  $("#tvKutu").classList.toggle("gizli", !tv); $("#tvNot").classList.toggle("gizli", !tv);
  tvCiz($("#gSembol").value || "BTCUSDT");
}
document.querySelectorAll(".gt-dugme").forEach((b) => b.addEventListener("click", () => grafikTuru(b.dataset.tur)));
document.addEventListener("tema-degisti", () => tvCiz($("#gSembol").value || "BTCUSDT"));
grafikTuru(depo.al("grafikTuru", "uygulama"));

async function grafikAc(sembol) {
  sembol = sembol || $("#gSembol").value || "BTCUSDT";
  if (!sembol || !/^[A-Z0-9]{2,30}$/.test(sembol)) return;
  $("#gSembol").value = sembol;
  tvCiz(sembol);
  let satir;
  try { satir = await satirAl(sembol); }
  catch (e) { $("#grafikBilgi").textContent = "Veri alınamadı: " + e.message; return; }
  const g = grafikOlustur();
  const son = satir.slice(-500), sn = (x) => Math.floor(x.t / 1000);
  g.mum.setData(son.map((x) => ({ time: sn(x), open: x.o, high: x.h, low: x.l, close: x.c })));
  const seri = (k) => son.filter((x) => Number.isFinite(x[k])).map((x) => ({ time: sn(x), value: x[k] }));
  g.ema.setData(seri("ema"));
  g.cizgi.forEach((c) => g.mum.removePriceLine(c)); g.cizgi = [];
  const ekle = (fiyat, renk, baslik) => { if (Number.isFinite(fiyat)) g.cizgi.push(g.mum.createPriceLine({ price: fiyat, color: renk, lineWidth: 1, axisLabelVisible: true, title: baslik })); };
  for (const p of depo.al("pozisyonlar", []).filter((p) => p.durum === "acik" && p.sembol === sembol)) {
    const e = S.pozisyonDegerlendir(p, satir, P);
    ekle(p.giris, "#c9d1d9", "poz"); ekle(p.stop, "#f0b429", "stop"); ekle(e.onerilen_stop, "#26a69a", "önerilen"); ekle(e.likidasyon, "#ef5350", "likid.");
  }
  const s = satir[satir.length - 1];
  $("#grafikBilgi").textContent = `${sembol} · 4 saat${B.kaynak.vadeliKapali ? " (spot fiyatı)" : ""} · son fiyat ${fmt.f(s?.c)} · ${s?.rejim > 0 ? "EMA200 üstü (yükseliş eğilimi)" : "EMA200 altı (düşüş eğilimi)"}`;
  g.chart.timeScale().fitContent();
}

// ------------------------------------------------------------------ pozisyonlar (yalnızca bu cihazda)
function pozFormDoldur(x) {
  const f = $("#pozForm");
  f.sembol.value = x.sembol; f.yon.value = x.yon; f.giris.value = x.fiyat; f.notional.value = x.notional.toFixed(2);
  f.kaldirac.value = x.kaldirac; f.stop.value = +x.stop.toPrecision(8);
  f.not.value = `Sinyal ${fmt.zaman(x.zaman)} — giriş fiyatını gerçekleşen fiyatla güncelleyin`;
  location.hash = "#/ben?form=1";
}
$("#pozForm").addEventListener("submit", (e) => {
  e.preventDefault();
  const f = e.target, hata = $("#pozHata");
  const sembol = f.sembol.value.trim().toUpperCase().replace("/", "");
  const giris = +f.giris.value, notional = +f.notional.value, k = +f.kaldirac.value, stop = +f.stop.value, yon = f.yon.value;
  if (!/^[A-Z0-9]{2,30}$/.test(sembol)) { hata.textContent = "Geçersiz sembol"; return; }
  if (!(giris > 0 && notional > 0 && stop > 0 && k >= 1 && k <= 125)) { hata.textContent = "Değerleri kontrol edin"; return; }
  if ((giris - stop) * (yon === "LONG" ? 1 : -1) <= 0) { hata.textContent = "Stop, LONG'da girişin altında, SHORT'ta üstünde olmalı"; return; }
  const liste = depo.al("pozisyonlar", []);
  liste.unshift({ id: Date.now(), sembol, yon, giris, adet: notional / giris, kaldirac: k, stop, ilk_stop: stop,
    acilis: Date.now(), durum: "acik", not: f.not.value.slice(0, 500) });
  depo.koy("pozisyonlar", liste);
  f.reset(); hata.textContent = ""; $("#pozFormKutu").open = false; toast("Pozisyon kaydedildi");
  pozCiz();
});
function pozGuncelle(id, fn) { const l = depo.al("pozisyonlar", []); const p = l.find((x) => x.id === id); if (p) { fn(p); depo.koy("pozisyonlar", l); } pozCiz(); }

let pozYukleniyor = false;
async function pozVeri(liste) {
  // Açık pozisyonların son fiyatı için yalnız o sembollerin mumları alınır
  const eksik = [...new Set(liste.filter((p) => p.durum === "acik").map((p) => p.sembol))].filter((s) => !d.satir.has(s));
  if (!eksik.length || pozYukleniyor) return;
  pozYukleniyor = true;
  await Promise.allSettled(eksik.map((s) => satirAl(s)));
  pozYukleniyor = false;
  pozCiz();
}
function pozCiz(p) {
  if (p && p.get("form")) $("#pozFormKutu").open = true;
  const liste = depo.al("pozisyonlar", []);
  pozVeri(liste);
  const kap = $("#pozListe");
  if (!liste.length) { kap.replaceChildren(el("p", { class: "soluk" }, "Kayıtlı pozisyon yok.")); return; }
  kap.replaceChildren(...liste.map((x) => {
    const acik = x.durum === "acik";
    const e = acik ? S.pozisyonDegerlendir(x, d.satir.get(x.sembol), P) : { pnl: x.pnl, r: x.r, likidasyon: S.likidasyon(x.giris, x.yon === "LONG" ? 1 : -1, x.kaldirac, P.mmr), notlar: [] };
    return el("div", { class: `kart sinyal ${x.yon}` },
      el("div", { class: "ust-satir" }, el("h3", {}, el("span", { class: "yon-" + x.yon }, x.yon), " ", x.sembol),
        el("span", { class: "etiket" + (acik ? " yeni" : "") }, acik ? "açık" : "kapalı")),
      el("div", { class: "izgara" },
        kv("Giriş", fmt.f(x.giris)), kv("Kaldıraç", fmt.d(x.kaldirac, 0) + "x"), kv(acik ? "Son fiyat" : "Kapanış", fmt.f(acik ? e.son_fiyat : x.kapanis_fiyat)),
        kv("K/Z", fmt.d(e.pnl) + " $", isaret(e.pnl)), kv("R katı", e.r == null ? "-" : fmt.d(e.r) + "R", isaret(e.r)),
        kv("Borsadaki stop", fmt.f(x.stop)), kv("Önerilen stop", fmt.f(e.onerilen_stop)), kv("Likidasyon", fmt.f(e.likidasyon))),
      acik ? e.notlar.map((n) => el("div", { class: "poz-uyari" + (/LİKİDASYON|ÇIKIŞ|geçti/.test(n) ? " ciddi" : "") }, n)) : null,
      x.not ? el("p", { class: "soluk" }, "Not: " + x.not) : null,
      el("div", { class: "filtre" },
        acik && e.stop_degisti ? el("button", { class: "kucuk", onclick: () => pozGuncelle(x.id, (p) => { p.stop = e.onerilen_stop; }) }, "Stopu önerilene çektim") : null,
        acik ? el("button", { class: "kucuk ikincil", onclick: () => { const v = +prompt("Borsada girdiğiniz yeni stop:", x.stop); if (v > 0) pozGuncelle(x.id, (p) => { p.stop = v; }); } }, "Stop gir") : null,
        acik ? el("button", { class: "kucuk ikincil", onclick: () => { const v = +prompt("Kapanış fiyatı:", e.son_fiyat ?? x.giris); if (!(v > 0)) return;
          pozGuncelle(x.id, (p) => { const y = p.yon === "LONG" ? 1 : -1; p.durum = "kapali"; p.kapanis_fiyat = v; p.pnl = y * p.adet * (v - p.giris);
            const risk = Math.abs(p.giris - p.ilk_stop) * p.adet; p.r = risk ? p.pnl / risk : null; }); } }, "Kapat") : null,
        el("button", { class: "kucuk tehlike", onclick: () => { if (confirm(`${x.sembol} kaydı silinsin mi?`)) { depo.koy("pozisyonlar", depo.al("pozisyonlar", []).filter((p) => p.id !== x.id)); pozCiz(); } } }, "Sil"),
        el("button", { class: "kucuk ikincil", onclick: () => { location.hash = `#/coin?sembol=${x.sembol}`; } }, "Grafik")));
  }));
}

// ------------------------------------------------------------------ ayarlar ve kurulum

const kurulu = () => matchMedia("(display-mode: standalone)").matches || navigator.standalone === true;
const ios = () => /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
let kurIstegi = null;
// "Yükle" düğmeleri (üst şerit ve Ben > Kurulum): tarayıcı kuruluma izin verince görünür (html.kurulabilir)
window.addEventListener("beforeinstallprompt", (e) => { e.preventDefault(); kurIstegi = e; document.documentElement.classList.add("kurulabilir"); $("#kurBandiDugme").classList.remove("gizli"); bantGoster(); });
window.addEventListener("appinstalled", () => { kurIstegi = null; document.documentElement.classList.remove("kurulabilir"); $("#kurBandi").classList.add("gizli"); });
async function yukle() { if (!kurIstegi) return; kurIstegi.prompt(); await kurIstegi.userChoice; kurIstegi = null; document.documentElement.classList.remove("kurulabilir"); $("#kurBandi").classList.add("gizli"); }
document.addEventListener("click", (e) => { if (e.target.closest?.("#yukleDugme, #kurBandiDugme")) yukle(); });
$("#kurBandiKapat").addEventListener("click", () => { $("#kurBandi").classList.add("gizli"); depo.koy("bantKapali", true); });
function bantGoster() {
  if (kurulu() || depo.al("bantKapali", false)) return;
  $("#kurBandiMetin").textContent = ios() ? "Uygulama olarak kurmak için: Paylaş → Ana Ekrana Ekle" : kurIstegi ? "Borsa Veri Analisti'ni uygulama olarak kur" : "Uygulama olarak kurmak için: tarayıcı menüsü ⋮ → Ana ekrana ekle";
  $("#kurBandi").classList.remove("gizli");
}

// ------------------------------------------------------------------ başlat
if ("serviceWorker" in navigator) navigator.serviceWorker.register("sw.js").catch(() => {});
simgeIzle();
bantGoster();
tanitimKur();
// ❓ düğmesi: açık sekmenin kılavuz bölümüne gider
$("#yardimDugme").addEventListener("click", () => { const { ad } = rota(); location.hash = `#/ben?k=${$("#s-" + ad) ? ad : "firsat"}`; });
ekranYenile();
caches?.keys?.().then((k) => { const v = k.find((x) => x.startsWith("vadeli-")); if (v && $("#uygSurum")) $("#uygSurum").textContent = v.replace("vadeli-", ""); }).catch(() => {});
