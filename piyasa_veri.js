/* 📐 Piyasa ölçüleri (saf hesaplar; telefon arayüzleri kullanır, node ile test edilir):
 *   hacimDurumu  · 🔥 hacim patlaması, 📈 3 gündür artan hacim, 📊 1 haftadır artan hacim, 💤 kurumuş hacim (fiyat yönüyle)
 *   dagitim      · hacim yükseldi → durdu → fiyat yatay (dağıtım evresi) + bu coinin geçmişinde sonrası ne oldu
 *   btcIliski    · Bitcoin'le birlikte / kısmen / bağımsız / ters hareket (günlük getirilerin korelasyonu) + "BTC %1 → coin %X"
 *   korkuEtiket  · Korku ve Açgözlülük Endeksi etiketi
 *   duvarlar     · emir defterinde büyük alış / satış duvarları ve alıcı-satıcı dengesi
 * Hiçbir sayı uydurulmaz: hepsi verilen mumlardan / emir defterinden hesaplanır. */
import { atr } from "./strateji.js";

const ort = (a) => (a.length ? a.reduce((x, y) => x + y, 0) / a.length : NaN);

// ------------------------------------------------------------------ hacim
/** v: günlük hacim (USDT), c: kapanış. Son eleman = son KAPANMIŞ gün. */
export function hacimDurumu(v, c) {
  const n = v.length;
  if (n < 31) return null;
  const h20 = ort(v.slice(-21, -1)), h7 = ort(v.slice(-7)), h30 = ort(v.slice(-30)), h90 = n >= 90 ? ort(v.slice(-90)) : NaN;
  const patlama = h20 > 0 ? v[n - 1] / h20 : null;
  const ucGun = v[n - 1] > v[n - 2] && v[n - 2] > v[n - 3] && v[n - 3] > v[n - 4];
  const hafta = h30 > 0 ? h7 / h30 : null;
  const kuruma = h90 > 0 ? h7 / h90 : null;
  const fiyat3 = c[n - 1] / c[n - 4] - 1, fiyat7 = c[n - 1] / c[n - 8] - 1;
  const rozet = [];
  if (patlama >= 3) rozet.push({ kod: "patlama", ad: "🔥 Hacim patlaması", acik: `Dünkü hacim önceki 20 günün ortalamasının ${vg(patlama)} katı` });
  if (ucGun) rozet.push({ kod: "ucgun", ad: "📈 Hacim 3 gündür artıyor", acik: `Son 3 günün her birinde hacim bir önceki günden yüksek · fiyat 3 günde ${yz(fiyat3)}` });
  if (hafta >= 1.5) rozet.push({ kod: "hafta", ad: "📊 Hacim 1 haftadır yüksek", acik: `Son 7 günün ortalama hacmi son 30 günün ${vg(hafta)} katı · fiyat 7 günde ${yz(fiyat7)}` });
  if (kuruma != null && kuruma <= 0.4) rozet.push({ kod: "kuruma", ad: "💤 Hacim kurumuş", acik: `Son 7 günün hacmi son 90 günün ortalamasının %${(kuruma * 100).toFixed(0)}'i` });
  return { patlama, ucGun, hafta, kuruma, fiyat3, fiyat7, rozet };
}
const vg = (x) => x.toFixed(1).replace(".", ",");
const yz = (x) => (x == null || !isFinite(x) ? "-" : (x > 0 ? "+" : "") + (x * 100).toFixed(1).replace(".", ",") + "%");

// ------------------------------------------------------------------ dağıtım evresi
export const DAGITIM = { yukselis: 0.15, patlamaKat: 2, durmaOran: 0.6, bantAtr: 3, ufuk: 20, cokus: 0.15, aralik: 10 };

/** i günü dağıtım evresinde mi? (h, l, c, v dizileri; a14 = ATR14) */
function dagitimMi(i, h, l, c, v, a14, P = DAGITIM) {
  if (i < 120 || !isFinite(a14[i])) return false;
  if (!(c[i] >= Math.min(...c.slice(i - 60, i - 19)) * (1 + P.yukselis))) return false;   // yükselişten önceki dibin en az %15 üstünde
  const once = v.slice(i - 90, i - 30).sort((x, y) => x - y), taban = once[once.length >> 1];   // yükselişten önceki ortanca hacim
  let tepe5 = 0;
  for (let j = i - 30; j <= i - 5; j++) tepe5 = Math.max(tepe5, ort(v.slice(j - 4, j + 1)));
  if (!(taban > 0 && tepe5 >= P.patlamaKat * taban)) return false;               // hacim yükselmiş
  if (!(ort(v.slice(i - 4, i + 1)) <= P.durmaOran * tepe5)) return false;       // sonra durmuş
  const ust = Math.max(...h.slice(i - 9, i + 1)), alt = Math.min(...l.slice(i - 9, i + 1));
  return ust - alt <= P.bantAtr * a14[i];                                         // fiyat dar bantta (yatay)
}

/** Bugün dağıtım evresinde mi + bu coinin geçmişinde aynı durumdan sonra 20 gün içinde %15+ düşüş oranı (normal oranla). */
export function dagitim(m, P = DAGITIM) {
  const { h, l, c, v } = m, N = c.length;
  if (N < 120) return null;
  const a14 = atr(h, l, c, 14);
  const son = N - 1;
  const simdi = dagitimMi(son, h, l, c, v, a14, P);
  let olay = 0, cokus = 0, gunToplam = 0, sonOlay = -1e9, taban = 0, tabanCokus = 0;
  for (let i = 120; i + P.ufuk < N; i++) {
    // normal oran: herhangi bir günden 20 gün içinde %15+ düşüş
    let enDusuk = Infinity, ilk = null;
    for (let j = i + 1; j <= i + P.ufuk; j++) { enDusuk = Math.min(enDusuk, l[j]); if (ilk == null && l[j] <= c[i] * (1 - P.cokus)) ilk = j - i; }
    taban++; if (ilk != null) tabanCokus++;
    if (i - sonOlay >= P.aralik && dagitimMi(i, h, l, c, v, a14, P)) {           // art arda günler tek olay sayılır
      sonOlay = i; olay++;
      if (ilk != null) { cokus++; gunToplam += ilk; }
    }
  }
  const bantAlt = Math.min(...l.slice(-10)), bantUst = Math.max(...h.slice(-10));
  return { simdi, olay, cokus, oran: olay ? cokus / olay : null, ortGun: cokus ? gunToplam / cokus : null,
    normal: taban ? tabanCokus / taban : null, bantAlt, bantUst };
}

// ------------------------------------------------------------------ Bitcoin ilişkisi
/** Günlük kapanışlar (zaman damgalarıyla hizalanır). Döner {30: {r, beta, n}, 90: ..., 365: ..., sinif, ad, acik} */
export function btcIliski(tCoin, cCoin, tBtc, cBtc) {
  const btc = new Map(tBtc.map((t, i) => [t, cBtc[i]]));
  const ortak = [];
  for (let i = 0; i < tCoin.length; i++) if (btc.has(tCoin[i])) ortak.push([cCoin[i], btc.get(tCoin[i])]);
  const getiri = [];
  for (let i = 1; i < ortak.length; i++) getiri.push([Math.log(ortak[i][0] / ortak[i - 1][0]), Math.log(ortak[i][1] / ortak[i - 1][1])]);
  const hesap = (g) => {
    const s = getiri.slice(-g);
    if (s.length < Math.min(g, 25)) return null;
    const mx = ort(s.map((x) => x[0])), my = ort(s.map((x) => x[1]));
    let sxy = 0, sxx = 0, syy = 0;
    for (const [x, y] of s) { sxy += (x - mx) * (y - my); sxx += (x - mx) ** 2; syy += (y - my) ** 2; }
    if (!(sxx > 0 && syy > 0)) return null;
    return { r: sxy / Math.sqrt(sxx * syy), beta: sxy / syy, n: s.length };
  };
  const out = { 30: hesap(30), 90: hesap(90), 365: hesap(365) };
  const ana = out[90] || out[30];
  if (!ana) return { ...out, sinif: null };
  const r = ana.r;
  const [sinif, ad] = r >= 0.6 ? ["birlikte", "🔗 Bitcoin'le birlikte"] : r >= 0.3 ? ["kismen", "🔗 Bitcoin'e kısmen bağlı"]
    : r > -0.3 ? ["bagimsiz", "🧭 Bitcoin'den bağımsız"] : ["ters", "🔄 Bitcoin'in tersine"];
  const acik = `Son ${ana.n} günde ilişki ${r.toFixed(2).replace(".", ",")} · Bitcoin %1 hareket edince bu coin ortalama %${ana.beta.toFixed(1).replace(".", ",")} hareket etmiş`;
  return { ...out, sinif, ad, acik };
}

// ------------------------------------------------------------------ korku endeksi
export function korkuEtiket(v) {
  if (v == null || !isFinite(v)) return { ad: "-", sinif: "" };
  return v <= 24 ? { ad: "Aşırı korku", sinif: "negatif" } : v <= 44 ? { ad: "Korku", sinif: "negatif" }
    : v <= 55 ? { ad: "Nötr", sinif: "" } : v <= 74 ? { ad: "Açgözlülük", sinif: "pozitif" } : { ad: "Aşırı açgözlülük", sinif: "pozitif" };
}

/** Endeks geçmişi (gün → değer) + BTC günlük kapanışları: endeks bu aralıktayken 30 gün sonra BTC daha yüksek miydi? */
export function korkuSonrasi(fng, tBtc, cBtc, alt, ust, ufuk = 30) {
  const btc = new Map(tBtc.map((t, i) => [Math.floor(t / 864e5), i]));
  let n = 0, yuk = 0;
  const getiri = [];
  for (const [gun, deger] of fng) {
    if (deger < alt || deger > ust) continue;
    const i = btc.get(gun);
    if (i == null || i + ufuk >= cBtc.length) continue;
    const g = cBtc[i + ufuk] / cBtc[i] - 1;
    n++; if (g > 0) yuk++; getiri.push(g);
  }
  getiri.sort((a, b) => a - b);
  return { n, p: n ? yuk / n : null, medyan: n ? getiri[n >> 1] : null };
}

// ------------------------------------------------------------------ emir defteri
/** bids/asks: [[fiyat, miktar], ...]. Fiyatın ±%aralik içinde, %kova genişliğinde toplanır; duvar = ortanca kovanın ≥ kat katı. */
export function duvarlar(bids, asks, fiyat, { aralik = 0.05, kova = 0.0025, kat = 4, enAz = 50000 } = {}) {
  const topla = (liste, yon) => {
    const k = new Map();
    for (const [p, q] of liste) {
      const fp = +p, fq = +q, uzak = (fp - fiyat) / fiyat;
      if (Math.abs(uzak) > aralik || (yon === 1 ? fp > fiyat : fp < fiyat)) continue;
      const anahtar = Math.round(uzak / kova);
      const o = k.get(anahtar) || { deger: 0, miktar: 0 };
      o.deger += fp * fq; o.miktar += fq;
      k.set(anahtar, o);
    }
    // kovanın ortalama fiyatı = toplam değer / toplam miktar
    return [...k.entries()].map(([a, o]) => ({ anahtar: a, fiyat: o.deger / o.miktar, deger: o.deger, uzak: o.deger / o.miktar / fiyat - 1 }));
  };
  const alis = topla(bids, 1), satis = topla(asks, -1);
  const hepsi = [...alis, ...satis].map((x) => x.deger).sort((a, b) => a - b);
  const ortanca = hepsi.length ? hepsi[hepsi.length >> 1] : 0;
  const secic = (l) => l.filter((x) => x.deger >= kat * ortanca && x.deger >= enAz).sort((a, b) => b.deger - a.deger).slice(0, 3);
  const yakin = (l, s) => l.filter((x) => Math.abs(x.uzak) <= s).reduce((t, x) => t + x.deger, 0);
  const a2 = yakin(alis, 0.02), s2 = yakin(satis, 0.02);
  return { alisDuvar: secic(alis), satisDuvar: secic(satis), alis2: a2, satis2: s2, denge: a2 + s2 > 0 ? a2 / (a2 + s2) : null, ortanca };
}

// ------------------------------------------------------------------ vadeli verilerini sade dille yorumlama
/** Long/short oranını yüzdeye çevirir: 1,5 → %60 long, %40 short. */
export function lsYuzde(r) {
  if (r == null || !isFinite(r) || r <= 0) return null;
  const l = Math.round((r / (1 + r)) * 100);
  return { long: l, short: 100 - l };
}

/** Açık pozisyon değişimi + fiyat değişimi → ne oluyor? (klasik dört durum; %1'in altı "belirgin değişim yok") */
export function oiYorum(oiDeg, fiyatDeg) {
  if (oiDeg == null || !isFinite(oiDeg)) return null;
  if (Math.abs(oiDeg) < 0.01) return { kod: "sabit", metin: "Açık pozisyon neredeyse değişmedi: yeni para girmiyor, çıkmıyor; piyasa bekliyor." };
  if (fiyatDeg == null || !isFinite(fiyatDeg)) return { kod: oiDeg > 0 ? "artis" : "azalis",
    metin: oiDeg > 0 ? "Açık pozisyon arttı: vadeliye yeni para giriyor, hareketler sertleşebilir." : "Açık pozisyon azaldı: pozisyonlar kapanıyor, piyasa soğuyor." };
  const y = fiyatDeg >= 0;
  if (oiDeg > 0 && y) return { kod: "guclu-yukselis", metin: "Fiyat yükselirken açık pozisyon da arttı: yeni alıcılar giriyor, yükseliş güçlü görünüyor." };
  if (oiDeg > 0 && !y) return { kod: "guclu-dusus", metin: "Fiyat düşerken açık pozisyon arttı: yeni short'lar açılıyor, düşüş baskısı güçlü." };
  if (oiDeg < 0 && y) return { kod: "zayif-yukselis", metin: "Fiyat yükselirken açık pozisyon azaldı: yükselişi short'ların kapanması itiyor; yeni alıcı az, yükseliş zayıf olabilir." };
  return { kod: "yorgun-dusus", metin: "Fiyat düşerken açık pozisyon azaldı: long'lar kapanıyor ya da tasfiye oluyor; düşüş yorulmaya başlamış olabilir." };
}

/** Bütün sayılardan kısa özet cümleler. Yön tahmini yapmaz; kalabalığın nerede olduğunu söyler. */
export function vadeliOzet({ ls_hesap, ls_buyuk, alici_satici, fonlama8s, oi_degisim, fiyat_degisim } = {}) {
  const c = [];
  const h = lsYuzde(ls_hesap), b = lsYuzde(ls_buyuk);
  if (b) c.push(b.long >= 55 ? `Büyük oyuncular ağırlıklı yükselişe oynuyor (pozisyonları: %${b.long} long, %${b.short} short).`
    : b.long <= 45 ? `Büyük oyuncular ağırlıklı düşüşe oynuyor (pozisyonları: %${b.long} long, %${b.short} short).` : "Büyük oyuncular kararsız: long ve short pozisyonları yaklaşık eşit.");
  if (h) c.push(h.long >= 55 ? `Hesapların çoğu long (%${h.long} long, %${h.short} short): kalabalık yükseliş bekliyor.`
    : h.long <= 45 ? `Hesapların çoğu short (%${h.long} long, %${h.short} short): kalabalık düşüş bekliyor.` : "Hesaplar long ve short arasında dengeli dağılmış.");
  if (h && b && (h.long >= 55) !== (b.long >= 55) && Math.abs(h.long - b.long) >= 8)
    c.push("Küçük hesaplarla büyük oyuncular farklı yönde: böyle zamanlarda genellikle büyük oyuncuların tarafı daha dikkatle izlenir.");
  if (alici_satici != null) c.push(alici_satici >= 1.05 ? "Piyasa fiyatından alanlar satanlardan fazla (alım iştahı var)."
    : alici_satici <= 0.95 ? "Piyasa fiyatından satanlar alanlardan fazla (satış baskısı var)." : "Alım ve satım baskısı dengede.");
  const o = oiYorum(oi_degisim, fiyat_degisim); if (o) c.push(o.metin);
  const kalabalik = (h && h.long >= 67) || (fonlama8s != null && fonlama8s > 0.0003);
  const kalabalikS = (h && h.long <= 40) || (fonlama8s != null && fonlama8s < -0.0001);
  if (kalabalik) c.push("⚠️ Long tarafı çok kalabalık: ani bir düşüşte zorunlu kapanmalar (likidasyon) düşüşü hızlandırabilir.");
  else if (kalabalikS) c.push("⚠️ Short tarafı kalabalık: ani bir yükselişte short sıkışması yaşanabilir.");
  return c;
}

/** Toplanan coinlerin verisinden genel piyasa: açık pozisyon ağırlıklı ortalamalar. */
export function genelVadeli(v) {
  const ar = Object.values(v?.binance_arsiv?.coin || {}).filter((x) => x && x.oi_usd > 0);
  const hl = Object.values(v?.hyperliquid || {}).filter((x) => x && x.oi_usd > 0);
  if (!ar.length && !hl.length) return null;
  const ort = (l, k) => { const g = l.filter((x) => x[k] != null && isFinite(x[k])); const w = g.reduce((s, x) => s + x.oi_usd, 0);
    return w ? g.reduce((s, x) => s + x[k] * x.oi_usd, 0) / w : null; };
  const oiAr = ar.reduce((s, x) => s + x.oi_usd, 0);
  const oncekiAr = ar.reduce((s, x) => s + (x.oi_degisim != null ? x.oi_usd / (1 + x.oi_degisim) : x.oi_usd), 0);
  return {
    coin_ar: ar.length, coin_hl: hl.length,
    oi_ar: oiAr || null, oi_degisim: oiAr && oncekiAr ? oiAr / oncekiAr - 1 : null,
    ls_hesap: ort(ar, "ls_hesap"), ls_buyuk: ort(ar, "ls_buyuk"), alici_satici: ort(ar, "alici_satici"),
    buyuk_long_coin: ar.filter((x) => x.ls_buyuk > 1).length,
    oi_hl: hl.reduce((s, x) => s + x.oi_usd, 0) || null, fonlama8s: ort(hl, "fonlama8s"),
    fonlama_pozitif: hl.length ? hl.filter((x) => x.fonlama8s > 0).length / hl.length : null,
  };
}

// ------------------------------------------------------------------ korku endeksi geçmişi
export const KORKU_BOLGE = [
  { ad: "Aşırı korku", alt: 0, ust: 24, renk: "#e5484d" }, { ad: "Korku", alt: 25, ust: 44, renk: "#f0883e" },
  { ad: "Nötr", alt: 45, ust: 55, renk: "#c9b458" }, { ad: "Açgözlülük", alt: 56, ust: 74, renk: "#7cc47f" },
  { ad: "Aşırı açgözlülük", alt: 75, ust: 100, renk: "#30a46c" }];
export const korkuBolge = (v) => KORKU_BOLGE.findIndex((b) => v >= b.alt && v <= b.ust);

/** gecmis: [[gün (1970'ten beri), değer], ...]. sonGun verilirse yalnız son o kadar gün. Döner: bölge başına gün sayısı ve oran, ortalama, en düşük/yüksek. */
export function korkuDagilim(gecmis, sonGun = null, basGun = null) {   // basGun: bu günden (dahil) itibaren, ör. ayın 1'i
  if (!gecmis?.length) return null;
  const sira = [...gecmis].sort((a, b) => a[0] - b[0]);
  const bitis = sira[sira.length - 1][0];
  const l = sira.filter(([g]) => (sonGun ? g > bitis - sonGun : true) && (basGun != null ? g >= basGun : true));
  if (!l.length) return null;
  const sayac = KORKU_BOLGE.map(() => 0);
  let top = 0, min = l[0], max = l[0];
  for (const x of l) { sayac[korkuBolge(x[1])]++; top += x[1]; if (x[1] < min[1]) min = x; if (x[1] > max[1]) max = x; }
  return { toplam: l.length, bas: l[0][0], bit: bitis, ort: top / l.length, min, max,
    bolgeler: KORKU_BOLGE.map((b, i) => ({ ...b, gun: sayac[i], oran: sayac[i] / l.length })) };
}

/** Bir bölgedeki günleri ardışık dönemlere ayırır: [{bas, bit, gun}] (yeniden eskiye). Arada veri eksik gün varsa dönem bölünür. */
export function korkuDonemler(gecmis, bolge, sonGun = null, basGun = null) {
  const sira = [...gecmis].sort((a, b) => a[0] - b[0]);
  if (!sira.length) return [];
  const bitis = sira[sira.length - 1][0];
  const l = sira.filter(([g]) => (sonGun ? g > bitis - sonGun : true) && (basGun != null ? g >= basGun : true));
  const d = [];
  for (const [g, v] of l) {
    if (korkuBolge(v) !== bolge) continue;
    const son = d[d.length - 1];
    if (son && g === son.bit + 1) { son.bit = g; son.gun++; } else d.push({ bas: g, bit: g, gun: 1 });
  }
  return d.reverse();
}
