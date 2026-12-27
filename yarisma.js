/* 🏆 Yöntem yarışması (Aşama 4): bilgisayar araştırmasının (bilgisayar/vadeli/yarisma.py, DENEYLER.md §12 / D21) sonucu.
 * Bütün yöntemler aynı giriş/stop/hedef kuralıyla, hiç görülmemiş dönemde (2025-01 → 2026-09) karşılaştırıldı.
 * Veri: yarisma_ozet.json (alanlar: n, isabet, ort_r, ort_r_2025, ort_r_2026, ort_r_egitim, t, gecti). Kapalı başlar; açılınca yüklenir.
 */
import { el, acilir } from "./tarama.js";

const KISA_AD = { Y0: "Rastgele giriş", Y1: "Şu anki yöntem", Y2: "Teyitli formasyonlar", Y3: "Ayna (benzer grafik)",
  Y4: "Kaos (Hurst + entropi)", Y5: "Korku endeksi", Y6: "Hacim patlaması", Y7: "Eski kırılım stratejisi" };
const HUCRE = [["1d|long", "Günlük ▲ Long"], ["1d|short", "Günlük ▼ Short"], ["4h|long", "4 saat ▲ Long"], ["4h|short", "4 saat ▼ Short"]];
const yuzde = (x) => x == null ? "–" : `%${Math.round(x * 100)}`;
const tl = (r) => r == null ? "–" : `${r > 0 ? "+" : r < 0 ? "−" : ""}${Math.abs(Math.round(r * 100))} ₺`;

export function yarismaKart() {
  const ic = el("div", { class: "yr-ic" }, el("p", { class: "soluk" }, "Yükleniyor…"));
  const kart = el("details", { class: "kart yarisma" }, el("summary", {}, "🏆 Yöntem yarışması"), ic);
  let veri = null, secili = "1d|short";
  kart.addEventListener("toggle", async () => {
    if (!kart.open || veri) return;
    try {
      const r = await fetch(new URL("yarisma_ozet.json", import.meta.url), { cache: "no-cache" });
      if (!r.ok) throw new Error(r.status);
      veri = await r.json();
      ciz();
    } catch { ic.replaceChildren(el("p", { class: "soluk" }, "Yarışma sonuçları şu an açılamadı. İnternet bağlantısını kontrol edip tekrar aç.")); }
  });

  function ciz() {
    const kazananlar = HUCRE.filter(([k]) => veri.hucreler[k]?.kazanan).map(([k, ad]) => `${ad}: ${KISA_AD[veri.hucreler[k].kazanan]}`);
    const hukum = kazananlar.length
      ? el("div", { class: "yr-hukum gecti" }, el("b", {}, "✅ Kazanan var"), el("p", {}, kazananlar.join(" · ")))
      : el("div", { class: "yr-hukum" }, el("b", {}, "Sonuç: kazanan yok"),
        el("p", {}, "Hiçbir yöntem, hiç görülmemiş dönemde (Ocak 2025 – Eylül 2026) kuralların hepsini geçemedi. Bu yüzden uygulama şu anki hesabı kullanmaya devam ediyor."));
    const sekme = el("div", { class: "bolumler yr-sekme" }, ...HUCRE.map(([k, ad]) =>
      el("button", { type: "button", class: k === secili ? "secili" : "", onclick: () => { secili = k; ciz(); } }, ad)));
    const h = veri.hucreler[secili];
    const tek = (x) => x[0] > 0 && (x[3] == null || x[4] == null);   // işlemlerin hepsi tek dönemde: sona
    const satirlar = Object.entries(h?.y || {}).sort((a, b) => (tek(a[1]) - tek(b[1])) || ((b[1][2] ?? -9) - (a[1][2] ?? -9))).map(([kod, x]) => {
      const [n, isabet, r, r25, r26, , , gecti] = x;
      const tekDonem = tek(x);
      return el("tr", { class: kod === "Y0" ? "taban" : kod === "Y1" ? "mevcut" : "" },
        el("td", {}, KISA_AD[kod] || kod, tekDonem ? el("small", { class: "uyari-isaret", title: "İşlemlerin hepsi tek dönemde" }, " ⚠️") : null,
          gecti ? el("small", { class: "pozitif" }, " ✓ geçti") : null),
        el("td", {}, n.toLocaleString("tr-TR")), el("td", {}, yuzde(isabet)),
        el("td", { class: r > 0 ? "pozitif" : r < 0 ? "negatif" : "" }, tl(r)));
    });
    ic.replaceChildren(hukum, sekme,
      el("div", { class: "tablo-kap" }, el("table", { class: "yr-tablo" },
        el("thead", {}, el("tr", {}, el("th", {}, "Yöntem"), el("th", {}, "İşlem"), el("th", {}, "Tuttu"), el("th", {}, "100 ₺ riske"))),
        el("tbody", {}, ...satirlar))),
      el("small", { class: "soluk" }, "Test dönemi: Ocak 2025 – Eylül 2026 · hedef 1:1 · komisyon düşülmüş. \"100 ₺ riske\": her işlemde 100 ₺ riske edilseydi işlem başına ortalama kazanç ya da kayıp. ⚠️ = işlemlerin hepsi tek dönemde."),
      acilir("🔍 Öne çıkanlar",
        el("ul", { class: "yr-notlar" },
          el("li", {}, "2025–2026'da altcoinler düştü: rastgele alımlar bile işlem başına zarar etti. Hiçbir yöntem long tarafını kâra çeviremedi."),
          el("li", {}, "Günlük short'ta şu anki yöntem ve teyitli formasyonlar kârda ve rastgele short'tan iyi. Ama fark, şans eseri olmadığını söyleyecek kadar büyük değil."),
          el("li", {}, "Korku endeksi short'u çok iyi görünüyor ama işlemlerin hepsi tek bir günden (22 Ocak 2025). Tek olaya güvenilmez."),
          el("li", {}, "Sağlama: aynı yarışma karıştırılmış (anlamsız) veride yapıldı, hiçbir yöntem kazanmadı. Yani yarışma sahte kazanan üretmiyor."))),
      acilir("ℹ️ Nasıl yapıldı?",
        el("p", {}, "717 coinin geçmiş fiyatları (listeden çıkarılanlar dahil) kullanıldı. Kurallar sonuçlar görülmeden yazıldı. Her yöntem 2019–2024 verisiyle ayarlandı, sonra hiç görmediği Ocak 2025 – Eylül 2026'da sınandı."),
        el("p", {}, "Hepsine aynı kural uygulandı: sinyalden sonraki mumda giriş, stop 1,5 ATR, hedef stop mesafesi kadar (1:1). Aynı coinde önceki işlem kapanmadan yenisi açılmadı."),
        el("p", {}, "Kazanmak için bir yöntemin şunların hepsini sağlaması gerekiyordu: en az 200 işlem; rastgele girişten kesin olarak iyi olmak; şu anki yöntemden iyi olmak; 2025'te de 2026'da da rastgeleden iyi olmak; ayar döneminde de rastgeleden iyi olmak.")));
  }
  return kart;
}
