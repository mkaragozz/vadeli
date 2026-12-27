/* 📰 Haberler sekmesi: önemli kripto haberleri (Türkçe), FED faiz haberleri, ekonomi takvimi.
 * Veri GitHub otomatiğinden (haberler.json, 30 dakikada bir). Başlıklar açık kaynak modelle çevrilir; "EN" orijinali gösterir. */
import { el } from "./tarama.js";
import { veriAl, once } from "./veri_dosya.js";

const FED_AD = { indirim: "🟢 FED faiz İNDİRDİ", artis: "🔴 FED faiz ARTIRDI", sabit: "⚪ FED faizi SABİT tuttu", beklenti: "🔮 Faiz beklentisi", genel: "🏛️ FED" };
const SEVIYE = { cok: ["🔥 Çok önemli", "cok"], yuksek: ["⭐ Önemli", "yuksek"], orta: ["", "orta"] };
const SUZGEC = [["hepsi", "Tümü"], ["onemli", "⭐ Önemliler"], ["fed", "🏛️ FED · faiz"], ["binance", "🟡 Binance"], ["tr", "🇹🇷 Türkçe kaynak"]];

export function ekranKur(kok) {
  const d = { suzgec: "hepsi", en: new Set(), ara: "" };
  const ust = el("div", { class: "haber-ust" });
  const fedKutu = el("div");
  const takvimKutu = el("div");
  const liste = el("div", { class: "haber-liste" });
  const cipler = el("div", { class: "cipler haber-suzgec" });
  const ara = el("input", { type: "search", placeholder: "Haberlerde ara (ör. BTC, ETF, hack)", "aria-label": "Haberlerde ara",
    oninput: () => { d.ara = ara.value.trim().toLocaleLowerCase("tr"); listeCiz(); } });
  kok.replaceChildren(ust, fedKutu, takvimKutu,
    el("div", { class: "kart" }, el("h3", { class: "kart-baslik" }, "📰 Önemli haberler (son 3 gün)"), cipler, ara, liste),
    el("p", { class: "alt-uyari" }, "Başlıklar otomatik çeviridir; yanlış çeviri olabilir, \"EN\" ile orijinali gör. Yatırım tavsiyesi değildir."));

  async function yukle(zorla = false) {
    ust.replaceChildren(el("p", { class: "soluk" }, "⏳ Haberler alınıyor…"));
    try {
      const k = await veriAl("haberler.json", { tazeDk: zorla ? 0 : 10 });
      d.veri = k.veri;
      ust.replaceChildren(el("div", { class: "haber-durum" },
        el("span", { class: "soluk" }, `Güncellendi: ${once(k.veri.guncelleme)}` + (k.eski ? " · ⚠️ internet yok, son kayıt gösteriliyor" : "")),
        el("button", { type: "button", class: "tara-sekme yenile-kucuk", onclick: () => yukle(true) }, "Yenile")));
      fedCiz(); takvimCiz(); ciplerCiz(); listeCiz();
      document.dispatchEvent(new CustomEvent("haberler-geldi"));
    } catch {
      ust.replaceChildren(el("div", { class: "kart" }, el("p", {}, "❌ Haberler alınamadı."),
        el("p", { class: "soluk" }, "İnternet bağlantını kontrol edip tekrar dene."),
        el("button", { type: "button", onclick: () => yukle(true) }, "Tekrar dene")));
    }
  }

  function baslik(h) { return d.en.has(h.id) && h.baslik_en ? h.baslik_en : h.baslik_tr || h.baslik_en; }

  function haberSatir(h) {
    const [sAd, sSinif] = SEVIYE[h.onem_seviye] || SEVIYE.orta;
    const enDugme = h.baslik_en && h.baslik_en !== h.baslik_tr
      ? el("button", { type: "button", class: "en-dugme" + (d.en.has(h.id) ? " secili" : ""), "aria-label": "Orijinal İngilizce başlık",
          onclick: () => { d.en.has(h.id) ? d.en.delete(h.id) : d.en.add(h.id); listeCiz(); fedCiz(); } }, d.en.has(h.id) ? "TR" : "EN") : null;
    return el("article", { class: "haber " + sSinif + (h.fed ? " fed-" + h.fed : "") },
      el("div", { class: "haber-rozet" },
        sAd ? el("span", { class: "h-onem " + sSinif }, sAd) : null,
        h.fed && h.fed !== "genel" ? el("span", { class: "h-fed " + h.fed }, FED_AD[h.fed]) : null,
        h.tur === "binance" ? el("span", { class: "h-binance" }, "🟡 Binance duyurusu") : null),
      el("a", { class: "haber-baslik", href: h.link, target: "_blank", rel: "noopener" }, baslik(h)),
      el("div", { class: "haber-alt" },
        el("span", { class: "soluk" }, `${once(h.tarih)} · ${h.kaynak.slice(0, 3).join(", ")}${h.kaynak.length > 3 ? ` +${h.kaynak.length - 3}` : ""}`),
        ...(h.coinler || []).slice(0, 4).map((c) => el("a", { class: "h-coin", href: `#/coin?sembol=${c}USDT` }, c)),
        enDugme));
  }

  function fedCiz() {
    const v = d.veri, hab = v.haberler || [];
    const karar = hab.filter((h) => ["indirim", "artis", "sabit"].includes(h.fed)).sort((a, b) => b.tarih.localeCompare(a.tarih));
    const beklenti = hab.filter((h) => h.fed === "beklenti").sort((a, b) => b.tarih.localeCompare(a.tarih)).slice(0, 3);
    const yaklasan = (v.takvim || []).filter((t) => t.fed && new Date(t.tarih) > Date.now() - 3 * 3600e3).sort((a, b) => a.tarih.localeCompare(b.tarih))[0];
    if (!karar.length && !beklenti.length && !yaklasan) { fedKutu.replaceChildren(); return; }
    fedKutu.replaceChildren(el("div", { class: "kart fed-kart" },
      el("h3", { class: "kart-baslik" }, "🏛️ FED ve faiz"),
      karar.length ? el("div", { class: "fed-karar " + karar[0].fed }, el("b", {}, FED_AD[karar[0].fed]),
        el("a", { href: karar[0].link, target: "_blank", rel: "noopener" }, baslik(karar[0])), el("small", { class: "soluk" }, once(karar[0].tarih)))
        : el("p", { class: "soluk" }, "Son 3 günde FED faiz kararı yok."),
      yaklasan ? el("p", { class: "fed-yaklasan" }, "📅 Sıradaki: ", el("b", {}, yaklasan.olay_tr), " · ", tarihTR(yaklasan.tarih),
        yaklasan.tahmin ? ` · beklenti ${yaklasan.tahmin}` : "", yaklasan.onceki ? ` · önceki ${yaklasan.onceki}` : "") : null,
      beklenti.length ? el("div", { class: "fed-beklenti" }, el("small", { class: "soluk" }, "Faiz beklentisiyle ilgili haberler:"),
        ...beklenti.map((h) => el("a", { href: h.link, target: "_blank", rel: "noopener" }, "• " + baslik(h)))) : null,
      el("p", { class: "not" }, "Faiz indirimi genelde kripto için olumlu, artırımı olumsuz karşılanır; ama piyasa çoğu zaman kararı önceden fiyatlar.")));
  }

  function takvimCiz() {
    const t = (d.veri.takvim || []).filter((x) => new Date(x.tarih) > Date.now() - 12 * 3600e3).sort((a, b) => a.tarih.localeCompare(b.tarih));
    takvimKutu.replaceChildren(el("details", { class: "kart takvim-kart", open: t.length && t.length <= 6 ? true : null },
      el("summary", {}, el("b", {}, `📅 Ekonomi takvimi (ABD, önemli) · ${t.length} olay`)),
      t.length ? el("div", { class: "takvim" }, ...t.map((x) => {
        const sayi = [x.gercek && `açıklanan ${x.gercek}`, x.tahmin && `beklenti ${x.tahmin}`, x.onceki && `önceki ${x.onceki}`].filter(Boolean).join(" · ");
        return el("div", { class: "takvim-olay" + (x.fed ? " fed" : "") },
          el("span", { class: "takvim-zaman" }, "🕙 " + tarihTR(x.tarih)),
          el("b", { class: "takvim-ad" }, x.olay_tr),
          sayi ? el("small", { class: "soluk" }, sayi) : null);
      }))
        : el("p", { class: "soluk" }, "Bu hafta önemli bir veri açıklaması kalmadı."),
      el("p", { class: "not" }, "Saatler Türkiye saatidir. Bu açıklamalar sırasında fiyat sert oynayabilir; stopların çok yakın olmasın.")));
  }

  function ciplerCiz() {
    cipler.replaceChildren(...SUZGEC.map(([k, ad]) => el("button", { type: "button", class: "cip" + (d.suzgec === k ? " secili" : ""),
      onclick: () => { d.suzgec = k; ciplerCiz(); listeCiz(); } }, ad)));
  }

  function listeCiz() {
    const TR = new Set(["Cointelegraph Türkçe", "Koin Finans", "BTCHaber", "Bitcoin Sistemi"]);
    const l = (d.veri?.haberler || []).filter((h) =>
      d.suzgec === "hepsi" ? true : d.suzgec === "onemli" ? h.onem_seviye !== "orta" : d.suzgec === "fed" ? !!h.fed
        : d.suzgec === "binance" ? h.tur === "binance" || h.kaynak.includes("Binance") : h.kaynak.some((k) => TR.has(k)))
      .filter((h) => !d.ara || [h.baslik_tr, h.baslik_en, ...(h.coinler || [])].join(" ").toLocaleLowerCase("tr").includes(d.ara));
    liste.replaceChildren(...(l.length ? l.map(haberSatir) : [el("p", { class: "soluk" }, "Bu seçimde haber yok.")]));
  }

  yukle();
  return { yenile: () => yukle(true) };
}

function tarihTR(t) {
  const x = new Date(t);
  if (isNaN(x)) return t;
  const bugun = new Date(); const yarin = new Date(Date.now() + 864e5);
  const gun = x.toDateString() === bugun.toDateString() ? "Bugün" : x.toDateString() === yarin.toDateString() ? "Yarın"
    : x.toLocaleDateString("tr-TR", { weekday: "short", day: "numeric", month: "short", timeZone: "Europe/Istanbul" });
  return `${gun} ${x.toLocaleTimeString("tr-TR", { hour: "2-digit", minute: "2-digit", timeZone: "Europe/Istanbul" })}`;
}
