# BORSA VERİ ANALİSTİ: Büyük Yenileme Planı

Tarih: 25.12.2026 · Durum: **onay bekliyor** (kullanıcı "başla" demeden iş başlamaz)

Bu plan yalnızca **vadeli** deposuna aittir. Kitap & Notlarım uygulamasıyla hiçbir ilgisi yoktur.

## Genel kurallar

- Her şey **ücretsiz** kaynaklarla yapılır. Ücretli hizmet yok (CoinGlass vb. kullanılmaz).
- Yeni her yöntem önce kuralları yazılarak, sonra modelin **hiç görmediği dönemde** test edilir.
  - Zayıf çıkan yöntem "deneysel" etiketlenir.
  - Yazı turadan farkı olmayan yöntem uygulamaya konmaz.
- Ekranda yalnızca kazanma olasılığı **%51 ve üzeri** olan fırsatlar görünür. Fırsatın ayrıca şu iki şartı sağlaması gerekir:
  - geçmişte maliyetler düşüldükten sonra net kazandırmış olmak,
  - rastgele girişten daha iyi olmak.
- **Sürüm kuralı (kullanıcı kararı):**
  - Ara değişiklik (birkaç şeyi birlikte değiştiren iş) → üçüncü hane artar: 9.5 → 9.5.1 → 9.5.2 …
  - Tekli ufak değişiklik (tek bir küçük düzeltme) → dördüncü hane eklenir/artar: 9.6.1 → 9.6.1.1 → 9.6.1.2 … Sonraki ara değişiklik 9.6.2 olur.
  - Köklü değişiklik (ör. yeni aşamaya geçmek, 5. aşama gibi) → orta hane artar ve sıfırdan başlar: 9.6.0, sonra 9.6.1, 9.6.2 …
  - Yayınlanmamış sürümün numarası yeniden artırılmaz; yayın yalnız kullanıcı "yayınla" deyince yapılır.
- Her aşamadan sonra ekran görüntüleri gönderilir. Kullanıcı "yayınla" demeden yayınlanmaz.
- Yatırım tavsiyesi değildir. Bu uyarı uygulamada görünür kalır.

---

## AŞAMA 1: Temizlik, yeni düzen ve görünüm

| # | İş | Not |
|---|---|---|
| 29 | Alt menü 7 sekmeden **5 sekmeye**: Fırsatlar · Coin · Piyasa · Haberler · Ben | Analiz+Grafik → Coin; Tarama+Vadeli → Piyasa; Pozisyon+Ayarlar → Ben |
| 29 | Eski "kırılım" stratejisi ayrı sekme olarak kalkar | Yöntem yarışmasına girer (Aşama 4) |
| 29 | Çift risk ayarı tek yerde toplanır | Ayarlar sekmesindeki %5 sınırı da kalkar |
| 29 | "Bu sürüm hakkında" yazısı **kitap-notlari yerine vadeli** deposunu gösterecek | Hata düzeltmesi |
| 29 | Geçersiz yazılar kalkar ("Telegram için bilgisayar sürümü…") | |
| 10 | Uzun açıklamalar "ℹ️ Ayrıntı" düğmesinin arkasına | |
| 30 | **Yeni görünüm**: renk geçişli kartlar, AL yeşil / SAT kırmızı, önerilen altın çerçeve, olasılık halkaları, ilerleme çubuğu, yeni simgeler, yeni uygulama simgesi ve açılış ekranı | **Önce 2–3 tasarım örneği gösterilir, kullanıcı seçer** |
| 8 | Coin logoları (açık lisanslı paket, uygulamanın içinde) | |
| 7 | Üstte özet şeridi: BTC fiyatı ve değişimi, piyasa yönü, uygun fırsat sayısı | Korku endeksi Aşama 3'te eklenir |
| 3 | Geniş ekranda kartlar 2–3 sütun (bilgisayar) | Telefonda değişiklik yok |

## AŞAMA 2: Giriş sayfası, Coin sayfası, hesaplayıcı, ayarlar, kılavuz

| # | İş | Not |
|---|---|---|
| 5 | **Coin arama kutusu** | Kartları süzer; fırsat yoksa "analiz et" ile Coin sayfasını açar |
| 6 | Büyük **"🔍 Tara"** düğmesi | İlerleme: "23/50 coin tarandı" |
| 20 | **%51 süzgeci** (varsayılan eşik 51; ayardan yükseltilebilir) | Altındakiler gizlenir; tablolarda soluk |
| 14 | **Coin sayfası**: kısa / orta / uzun vade yükselme ve düşme ihtimali (%) | |
| 14 | Yatırım tutarı girilince her vade için kazanç/kayıp (% ve $) | |
| 15 | Her vade için stop (fiyat ve %), kâr al 1:1 / 1:2 / 1:3 / **1:4**, hangisinin mantıklı olduğu önerisi | 1:4 için geçmiş araştırma 1:4 hedefiyle yeniden çalıştırılır |
| 9 | Kartlarda ve Coin sayfasında küçük fiyat grafiği (giriş, stop, hedef çizgileri) | |
| 13 | **Yeni sade "İşlem hesaplayıcı"**: coin+yön, giriş, stop, tutar → stopta kayıp, 1:1/1:2/1:3 kazanç ve olasılık, kaldıraç, teminat, likidasyon güvenliği, tek satır "10 işlemde 2 kat için…" | Kartlarda "🧮 Hesapla" düğmesi; eski tablolar ve ters hesap kalkar |
| 31 | **Ben sekmesi (Ayarlar)**: profil adı ("Merhaba …"), hesap ve risk, fırsat tercihleri, bildirim seçimleri ve sessiz saatler, tema ve yazı boyutu, yedekle / geri yükle / sıfırla, hakkında | |
| 1 | **🔗 Paylaş** düğmesi (üst çubuk + Ben sekmesi) | Telefonda WhatsApp vb., bilgisayarda panoya kopyalar |
| 2 | İlk açılış tanıtım kartı + "yatırım tavsiyesi değildir" | "Anladım" deyince bir daha çıkmaz |
| 4 | 💻 Windows'a kurulum rehberi (Chrome / Edge) | |
| 32 | **📖 Kullanma kılavuzu**: genel kılavuz + her sayfanın altında "❓ Bu sayfa nasıl kullanılır?" kısa yolu + terimlerin yanında ⓘ açıklama | Ekran görüntülü, sade dille |

## AŞAMA 3: Yeni piyasa verileri (Piyasa ve Haberler sekmeleri)

| # | İş | Not |
|---|---|---|
| 22 | **Hacim takibi**: 🔥 hacim patlaması (30 günlük ortalamanın 3 katı), 📈 3 gündür artan, 📊 1 haftadır artan | Rozet + süzgeç + "Hacmi artanlar" listesi; yanında fiyat yönü |
| 23 | **Hacim tükenmesi (dağıtım evresi) uyarısı**: hacim yükseldi → durdu → fiyat yatay | Kartta ⚠️ uyarı, bandın altı = stop/short girişi; geçmişte çöküş hızı ölçülür |
| 21 | **Bitcoin'le ilişki**: birlikte hareket eden / bağımsız / ters (30-90-365 gün) + "BTC %1 → bu coin %X" | Rozet; "bu 5 işlem aslında tek işlem gibi" uyarısı; dağıtma testi |
| 24 | **Korku ve Açgözlülük Endeksi** (ibreli gösterge) + fonlama oranı, long/short oranı, açık pozisyon | Endeks alternative.me'den (ücretsiz); güvenlik ayarına bu siteye izin eklenir |
| 26 | **Emir defteri**: büyük alış/satış duvarları, alıcı-satıcı dengesi, grafikte çizgi, duvarın ne kadar süredir durduğu | Binance yalnız fiyata yakın emirleri verir; sahte emir uyarısı |
| 27 | **Likidasyon (ücretsiz yol)**: anlık likidasyonlar + tahmini likidasyon haritası | Yalnız Binance'in ücretsiz verileri |
| 28 | **📰 Haberler**: Binance duyuruları, Türkçe ve İngilizce kripto haberleri, ekonomi takvimi (FED, enflasyon); sadece önemliler, tekrarlar birleşik; coin kartında "son 3 günde 2 önemli haber" | **Tüm başlık ve özetler Türkçeye çevrilir** (ücretsiz, açık kaynak çeviri modeli); "EN" düğmesiyle orijinal; kısaltmalar korunur |

## AŞAMA 4: Araştırma ve yöntem yarışması (bilgisayar tarafı)

| # | İş | Not |
|---|---|---|
| 19 | **Yöntem yarışması**: aynı kurallarla, hiç görülmemiş dönemde | Kazanan (ya da birleşimi) Fırsatlar ve Coin sayfasında kullanılır; sonuç tablosu kullanıcıya gösterilir |
| 19 | Yarışanlar: mevcut formasyon/sinyal istatistikleri · teyitli mum/grafik formasyonları · "ayna" (geçmişte benzer grafik) · kaos ölçümleri (Hurst, entropi) · hacim ve korku endeksi kuralları · eski kırılım stratejisi | |
| 17-18 | Yeni nesil modeller: **TabICLv2** (TabPFN'in ücretsiz rakibi), **Chronos-2** (ve lisansı uygunsa TiRex) fiyat serisi olasılık aralığı | TabPFN-2.5/3 lisans istediği için kullanılmaz |
| 16 | **Dipten alım senaryosu** (zirveden %50+ düşmüş coinler): A) destekte dipten alım, B) dönüş teyidiyle alım; geçmişte hangisi ne kadar tuttu | Toparlanmayan coin riski ekranda yazar |
| 15 | 1:4 hedefi için araştırmanın yeniden çalıştırılması | |

## AŞAMA 5: Otomatik uyarılar (uygulama kapalıyken de)

| # | İş | Not |
|---|---|---|
| 25 | **Nöbetçi servis**: birkaç dakikada bir tüm coinleri tarar, telefona bildirim gönderir | Ücretsiz; birkaç dakikalık gecikme olabilir, borsada stop şart |
| 25 | Uyarılar: hacim patlaması, hacim artışı, hacim tükenmesi, bant kırılımı / çöküş başlangıcı, yeni güçlü fırsat, aşırı korku/açgözlülük, büyük likidasyon, duvar kalktı/kırıldı, çok önemli haber, pozisyonlarım için özel uyarı | Hangi uyarının geleceği Ben sekmesinden seçilir; aynı uyarı kısa sürede tekrar gelmez; sessiz saatler |
| 25 | Bildirim kanalı: **ntfy** (Play Store, hesap gerekmez) ya da **Telegram** botu | Kullanıcı seçecek |
| 28 | Haber toplama ve Türkçe çeviri de nöbetçi tarafından yapılır | |

Teknik risk: Binance bazı ülkelerdeki sunuculara erişimi engelliyor. Nöbetçi için önce ücretsiz sunucu seçenekleri (GitHub Actions, Cloudflare Workers vb.) Binance erişimi açısından denenecek. Hiçbiri olmazsa kullanıcıya seçenekler sunulacak.

**Durum (9.6.0 yayınlandı; sonra 9.6.1 profesyonel görünüm, 9.6.1.1 Yardım ve menü çizgisi düzeltmesi yayınlandı):** kullanıcının seçimi: ntfy, Android, 15 dakikada bir, dört uyarı grubu.
- `.github/workflows/nobetci.yml` (15 dk) → `bilgisayar/vadeli/nobetci.py`; durum ve son uyarılar `nobetci` dalında; kişisel kod GitHub sırrı `NTFY_ONEK`.
- Konular: `<kod>-hacim`, `<kod>-fiyat`, `<kod>-piyasa`, `<kod>-haber`. Seçim, ntfy'da abone olunarak yapılır (Ben > 🔔 Uyarılar).
- Yapıldı: hacim patlaması / 3 gün artış / dağıtım (tükenme), dağıtım bandı kırılımı, güçlü fırsat (1d ve 4h kapanışında, %51+, doğrulanmış ya da umut verici), korku ≤20 / açgözlülük ≥80, çok önemli haber, FED olayından 1 saat önce.
- Tekrar önleme 8 saat - 10 gün; TR 00:00-08:00 sessiz; konu başına en çok 3 bildirim + özet; ilk çalıştırma sessiz.
- Ertelendi: büyük likidasyon (GitHub'dan erişilen ücretsiz kaynak yok), emir duvarı, pozisyonlarım.

---

## Kullanıcıdan gerekenler

1. Planın onayı ve **"başla"** komutu.
2. Aşama 1'de tasarım örneklerinden birini seçmek.
3. Aşama 5'te bildirim kanalı seçimi (ntfy ya da Telegram) ve telefonda birkaç dokunuşluk kurulum (adım adım anlatılacak).
4. Her aşamadan sonra ekran görüntülerine bakıp "yayınla" demek.
