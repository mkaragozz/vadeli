# DENEYLER — her deneme (başarısızlar dahil)

Biçim: **ne denendi → neden → sonuç**. Sayılar `raporlar/` altındaki otomatik çıktılardan alınmıştır.
Tüm sonuçlar maliyetler dahildir: taker %0.05/yön, kayma %0.03/yön, gerçek fonlama (Binance arşivi).

## 0. Ön kayıt (tam sonuçlara bakmadan önce yazıldı)

Dürüstlük notu: Bu kurallar yazılmadan hemen önce temel stratejinin yalnızca 5 sembolde (BTC, ETH, XRP, SOL, BNB)
tüm dönem sonucu görüldü (yaklaşık başabaş; short tarafı beşinde de negatif). Başka hiçbir sonuç görülmeden
aşağıdaki karar kuralı ve alternatif listesi sabitlendi.

**"Canlıya uygun" sayılmak için bir varyantın hepsini sağlaması gerekir:**
1. Ana sette (22 uzun geçmişli sembol, 2020–2026-10) havuz ortalaması **ort. R > 0** ve **PF(R) ≥ 1.10**
2. 7 yıllık dilimin en az **5'inde** toplam R > 0
3. Sembollerin en az **%60'ı** kârlı
4. Parametre ızgarasında kombinasyonların en az **%60'ı** ort. R > 0 (tek şanslı ayar yok)
5. Walk-forward (2 yıl eğitim → 1 yıl test, 2022–2026): birleşik test ort. R > 0 ve test yıllarının en az **3/5**'i pozitif
6. Holdout (2025-01 → 2026-10) ort. R > 0
7. Sağlık: getirileri karıştırılmış gerçek veride ort. R ≤ ~0; rastgele yürüyüşte medyan getiri < 0

**Alternatifler (önceden sabit, değerleri sonuca bakarak değiştirilmeyecek):**
| Ad | Değişiklik | Gerekçe |
|---|---|---|
| temel | şartname: 1s tetik 20/10, ATR14×3, EMA200(4s) | başlangıç |
| 4s_tetik | tetik ve rejim 4s | daha az gürültü, daha az işlem → daha düşük maliyet payı |
| genis_cikis | çıkış kanalı 20, ATR×4 | trendlere daha uzun süre kalmak |
| hacim_filtre | kırılım mumu USDT hacmi > 1.5 × önceki 20 ort. | sahte kırılımları elemek |
| vol_filtre | ATR/fiyat ≥ %0.4 | maliyetin stopa oranının yüksek olduğu sakin piyasayı elemek |
| btc_rejim | LONG yalnız BTC 4s > EMA200, SHORT yalnız altında | altcoinlerin BTC ile korelasyonu |
| sadece_long | short yok | kripto uzun vadede yukarı eğilimli; short'un maliyeti/fonlaması |
| 4s_tetik_btc | 4s tetik + BTC rejimi | iki makul fikrin birleşimi (tek birleşim denemesi) |

Birden fazla varyant kuralları geçerse seçim **tüm dönem getirisine göre değil**, walk-forward test sonucuna göre yapılır.
Hiçbiri geçmezse sonuç "canlıya uygun değil" olarak raporlanır.

---

## Deneme kayıtları

### D1 — Rastgele yürüyüş üretecinde sahte kenar (motor hatası değil, test verisi hatası)
* **Ne:** İlk sağlık testinde maliyetsiz rastgele yürüyüşte (kenarsız veri) işlem başı +0.09 R çıktı; rastgele girişlerde bile.
* **Neden araştırıldı:** Kenarsız veride kâr = sızıntı şüphesi.
* **Sonuç:** Üreteç her mumu 4 alt adımla oluşturuyordu; stop "tam stop fiyatından" dolduğunda gerçek yolun stopu
  aşan kısmı yok sayılıyor ve stoplar sistematik olarak lehte doluyordu. Alt adım 60'a çıkarıldı → etki kayboldu.
  Ders: gerçek piyasada da stoplar kayar; bu yüzden stop dolumlarına da %0.03 kayma uygulanıyor.

### D2 — Şartname stratejisi (temel) gerçek veride
* **Sonuç:** ort. R −0.005 (t −0.7), 3/7 yıl pozitif, %45 sembol kârlı, ızgaranın %35'i pozitif, walk-forward −0.014,
  holdout −0.002. **Kriterleri geçmedi.** Maliyetsiz +0.054 R: kırılım etkisi var ama 1s'te maliyetleri karşılamıyor.
  Short tarafı toplamda −165 R, long +45 R.

### D3 — 4s_tetik
* **Neden:** Daha az ama daha büyük hareketli işlem → maliyet/stop oranı düşer.
* **Sonuç:** +0.078 R (t 3.7), 6/7 yıl, %86 sembol, ızgara %100, WF +0.050 (3/5), holdout +0.011. **Geçti.**

### D4 — genis_cikis (20 kanal, 4×ATR)
* **Sonuç:** +0.001 R, holdout −0.003. Geçmedi. (Izgarası temel ile aynı kombinasyonları kapsadığından ızgara/WF aynıdır.)

### D5 — hacim_filtre (kırılım mumu hacmi > 1.5× ortalama)
* **Sonuç:** +0.001 R, 5/7 yıl, ızgara %65, WF −0.007. Geçmedi. İşlem sayısını %15 azalttı, kaliteyi anlamlı artırmadı.

### D6 — vol_filtre (ATR/fiyat ≥ %0.4)
* **Sonuç:** −0.006 R. Geçmedi. 22 sembolde filtre neredeyse hiç işlem elemedi (bu semboller zaten oynak).

### D7 — btc_rejim (1s tetik)
* **Sonuç:** −0.006 R, 2/7 yıl. Geçmedi.

### D8 — sadece_long
* **Sonuç:** +0.004 R, 4/7 yıl; 2022–2024 ağır zarar, 2025–2026 pozitif (holdout +0.034). Geçmedi.
  Son dönemdeki iyi görünüm boğa piyasasından; seçilseydi tipik "son veriye uydurma" olurdu.

### D9 — 4s_tetik_btc
* **Sonuç:** +0.095 R (t 4.0), 7/7 yıl, %91 sembol, ızgara %100, WF +0.079 (4/5), holdout +0.020 (t 0.7). **Geçti.**
  Ön kayıt kuralı (birden fazla geçerse walk-forward'a göre seç) gereği **seçildi** ve canlı varsayılan yapıldı.
  Güncel ilk 50'de: %64 sembol kârlı (≥1.5 yıl geçmişlilerde %88), ort. R +0.091; 2025+ dönemi +0.040 (t 1.3).
* **Uyarı:** 2025–2026 kenarı istatistiksel olarak sıfırdan ayırt edilemiyor; 8 varyant arasından seçim yanlılığı var.
  Bu yüzden "canlıya uygun" kriterini geçmesine rağmen gerçek parayla yalnız çok küçük riskle/izleme amaçlı öneriliyor.

### Yapılmayanlar (bilinçli)
* Seçilen varyantın parametreleri (20/10/3×ATR/EMA200) ızgaradaki en iyi değerlere çekilmedi (ör. 55/20/4×ATR
  daha yüksek R gösteriyor); bu, test verisine bakarak ayar olurdu. Walk-forward zaten bu tür seçimin görülmemiş
  veride avantaj sağlamadığını gösteriyor (2025–2026'da seçilen kombinasyon medyanın altında kaldı).

---

## 1. Ön kayıt — türev konumlanma verileri (sonuçlar görülmeden yazıldı, 2026-11-25)

**Soru:** CoinGlass benzeri konumlanma verileri (açık pozisyon, fonlama, long/short kalabalığı, taker baskısı) sinyalleri
iyileştiriyor mu? Veri: Binance arşivi `metrics` (5 dk, 2021-12'den beri) + gerçek fonlama. Bu yüzden karşılaştırma
dönemi **2022-01 → 2026-10** (5 yıllık dilim), holdout yine **2025-01 → 2026-10**. Göstergeler 2020'den ısınır.

**Taban:** `4s_tetik_btc` (canlı varsayılan) ve karşılaştırma için `temel` (1s). Her filtre tabana tek tek eklenir:

| Ad | Filtre | Gerekçe |
|---|---|---|
| +oi | kırılımda açık pozisyon son 6 mumda artmış | fiyat + yeni para = gerçek kırılım |
| +fon | LONG fonlama > %0.05/8s ise atla; SHORT < −%0.05 ise atla | kalabalık tarafa geç binmemek |
| +kalabalik | LONG long/short hesap oranı z > 1.5 ise atla; SHORT z < −1.5 ise atla | perakende kalabalığına karşı |
| +taker | LONG taker alım/satım > 1, SHORT < 1 | kırılım mumunda agresif taraf teyidi |
| +kombine | +oi +fon +kalabalik | tek birleşim denemesi |

**Kabul kuralı (canlı varsayılana eklenmesi için hepsi):** aynı dönemde tabana göre (a) ort. R daha yüksek,
(b) 5 yılın en az 4'ünde daha iyi, (c) holdout'ta daha iyi, (d) eşik taramasında 3 eşiğin en az 2'si tabandan iyi
(oi_n 3/6/12, fonlama %0.03/%0.05/%0.10, z 1/1.5/2), (e) işlem sayısı tabanın en az %40'ı.
Geçen yoksa türev verileri yalnızca **bilgi** olarak gösterilir, sinyale girmez.

**Piyasa geneli (CoinGecko/CMC):** ücretsiz geçmişi yok/kısa olduğundan backtest edilemez → sinyale girmez,
yalnızca panoda bağlam ve ısı haritası. **TradingView:** resmi API yok, kazıma kullanım şartlarına aykırı → kullanılmaz.

### D10 — Türev filtreleri (sonuçlar; tablo: `raporlar/ozet_turev.md`)
Dönem 2022-01 → 2026-10, taban `4s_tetik_btc`: 4357 işlem, ort. R +0.083, holdout +0.020.

| Filtre | Ort. R | Holdout R (t) | İşlem | Eşikler | Kabul |
|---|---|---|---|---|---|
| +oi (açık pozisyon artışı) | **0.114** | **0.084 (1.9)** | 2714 | 0.105 / 0.114 / 0.119 (hepsi tabandan iyi) | ✓ |
| +fon (fonlama vetosu) | 0.088 | 0.020 | 4288 | 0.095 / 0.088 / 0.085 | ✗ (holdout iyileşmedi) |
| +kalabalik (L/S z-skoru) | 0.086 | 0.023 | 4276 | 0.095 / 0.086 / 0.084 | ✓ (ama etki +0.003 R) |
| +taker | 0.071 | 0.035 | 3188 | – | ✗ |
| +kombine (oi+fon+kalabalik) | 0.131 | 0.093 (2.0) | 2583 | – | ✓ (fon ve kalabalık katkısı küçük) |

1s taban (`temel`): hiçbir filtre ortalamayı sıfırın üstüne çıkaramadı (en iyi −0.011 R). Türev verisi kenarsız stratejiyi kurtarmıyor.

**Karar:** canlı varsayılana yalnız **+oi** eklendi (`oi_teyit = true`).
* +kalabalık kuralları teknik olarak geçti, ancak iyileşme (+0.003 R) istatistiksel gürültünün çok altında; denenmemiş bir
  "+oi +kalabalık" birleşimini canlıya koymak yerine eklenmedi. Bu, ön kayıttan bilinçli bir sapmadır (daha az filtre yönünde).
* +kombine'nin üstünlüğü büyük ölçüde +oi'den geliyor; fonlama filtresi tek başına kabul edilmediği için birleşim seçilmedi.
* Uyarı: +oi 2022'de tabandan kötü (−0.055 vs +0.075). Holdout iyileşmesi (t 1.9) umut verici ama kesin değil.

### D11 — Veri düzeltmesi: açık pozisyonu 0 yazılmış saatler
Telefon sürümünün eşdeğerlik testi, arşivde birkaç saat açık pozisyonun **0** yazıldığını ortaya çıkardı (sonsuz değişim →
filtre yanlışlıkla "geçti"). İki tarafta da 0/negatif açık pozisyon "veri yok" sayıldı ve deney yeniden çalıştırıldı:
+oi 2714 → 2708 işlem, ort. R 0.114 → 0.115, holdout 0.084 → 0.087. Karar değişmedi.

---

## 2. Ön kayıt — geliştirme turu 2 (sonuçlar görülmeden yazıldı, 2026-11-26)

**Bağlam ve dürüstlük notu.** Şimdiye kadar 8 + 5 = 13 varyant denendi; 2025-26 holdout'u da artık "görülmüş" veridir.
Bu turda denenen her şey aynı veride ek bir deneme sayılır, dolayısıyla eşik daha sıkı tutulur ve **asıl hakem
ileri testtir** (§3). Analizler yine **2026-10 sonuna kadar** veriyle yapılır; **2026-11-01 sonrası hiçbir analizde
kullanılmaz**, ileri teste ayrılmıştır.

**Taban:** canlı varsayılan `4s_tetik_btc +oi` (4s tetik 20/10, ATR14×3, EMA200(4s), BTC rejimi, OI↑(6)).
Dönem 2022-01 → 2026-10 (açık pozisyon verisi 2021-12'den beri), 5 yıllık dilim, holdout 2025-01 → 2026-10.

**Kenar varyantları (her biri tabana tek tek eklenir):**

| Ad | Değişiklik | Gerekçe (önsel) | Eşik taraması |
|---|---|---|---|
| +rs | LONG yalnız coinin son 42 4s-mumluk (7 gün) getirisi BTC'ninkinden yüksekse; SHORT yalnız düşükse. BTC'nin kendisinde filtre nötr. | Kriptoda kesitsel momentum (güçlü coin güçlü kalır) literatürde belgelenmiş; kırılımı "lider" coinlerde almak | 21 / 42 / 84 mum |
| +basabas | Fiyat lehte +1R gittiğinde stop giriş fiyatına (+iki yön maliyet) çekilir; sonra normal ATR takibi sürer | Kazanmaya başlayan işlemin zarara dönmesini önlemek (trend takibinde zararlı da olabilir; bu yüzden test) | 1.0 / 1.5 / 2.0 R |
| 1g_tetik | Tetik ve rejim **günlük** mum (20/10 kanal, ATR14×3, EMA200 günlük, BTC rejimi günlük, OI↑ 6 gün) | 1s→4s geçişi maliyet payını düşürüp sonucu iyileştirdi; aynı mantık bir adım daha | giriş kanalı 10 / 20 / 40 |

**Kabul kuralı (canlı varsayılana eklenmesi için hepsi):** tabana göre (a) ort. R daha yüksek **ve fark ≥ +0.02 R**
(çoklu deneme payı), (b) 5 yılın en az 4'ünde daha iyi, (c) holdout'ta daha iyi, (d) 3 eşiğin en az 2'si tabandan iyi,
(e) işlem sayısı tabanın en az %40'ı. Birden fazla geçerse yalnız tüm dönem iyileşmesi en büyük olan eklenir;
birleşimler bu turda denenmez. Hiçbiri geçmezse varsayılan değişmez.

**Kenar dışı kontroller (karar kuralı farklı):**
* **K1 — Hayatta kalma yanlılığı:** 2022-01'de arşivde hacimce ilk 60 içinde olup bugün listeden çıkmış/işlem görmeyen
  semboller tabanla çalıştırılır. Ort. R ≤ 0 çıkarsa bu, raporda "ana set sonuçları iyimser" uyarısı olarak yazılır
  (strateji değişmez; ileri test eşiği değişmez).
* **K2 — Tek hesap portföy simülasyonu:** şimdiye kadar her sembol ayrı alt hesaptı. Gerçekte tek hesapta aynı anda
  çok sayıda (çoğu aynı yönde, korelasyonlu) pozisyon açılır. 22 sembol tek ortak özkaynakla, işlem başına %1 riskle
  simüle edilir; toplam açık risk tavanı **yok / 8R / 5R / 3R** karşılaştırılır (tavan doluyken yeni sinyal atlanır).
  **Seçim kuralı getiriye göre değil:** yıllık getiri / max düşüş oranı en iyi olan tavan varsayılan yapılır; eşitlikte
  daha düşük max düşüş. Bu bir risk ayarıdır, kenar iddiası değildir.

## 3. Ön kayıt — ileri test (2026-11-26)

**Amaç:** hiçbir analizde kullanılmamış veride stratejinin gerçek performansını ölçmek ve "devam / dur" kararını
önceden yazılmış kurala bağlamak.

* **Dondurulmuş strateji:** §2 sonucu belirlenen canlı varsayılan; sürüm kodu (`param_surum`) rapora yazılır.
  Parametre değişirse ileri test sıfırdan başlar (eski sürümün kaydı ayrı tutulur).
* **Başlangıç:** 2026-11-01 00:00 UTC (analizlerde kullanılmayan ilk an). **Evren:** ana set 22 sembol (doğrulanan set).
* **Kaynak:** Binance resmi arşivi (günlük ZIP'ler, ertesi gün yayınlanır) — bilgisayarın açık olmasından bağımsız,
  herkes tarafından yeniden üretilebilir. Canlı tarayıcının kendi kaydı (Geçmiş ekranı) ayrıca gösterilir.
* **Beklenti:** tabanın 2022-2026 ort. R'si ve işlem başı R standart sapması (backtest raporundan).
* **Kurallar (her işlem kapanınca yeniden hesaplanır):**
  1. **< 50 işlem:** "erken" — karar yok.
  2. **Uyarı bandı:** kümülatif R, beklenen kümülatif R − 2σ√n çizgisinin altına düşerse "uyarı" (backtest beklentisiyle
     uyumsuz).
  3. **100. işlemde:** ort. R ≤ 0 ise **DUR** (strateji ileri testte kenar göstermedi).
  4. **200. işlemde:** ort. R > 0 ve uyarı bandının üstündeyse "küçük riskle canlı uygun" (%0.25–0.5/işlem);
     aksi hâlde DUR.
  5. Kararlar yalnızca bu kurallarla verilir; ara sonuçlara bakarak parametre değiştirilmez.

### D12 — Tur 2 kenar varyantları (sonuçlar; tablo: `raporlar/ozet_tur2.md`)
Taban (canlı varsayılan, 2022-01 → 2026-10): 2708 işlem, ort. R +0.115 (t 2.6), holdout +0.087, yıllık −0.055 / +0.196 / +0.208 / +0.051 / +0.129.

| Varyant | İşlem | Ort. R | Holdout R | Yıllık ort. R | Eşikler | Kabul |
|---|---|---|---|---|---|---|
| +rs (göreli güç, 42) | 2116 | 0.107 | 0.049 | −0.019 / 0.155 / 0.279 / 0.020 / 0.087 | 0.093 / 0.107 / 0.091 | ✗ (a, b, c, d sağlanmadı) |
| +basabas (1R) | 2714 | 0.112 | 0.087 | −0.056 / 0.190 / 0.201 / 0.054 / 0.126 | 0.112 / 0.115 / 0.115 | ✗ (etkisiz) |
| 1g_tetik (günlük) | 451 | 0.205 (t 1.3) | 0.151 (t 0.5) | −0.155 / −0.005 / 0.652 / 0.313 / −0.053 | 0.119 / 0.205 / 0.181 | ✗ (b: 2/5 yıl, e: işlem %17) |

**Karar:** hiçbiri kabul edilmedi, canlı varsayılan **değişmedi** (`p8abf0564`).
* Göreli güç filtresi işlemleri azalttı ama kaliteyi artırmadı; holdout'ta tabandan kötü.
* Başabaş stop neredeyse hiç devreye girmedi (3×ATR takip eden stop +1R'ye gelindiğinde zaten girişe yakın).
* Günlük tetik yüksek ortalama gösteriyor ama sonuç tek bir yıla (2024, +0.65 R) dayanıyor; 5 yılın 3'ünde negatif ve işlem
  sayısı t-istatistiği için çok az. "Ortalama yüksek" görünmesi bu turdaki en tehlikeli tuzaktı; kural sayesinde alınmadı.

### D13 — K2: tek hesap portföy simülasyonu
Eski raporlardaki portföy, 22 ayrı alt hesabın eşit ağırlıklı ortalamasıydı (her işlem fiilen toplam sermayenin
%1/22'sini riske ediyordu). **Tek hesapta %1 risk/işlem çok farklı bir tablo veriyor:**

* Aynı anda açık pozisyon: ortalama **9**, en fazla **22** (hepsi). İşlemlerin %65'i başka bir işlemle aynı 4s mumda açılıyor.
* Tavansız, %1 risk: yıllık %31 ama **max düşüş %55** (2022: −%29).
* Tavanlı sonuçlar, aynı anda gelen sinyallerden hangisinin alındığına çok bağlı (5R tavanında yıllık %15–%28). Bu yüzden
  sıra 20 kez karıştırılıp **medyan** kullanıldı (ön kayıttaki tek sıralı hesap bu keyfiliği yansıtmıyordu; düzeltme kuralı
  değiştirmiyor, yalnız gürültüyü azaltıyor).

| Tavan (%1 risk) | Alınan işlem | Yıllık (medyan) | Max DD | Yıllık/DD |
|---|---|---|---|---|
| yok | 2708 | %30.9 | −%55.0 | 0.56 |
| 8R | 840 | %16.6 | −%38.2 | 0.44 |
| **5R** | 468 | %21.3 | −%26.4 | **0.81** |
| 3R | 282 | %7.3 | −%18.8 | 0.39 |

**Karar (ön kayıtlı kural):** 5R tavanı. Panoya "Açık pozisyon / tavan: N / 5" göstergesi eklendi; tavan doluyken yeni
sinyale girilmemesi öneriliyor. Ek (betimleyici, seçim yok): işlem başı risk düşürmek de benzer getiri/düşüş oranı veriyor —
%0.5 risk + 5R tavan: yıllık ~%11.5, max DD ~−%14; %0.25 risk tavansız: ~%14 / −%17.
**En önemli pratik sonuç:** önceki raporun "−%4.9 max düşüş" rakamı tek hesapta %1 riskle geçerli değil.

### D14 — K1: hayatta kalma yanlılığı (2022-01'de bilinebilecek evren)
2022-01 arşiv hacmine göre ilk 60 sözleşme (o gün bilinebilecek liste; sonradan listeden çıkan LUNA, MATIC, EOS, SXP, ANT
dahil), taban strateji, 2022-01 → 2026-10:

* **Tüm evren: 6574 işlem, ort. R +0.062 (t 2.8), holdout +0.048 (t 1.6), %60 sembol kârlı.** Ana sette +0.115.
* Ana set dışında kalan 38 sembol: **+0.025 R** (3866 işlem), holdout +0.016.
* Listeden çıkanlar: +0.109 R (282 işlem) — ön kayıtlı kural (≤ 0 ise uyarı) tetiklenmedi.

**Yorum:** asıl yanlılık listeden çıkanlarda değil, **"bugün hâlâ büyük olan coinler" seçiminde**. Önsel olarak seçilmiş
bir evrende kenar ana setteki değerin yaklaşık yarısı; ana set dışındaki coinlerde maliyetlerden sonra neredeyse sıfır.
Strateji değişmedi (kural gereği). Panoda ana set dışı coinlerin sinyallerine **"ana set dışı"** etiketi ve "Yalnız ana set"
filtresi eklendi. İleri test zaten yalnız ana sette yürüyor.

### D15 — İleri test başladı
`python tarayici.py ileri-test` (pano: Geçmiş → İleri test, açık tarayıcı her gün 03 UTC sonrası kendiliğinden günceller).
İlk sonuç (2026-11-01 → 11-25, 22 sembol): 16 kapanan işlem, ort. R +0.365, toplam +5.8 R, 3 açık. Kural gereği **erken**
(< 50 işlem): bu sayı hiçbir şey kanıtlamaz; tek işlemin R standart sapması ~2.3.

---

## 4. Ön kayıt — formasyon, destek/direnç ve indikatör istatistiği (sonuçlar görülmeden yazıldı, 2026-11-26)

**Kullanıcının sorusu:** 1 saat, 4 saat ve günlük grafikte hangi al/sat sinyalleri (mum formasyonları, grafik formasyonları,
destek/direnç kırılımı, indikatörler) geçmişte gerçekten tuttu? Hedef: "%80 doğru tahmin".

**"Doğru" tanımı (kullanıcı seçti):** sinyalden sonraki mumun açılışında giriş; stop = giriş ∓ 1.5×ATR(14); hedef =
giriş ± k × stop mesafesi (k = 1 ve 2). Fiyat **önce hedefe** değerse doğru, **önce stopa** değerse yanlış. Aynı mumda
ikisi de olursa yanlış sayılır (temkinli). 50 mum içinde ikisi de olmazsa "sonuçsuz" (ayrıca raporlanır, oranlara girmez).
Önemli: k = 1'de rastgele girişin doğruluk oranı ~%50'dir; %80 doğruluk k = 1'de bile çok güçlü bir kenar demektir.
Daha uzak hedefte (k = 2) rastgele oran ~%33'tür. Bu yüzden her sinyal **aynı coin ve dönemdeki rastgele girişlerle**
karşılaştırılır ve maliyet sonrası beklenen R (spot: %0.1 komisyon/yön + %0.05 kayma) da verilir.

**Veri:** Binance spot arşivi, hacimce ilk 200 USDT çiftinden kripto olanlar (tokenize hisse, altın, stabil hariç),
1s mum → 4s ve günlük. 2021-01 → 2026-10; **holdout 2025-01 → 2026-10.** Göstergeler yalnız kapanmış mumla
(look-ahead yok); pivot (tepe/dip) noktaları ancak sağında k mum kapandıktan sonra "bilinir" sayılır.

**Sinyal aileleri (her biri long/short, her zaman diliminde ayrı):**
* **Mum formasyonları:** yutan (engulfing), çekiç / ters çekiç, kayan yıldız / asılı adam, doji (yusufçuk / mezar taşı),
  sabah / akşam yıldızı, üç beyaz asker / üç kara karga, delen çizgi / kara bulut, harami, marubozu. Dönüş formasyonları
  yalnız önceki 10 mumluk eğilim tersse sayılır (standart tanım).
* **Grafik formasyonları:** ikili dip / ikili tepe, omuz-baş-omuz / ters OBO, yükselen / alçalan / simetrik üçgen
  kırılımı, bayrak (sert hareket + daralan konsolidasyon kırılımı). Pivotlarla (sağında/solunda 5 mum) tanımlanır;
  sinyal = formasyonun boyun/kenar çizgisinin kapanışla kırılması.
* **Destek/direnç kırılımı:** son onaylı, henüz kırılmamış pivot tepesinin (direnç) kapanışla yukarı kırılması → al;
  pivot dibinin (destek) aşağı kırılması → sat. Ayrıca hacim teyitli hali (kırılım mumu hacmi > 1.5 × 20 mum ort.).
* **İndikatörler:** RSI(14) 30'un üstüne dönüş / 70'in altına dönüş, MACD(12,26,9) sinyal kesişimi, EMA20/EMA50
  kesişimi, Bollinger(20,2) bandı dışına kapanıştan geri dönüş, Donchian 20 kırılımı (karşılaştırma için).
* **Üç zaman dilimi teyidi:** 1s sinyali + 4s ve günlükte trend aynı yönde (kapanış > EMA50 ve EMA20 > EMA50; short tersi).

**Kabul ("kullanılabilir sinyal") kuralı — hepsi:** (a) en az 300 olay; (b) doğruluk oranı rastgele girişten anlamlı
yüksek: z ≥ 3.5 (yaklaşık 300+ test yapıldığı için sıkı eşik); (c) holdout'ta da rastgeleden yüksek; (d) maliyet sonrası
ortalama R > 0. Hiçbiri %80'e ulaşmazsa bu açıkça yazılır; eşik değerleri sonuç görülerek değiştirilmez.

### D16 — Hacim durumu istatistiği (tablo: `raporlar/ozet_tarama.md`)
174 kripto (spot, hacimce ilk 200'den), 2021-01 → 2026-10, günlük. **Taban gerçeği:** bu dönemde tipik bir coin 30 gün
sonra yalnız %41 olasılıkla daha yüksekte (medyan −%4.6); altcoinler çoğu zaman düştü.
* **Hacim patlaması** (dün > 5× önceki 20 gün): 7 gün sonra yükselme %39, 30 gün medyan −%6.6 (aynı günlerdeki tüm
  coinler −%4.3). Yani patlamadan sonra **hafif daha kötü**; "kısa vadede düşme riski" sezgisi doğru yönde ama etki küçük.
* **Hacmi artan** (7g/30g ≥ 1.5): piyasadan ayırt edilemiyor (−%3.7 vs −%4.8).
* **Hacmi kurumuş** (7g/90g ≤ 0.3): 30 gün medyan −%3.2 (aynı günlerde −%5.6): **hafif daha iyi**, ama yine çoğunlukla düşüş.
* Eşikler önceden yazılan kuralla seçildi (30g farkı en büyük olan): patlama 5×, artan 1.5×, kuruma 0.3×.
**Sonuç:** hacim durumu tek başına yön tahmini için zayıf; panoda bilgi olarak, geçmiş olasılıklarıyla birlikte gösteriliyor.

### D17 — Formasyon / destek-direnç / indikatör istatistiği (`raporlar/formasyon.json`)
181 kripto, 1s/4s/günlük, 2021-01 → 2026-10, 320 test. Tanım uyarlaması (sonuçlardan önce, ilk denemede fark edildi):
kriptoda mumlar arası boşluk olmadığı için delen çizgi ve harami tanımlarındaki boşluk şartı "eşit veya" yapıldı.

**Rastgele giriş tabanı:** 1:1 hedefte long %49, short %50.5; 1:2 hedefte long %32-33, short %31-33.

* **Hiçbir sinyal %80'e ulaşmadı.** En yüksek: günlük destek kırılımı + hacim (short, 1:1) **%62.5** (holdout %58),
  ardından günlük üçgen aşağı kırılımı %57, günlük destek kırılımı %56, günlük ikili tepe %56.
* 320 testin **19'u kabul kurallarını geçti**; çoğu **günlük ve 4 saatlik destek/direnç ve grafik formasyonu kırılımları**,
  ağırlıkla **aşağı yön** (dönemin genel düşüş eğilimiyle uyumlu).
* **Mum formasyonları neredeyse tamamen gürültü:** isabetleri rastgeleye çok yakın; kabul edilen tek mum formasyonu
  "üç beyaz asker" (4s, long, 1:2: %36.6 vs %32.4, maliyet sonrası +0.015 R — önemsiz).
* **1 saatlik sinyallerin hepsi maliyet sonrası zararda** (isabet biraz yüksek olsa bile ort. R < 0). 3 zaman dilimi
  teyidi 1s sinyallerini kâra çevirmedi.
* Uyarı: aynı gün çok sayıda coin aynı sinyali verir; olaylar bağımsız değil, z değerleri olduğundan büyük görünür.

## 5. Ön kayıt — seviye tabanlı hedef/stop (sonuçlar görülmeden yazıldı, 2026-11-26)

Kullanıcı isteği: hedef = sonraki direnç (long) / destek (short), stop = kırılan seviyenin hemen ötesi.
Tanım (her sinyal için, sinyal mumunun kapanışında bilinen onaylı pivotlarla, son 200 mum):
* Giriş: sonraki mumun açılışı. **Hedef:** girişten en az 1×ATR uzaktaki en yakın onaylı pivot tepe (long) / dip (short).
  Böyle bir seviye yoksa sinyal "hedefsiz" sayılır (oranlara girmez, ayrıca sayılır).
* **Stop:** girişten en az 0.5×ATR uzaktaki en yakın onaylı pivot dip (long) / tepe (short) ∓ 0.25×ATR; en fazla 3×ATR
  (uzaksa 3×ATR'ye çekilir); seviye yoksa 1.5×ATR.
* Doğru = önce hedef; aynı mumda ikisi yanlış; 50 mumda sonuçsuz. Maliyet sonrası R ve rastgele giriş (aynı kurallar,
  her mum) tabanı. Kabul kuralı §4 ile aynı. Bu, ATR tabanlı hedeflere ek bir gösterimdir; ikisi yan yana sunulur.

## 6. Ön kayıt — 4 saat + günlük teyidi (2026-11-26, sonuçlar görülmeden)
Kullanıcı kararı: yalnız 4 saatlik ve günlük grafik kullanılacak (1 saatlik sinyallerin hepsi maliyet sonrası zararda çıktı).
"Teyitli" = 4s sinyali + 4s trend ve günlük trend (kapanış > EMA50, EMA20 > EMA50; short tersi; günlükte yalnız
tamamlanmış mum) sinyal yönünde. Aynı hedef tanımları (1:1, 1:2, seviye) ve §4 kabul kuralı.

## 7. Ön kayıt — 3 günlük ve haftalık (2026-11-26, sonuçlar görülmeden)
Kullanıcı isteği: 4s/günlük bölümüyle aynı prensiple ikinci bölüm: 3 günlük, haftalık ve "3g + haftalık teyitli".
* Veri: aynı 181 kripto, spot **günlük** mumlar 2017-08'den (Binance başlangıcı) → 3 günlük (Binance hizası: 1970'ten
  72 saatlik dilimler) ve haftalık (Pazartesi 00:00 UTC). Mum az olduğu için olay dönemi **2019-01 → 2026-10**,
  holdout yine 2025-01 → 2026-10.
* Aynı sinyal aileleri, aynı hedef tanımları (1:1, 1:2, seviye; 50 mum ufuk), aynı kabul kuralı (§4).
  Teyit = 3g sinyali + 3g trend ve haftalık trend aynı yönde (yalnız tamamlanmış haftalık mum).
* Beklenti (önceden yazıyorum): olay sayıları küçük olacak (haftalıkta birçok sinyal < 300 olay); bunlar kabul edilemez,
  yalnız bilgi olarak gösterilir.

### D18 — 4s + günlük teyidi (§6 sonuçları)
120 testin 7'si kabul edildi (çoğu SAT, 1:2 hedef). Teyit, seviye hedefinde isabeti rastgeleye göre ~8 puan artırıyor
(ör. MACD +teyit long %54 vs %43) ama seviye hedefleri yakın kaldığı için maliyet sonrası ortalama R çoğunlukla negatif.

### D19 — 3 günlük ve haftalık (§7 sonuçları, `raporlar/formasyon_uzun.json`)
181 kripto, 2019-01 → 2026-10. **Dikkat:** bu zaman dilimlerinde rastgele AL girişinin isabeti bile yüksek (haftalık 1:1
%59, 3g %53) çünkü dönemde güçlü boğa yılları var ve evren **bugün hâlâ büyük olan coinler** (hayatta kalma yanlılığı uzun
vadede daha da etkili). Bu yüzden asıl ölçü rastgeleye göre farktır.
* 357 testin **16'sı kabul** edildi. Öne çıkanlar: haftalık ters çekiç AL (1:1 %64 vs %59, holdout %62), 3g üçgen aşağı
  kırılımı SAT (seviye hedefi %61 vs %48, holdout %68), 3g RSI dönüşü AL (%60 vs %53), 3g MACD AL.
* **Haftalık RSI 30 üstüne dönüş AL: 1:1 hedefte %80.7** (270 olay, 123 farklı hafta; holdout %74; rastgele %59).
  Testlerde %80'e ulaşan tek sinyal. 300 olay eşiğinin altında kaldığı için kabul **edilmedi** (kural değiştirilmedi).
  Başarısız olduğu dönemler sert çöküşler (2024-Ç4 %17, 2025-Ç4 %43). Stop haftalık 1.5×ATR olduğu için geniştir
  (çoğu zaman %20-40) ve işlem aylarca sürebilir.

## 8. "Umut verici · az olay" etiketi (2026-11-26) — sonuçlar GÖRÜLDÜKTEN SONRA eklendi
Kullanıcı isteği: haftalık RSI dönüşünü (%80.7, 270 olay) öne çıkarmak. Tek sinyale özel istisna yerine genel kural:
§4 kabul kurallarının hepsini geçen ama 300 olay eşiğinin altında kalan (100-299 olay) sinyaller "◆ umut verici · az olay"
olarak işaretlenir. Bu bir **bilgi etiketidir**, "doğrulanmış" (★) sayılmaz; kural sonuçlara bakılarak yazıldığı için
seçilim yanlılığı taşır. 4s/günlük/3g/haftalıkta 10 sinyal-hedef kombinasyonu bu etiketi aldı (ör. haftalık RSI AL,
günlük marubozu AL, 3g OBO SAT). Asıl kanıt ileri testte (canlı izleme) aranmalıdır.

---

## 9. Ön kayıt — tablo temel modelleri (TabPFN ailesi) ile skor (2026-11-26, sonuçlar görülmeden)

**Kaynak:** Hollmann ve ark., "TabPFN: A Transformer That Solves Small Tabular Classification Problems in a Second"
(arXiv 2207.01848v6; ≤1 000 eğitim örneği, ≤100 sayısal özellik, ≤10 sınıf; kategorik özellik ve eksik değerde daha zayıf)
ve sonrakiler: TabPFN v2 (Nature 2025), TabICL (BSD-3), TabDPT (Apache-2.0), Mitra (Apache-2.0), TabPFN-TS.
TabPFN v2+ ağırlıkları kullanıcı lisans onayı gerektirdiği için onay gelene kadar dışarıda; diğerleri kullanılır.
Bu modeller "bağlam içi öğrenme" yapar: eğitim tablosunu bağlam olarak alır, yeni satırları tek geçişte tahmin eder.

**Görevler (her biri 4s, günlük, 3g, haftalık ayrı; kripto, spot, 181 coin):**
* **A — Sinyal kalite skoru (meta-etiket):** satır = §4-7'deki bir formasyon/kırılım/indikatör sinyali; etiket = 1:1
  hedef stoptan önce geldi mi.
* **B — Yön:** satır = (coin, mum), H mum aralıkla örneklenir (örtüşmesin); etiket = H mum sonra kapanış daha yüksek mi.
  H: 4s→6 (1 gün), günlük→7, 3g→5, haftalık→4.
* **C — Hacim durumu sonrası (yalnız günlük):** satır = hacim patlaması/artan/kuruma olayı; etiket = 30 gün getiri > 0.
* **D — Seviye kırılımı:** satır = destek/direnç kırılımı (her iki yön); etiket = sonraki seviyeye stoptan önce ulaştı mı.

**Özellikler (yalnız satırın mum kapanışında bilinen; hepsi sayısal):** sinyal türü kodu ve yön (A), RSI14, kendi ve bir
üst zaman diliminin trendi, ATR/fiyat, 5/20/60 mum getiri, hacim / 20 mum ortalaması, en yakın direnç ve desteğe uzaklık
(ATR cinsinden), 20 mumluk kanal içindeki konum, BTC trendi ve 20 mum getirisi, 250 mumluk zirveden uzaklık (telefonun da
  hesaplayabilmesi için; çalıştırmadan önce düzeltildi).

**Değerlendirme (zaman sıralı, geleceğe bakmadan):** her test yılı Y için yalnız Y'den önceki olaylar bağlam/eğitim olur
(bağlam modelleri için en yeni 3 000 olay; sınıflar dengelenmez), Y yılının olayları (en çok 2 000, rastgele) test edilir.
Test yılları: 4s/günlük 2023-2026, 3g/haftalık 2021-2026. Karşılaştırılanlar: **taban** (eğitimdeki sinyal türüne göre
ortalama isabet = şu an uygulamadaki tablo), lojistik regresyon, LightGBM, TabICL, TabDPT, Mitra.
Ölçüler: AUC, log-loss, en yüksek skorlu üçte birin isabeti ve maliyet sonrası ort. R'si (A, D), tüm olaylara karşı.

**Kabul ("skor uygulamada doğrulanmış olarak gösterilir") — bir model × görev × zaman dilimi için hepsi:**
(a) test yıllarının birleşiminde AUC ≥ 0.55 ve tabandan en az +0.02 yüksek; (b) log-loss tabandan iyi;
(c) test yıllarının en az %75'inde en yüksek üçte birin isabeti tüm olaylardan yüksek; (d) A ve D için en yüksek üçte birin
maliyet sonrası ort. R'si > 0 ve tüm olayların R'sinden yüksek; (e) holdout (2025-2026) yıllarında da (a) sağlanır.
Geçemeyenler kullanıcının isteğiyle "🧪 deneysel" etiketiyle gösterilir. Birden fazla model geçerse görev×zaman dilimi
başına AUC'si en yüksek olan seçilir. Telefon için: seçilen modelin skorları LightGBM "öğrenci" modeline damıtılıp JavaScript'e
aktarılır; öğrenci, test verisinde öğretmenle skor korelasyonu ≥ 0.9 değilse telefonda yalnız taban gösterilir.

### D20 — Tablo temel modelleri sonuçları (§9; `raporlar/meta.json`, telefon modelleri `mobil/meta_model.json`)
TabPFN v2+ lisans onayı alınamadığı için dışarıda kaldı (kullanıcı kayıt olamadı); TabICL, TabDPT, Mitra kullanıldı.
Tabloda test yıllarının birleşik AUC'si (parantezde holdout 2025-26). Taban = uygulamadaki isabet tablosu.

| Zaman | Görev | Olay | Taban | Lojistik | LightGBM | TabICL | TabDPT | Mitra | Sonuç |
|---|---|---|---|---|---|---|---|---|---|
| 1w | Sinyal kalitesi | 20404 | 0.568 (0.555) | 0.562 (0.541) | 0.592 (0.623) | 0.556 (0.518) | 0.539 (0.528) | 0.536 (0.566) | ✗ (🧪 lightgbm) |
| 1w | Yön | 8180 | 0.463 (0.441) | 0.471 (0.461) | 0.489 (0.567) | 0.490 (0.542) | 0.480 (0.536) | 0.472 (0.493) | ✗ (🧪 tabicl) |
| 3d | Sinyal kalitesi | 61855 | 0.528 (0.519) | 0.524 (0.504) | 0.546 (0.606) | 0.524 (0.599) | 0.529 (0.579) | 0.544 (0.614) | ✗ (🧪 lightgbm) |
| 3d | Yön | 16961 | 0.503 (0.476) | 0.494 (0.519) | 0.509 (0.546) | 0.495 (0.502) | 0.477 (0.494) | 0.473 (0.508) | ✗ (🧪 lightgbm) |
| 3d | Seviye kırılımı | 2269 | 0.474 (0.429) | 0.556 (0.598) | 0.602 (0.645) | 0.589 (0.645) | 0.617 (0.659) | 0.605 (0.656) | ✓ tabdpt |
| 1d | Sinyal kalitesi | 199649 | 0.502 (0.471) | 0.510 (0.476) | 0.526 (0.489) | 0.490 (0.489) | 0.483 (0.470) | 0.484 (0.474) | ✗ (🧪 lightgbm) |
| 1d | Yön | 36943 | 0.500 (0.476) | 0.541 (0.542) | 0.539 (0.533) | 0.488 (0.496) | 0.499 (0.522) | 0.493 (0.516) | ✗ (🧪 lojistik) |
| 1d | Hacim sonrası 30g | 49893 | 0.500 (0.421) | 0.564 (0.599) | 0.583 (0.584) | 0.474 (0.473) | 0.461 (0.471) | 0.458 (0.458) | ✓ lightgbm |
| 1d | Seviye kırılımı | 8220 | 0.521 (0.529) | 0.541 (0.530) | 0.596 (0.583) | 0.561 (0.540) | 0.547 (0.525) | 0.545 (0.521) | ✓ lightgbm |
| 4h | Sinyal kalitesi | 1210682 | 0.517 (0.513) | 0.518 (0.521) | 0.515 (0.513) | 0.493 (0.493) | 0.494 (0.497) | 0.496 (0.494) | ✗ (🧪 lojistik) |
| 4h | Yön | 249766 | 0.507 (0.510) | 0.521 (0.517) | 0.518 (0.518) | 0.509 (0.504) | 0.504 (0.502) | 0.512 (0.506) | ✗ (🧪 lojistik) |
| 4h | Seviye kırılımı | 51146 | 0.503 (0.524) | 0.525 (0.540) | 0.603 (0.625) | 0.548 (0.563) | 0.548 (0.553) | 0.533 (0.550) | ✗ (🧪 lightgbm) |

* **Kabul edilen 3:** 3g seviye kırılımı (TabDPT; Mitra da geçti), günlük hacim sonrası 30g (LightGBM), günlük seviye kırılımı (LightGBM).
* TabPFN ailesi yalnız **en küçük veride** (3g seviye kırılımı, 2 269 olay) kazandı; günlük ve 4s'te (on binlerce olay) LightGBM ve
  hatta taban onları geçti. Makalenin iddiasıyla uyumlu: bu modeller küçük tablolarda güçlü.
* **Yön tahmini** hiçbir zaman diliminde tutmadı (AUC 0.47-0.54): fiyat yönü bu özelliklerle öngörülemiyor.
* **Sinyal kalitesi** son iki yılda bazı modellerde iyileşme gösterdi (3g Mitra 0.614, haftalık LightGBM 0.623) ama tüm dönemde kuralı geçmedi.
* 4s seviye kırılımı LightGBM ile isabeti %47.5 → %57.4'e çıkardı ama maliyet sonrası ort. R hâlâ negatif (−0.058): kural (d) gereği deneysel.
* **Telefon:** öğretmen LightGBM ise kendisi aktarıldı (birebir). TabDPT (3g seviye) öğrencisi çapraz skorlamayla bile
  korelasyon 0.41'de kaldı (< 0.9) → kural gereği telefonda bu görev için yalnız taban. Haftalık yön (TabICL) da 0.17 → yok.
* Ağaçlar kompakt biçimde: 12 model 2.4 MB (sıkıştırılmış 0.76 MB).

---

## 10. Ön kayıt — kaos teorisi özellikleri (2026-11-28, sonuçlar görülmeden)

**Soru (kullanıcı):** kaos teorisi araçları yön ve sinyal tahminine yüzde olarak ne katıyor?
**Özellikler** (her mumda yalnız o ana kadarki son 100 mumun log fiyatından, look-ahead yok):
* `hurst`: Hurst üssü, varyans ölçekleme yöntemi: τ = 1…10 için RMS(log p[t] − log p[t−τ]) ∝ τ^H, eğim = H.
  (Sonuçlardan önce düzeltildi: ilk tanım — τ = 2…20, ortalaması çıkarılmış std — yapay rastgele yürüyüşte 0.39 veriyordu;
  bu tanım 0.49 veriyor, trendli seride 0.74, ortalamaya dönende 0.16.)
  H > 0.5 trend sürekliliği, H < 0.5 ortalamaya dönüş, ≈ 0.5 rastgele yürüyüş.
* `perm_entropi`: permütasyon entropisi (Bandt-Pompe, sıra 3), 0 = tamamen düzenli, 1 = tamamen düzensiz.
* Lyapunov üssü **alınmadı**: 100 mumluk pencerede güvenilir tahmin edilemiyor.

**Deney 1 — model katkısı:** §9 ile birebir aynı düzen (4 görev × 4 zaman dilimi, aynı modeller, aynı test yılları),
yalnız özellik listesine bu iki sütun eklenir. Ölçü: her görev × zaman diliminde en iyi modelin AUC'si, kaoslu ve kaossuz.
**Kabul ("kaos özellikleri uygulamaya girer"):** (a) görev × zaman dilimlerinin en az yarısında en iyi AUC ≥ +0.01 artar;
(b) hiçbir görev × zaman diliminde holdout AUC'si 0.01'den fazla düşmez; (c) daha önce kabul edilen 3 görevde (3g ve
günlük seviye kırılımı, günlük hacim sonrası) kabul kuralı yine geçer. Sağlanmazsa yalnız rapor edilir, uygulama değişmez.

**Deney 2 — rejim tablosu (betimleyici, karar kuralı yok):** sinyal kalitesi (A) ve seviye kırılımı (D) olaylarında
Hurst üçte birlerine göre (düşük / orta / yüksek) isabet oranı; "trendli rejimde kırılımlar daha mı iyi tutuyor?" sorusunun
yüzde cevabı. 2021-01 → 2026-10.

## 11. 1:3 hedefi eklendi (2026-12-05, betimleyici)
Kullanıcının "10 işlemde 2 kat" hesaplayıcısı için §4-7 araştırmasına 1:3 hedefi (stop 1,5×ATR, hedef 3× stop mesafesi)
eklendi; aynı veri, aynı kurallar. Kabul kuralı değişmedi; yeni hedef için de aynı ölçütler uygulanır.

## 12. Ön kayıt — Yöntem yarışması (Aşama 4, 2026-12-27, sonuçlar görülmeden yazıldı)

**Soru (kullanıcı, PLAN.md Aşama 4):** Hangi yöntem hiç görülmemiş dönemde gerçekten işe yarıyor? Kazanan geçerse
uygulamadaki yüzdeler onunla hesaplanır, geçemezse mevcut hesap kalır. Zaman dilimleri: günlük ve 4 saatlik (kullanıcı seçimi).

**Veri:** Binance spot arşivindeki tüm USDT çiftleri (listeden çıkarılanlar dahil; stabil, sarılı ve kaldıraçlı tokenler hariç),
günlük (2018+) ve 4 saatlik (2020+) mumlar. Korku endeksi: alternative.me tüm geçmiş (2018-02+), bir gün gecikmeli kullanılır.
**Evren (her mum için, geleceğe bakmadan):** o ana kadar en az 200 mum geçmişi ve son 30 günün ortalama günlük hacmi ≥ 1 milyon USDT.

**Dönemler:** Eğitim/ayar: 2019-01-01 → 2024-12-31 (4s'te 2020-07'den). **Test (hiç görülmemiş):** girişler 2025-01-01 → 2026-09-30.
Eşikler, kütüphaneler ve "kabul edilen sinyal" listeleri yalnız eğitim döneminden çıkarılır.

**Ortak işlem kuralı (bütün yöntemlere aynı):** sinyal mumun kapanışında bilinir, giriş sonraki mumun açılışında; stop 1,5×ATR(14);
ana hedef 1:1, ikincil 1:2; 50 mumda sonuçlanmayan sayılmaz; maliyet %0,15/yön (spot). **Üst üste binme yok:** aynı coinde aynı
yönde önceki işlem kapanmadan yeni işlem açılmaz (bir hareket 30 kez sayılmasın; sık sinyal veren yöntem avantaj kazanmasın).

**Yarışanlar (parametreler şimdi sabitlendi):**
| Kod | Yöntem | Kural |
|---|---|---|
| Y0 | Rastgele (taban) | Evrendeki her mumda, işlem açık değilse giriş |
| Y1 | Mevcut yöntem | §4-7 sinyalleri (20 sinyal + teyitli sürümleri); eğitim döneminde n≥300, z≥3,5, ort. R>0 olanlar; testte biri çıkarsa giriş |
| Y2 | Teyitli mum/grafik formasyonları | Bütün mum ve grafik formasyonları, yalnız kendi trendi ve bir üst zaman dilimi trendi aynı yöndeyse (4s→günlük, günlük→haftalık); seçme yok |
| Y3 | Ayna (geçmişte benzer grafik) | Son 30 mumun z-normalize log getirileri; eğitim kütüphanesinde (en çok 300 bin örnek) en yakın 50 komşu; komşuların 1:1 tutma oranı ≥ 0,55 olan yönde giriş |
| Y4 | Kaos (Hurst + entropi) | Hurst (§10 tanımı, 100 mum) eğitimdeki üst üçte birde ve permütasyon entropisi eğitim medyanının altında iken, son 20 mumun getirisi yönünde giriş |
| Y5 | Korku endeksi | Dünkü endeks ≤ 20 → long; ≥ 80 → short |
| Y6 | Hacim patlaması | Mum hacmi önceki 20 mum ortalamasının ≥ 3 katı: yeşil mum → long, kırmızı → short |
| Y7 | Eski kırılım stratejisi | Donchian 20 kırılımı, fiyat EMA200'ün aynı tarafında ve BTC de kendi EMA200'ünün aynı tarafında (4s_tetik_btc); çıkış ortak kural |

**Ölçü:** test döneminde işlem başına ortalama R (1:1, maliyet sonrası), dört hücrede ayrı: günlük long, günlük short, 4s long, 4s short.
t istatistiği giriş gününe göre gruplanarak (aynı günkü işlemler ortalanır) hesaplanır; aynı gün birlikte hareket eden coinler sahte kesinlik vermesin.

**"Geçti, uygulamaya girer" (bir hücrede hepsi):**
1. Testte en az 200 işlem.
2. Test ort. R > 0 ve Y0'dan büyük; fark t ≥ 2.
3. Test ort. R > Y1 (mevcut yöntem).
4. Test dönemi iki yarısında (2025 ve 2026) ayrı ayrı ort. R > Y0.
5. Eğitim döneminde de ort. R > Y0.
Birden çok yöntem geçerse test ort. R'si en yüksek olan seçilir. Hiçbiri geçmezse o hücrede mevcut hesap kalır.
Birleşimler bu turda denenmez (sonradan eklenirse ayrıca ön kayıt yazılır). Yeni nesil modeller (TabICLv2, Chronos-2), dipten
alım ve 1:4 Aşama 4'ün sonraki parçalarıdır.

### D21 — Yöntem yarışması sonuçları (§12; `raporlar/yarisma.json`, telefon özeti `yarisma_ozet.json`)
Veri: 717 spot USDT çifti (listeden çıkarılanlar dahil); evrene giren 553 (günlük) ve 603 (4s) sembol. Test 2025-01 → 2026-09.
Tablo: test dönemi, 1:1 hedef, maliyet sonrası işlem başına ortalama R (parantezde işlem sayısı). Taban = Y0 rastgele.

| Yöntem | Günlük long | Günlük short | 4s long | 4s short |
|---|---|---|---|---|
| Y0 Rastgele | −0,127 (19 113) | +0,055 (19 113) | −0,117 (148 384) | −0,043 (148 384) |
| Y1 Mevcut yöntem | −0,170 (6 208) | +0,097 (5 179) | −0,152 (7 060) | +0,045 (14 863) |
| Y2 Teyitli formasyonlar | −0,201 (469) | **+0,115** (5 234) | −0,144 (10 326) | −0,012 (35 671) |
| Y3 Ayna | −0,132 (14 369) | +0,103 (9 685) | −0,116 (99 706) | −0,039 (91 945) |
| Y4 Kaos | −0,132 (2 412) | +0,081 (2 402) | −0,118 (29 427) | −0,061 (28 950) |
| Y5 Korku endeksi | −0,184 (5 003) | +0,815 (314) | −0,124 (29 452) | +0,627 (401) |
| Y6 Hacim patlaması | −0,137 (4 188) | +0,083 (1 727) | −0,104 (23 423) | −0,047 (16 487) |
| Y7 Eski kırılım | −0,170 (769) | −0,000 (2 409) | −0,101 (11 292) | −0,017 (18 754) |

**Karar: dört hücrenin hiçbirinde kurallarını geçen yöntem yok → uygulamada mevcut hesap kalır.**
* En yakın aday: günlük short'ta Y2 (teyitli formasyonlar) +0,115 R, rastgele +0,055; 2025 ve 2026'da ayrı ayrı tabandan iyi,
  mevcut yöntemden iyi; ama aynı günkü rastgele işlemlere göre fark t = 1,0 (gerekli ≥ 2) → kesinlik yetmedi. Eğitimde de −0,087 R.
* Y5 korku endeksi short'u +0,8 R görünüyor ama test dönemindeki 314 işlemin hepsi **tek gün** (2025-01-22, endeks ≥ 80): tek olay.
  2026'da hiç işlem yok → kural 4 geçmedi. Eğitimde aynı kural 159 günde −0,115 R.
* Long tarafı 2025-26'da bütün yöntemlerde zararda: altcoin piyasası düştü (rastgele long −0,12 R). Hiçbir yöntem bunu tersine çeviremedi;
  mevcut yöntemin long sinyalleri testte rastgeleden de kötü (günlük −0,170, 4s −0,152). Short sinyalleri ise testte kârda.
* 4s'te mevcut yöntemin short'u ortalamada tabandan iyi (+0,045 / −0,043) ama aynı günkü rastgele short'lar daha da iyi (t = −5,5):
  avantajı formasyondan değil, piyasanın düştüğü günlere denk gelmesinden.

**Ölçüde sonuç görüldükten sonra yapılan düzeltme (kararı değiştirmedi):** ilk sürüm t'yi eşleştirmesiz hesaplıyordu (yöntemin gün
ortalamaları ile rastgelenin bütün gün ortalamaları). Bu, işlem ağırlıklı ortalama R ile ters işaret verebiliyordu (4s short Y1:
ortalama tabandan iyi, t −3,7). Ön kayıttaki "aynı günkü işlemler ortalanır" tanımına daha uygun olan **gün eşleştirmeli** t'ye
geçildi. İki sürümde de geçen yöntem yok. (Gün kümeli, işlem ağırlıklı bir t ile Y2 günlük short 2,2 çıkıyor; bu ölçü ön kayıtta
yazılı olmadığı için kullanılmadı.)

**Sağlık kontrolü:** aynı motor, getirileri karıştırılmış (trend yapısı silinmiş) günlük veride: bütün yöntemler %48-51 isabet,
hiçbiri geçmedi. Motor kenarsız veride sahte kazanan üretmiyor. Ortak işlem kuralı `formasyon.sonuclar` ile birebir aynı (test: `tests/test_yarisma.py`).

## 13. Ön kayıt — İşlem simülatörü: güncel test dönemi ve "kazanan coin yine kazanıyor mu?" (2026-12-28, sonuçlar görülmeden)

**Kullanıcı isteği:** yarışma her gün / istendiğinde yeniden çalışsın; coin bazında sonuçlar görünsün; "geçmişte kâr bırakan coinle işleme gireyim".

**Değişiklik (§12'ye göre):** test dönemi sabit 2026-09 yerine verinin sonuna kadar uzar (her sembolde son 50 mum hariç, sonucu
görülebilsin). Karar kuralları (§12, 1-5) aynen geçerli; her yeniden çalıştırmada aynı kurallarla yeniden karar verilir.
Coin bazında getiri: 100 $'lık spot pozisyon, kaldıraçsız: kazanç $ = 100 × (çıkış/giriş − 1) − maliyet (yön ile).

**Kalıcılık sorusu:** her yöntem × zaman dilimi × yön için (1:1):
* "Kazanan coin" = eğitim döneminde (2019/2020-07 → 2024) bu yöntemle en az 10 işlemi olan ve işlem başına ort. R > 0 olan coin.
* Ölçü: test döneminde kazanan coinlerin işlem başına ort. R'si − diğer coinlerin (eğitimde ≥ 10 işlem, ort. R ≤ 0) ort. R'si.
* "Kalıcı" denir: fark > 0 ve coin düzeyinde Welch t ≥ 2 (her coin tek gözlem: test ort. R'si; testte ≥ 5 işlemi olanlar).
* Bu bir karar kuralı değil, kullanıcıya gösterilecek bir uyarı/bilgi: "geçmişte kazanan coinler sonra da kazandı mı?"


### D22 — Kalıcılık sonuçları (§13; `yarisma_ozet.json` → `kalicilik`, coin listesi `simulator_coin.json`)
Test sonu kayan: 1d 2026-10-10, 4h 2026-11-22. 1:1, işlem başına R.

| hücre | kazanan / diğer coin | kazanan test R | diğer test R | t | kalıcı |
|---|---|---|---|---|---|
| 1d|Y0|long | 205 / 104 | -0.193 | -0.161 | -1.47 | hayır |
| 1d|Y0|short | 31 / 278 | +0.072 | +0.124 | -1.90 | hayır |
| 1d|Y1|long | 176 / 70 | -0.249 | -0.164 | -2.28 | hayır |
| 1d|Y1|short | 159 / 70 | +0.112 | +0.168 | -1.22 | hayır |
| 1d|Y2|long | 16 / 9 | -0.130 | -0.161 | +0.20 | hayır |
| 1d|Y2|short | 74 / 122 | +0.125 | +0.129 | -0.12 | hayır |
| 1d|Y3|long | 198 / 103 | -0.186 | -0.166 | -0.95 | hayır |
| 1d|Y3|short | 65 / 215 | +0.166 | +0.161 | +0.15 | hayır |
| 1d|Y4|long | 54 / 47 | -0.185 | -0.135 | -0.79 | hayır |
| 1d|Y4|short | 30 / 67 | +0.164 | +0.109 | +0.82 | hayır |
| 1d|Y5|long | 50 / 96 | -0.182 | -0.227 | +0.92 | hayır |
| 1d|Y6|long | 103 / 104 | -0.113 | -0.168 | +1.26 | hayır |
| 1d|Y6|short | 22 / 43 | +0.094 | +0.127 | -0.38 | hayır |
| 1d|Y7|long | 21 / 16 | -0.104 | -0.188 | +0.68 | hayır |
| 1d|Y7|short | 46 / 48 | -0.010 | -0.029 | +0.28 | hayır |
| 4h|Y0|long | 83 / 281 | -0.124 | -0.128 | +0.37 | hayır |
| 4h|Y0|short | 26 / 338 | -0.007 | -0.015 | +1.00 | hayır |
| 4h|Y1|long | 143 / 128 | -0.123 | -0.161 | +1.11 | hayır |
| 4h|Y1|short | 182 / 146 | +0.063 | +0.097 | -1.41 | hayır |
| 4h|Y2|long | 119 / 175 | -0.159 | -0.211 | +1.83 | hayır |
| 4h|Y2|short | 60 / 285 | +0.027 | -0.018 | +3.22 | **evet** |
| 4h|Y3|long | 93 / 269 | -0.091 | -0.138 | +3.68 | **evet** |
| 4h|Y3|short | 36 / 326 | -0.006 | -0.010 | +0.38 | hayır |
| 4h|Y4|long | 110 / 204 | -0.132 | -0.154 | +1.13 | hayır |
| 4h|Y4|short | 69 / 258 | -0.079 | -0.067 | -0.59 | hayır |
| 4h|Y5|long | 128 / 104 | -0.100 | -0.130 | +1.32 | hayır |
| 4h|Y6|long | 97 / 241 | -0.099 | -0.141 | +2.15 | **evet** |
| 4h|Y6|short | 111 / 227 | -0.020 | -0.045 | +1.15 | hayır |
| 4h|Y7|long | 57 / 238 | -0.162 | -0.125 | -0.94 | hayır |
| 4h|Y7|short | 131 / 204 | -0.004 | -0.016 | +0.60 | hayır |

* 3 / 30 hücrede "kalıcı" (t ≥ 2): 4h Y2 short, 4h Y3 long, 4h Y6 long. Her biri %5 düzeyinde; 30 denemede şansla ~1,5 beklenir. Çoklu deneme düzeltmesi (ör. Bonferroni t ≈ 3,1) ile yalnız 4h Y2 short (t 3,22) sınırı geçer; o da önceden yazılmış karar kuralı değil.
* 1d'de hiçbir hücre kalıcı değil; Y1 long'da tersine (kazananlar testte daha kötü, t −2,28).
* Sonuç: "geçmişte kazandıran coinle işleme gir" yaklaşımı genel olarak desteklenmiyor. Uygulamada bilgi olarak, sayılarla ve "bir kısmı şans olabilir" uyarısıyla gösterilir; hiçbir hesaba girmez.

## §14 — Yeni nesil model sınavı (ÖNCEDEN KAYIT, sonuçlar görülmeden yazıldı; 2026-12-28)
Soru: Chronos-2 (amazon/chronos-2, Apache-2.0), TiRex-2 (NX-AI/TiRex-2, Apache-2.0) ve TabICLv2 (tabicl 2.2.1, BSD-3) bir coinin
h ∈ {1, 7, 30} gün sonra (maliyet düşülünce) daha yukarıda olma olasılığını, uygulamanın şu anki hesabından ve "coin bilmeyen"
tabandan daha iyi tahmin ediyor mu? Kod: `vadeli/model_sinavi.py`, rapor: `raporlar/model_sinavi.json`.

* Veri: `yarisma_veri.py` günlük spot mumları (listeden çıkanlar dahil), korku endeksi geçmişi.
* Hedef: y = 1 ⇔ c[t+h] / c[t] − 1 − 0,003 > 0 (coin.js `MALIYET`). t = günün kapanışı; tahmin yalnız t'ye kadarki veriyle.
* Evren (yalnız 2024-12-31'e kadarki veriyle seçilir): 2024-12-31'de ≥ 200 günlük geçmişi ve son 30 gün ort. günlük işlem hacmi
  ≥ 1 M $ olan coinler (stabil/sarılı/kaldıraçlı hariç). Bunlardan 2024 toplam hacmine göre ilk 50 + kalanlardan rastgele 100
  (numpy seed 14). Test sırasında listeden çıkan coin, verisi bittiği güne kadar sınavda kalır.
* Test noktaları: 2025-01-01'den itibaren her 3. takvim günü (gün sırası % 3 == 0), t + h verinin içinde olmak şartıyla.
* Yarışanlar (her biri olasılık p verir):
  - M0 "coin bilmeyen": eğitim döneminin (2019-01-01 → 2024-12-31, etiketi 2024-12-31'den önce kesinleşen noktalar) evren genelindeki y oranı.
  - M1 şu anki yöntem: coin.js `coinHesap` yükselme olasılığı birebir — coinin t'ye kadarki son 1000 günlük mumu, EMA50 üstü/altı
    durumu bugünküyle aynı olan günlerde (i ≥ 60, i + h ≤ t) y oranı. (Telefondaki kısa vade 4 saatlik mum kullanır; sınavda
    karşılaştırma eşit olsun diye üç vadede de günlük mum.) Geçmiş < 120 mum ise o nokta tüm yarışanlarda dışarıda.
  - Chronos-2 ve TiRex-2: bağlam = log kapanış, son en çok 512 gün (en az 120); sıfır-atış (eğitim yok). Çıktı nicelikleri
    (Chronos-2: 0,01, 0,05, 0,1 … 0,9, 0,95, 0,99; TiRex-2: 0,1 … 0,9) h. adımda doğrusal aradeğerlemeyle dağılım fonksiyonuna
    çevrilir: p = 1 − F(log c[t] + log 1,003). Uç niceliklerin dışı uç düzey kabul edilir (p ∈ [0,01, 0,99] ya da [0,1, 0,9]).
  - TabICLv2: özellikler t'de — log getiri 1/3/7/14/30/60 gün, oynaklık 14/30 gün, EMA20/50/200'e log uzaklık, RSI14,
    hacim oranı (7 gün / 30 gün ort.), BTC log getiri 7/30 gün, BTC'nin EMA200'e uzaklığı, korku endeksi. Bağlam: eğitim
    döneminin her 3. günü, evrendeki coinler, etiketi 2024-12-31'den önce kesinleşen noktalar; her h için rastgele 8000 örnek
    (seed 14). Varsayılan ayarlar.
* Ölçü: Brier puanı (p − y)², düşük iyi. Anlamlılık: her test gününde (model − rakip) Brier farkının coin ortalaması;
  bu günlük seride Newey–West t (gecikme = ⌈h / 3⌉).
* İşlem denemesi: p ≥ 0,55 → long, p ≤ 0,45 → short, getiri = yön × (c[t+h]/c[t] − 1) − 0,003; işlem başına ortalama.
* GEÇME (her model × vade ayrı; hepsi birden):
  1. Brier < M0 ve < M1, iki farkta da t ≤ −2;
  2. 2025 ve 2026 noktalarının ikisinde de ayrı ayrı Brier < M0 ve < M1;
  3. İşlem denemesinde ≥ 200 işlem, ortalama getiri > 0 ve > M1'in işlem denemesi ortalaması.
* Geçen olursa: Coin sayfasına "🤖 Yapay zekâ tahmini" kartı önerilir (günlük otomatik çalışma kullanıcıya ayrıca sorulur).
  Birden çok geçen olursa en düşük Brier'li seçilir. Hiçbiri geçmezse uygulama değişmez; sonuç kullanıcıya bildirilir.
* Sağlama: aynı değerlendirme, M1 yerine "her noktada p = 0,5" ile de raporlanır (bilgi amaçlı).

### D23 — Yeni nesil model sınavı sonuçları (§14; `raporlar/model_sinavi.json`)
150 coin (ilk 50 hacim + 100 rastgele), 31.145 test noktası (2025-01-01 → 2026-11), her 3. gün. Brier (düşük iyi):

| h | Chronos-2 | TiRex-2 | TabICLv2 | M1 şu anki | M0 taban | p=0,5 |
|---|---|---|---|---|---|---|
| 1 gün | 0,2564 | 0,2511 | 0,2541 | **0,2464** | 0,2467 | 0,2500 |
| 7 gün | 0,2481 | 0,2498 | 0,2527 | **0,2429** | 0,2448 | 0,2500 |
| 30 gün | 0,2520 | 0,2547 | 0,2425 | **0,2367** | 0,2374 | 0,2500 |

* **Hiçbir model geçmedi.** 9 model × vade hücresinin hepsinde Brier, şu anki yöntemden ve tabandan kötü; Chronos-2 ve TiRex-2 çoğu
  hücrede anlamlı biçimde kötü (NW t +2,6 … +5,3) ve sabit 0,5'ten bile kötü. Uygulama değişmiyor.
* Neden: sıfır-atış modeller ortalamada ~%46-48 "yükselir" diyor, gerçekleşen %33-44 (2025-26 düşüş piyasası); yön sıralama
  gücü yok (AUC 0,44-0,50).
* TabICLv2 30 gün: havuz AUC 0,615 ve işlem denemesi +%5,2 (M1 +%4,3) ama Brier kötü (olasılık düzeyi yanlış). Gün içi (aynı gün
  coinler arası) AUC 0,522 — M1 0,541'den düşük; yani üstünlük coin seçmekten değil, piyasanın genel yönünü tahminden geliyor,
  2026'da kayboluyor (0,497) ve 30 günlük örtüşen işlemlerde etkin örnek az. Önceden yazılmış kurala göre geçmedi; ileride ancak
  yeni (henüz görülmemiş) veriyle, ayrıca ön kayıtla sınanabilir.

## §15 — Dipten alım ve 1:3 / 1:4 hedefleri (ÖNCEDEN KAYIT, sonuçlar görülmeden; 2026-12-29)
Ortak: `yarisma_veri.py` mumları, `yarisma.yuru` kuralı (giriş sonraki açılış, aynı mumda stop önce, boşlukla açılış stop),
maliyet %0,15/yön, aynı coin + yönde üst üste binme yok, ufuk 50 mum. **Yeni:** 50 mumda ne stop ne hedef gelirse işlem 50. mumun
kapanışından kapatılır ve sayılır (§12'de sayılmıyordu; 1:3-1:4'te sonuçsuz işlem çok olacağı için dışarıda bırakmak yanıltır).
Eğitim 2019-01 → 2024-12, test 2025-01 → kayan son (veri sonu − 51 mum). Evren: §12 (≥ 200 mum, 30 g ort. hacim ≥ 1 M $).

### A) Dipten alım (yalnız günlük, long). Kod: `vadeli/dip_alim.py`, rapor `raporlar/dip_alim.json`, telefon `dip_ozet.json`.
* "Dipte" günü t: kapanış ≤ 0,5 × son 365 günün (t dahil) en yüksek high'ı.
* D0 rastgele: her dipte günü sinyal; stop 1,5 ATR14.
* DA destekte alım: dipte ve low[t] ≤ 1,03 × L90 ve close[t] > L90 (L90 = t−90 … t−1 en düşük low). Stop = min(low[t], L90) − 0,5 ATR14
  (mesafe < 0,5 ATR ise 0,5 ATR). Hedef k × (giriş − stop).
* DB dönüş teyidiyle: dipte ve close[t] > t−20 … t−1 en yüksek high'ı. Stop 1,5 ATR14.
* k ∈ {1, 2, 3, 4}. Her yöntem × k için: işlem sayısı, hedefe ulaşma oranı, ort. R, 2025 / 2026 ort. R, eğitim ort. R,
  D0'a karşı giriş gününe göre eşleştirilmiş t (§12 / D21 yöntemi).
* "İşe yaradı" (telefonda ✓): test n ≥ 100, ort. R > 0, D0'dan iyi ve eşleştirilmiş t ≥ 2, 2025 ve 2026'nın ikisinde de D0'dan iyi,
  eğitim ort. R > 0. Değilse telefonda sayılarla "işe yaramadı / belirsiz" yazar; hiçbir öneri hesabına girmez.
* Toparlanmama riski (tüm dönem, olaylar 365 gün sonrası verisi olanlar): bir coinin dipte bölgesine ilk girdiği gün (önceki 30 gün
  dipte değilse yeni olay). Sonraki 365 günde: kapanış girişin 2 katına çıktı mı; girişin yarısına indi mi; verisi bitti mi
  (listeden çıktı: veri sonu − 30 günden önce bitti). Oranlar telefonda gösterilir.
* Telefon: Coin sayfası (coin şu an dipteyse) "📉 Dipten alım" kartı: A/B'nin geçmiş sonuçları, şu an A ya da B koşulu var mı,
  toparlanmama riski. Fırsatlar: "📉 Dipten alım adayları" açılır bölümü (taranan coinlerden dipte olanlar, A/B durumu).

### B) 1:3 / 1:4 (yöntem yarışması, yalnız günlük — 4 saatlikte 50 mum ≈ 8 gün, 1:4 için anlamsız)
* §12'nin aynısı, HEDEF_K = 1, 2, 3, 4 ve yukarıdaki "süre dolunca kapanıştan çık" kuralıyla; rapor `raporlar/yarisma_1d_k4.json`.
  Karar kuralı §12'ninki (kazanan → bilgi; yerine koyma ayrıca konuşulur). §12'nin 1:1 / 1:2 sonuçları değişmez (ayrı tablo).
* Simülatör: Hedef 1:3 ve 1:4 seçenekleri eklenir; tüm hedeflerde süre dolan işlem 50. mum kapanışından kapatılıp sayılır
  ("⌛ Süre doldu").

### D24 — Dipten alım ve 1:3 / 1:4 sonuçları (§15; `raporlar/dip_alim.json`, `raporlar/yarisma_1d_k4.json`)
**A) Dipten alım** (test 2025-01 → 2026-10-10, işlem başına R; t = D0'a karşı eşleştirilmiş):

| hedef | D0 rastgele dipte | DA destekte | DB dönüş teyidi |
|---|---|---|---|
| 1:1 | −0,123 (n 17094) | −0,155 (n 3456, t +0,95) | −0,079 (n 2687, t −2,22) |
| 1:2 | −0,175 | −0,155 (t 0,01) | −0,085 (t −2,00) |
| 1:3 | −0,212 | −0,127 (t −0,62) | −0,120 (t −1,30) |
| 1:4 | −0,230 | −0,098 (t −0,52) | −0,177 (t −1,88) |

* **Hiçbiri işe yaramadı:** her yöntem × hedefte test ort. R < 0; DA eğitimde de negatif. DB'nin ortalaması D0'dan iyi görünse de
  aynı günlerde eşleştirince kötü (t ≤ −1,3): dönüş sinyalleri genel piyasanın zaten toparlandığı günlere denk geliyor.
* Toparlanmama riski (881 olay): 1 yıl içinde 2 kat %31, yarı yarıya daha düşüş %66, borsadan çıkma %10 (ikisi de %9).
* Telefonda: Coin sayfası "📉 Dipten alım" kartı ve Fırsatlar "📉 Dipten alım adayları" — şu anki A/B durumu + bu tablo + risk,
  "zarar ettirdi" uyarısıyla. Hiçbir öneri hesabına girmez.

**B) 1:3 / 1:4** (günlük, süre dolunca kapanıştan; 1:1-1:2 de aynı kuralla yeniden): **hiçbir hücrede kazanan yok.** Long her hedefte
bütün yöntemlerde zarar (1:4'te rastgele −0,23 R). Short'ta rastgele bile kârlı (1:4 +0,22 R) ve hiçbir yöntem onu kesin geçemiyor
(en yüksek t: Y4 1:1 +2,51 ama 2026'da rastgeleden kötü; Y6 1:3 +1,79). Not: ilk çalıştırmada hücre adı 1:3/1:4'ü "1:2"ye yazıyordu
(özet anahtarı hatası); işlemler doğru kaydedilmişti, özet kaydedilmiş işlemlerden yeniden hesaplandı. §12'nin 1:1/1:2 sonuçları etkilenmedi.
