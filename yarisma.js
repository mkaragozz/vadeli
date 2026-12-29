/* 🧪 İşlem simülatörü (Fırsatlar bölümü): yöntem karşılaştırması (bilgisayar/vadeli/yarisma.py, DENEYLER.md §12-13), coin bazında
 * sonuçlar ("hangi coinler kâr bıraktı?") ve "geçmişte kazanan coin sonra da kazandı mı?" uyarısı. Tek coin simülasyonu Coin
 * sayfasında (simulator.js). Veri: GitHub otomatiğinin ürettiği yarisma_ozet.json + simulator_coin.json (yoksa uygulamadaki kopya).
 * Yeniden çalıştırma: kullanıcı GitHub'daki "Run workflow" düğmesine basar (uygulamaya anahtar konmaz).
 */
import { el, acilir } from "./tarama.js";
import { ozetAl, coinSonuclari } from "./simulator.js";

export const CALISTIR_URL = "https://github.com/mkaragozz/vadeli/actions/workflows/simulator.yml";
const KISA_AD = { Y0: "Rastgele giriş", Y1: "Şu anki yöntem", Y2: "Teyitli formasyonlar", Y3: "Ayna (benzer grafik)",
  Y4: "Kaos (Hurst + entropi)", Y5: "Korku endeksi", Y6: "Hacim patlaması", Y7: "Eski kırılım stratejisi" };
const HUCRE = [["1d|long", "Günlük ▲ Long"], ["1d|short", "Günlük ▼ Short"], ["4h|long", "4 saat ▲ Long"], ["4h|short", "4 saat ▼ Short"]];
const yuzde = (x) => x == null ? "–" : `%${Math.round(x * 100)}`;
const tl = (r) => r == null ? "–" : `${r > 0 ? "+" : r < 0 ? "−" : ""}${Math.abs(Math.round(r * 100))} ₺`;
const dolarY = (x) => `${x > 0 ? "+" : x < 0 ? "−" : ""}${Math.abs(Math.round(x)).toLocaleString("tr-TR")} $`;
const tarihY = (s) => s ? new Date(s + "T00:00:00Z").toLocaleDateString("tr-TR", { day: "numeric", month: "long", year: "numeric" }) : "?";

export function yarismaKart() {
  const ic = el("div", { class: "yr-ic" }, el("p", { class: "soluk" }, "Yükleniyor…"));
  const kart = el("details", { class: "kart yarisma" }, el("summary", {}, "🧪 İşlem simülatörü"), ic);
  let veri = null, coin = null, secili = "1d|short", coinHucre = "1d|short", coinYontem = "Y1";
  kart.addEventListener("toggle", async () => {
    if (!kart.open || veri) return;
    try {
      veri = await ozetAl();
      coin = await coinSonuclari().catch(() => null);
      ciz();
    } catch { ic.replaceChildren(el("p", { class: "soluk" }, "Simülatör sonuçları şu an açılamadı. İnternet bağlantısını kontrol edip tekrar aç.")); }
  });

  const kalSay = () => { const v = Object.values(veri.kalicilik || {}).filter(Boolean); return [v.filter((x) => x.kalici).length, v.length]; };

  function coinAc(s) {
    const x = String(s || "").toUpperCase().replace(/[^A-Z0-9]/g, "");
    if (x) location.hash = `#/coin?sembol=${x.endsWith("USDT") ? x : x + "USDT"}&sim=1`;
  }

  function ciz() {
    const acik = new Set([...ic.querySelectorAll("details.acilir[open] > summary")].map((x) => x.textContent));
    cizIc();
    for (const d of ic.querySelectorAll("details.acilir")) if (acik.has(d.querySelector("summary")?.textContent)) d.open = true;
  }

  function cizIc() {
    const testSon = Object.values(veri.test_son || {}).sort().pop();
    const donem = `Ocak 2025 – ${testSon ? tarihY(testSon) : "Eylül 2026"}`;
    const ara = el("input", { type: "search", class: "ara-kutu", placeholder: "Coin yaz (ör. SOL)", maxlength: "15", "aria-label": "Simüle edilecek coin",
      onkeydown: (e) => { if (e.key === "Enter") coinAc(ara.value); } });
    const coinSatiri = el("div", { class: "yr-coin-sec" }, ara, el("button", { type: "button", class: "tara-sekme", onclick: () => coinAc(ara.value) }, "▶ Simüle et"));
    const guncel = el("div", { class: "yr-guncel" },
      el("span", {}, `Son güncelleme: ${tarihY(veri.olusturma)}`),
      el("a", { href: CALISTIR_URL, target: "_blank", rel: "noopener", class: "dugme-bag" }, "🔄 Şimdi yeniden çalıştır"));
    const kazananlar = HUCRE.filter(([k]) => veri.hucreler[k]?.kazanan).map(([k, ad]) => `${ad}: ${KISA_AD[veri.hucreler[k].kazanan]}`);
    const hukum = kazananlar.length
      ? el("div", { class: "yr-hukum gecti" }, el("b", {}, "✅ Kazanan yöntem var"), el("p", {}, kazananlar.join(" · ")))
      : el("div", { class: "yr-hukum" }, el("b", {}, "Sonuç: kazanan yöntem yok"),
        el("p", {}, `Hiçbir yöntem, hiç görülmemiş dönemde (${donem}) kuralların hepsini geçemedi. Bu yüzden uygulama şu anki hesabı kullanmaya devam ediyor.`));
    ic.replaceChildren(
      el("p", { class: "soluk" }, "Bir coin yaz: o coinde seçtiğin yöntemle son işlemleri her biri 100 $ ile baştan oynar; her işlemin giriş, stop, hedef ve sonucunu gösterir."),
      coinSatiri, guncel, hukum,
      acilir("🏆 Yöntemlerin karşılaştırması", ...yontemTablosu(donem)),
      acilir("🪙 Hangi coinler kâr bıraktı?", ...coinListesi()),
      acilir("🔍 Öne çıkanlar",
        el("ul", { class: "yr-notlar" },
          el("li", {}, "2025'ten bu yana altcoinler düştü: rastgele alımlar bile işlem başına zarar etti. Hiçbir yöntem long tarafını kâra çeviremedi."),
          el("li", {}, "Günlük short'ta şu anki yöntem ve teyitli formasyonlar kârda ve rastgele short'tan iyi. Ama fark, şans eseri olmadığını söyleyecek kadar büyük değil."),
          el("li", {}, "Hedef 1:3 ve 1:4 ile de denendi (50 günde hedefe ulaşmayan işlem 50. günün kapanışından kapatılarak): yine hiçbir yöntem kazanmadı. Long tarafı her hedefte zarar etti."),
          el("li", {}, "Korku endeksi short'u çok iyi görünüyor ama işlemlerin hepsi tek bir günden (22 Ocak 2025). Tek olaya güvenilmez."),
          el("li", {}, `Geçmişte (2019–2024) kazandıran coinler, 2025'ten sonra çoğunlukla diğer coinlerden daha iyi sonuç vermedi (${kalSay()[1]} denemenin yalnız ${kalSay()[0]} tanesinde verdi). Bir coinin geçmişte kâr bırakmış olması tek başına giriş sebebi değil.`),
          el("li", {}, "Sağlama: aynı hesap karıştırılmış (anlamsız) veride yapıldı, hiçbir yöntem kazanmadı. Yani hesap sahte kazanan üretmiyor."))),
      acilir("ℹ️ Nasıl yapıldı?",
        el("p", {}, `717 coinin geçmiş fiyatları (listeden çıkarılanlar dahil) kullanıldı. Kurallar sonuçlar görülmeden yazıldı. Her yöntem 2019–2024 verisiyle ayarlandı, sonra hiç görmediği ${donem} döneminde sınandı.`),
        el("p", {}, "Hepsine aynı kural uygulandı: sinyalden sonraki mumda giriş, stop 1,5 ATR, hedef stop mesafesi kadar (1:1). Aynı coinde önceki işlem kapanmadan yenisi açılmadı. Komisyon ve kayma düşüldü."),
        el("p", {}, "Kazanmak için bir yöntemin şunların hepsini sağlaması gerekiyordu: en az 200 işlem; rastgele girişten kesin olarak iyi olmak; şu anki yöntemden iyi olmak; 2025'te de 2026'da da rastgeleden iyi olmak; ayar döneminde de rastgeleden iyi olmak."),
        el("p", {}, "\"🔄 Şimdi yeniden çalıştır\": GitHub sayfası açılır, \"Run workflow\" düğmesine basarsın. Yeni verilerle hesap yaklaşık yarım saatte yenilenir (GitHub'a bir kez giriş yapmış olman yeter).")));
  }

  function yontemTablosu(donem) {
    const sekme = el("div", { class: "bolumler yr-sekme" }, ...HUCRE.map(([k, ad]) =>
      el("button", { type: "button", class: k === secili ? "secili" : "", onclick: () => { secili = k; ciz(); } }, ad)));
    const h = veri.hucreler[secili];
    const tek = (x) => x[0] > 0 && (x[3] == null || x[4] == null);   // işlemlerin hepsi tek dönemde: sona
    const satirlar = Object.entries(h?.y || {}).sort((a, b) => (tek(a[1]) - tek(b[1])) || ((b[1][2] ?? -9) - (a[1][2] ?? -9))).map(([kod, x]) => {
      const [n, isabet, r, , , , , gecti] = x;
      return el("tr", { class: kod === "Y0" ? "taban" : kod === "Y1" ? "mevcut" : "" },
        el("td", {}, KISA_AD[kod] || kod, tek(x) ? el("small", { class: "uyari-isaret", title: "İşlemlerin hepsi tek dönemde" }, " ⚠️") : null,
          gecti ? el("small", { class: "pozitif" }, " ✓ geçti") : null),
        el("td", {}, n.toLocaleString("tr-TR")), el("td", {}, yuzde(isabet)),
        el("td", { class: r > 0 ? "pozitif" : r < 0 ? "negatif" : "" }, tl(r)));
    });
    return [sekme,
      el("div", { class: "tablo-kap" }, el("table", { class: "yr-tablo" },
        el("thead", {}, el("tr", {}, el("th", {}, "Yöntem"), el("th", {}, "İşlem"), el("th", {}, "Tuttu"), el("th", {}, "100 ₺ riske"))),
        el("tbody", {}, ...satirlar))),
      el("small", { class: "soluk" }, `Test dönemi: ${donem} · hedef 1:1 · komisyon düşülmüş. "100 ₺ riske": her işlemde 100 ₺ riske edilseydi işlem başına ortalama kazanç ya da kayıp. ⚠️ = işlemlerin hepsi tek dönemde.`)];
  }

  function coinListesi() {
    if (!coin?.c) return [el("p", { class: "soluk" }, "Coin bazında sonuçlar henüz hazır değil.")];
    const sekme = el("div", { class: "bolumler yr-sekme" }, ...HUCRE.map(([k, ad]) =>
      el("button", { type: "button", class: k === coinHucre ? "secili" : "", onclick: () => { coinHucre = k; ciz(); } }, ad)));
    const yontem = el("select", { class: "input", "aria-label": "Yöntem", onchange: (e) => { coinYontem = e.target.value; ciz(); } },
      ...Object.entries(KISA_AD).filter(([k]) => k !== "Y3").map(([k, ad]) => el("option", { value: k, ...(k === coinYontem ? { selected: "" } : {}) }, ad)));
    const [tf, yon] = coinHucre.split("|");
    const tablo = coin.c[`${tf}|${coinYontem}|${yon}`] || {};
    const liste = Object.entries(tablo).filter(([, x]) => x[0] >= 10).sort((a, b) => b[1][3] - a[1][3]);
    const kal = veri.kalicilik?.[`${tf}|${coinYontem}|${yon}`];
    const satir = ([s, x]) => el("tr", {},
      el("td", {}, el("a", { href: `#/coin?sembol=${s}&sim=1` }, s.replace(/USDT$/, ""))),
      el("td", {}, String(x[0])), el("td", {}, `%${Math.round((x[1] / x[0]) * 100)}`),
      el("td", { class: x[3] > 0 ? "pozitif" : x[3] < 0 ? "negatif" : "" }, dolarY(x[3])));
    const kazanan = liste.filter(([, x]) => x[3] > 0).length;
    return [sekme, el("label", { class: "sim-etiket" }, "Yöntem", yontem),
      el("p", { class: "soluk" }, `2025'ten bu yana en az 10 işlemi olan ${liste.length} coinden ${kazanan} tanesi kâr bıraktı (her işlem 100 $). En iyi 10 ve en kötü 5:`),
      el("div", { class: "tablo-kap" }, el("table", { class: "yr-tablo" },
        el("thead", {}, el("tr", {}, el("th", {}, "Coin"), el("th", {}, "İşlem"), el("th", {}, "Tuttu"), el("th", {}, "Toplam"))),
        el("tbody", {}, ...liste.slice(0, 10).map(satir),
          liste.length > 15 ? el("tr", { class: "taban" }, el("td", { colspan: "4" }, "…")) : null,
          ...liste.slice(Math.max(10, liste.length - 5)).map(satir)))),
      kal ? el("p", { class: kal.kalici ? "sim-not" : "sim-uyari" }, kal.kalici
        ? `✅ Bu yöntemde 2019–2024'te kazandıran ${kal.kazanan_coin} coin, 2025'ten sonra da diğerlerinden iyi sonuç verdi (100 ₺ riske işlem başına ${tl(kal.kazanan_test_r)}, diğerleri ${tl(kal.diger_test_r)}). Ama bu sonuç ${kalSay()[1]} denemenin yalnız ${kalSay()[0]} tanesinde çıktı; bir kısmı şans olabilir, tek başına giriş sebebi sayma.`
        : `⚠️ Bu yöntemde 2019–2024'te kazandıran ${kal.kazanan_coin} coin, 2025'ten sonra diğerlerinden daha iyi sonuç vermedi (100 ₺ riske işlem başına ${tl(kal.kazanan_test_r)}, diğerleri ${tl(kal.diger_test_r)}). Yani bu listenin başındakiler gelecekte de kazandıracak diye bir şey yok.`) : null,
      el("small", { class: "soluk" }, "Coine dokununca o coinin simülatörü açılır: son işlemleri giriş, stop ve hedefiyle görürsün.")];
  }

  return kart;
}
