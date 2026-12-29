/* 👤 Ben sekmesi (telefon): isim, görünüm (tema + yazı boyutu), yedekle / geri yükle / sıfırla, paylaş, kurulum rehberi,
 * kullanma kılavuzu ve terimler. Ayrıca: üstteki ❓ düğmesi, ilk açılış tanıtım kartı ve "Merhaba …" selamı. */
import { el, acilir } from "./tarama.js";
import { nobetciKart } from "./nobetci.js";
import { ikon } from "./ikon.js";

const $ = (s) => document.querySelector(s);
const ADRES = "https://mkaragozz.github.io/vadeli/";
// Yedeğe giren anahtarlar: ayarlar ve kayıtlar. Önbellekler (tarama:v2, vadeli.evren) girmez, yeniden indirilebilir.
const YEDEK_DESEN = /^(firsat:ayar|coin:ayar|hesaplayici|analiz:alarmlar|analiz:ayar|tarama:ayar|tema|yaziBoyutu|profil|tanitim|vadeli\.pozisyonlar|vadeli\.bantKapali|nobetci:onek)$/;

function profil() { try { return JSON.parse(localStorage.getItem("profil") || "{}"); } catch { return {}; } }
function profilYaz(p) { try { localStorage.setItem("profil", JSON.stringify(p)); } catch { /* dolu */ } }
function bildir(metin) { document.dispatchEvent(new CustomEvent("analiz-bildirim", { detail: metin })); }

// ------------------------------------------------------------------ yedek (saf kısımlar test edilebilir)
export function yedekOlustur(depo = localStorage, surum = "") {
  const veri = {};
  for (let i = 0; i < depo.length; i++) { const k = depo.key(i); if (YEDEK_DESEN.test(k)) veri[k] = depo.getItem(k); }
  return { uygulama: "borsa-veri-analisti", surum, tarih: new Date().toISOString(), veri };
}
/** Yedek dosyası metnini doğrular; döner {veri, sayi} ya da {hata}. Tanınmayan anahtarlar yok sayılır. */
export function yedekCoz(metin) {
  if (typeof metin !== "string" || metin.length > 2e6) return { hata: "Dosya çok büyük ya da okunamadı." };
  let o;
  try { o = JSON.parse(metin); } catch { return { hata: "Bu bir yedek dosyası değil (okunamadı)." }; }
  if (!o || o.uygulama !== "borsa-veri-analisti" || typeof o.veri !== "object" || !o.veri) return { hata: "Bu dosya BORSA VERİ ANALİSTİ yedeği değil." };
  const veri = {};
  for (const [k, v] of Object.entries(o.veri)) if (YEDEK_DESEN.test(k) && typeof v === "string" && v.length < 1e6) veri[k] = v;
  return { veri, sayi: Object.keys(veri).length, tarih: o.tarih };
}

// ------------------------------------------------------------------ kılavuz metni
const KILAVUZ = {
  firsat: ["🎯 Fırsatlar", [
    "Alttaki menü, sayfada herhangi bir yere dokununca ya da aşağı kaydırınca saklanır; ekranın en altındaki ince çizgiye dokununca geri gelir.",
    "📉 Dipten alım adayları (Fırsatlar) ve Coin sayfasındaki 📉 Dipten alım kartı: zirvesinden %50+ düşmüş coinlerde A) destekte alım ve B) dönüş teyidiyle alım koşulu şu an var mı, geçmişte ne kadar tuttu ve toparlanmama riski.",
    "İşlem hesaplayıcının altındaki 🧪 İşlem simülatörü: bir coin yazıp ▶ Simüle et'e basınca o coinde seçtiğin yöntemle son 20 işlemi her biri 100 $ ile baştan oynar; her işlemin giriş, stop, hedef ve sonucunu gösterir. Ayrıca yöntemleri karşılaştırır ve hangi coinlerin kâr bıraktığını listeler. 🔄 Şimdi yeniden çalıştır: GitHub sayfası açılır, Run workflow'a basarsın (GitHub'a bir kez giriş yeter).",
    "Uygulama açılınca yüzlerce coini 4 saatlik, günlük, 3 günlük ve haftalık grafikte tarar; geçmişte işe yaramış formasyonları arar.",
    "En üstteki şerit: Bitcoin'in fiyatı, piyasanın genel yönü (coinlerin kaçı artıda), önerilen fırsat sayısı ve korku endeksi.",
    "Tara düğmesi bütün coinleri baştan tarar (birkaç dakika sürebilir; tararken \"Taranıyor…\" yazar). Kartlardaki hacim, Bitcoin ve haber rozetleri ile \"tek işlem gibi\" uyarısı da bu taramadan gelir.",
    "Kısa / Orta / Uzun düğmeleri vadeye göre süzer. Arama kutusuna coin adı yazınca yalnız o coin kalır. Süzgeç: yön, giriş tipi, piyasa ve hacim.",
    "Yalnız kazanma olasılığı %51 ve üstü olanlar gösterilir. Altındakileri görmek istersen Süzgeç'teki kutuyu işaretle.",
    "Her kartta ilk bakışta giriş, stop, önerilen hedef ve kazanma olasılığı görünür; \"normalde\" yazan oran aynı coinlerde rastgele bir günde girilseydi tutma oranıdır. Altın kenarlı kartlar önerilendir. Önerilmeyen kartta nedeni yazar.",
    "\"Ayrıntılar\"a dokununca: kazanırsan ve kaybedersen ne olur, 10 işlemde ortalama sonuç, bütün hedefler (TP1-TP4) tablosu, risk, kaldıraç ve hesabı 2 katına çıkarma hesabı açılır.",
    "Karttaki Hesapla, giriş ve stopu hesaplayıcıya aktarır. Coin adına ya da Coin sayfası'na dokununca o coini ayrıntılı incelersin.",
    "🔔 Kırılınca haber ver: bekleyen kırılım fırsatlarında fiyat seviyeyi geçince uygulama açıkken bildirim gelir.",
    "Uygulama kapalıyken de uyarı almak için: Ben > Bildirimler kartındaki kurulumu bir kez yap (ntfy uygulaması + GitHub sırrı). Hacim, fiyat ve fırsat, piyasa geneli ve önemli haber uyarılarından istediklerine abone olursun."]],
  coin: ["🪙 Coin", [
    "🎯 İşlem planı: günlük grafikteki destek ve dirençlerden dört senaryo çıkar. Alım için \"şu direnci kırarsa\" ya da \"şu bölgeye inip tutunursa\", short için \"şu desteği kırarsa\" ya da \"şu dirençte geri dönerse\". Her birinde giriş, stop ve hedef yazar; dokununca geçmişteki başarı oranı ve 🔔 alarm düğmesi açılır.",
    "50, 100 ve 200 günlük ortalama satırı fiyatın kısa, orta ve uzun vadeli eğilimini gösterir.",
    "Coin adını yaz (BTC, ETH, SOL gibi; sonuna USDT yazman gerekmez) ve 🔍 Tara'ya bas ya da alttaki hazır düğmelerden birine dokun.",
    "Yükselme olasılığı: geçmişte bugünkü gibi bir eğilimdeyken fiyatın 1 gün, 1 hafta ve 1 ay sonra daha yüksek olma oranı. \"normalde\" eğilime bakmadan tüm geçmiştir.",
    "Ne kadar yatıracaksın kutusuna tutarı yaz: her vade kartında stopta ne kaybedeceğin ve her hedefte ne kazanacağın bu tutara göre yazılır.",
    "Her vade kartında 🛑 stop ve 1:1, 1:2, 1:3, 1:4 hedefleri var. Yeşil satır önerilen hedeftir; soluk satırlar olasılığı %51'in altında ya da geçmişte zarar ettirmiş olanlardır.",
    "En üstteki ✅ En uygun satırı tüm vadeler içinden en iyisini söyler. ⏸ yazıyorsa şu an alım için uygun bir hedef yoktur.",
    "Vade kartlarının altında: ⚠️ dağıtım evresi uyarısı (varsa), 📦 hacim, 🔗 Bitcoin'le ilişki, 📊 vadeli verileri (fonlama, açık pozisyon, long/short), 🧱 emir defteri duvarları ve bu coinle ilgili son haberler.",
    "Altta 4 saatlik grafik var. \"📊 TradingView\" düğmesi TradingView'in vadeli grafiğini açar (çizim ve gösterge araçlarıyla). İsteyenler için tüm coinlerin formasyon sinyal listesi (gelişmiş) de var."]],
  piyasa: ["📊 Piyasa", [
    "En çok düşen, en çok yükselen, hacim ve hacim durumu listeleri. 3 ay / 6 ay / 1 yıl düğmeleri değişimin hangi süreye göre hesaplanacağını seçer.",
    "Hacim durumu: hacmi patlayan, artan ya da kuruyan coinleri gösterir; ilginin nereye kaydığını anlamaya yarar.",
    "Bir coinin adına dokununca o coinin Coin sayfası (olasılıklar, stop, hedefler) açılır.",
    "En üstteki 🫀 Piyasa nabzı: Korku ve Açgözlülük Endeksi (0 aşırı korku, 100 aşırı açgözlülük) ve geçmişte bu seviyedeyken Bitcoin'in 30 gün sonra ne yaptığı; Bitcoin'in fonlama oranı, açık pozisyonu ve long/short oranı.",
    "İnternet sağlayıcın vadeli borsalarını engellediği için vadeli verileri GitHub'da 30 dakikada bir toplanıp telefona oradan gelir; Binance long/short verisi 1 gün gecikmelidir."]],
  haberler: ["📰 Haberler", [
    "Yalnız önemli kripto haberleri, 30 dakikada bir toplanır: Binance duyuruları, büyük İngilizce ve Türkçe kripto siteleri, FED açıklamaları.",
    "İngilizce başlıklar otomatik çevrilir; haberin altındaki \"EN\" düğmesi orijinali gösterir. Aynı haber birden çok sitede çıktıysa tek satırda birleşir, kaynakları yan yana yazar.",
    "🏛️ FED kartı: son faiz kararı (🟢 indirim, 🔴 artırım, ⚪ sabit), sıradaki FED toplantısı ve faiz beklentisi haberleri.",
    "📅 Ekonomi takvimi: ABD'nin önemli veri açıklamaları (enflasyon, istihdam, FED) Türkiye saatiyle. Bu saatlerde fiyat sert oynayabilir.",
    "Haberdeki coin adına dokununca o coinin sayfası açılır. Coin sayfasında da \"Son 3 günde N önemli haber\" bölümü vardır."]],
  ben: ["👤 Ben", [
    "Hesap, risk ve fırsat ayarları: hesabındaki para, her işlemde hesabın yüzde kaçını riske edeceğin (−/+ ile değişir) ve kaldıraç tavanı.",
    "Pozisyonlarım: borsada açtığın işlemleri buraya yazarsan son fiyata göre durumunu ve stopa uzaklığını izlersin. Uygulama emir göndermez.",
    "Görünüm: tema (Koyu, Açık, Karma, Otomatik) ve yazı boyutu. İsmini yazarsan Fırsatlar'da seni selamlar.",
    "Yedekle: ayarların ve pozisyonların bir dosyaya kaydedilir. Telefon değiştirince Geri yükle ile aynen geri gelir."]],
};
const TERIMLER = [
  ["Stop", "Zararı sınırlamak için belirlediğin fiyat. Fiyat buraya gelirse işlem kapanır, kayıp burada kalır."],
  ["1:2 (risk / kazanç)", "Riske ettiğin her 1 birime karşı hedefte 2 birim kazanırsın. Stop %5 aşağıdaysa 1:2 hedef %10 yukarıdadır."],
  ["Kazanma olasılığı", "Geçmişte aynı durumda hedefin stoptan önce gelme oranı. %60: 10 işlemin yaklaşık 6'sı kazandırmış."],
  ["Ortalama / beklenen kazanç", "Kazanç, kayıp ve maliyetler hepsi birlikte hesaplandığında işlem başına geçmişteki ortalama sonuç. Eksi ise uzun vadede zarar ettirmiştir."],
  ["Kaldıraç", "Teminatının katı büyüklükte işlem açmak. 10x'te %1'lik hareket teminatında %10 kazanç ya da kayıp demektir."],
  ["Likidasyon", "Kaldıraçlı işlemde teminatın bittiği fiyat; borsa işlemi zorla kapatır. Stop her zaman likidasyondan önce olmalı."],
  ["Spot / Vadeli", "Spot: coini gerçekten satın alırsın, kaldıraç yok. Vadeli: fiyat üzerine sözleşme; kaldıraç ve düşüşte kazanma (SAT) mümkün."],
  ["LONG / SHORT (AL / SAT)", "LONG yükselişten, SHORT düşüşten kazanmak için açılan işlemdir."],
  ["EMA", "Üssel hareketli ortalama: son fiyatlara daha çok ağırlık veren ortalama çizgi. Fiyat üstündeyse eğilim yukarı sayılır."],
  ["ATR", "Ortalama gerçek aralık: bir mumda fiyatın tipik olarak ne kadar oynadığı. Stoplar buna göre konur."],
  ["Hacim", "Belli sürede el değiştiren toplam para. Hacimsiz yükselişler kolay söner."],
  ["Kırılım", "Fiyatın önemli bir direnci yukarı ya da desteği aşağı geçmesi."],
  ["Fonlama oranı", "Vadelide long ve short'ların birbirine 8 saatte bir ödediği ücret. Artıysa long'lar öder (iyimserlik kalabalık), eksiyse short'lar öder."],
  ["Açık pozisyon", "Kapanmamış vadeli sözleşmelerin toplam değeri. Fiyatla birlikte artıyorsa harekete yeni para giriyor demektir."],
  ["Long/short oranı", "Long pozisyonlu hesapların short'lulara oranı. 2 = her short'a karşı 2 long. Herkes aynı taraftaysa ters yöne sert hareket riski artar."],
  ["Korku ve Açgözlülük Endeksi", "Piyasanın ruh hâli: 0 aşırı korku, 100 aşırı açgözlülük. Aşırı korku çoğu zaman diplere, aşırı açgözlülük tepelere yakın görülür."],
  ["Dağıtım evresi", "Yükselişten sonra hacmin durduğu, fiyatın yatay gittiği dönem. Büyük alıcılar sessizce satıyor olabilir; bant altına düşüş çöküşün başlangıcı olabilir."],
  ["Emir duvarı", "Bir fiyatta biriken büyük bekleyen emirler. Alış duvarı destek, satış duvarı direnç gibi çalışabilir; ama geri çekilebilir (sahte duvar)."],
  ["Korelasyon (ilişki)", "İki fiyatın ne kadar birlikte hareket ettiği: 1 tam birlikte, 0 ilgisiz, −1 tam ters."],
];

// ------------------------------------------------------------------ kurulum
function kurulumKart() {
  const ua = navigator.userAgent, ios = /iPhone|iPad|iPod/.test(ua), android = /Android/.test(ua);
  const adim = (baslik, liste, acik) => el("details", { class: "kurulum-adim", open: acik || null }, el("summary", {}, baslik), el("ol", {}, ...liste.map((x) => el("li", {}, x))));
  return el("details", { class: "yardim-bolum", id: "kurulum" },
    el("summary", {}, "📲 Telefona ve bilgisayara kurulum"),
    el("p", { class: "not" }, "Uygulama mağazadan değil, internet adresinden kurulur; ücretsizdir, yer kaplamaz, kendiliğinden güncellenir."),
    el("button", { type: "button", id: "yukleDugme", class: "yalniz-kurulabilir" }, ikon("kaydet"), el("span", {}, "Bu cihaza uygulama olarak kur")),
    adim("Android (Chrome)", ["Chrome'da " + ADRES + " adresini aç.", "Sağ üstteki ⋮ menüsüne dokun.", "\"Ana ekrana ekle\" ya da \"Uygulamayı yükle\"yi seç, sonra \"Yükle\"ye dokun.", "Uygulama simgesi ana ekrana gelir; oradan aç."], android),
    adim("iPhone / iPad (Safari)", ["Safari'de " + ADRES + " adresini aç.", "Alttaki Paylaş düğmesine (kare ve yukarı ok) dokun.", "Aşağı kaydırıp \"Ana Ekrana Ekle\"yi seç, \"Ekle\"ye dokun."], ios),
    adim("Windows bilgisayar (Chrome ya da Edge)", ["Chrome ya da Edge'de " + ADRES + " adresini aç.",
      "Adres çubuğunun sağındaki 'yükle' simgesine (ekran ve aşağı ok) tıkla. Görmüyorsan: Chrome'da ⋮ > Yayınla, kaydet ve paylaş > Sayfayı uygulama olarak yükle; Edge'de ··· > Uygulamalar > Bu siteyi uygulama olarak yükle.",
      "\"Yükle\"ye tıkla. Uygulama kendi penceresinde açılır; Başlat menüsüne ve istersen görev çubuğuna sabitlenir.",
      "Geniş ekranda kartlar 2-3 sütun yan yana dizilir."], !ios && !android));
}

// ------------------------------------------------------------------ kurulum: Ben sekmesi
export function benKur() {
  const kok = $("#benKok");
  if (!kok || kok.dataset.kurulu) return;
  kok.dataset.kurulu = "1";
  const p = profil();
  // Profil
  const isim = el("input", { type: "text", maxlength: "30", value: p.isim || "", placeholder: "Adın (ör. Metin)", autocomplete: "given-name",
    oninput: (e) => { const q = profil(); q.isim = e.target.value.trim(); profilYaz(q); selamCiz(); } });
  // Görünüm
  const G = window.gorunum;
  const temaDugmeleri = el("div", { class: "bolumler secenek-dugmeleri" }, ...["koyu", "acik", "karma", "otomatik"].map((t) =>
    el("button", { type: "button", "data-t": t, onclick: () => { G?.temaSec(t); gorunumCiz(); document.dispatchEvent(new CustomEvent("tema-degisti")); } },
      ikon({ koyu: "ay", acik: "gunes", karma: "karma", otomatik: "otomatik" }[t]), el("span", {}, { koyu: "Koyu", acik: "Açık", karma: "Karma", otomatik: "Cihaz" }[t]))));
  const boyutDugmeleri = el("div", { class: "bolumler secenek-dugmeleri boyut-dugmeleri" }, ...[["normal", "Normal", 14], ["buyuk", "Büyük", 16], ["cokbuyuk", "Çok büyük", 18]].map(([b, t, px]) =>
    el("button", { type: "button", "data-b": b, onclick: () => { G?.boyutSec(b); gorunumCiz(); } }, el("span", { class: "boyut-a", style: `font-size:${px}px` }, "A"), el("span", {}, t))));
  function gorunumCiz() {
    temaDugmeleri.querySelectorAll("button").forEach((x) => x.classList.toggle("secili", x.dataset.t === G?.tema()));
    boyutDugmeleri.querySelectorAll("button").forEach((x) => x.classList.toggle("secili", x.dataset.b === G?.boyut()));
  }
  document.addEventListener("tema-degisti", gorunumCiz);
  // Yedek
  const dosya = el("input", { type: "file", accept: ".json,application/json", class: "gizli", onchange: geriYukle });
  async function geriYukle(e) {
    const f = e.target.files?.[0]; e.target.value = "";
    if (!f) return;
    const r = yedekCoz(await f.text());
    if (r.hata) { alert("⚠️ " + r.hata); return; }
    const tarih = r.tarih ? new Date(r.tarih).toLocaleString("tr-TR") : "?";
    if (!confirm(`${tarih} tarihli yedekte ${r.sayi} kayıt var. Şimdiki ayarlarının ve pozisyonlarının YERİNE geçsin mi?`)) return;
    for (const [k, v] of Object.entries(r.veri)) localStorage.setItem(k, v);
    alert("✅ Yedek geri yüklendi. Uygulama yenileniyor."); location.reload();
  }
  function yedekIndir() {
    const y = yedekOlustur(localStorage, $("#uygSurum")?.textContent || "");
    const blob = new Blob([JSON.stringify(y, null, 1)], { type: "application/json" });
    const a = el("a", { href: URL.createObjectURL(blob), download: `borsa-veri-analisti-yedek-${new Date().toISOString().slice(0, 10)}.json` });
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 5000);
    bildir(`💾 Yedek indirildi (${Object.keys(y.veri).length} kayıt). Dosyayı güvenli bir yere sakla.`);
  }
  function sifirla() {
    if (!confirm("Tüm ayarların, pozisyon kayıtların ve alarmların bu cihazdan SİLİNECEK. Önce yedek almak istersen İptal'e bas.\n\nSilinsin mi?")) return;
    if (!confirm("Emin misin? Bu geri alınamaz.")) return;
    localStorage.clear(); location.hash = "#/firsat"; location.reload();
  }
  // Paylaş
  async function paylas() {
    const veri = { title: "BORSA VERİ ANALİSTİ", text: "Kripto fırsatlarını ve coin olasılıklarını gösteren ücretsiz uygulama:", url: ADRES };
    try { if (navigator.share) { await navigator.share(veri); return; } } catch (e) { if (e.name === "AbortError") return; }
    try { await navigator.clipboard.writeText(ADRES); bildir("🔗 Bağlantı kopyalandı: " + ADRES); }
    catch { prompt("Bağlantıyı kopyala:", ADRES); }
  }
  // Kılavuz
  const kilavuz = el("details", { class: "yardim-bolum kilavuz", id: "kilavuz" }, el("summary", {}, "📚 Kullanma kılavuzu"),
    ...Object.entries(KILAVUZ).map(([k, [baslik, maddeler]]) => el("section", { id: "k-" + k, class: "k-bolum" }, el("h4", {}, baslik), el("ul", {}, ...maddeler.map((m) => el("li", {}, m))))),
    el("section", { id: "k-terim", class: "k-bolum" }, el("h4", {}, "📚 Terimler"),
      el("dl", { class: "terimler" }, ...TERIMLER.flatMap(([t, a]) => [el("dt", {}, t), el("dd", {}, a)]))),
    el("p", { class: "not" }, "Olasılıkların hepsi geçmiş verilerden sayılır; gelecekte aynı çıkmayabilir. Uygulama yatırım tavsiyesi vermez ve emir göndermez."));

  const harf = () => (profil().isim || "?").trim().charAt(0).toLocaleUpperCase("tr-TR") || "?";
  const avatar = el("div", { class: "avatar", "aria-hidden": "true" }, harf());
  isim.addEventListener("input", () => { avatar.textContent = harf(); });
  kok.replaceChildren(
    el("div", { class: "kart profil-kart", "data-simgesiz": "1" }, avatar,
      el("label", { class: "tam" }, el("span", { class: "etiket" }, "Adın"), isim),
      el("p", { class: "not tam" }, "Yalnız bu cihazda saklanır; Fırsatlar'da seni adınla selamlamak için.")));
  const satir = (simge, baslik, aciklama, ...sag) => el("div", { class: "ayar-satir" }, ikon(simge, "satir-ikon"),
    el("div", { class: "ayar-metin" }, el("b", {}, baslik), aciklama ? el("span", { class: "not" }, aciklama) : null), ...sag);
  $("#benAltKok").replaceChildren(
    nobetciKart(),
    el("div", { class: "kart" }, el("h3", { class: "kart-baslik" }, "🎨 Görünüm"), el("p", { class: "etiket" }, "Tema"), temaDugmeleri,
      el("p", { class: "etiket" }, "Yazı boyutu"), boyutDugmeleri),
    el("div", { class: "kart" }, el("h3", { class: "kart-baslik" }, ikon("yardim", "baslik-ikon"), "Yardım"), el("p", { class: "kart-alt" }, "Aşağıdaki başlıklara dokununca açılır."),
      kilavuz, kurulumKart()),
    el("div", { class: "kart" }, el("h3", { class: "kart-baslik" }, "💾 Veriler ve paylaşım"),
      satir("kaydet", "Yedek al", "Ayarlar, pozisyonlar, alarmlar ve isim tek dosyaya kaydedilir.", el("button", { type: "button", class: "kucuk", onclick: yedekIndir }, "Yedek al")),
      satir("yukle", "Geri yükle", "Telefon değişince ya da veriler silinince yedek dosyasıyla geri gelir.", el("button", { type: "button", class: "kucuk ikincil", onclick: () => dosya.click() }, "Dosya seç"), dosya),
      satir("paylas", "Uygulamayı paylaş", "Arkadaşına adresi gönder; senin ayarların paylaşılmaz.", el("button", { type: "button", class: "kucuk ikincil", onclick: paylas }, "Paylaş")),
      acilir("Her şeyi sıfırla",
        el("p", { class: "not" }, "Bu cihazdaki tüm ayar ve kayıtları siler; uygulama ilk günkü hâline döner. Önce yedek almanı öneririz."),
        el("button", { type: "button", class: "tehlike kucuk", onclick: sifirla }, ikon("cop"), el("span", {}, "Tüm verileri sil")))));
  gorunumCiz();
}

// ------------------------------------------------------------------ ❓ yardım, selam, tanıtım
export function kilavuzAc(bolum) {
  benKur();
  const k = $("#kilavuz");
  if (!k) return;
  k.open = true;
  const hedef = $("#k-" + bolum) || k;
  hedef.classList.add("vurgu-anim");
  setTimeout(() => hedef.classList.remove("vurgu-anim"), 1600);
  setTimeout(() => hedef.scrollIntoView({ behavior: "smooth", block: "start" }), 60);
}
export function selamCiz() {
  const s = $("#selam");
  if (!s) return;
  const isim = profil().isim;
  const saat = new Date().getHours();
  const zaman = saat < 6 ? "İyi geceler" : saat < 12 ? "Günaydın" : saat < 18 ? "Merhaba" : "İyi akşamlar";
  s.textContent = isim ? `${zaman}, ${isim}` : "";
  s.classList.toggle("gizli", !isim);
}
export function tanitimKur() {
  const t = $("#tanitim");
  if (!t) return;
  let gorduMu = false;
  try { gorduMu = localStorage.getItem("tanitim") === "1"; } catch { /* yok */ }
  t.classList.toggle("gizli", gorduMu);
  $("#tanitimTamam")?.addEventListener("click", () => { try { localStorage.setItem("tanitim", "1"); } catch { /* yok */ } t.classList.add("gizli"); });
}
