/* 🔔 Uyarılar (Aşama 5): uygulama kapalıyken telefona bildirim. GitHub otomatiği (nobetci.yml) 15 dakikada bir tarar,
 * uyarıyı ntfy uygulamasına gönderir. Bu kart: kişisel bildirim kodu üretir, kurulum adımlarını gösterir,
 * dört konuya tek dokunuşla abone olma bağlantısı verir ve son uyarıları listeler.
 * Kod yalnız bu cihazda ve kullanıcının kendi GitHub sırrında (NTFY_ONEK) durur; depoya ve uygulamaya yazılmaz. */
import { el, acilir } from "./tarama.js";
import { veriAl, once } from "./veri_dosya.js";
import { ikon } from "./ikon.js";

// ------------------------------------------------------------------ uygulama açıkken: tarayıcı bildirim izni
/** İzin durumu: "yok" (desteklenmiyor) | "granted" | "default" | "denied" */
export function izinDurumu() { return typeof Notification === "undefined" ? "yok" : Notification.permission; }
const kurulu = () => matchMedia("(display-mode: standalone)").matches || navigator.standalone === true;

async function denemeBildirimi() {
  const baslik = "Borsa Veri Analisti", govde = { body: "Bildirimler açık. Fiyat alarmların böyle görünecek.", tag: "deneme", icon: "ikon-192.png", badge: "ikon-192.png" };
  try {
    const r = await navigator.serviceWorker?.getRegistration?.();
    if (r) { await r.showNotification(baslik, govde); return true; }
    new Notification(baslik, govde); return true;
  } catch { return false; }
}

export function izinBolumu() {
  const kutu = el("div", { class: "izin" });
  function ciz() {
    const d = izinDurumu();
    const rozet = { granted: ["acik", "Açık"], default: ["kapali", "Kapalı"], denied: ["engel", "Engellendi"], yok: ["kapali", "Desteklenmiyor"] }[d];
    const ust = el("div", { class: "ayar-satir" }, ikon("zil", "satir-ikon"),
      el("div", { class: "ayar-metin" }, el("b", {}, "Uygulama açıkken"), el("span", { class: "not" }, "Kurduğun fiyat alarmları ve \"kırılınca haber ver\" uyarıları")),
      el("span", { class: "durum-rozet " + rozet[0] }, rozet[1]));
    const alt = [];
    if (d === "default") alt.push(el("button", { type: "button", onclick: async () => {
      try { await Notification.requestPermission(); } catch { /* eski tarayıcı */ }
      ciz(); if (izinDurumu() === "granted") denemeBildirimi(); } }, "Bildirimlere izin ver"));
    if (d === "granted") alt.push(el("button", { type: "button", class: "ikincil kucuk", onclick: async () => {
      bildir((await denemeBildirimi()) ? "Deneme bildirimi gönderildi" : "Bildirim gösterilemedi"); } }, "Deneme bildirimi gönder"));
    if (d === "denied") alt.push(el("div", { class: "izin-yardim" },
      el("p", {}, "Bildirim izni bu cihazda kapatılmış. Uygulama izni kendisi yeniden isteyemez; telefon ayarından bir kez açman gerekir:"),
      el("ol", {}, ...(kurulu()
        ? ["Ana ekrandaki Borsa Veri Analisti simgesine basılı tut.", "\"Uygulama bilgisi\" (ⓘ) seçeneğine dokun.", "\"Bildirimler\"e dokun ve açık konuma getir.", "Uygulamaya geri dön; bu kart kendiliğinden güncellenir."]
        : ["Chrome'da adres çubuğunun solundaki ayar simgesine dokun.", "\"İzinler\" ya da \"Bildirimler\"e dokun.", "\"İzin ver\"i seç.", "Sayfaya geri dön; bu kart kendiliğinden güncellenir."]).map((x) => el("li", {}, x))),
      el("p", { class: "not" }, "Bu da işe yaramazsa: telefonun Ayarlar > Uygulamalar > Chrome > Bildirimler bölümünün açık olduğundan emin ol.")));
    if (d === "yok") alt.push(el("p", { class: "not" }, "Bu tarayıcı bildirim göstermiyor. iPhone'da önce Paylaş > Ana Ekrana Ekle ile uygulamayı kur."));
    kutu.replaceChildren(ust, ...alt);
  }
  ciz();
  // ayardan dönünce ya da izin değişince yeniden çiz
  document.addEventListener("visibilitychange", () => { if (!document.hidden) ciz(); });
  navigator.permissions?.query?.({ name: "notifications" }).then((p) => { p.onchange = ciz; }).catch(() => {});
  return kutu;
}

export const ANAHTAR = "nobetci:onek";
const DEPO = "https://github.com/mkaragozz/vadeli";
const SIR_URL = DEPO + "/settings/secrets/actions/new";
const DENEME_URL = DEPO + "/actions/workflows/nobetci.yml";
const NTFY_PLAY = "https://play.google.com/store/apps/details?id=io.heckel.ntfy";
export const KONULAR = [
  ["hacim", "Hacim", "Hacim patlaması, 3 gündür artan hacim, hacmin tükenmesi (dağıtım evresi)"],
  ["fiyat", "Fiyat ve fırsat", "Dağıtım bandının kırılması (çöküş başlangıcı ya da yukarı kırılım), yeni güçlü fırsat (%51 ve üstü)"],
  ["piyasa", "Piyasa geneli", "Aşırı korku (20 ve altı) ya da aşırı açgözlülük (80 ve üstü) bölgesine giriş"],
  ["haber", "Önemli haberler", "\"Çok önemli\" haberler ve FED olayından 1 saat önce hatırlatma"],
];
const HARF = "abcdefghijkmnpqrstuvwxyz23456789";   // karışan harfler (l, o, 0, 1) yok

/** Tahmin edilemez kod: "bva-" + 16 rastgele karakter (≈ 80 bit). */
export function kodUret(rastgele = (n) => crypto.getRandomValues(new Uint8Array(n))) {
  return "bva-" + Array.from(rastgele(16), (b) => HARF[b % HARF.length]).join("");
}
export function kodGecerli(k) { return /^bva-[a-z2-9]{16}$/.test(k || ""); }

function kodAl() { try { return localStorage.getItem(ANAHTAR) || ""; } catch { return ""; } }
function kodYaz(k) { try { localStorage.setItem(ANAHTAR, k); } catch { /* dolu */ } }
const bildir = (m) => document.dispatchEvent(new CustomEvent("analiz-bildirim", { detail: m }));
async function kopyala(metin, mesaj) {
  try { await navigator.clipboard.writeText(metin); bildir(mesaj); }
  catch { prompt("Kopyala:", metin); }
}

export function nobetciKart() {
  const kutu = el("div", { class: "kart", id: "uyarilar" });
  const izin = izinBolumu();
  const son = el("div", { class: "nb-son" }, el("p", { class: "not" }, "Son uyarılar yükleniyor…"));
  function ciz() {
    let kod = kodAl();
    if (!kodGecerli(kod)) { kod = kodUret(); kodYaz(kod); }
    const adim = (no, baslik, ...ic) => el("li", { class: "nb-adim" }, el("b", {}, no + ". " + baslik), ...ic);
    const dis = (href, metin, simge = "bag") => el("a", { href, target: "_blank", rel: "noopener", class: "dugme" }, ikon(simge), el("span", {}, metin));
    const kurulum = acilir("Kurulum (bir kez, yaklaşık 5 dakika)",
      el("ol", { class: "nb-adimlar" },
        adim(1, "ntfy uygulamasını yükle", el("p", { class: "not" }, "Ücretsiz, reklamsız. Bildirimleri bu uygulama gösterir."),
          dis(NTFY_PLAY, "Google Play'de ntfy", "kaydet")),
        adim(2, "Kişisel kodunu kopyala", el("p", { class: "not" }, "Bu kod senin bildirim kanalının adı. Kimseyle paylaşma: bilen herkes uyarılarını görebilir."),
          el("div", { class: "dugme-satir" }, el("code", { class: "nb-kod" }, kod),
            el("button", { type: "button", class: "kucuk", onclick: () => kopyala(kod, "Kod kopyalandı") }, ikon("liste"), el("span", {}, "Kopyala")))),
        adim(3, "Kodu GitHub'a sır olarak kaydet",
          el("p", { class: "not" }, "Aşağıdaki düğme GitHub'da \"New secret\" sayfasını açar (GitHub hesabınla giriş yapmış olmalısın)."),
          el("ul", {}, el("li", {}, "Name kutusuna: ", el("code", {}, "NTFY_ONEK"), " ", el("button", { type: "button", class: "kopya ikon-sade", "aria-label": "Kopyala", onclick: () => kopyala("NTFY_ONEK", "Ad kopyalandı") }, ikon("liste"))),
            el("li", {}, "Secret kutusuna: 2. adımda kopyaladığın kod"), el("li", {}, "\"Add secret\"e dokun.")),
          dis(SIR_URL, "GitHub'da sırrı ekle", "kalkan")),
        adim(4, "İstediğin uyarılara abone ol",
          el("p", { class: "not" }, "Her düğme ntfy'ı açar ve o konuya abone olmayı sorar; \"Subscribe\"a dokun. İstemediğin konuya abone olma, o uyarılar sana gelmez."),
          el("div", { class: "nb-konular" }, ...KONULAR.map(([k, ad, acik]) => el("div", { class: "nb-konu" },
            el("a", { href: `ntfy://ntfy.sh/${kod}-${k}`, class: "dugme ikincil-bag" }, ikon("zil"), el("span", {}, ad)),
            el("span", { class: "not" }, acik)))),
          acilir("Düğme ntfy'ı açmazsa",
            el("p", { class: "not" }, "ntfy'da sağ alttaki + düğmesine dokun, konu adını yaz, \"Subscribe\"a dokun. Konu adları:"),
            el("ul", {}, ...KONULAR.map(([k, ad]) => el("li", {}, ad + ": ", el("code", {}, `${kod}-${k}`), " ",
              el("button", { type: "button", class: "kopya ikon-sade", "aria-label": "Kopyala", onclick: () => kopyala(`${kod}-${k}`, "Konu adı kopyalandı") }, ikon("liste"))))))),
        adim(5, "Deneme bildirimi gönder",
          el("p", { class: "not" }, "Düğme GitHub'da nöbetçiyi açar: \"Run workflow\"a dokun, \"mod\" kutusunda \"deneme\"yi seç, yeşil \"Run workflow\"a dokun. 1-2 dakika içinde abone olduğun her konuya bir deneme bildirimi gelir."),
          dis(DENEME_URL, "Deneme bildirimi gönder", "zil"))),
      acilir("Kodu değiştir",
        el("p", { class: "not" }, "Kodu başkası öğrendiyse yenisini üret. Sonra 2-4. adımları yeniden yap (GitHub'daki sırrı güncelle, ntfy'da eski konulardan çık, yenilerine abone ol)."),
        el("button", { type: "button", class: "ikincil kucuk", onclick: () => { if (confirm("Yeni kod üretilsin mi? Eski abonelikler çalışmaz.")) { kodYaz(kodUret()); ciz(); } } }, ikon("yenile"), el("span", {}, "Yeni kod üret"))));
    const nasil = acilir("Nasıl çalışır?",
      el("ul", {},
        el("li", {}, "Uygulama kapalıyken telefon hesap yapamaz. Hesabı GitHub'ın bilgisayarı 15 dakikada bir yapar ve uyarıyı ntfy'a gönderir."),
        el("li", {}, "Kurallar uygulamadakiyle aynı: hacim rozetleri, dağıtım evresi, Fırsatlar'daki %51 süzgeci (yalnız doğrulanmış ya da umut verici sinyaller), korku endeksi, önemli haberler."),
        el("li", {}, "Fırsatlar günlük ve 4 saatlik mum kapanınca bakılır; hacim, bant kırılımı ve haberler her 15 dakikada."),
        el("li", {}, "Aynı coin için aynı uyarı tekrar tekrar gelmez (türüne göre 8 saat - 10 gün ara)."),
        el("li", {}, "Türkiye saatiyle 00:00-08:00 arasında bildirimler sessiz gelir (ses ve titreşim yok)."),
        el("li", {}, "Bir konuda aynı anda 3'ten fazla uyarı olursa fazlası tek bir özet bildirimde toplanır."),
        el("li", {}, "GitHub bazen birkaç dakika gecikebilir; bildirim anlık değildir."),
        el("li", {}, "Henüz yok: büyük likidasyon uyarısı (GitHub'dan ulaşılabilen ücretsiz bir likidasyon kaynağı yok), emir duvarı ve pozisyonlarım uyarıları."),
        el("li", {}, "Uyarı tavsiye değildir; sinyallerin geçmişteki tutma oranı gelecekte aynı çıkmayabilir.")));
    kutu.replaceChildren(el("h3", { class: "kart-baslik" }, "🔔 Bildirimler"), izin,
      el("div", { class: "ayar-satir" }, ikon("saat", "satir-ikon"),
        el("div", { class: "ayar-metin" }, el("b", {}, "Uygulama kapalıyken"),
          el("span", { class: "not" }, "Hacim, fiyat ve fırsat, piyasa ve haber uyarıları ntfy uygulamasıyla gelir. Bir kez kurulum gerekir."))),
      kurulum, son, nasil);
  }
  async function sonCiz() {
    try {
      const { veri, eski } = await veriAl("son.json", { dal: "nobetci", tazeDk: 5 });
      const liste = (veri.uyarilar || []).slice(0, 15);
      const gecikme = (Date.now() / 1000 - veri.guncelleme) / 60;
      const durum = gecikme > 60
        ? el("p", { class: "nb-durum" }, el("span", { class: "durum-nokta sari" }), `Nöbetçi en son ${once(veri.guncelleme * 1000)} çalıştı; normalde 15 dakikada bir çalışır. GitHub geciktiriyor ya da durmuş olabilir.`)
        : el("p", { class: "nb-durum" }, el("span", { class: "durum-nokta yesil" }), `Nöbetçi çalışıyor · son tarama ${once(veri.guncelleme * 1000)}${eski ? " (internet yok, eski kayıt)" : ""}`);
      son.replaceChildren(durum, acilir(`Son uyarılar (${liste.length})`,
        liste.length ? el("ul", { class: "nb-liste" }, ...liste.map((u) => el("li", {},
          el("span", { class: "nb-zaman" }, once(u.t * 1000)), " ",
          u.sembol && /USDT$/.test(u.sembol.split("|")[0]) ? el("a", { href: "#/coin?sembol=" + u.sembol.split("|")[0] }, u.baslik) : el("span", {}, u.baslik),
          el("div", { class: "not" }, u.metin))))
          : el("p", { class: "not" }, "Henüz uyarı yok.")));
    } catch {
      son.replaceChildren(el("p", { class: "nb-durum" }, el("span", { class: "durum-nokta gri" }), "Nöbetçi henüz çalışmadı (ya da internet yok). İlk tarama 15-30 dakika içinde olur."));
    }
  }
  ciz();
  sonCiz();
  return kutu;
}
