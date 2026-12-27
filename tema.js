/* Tema seçimi (telefon ve pano ortak). <head> içinde, CSS'ten hemen sonra yüklenir: sayfa yanlış renkte yanıp sönmez.
 * Seçenekler: otomatik (cihaz ayarı) · açık · koyu · karma (koyu üst/alt çubuk + açık içerik). Seçim yalnız bu cihazda saklanır. */
(function () {
  var SIRA = ["otomatik", "acik", "koyu", "karma"];
  var AD = { otomatik: "Otomatik", acik: "Açık", koyu: "Koyu", karma: "Karma" };
  var IKON = { otomatik: "◐", acik: "☀", koyu: "☾", karma: "◑" };
  function oku() { try { var t = localStorage.getItem("tema"); return SIRA.indexOf(t) >= 0 ? t : "otomatik"; } catch (e) { return "otomatik"; } }
  function uygula(t) {
    var kok = document.documentElement;
    if (t === "otomatik") kok.removeAttribute("data-tema"); else kok.setAttribute("data-tema", t);
    var koyuMu = t === "koyu" || t === "karma" || (t === "otomatik" && window.matchMedia && window.matchMedia("(prefers-color-scheme: dark)").matches);
    var m = document.querySelector('meta[name="theme-color"]');
    if (m) m.setAttribute("content", koyuMu ? "#0b0e11" : "#fff8f0");
    var d = document.getElementById("temaDugme");
    if (d) { d.textContent = IKON[t]; d.title = "Tema: " + AD[t] + " (değiştirmek için dokun)"; d.setAttribute("aria-label", d.title); }
  }
  // Yazı boyutu (Ben > Görünüm): sayfa açılmadan uygulanır
  var BOYUT = { normal: 1, buyuk: 1.12, cokbuyuk: 1.25 };
  function boyutOku() { try { var b = localStorage.getItem("yaziBoyutu"); return BOYUT[b] ? b : "normal"; } catch (e) { return "normal"; } }
  function boyutUygula(b) { if (b === "normal") document.documentElement.removeAttribute("data-boyut"); else document.documentElement.setAttribute("data-boyut", b); }
  boyutUygula(boyutOku());
  // Ben sekmesi buradan seçer (telefon); seçim kaydedilir ve hemen uygulanır
  window.gorunum = {
    tema: oku, boyut: boyutOku, AD: AD, SIRA: SIRA,
    temaSec: function (t) { if (SIRA.indexOf(t) < 0) return; try { localStorage.setItem("tema", t); } catch (e) { /* özel mod */ } uygula(t); },
    boyutSec: function (b) { if (!BOYUT[b]) return; try { localStorage.setItem("yaziBoyutu", b); } catch (e) { /* özel mod */ } boyutUygula(b); window.dispatchEvent(new Event("resize")); }
  };
  uygula(oku());
  document.addEventListener("DOMContentLoaded", function () {
    uygula(oku());
    var d = document.getElementById("temaDugme");
    if (d) d.addEventListener("click", function () {
      var t = SIRA[(SIRA.indexOf(oku()) + 1) % SIRA.length];
      try { localStorage.setItem("tema", t); } catch (e) { /* özel mod */ }
      uygula(t);
      document.dispatchEvent(new CustomEvent("tema-degisti"));
      var b = document.getElementById("bildirim");
      if (b) { b.textContent = "Tema: " + AD[t]; b.classList.remove("gizli"); clearTimeout(b._t); b._t = setTimeout(function () { b.classList.add("gizli"); }, 1800); }
    });
  });
})();
