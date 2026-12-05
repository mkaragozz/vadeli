/* 💰 Hedef hesaplayıcı (telefon ve pano ortak): N işlemde paranın 2 katına çıkması için 1:1 / 1:2 / 1:3'te kaç işlemin
 * kazanması gerektiği, bunun olasılığı, paranın yarıya düşme olasılığı, ters hesap (2 kat için gereken risk) ve şu anki
 * riskle 2 kat için ortalama kaç işlem gerektiği.
 *
 * Model: her işlemde o anki bakiyenin r kadarı riske edilir (bileşik). Kazanırsa bakiye × (1 + r·(k − m)),
 * kaybederse × (1 − r·(1 + m)); k = kazanç oranı (1:k), m = maliyetin risk cinsinden payı (komisyon + kayma).
 * İşlemler birbirinden bağımsız ve tutma olasılığı p sabit varsayılır (binom dağılımı). Gerçekte aynı anda açılan
 * işlemler birbirine bağlıdır; uç sonuçlar (2 kat ya da yarıya düşme) bu hesaptan daha sık olabilir.
 */

/** C(n, i) — küçük n için doğrudan. */
function komb(n, i) {
  let c = 1;
  for (let j = 1; j <= i; j++) c = (c * (n - i + j)) / j;
  return c;
}
const binom = (n, i, p) => komb(n, i) * p ** i * (1 - p) ** (n - i);

/** W kazanç, L kayıptan sonra bakiye katı. */
export function bakiyeKati(w, n, k, r, m = 0) {
  return (1 + r * (k - m)) ** w * Math.max(0, 1 - r * (1 + m)) ** (n - w);
}

/** 2 kat için gereken en az kazanç sayısı; imkânsızsa null. */
export function gerekenKazanc(n, k, r, m = 0, hedef = 2) {
  for (let w = 0; w <= n; w++) if (bakiyeKati(w, n, k, r, m) >= hedef) return w;
  return null;
}

/** Tek risk seviyesi için özet. */
export function senaryo(n, k, r, p, m = 0) {
  const w = gerekenKazanc(n, k, r, m);
  let ikiKat = 0, yari = 0, enOlasi = 0, enOlasiP = -1, ort = 0;
  for (let i = 0; i <= n; i++) {
    const pi = binom(n, i, p), kat = bakiyeKati(i, n, k, r, m);
    if (w !== null && i >= w) ikiKat += pi;
    if (kat <= 0.5) yari += pi;
    if (pi > enOlasiP) { enOlasiP = pi; enOlasi = i; }
    ort += pi * kat;
  }
  return { n, k, r, p, m, gereken: w, ikiKat, yari, enOlasiKazanc: enOlasi, enOlasiKat: bakiyeKati(enOlasi, n, k, r, m), ortalamaKat: ort };
}

/** Ters hesap: 2 kat olasılığını en yükselten risk (%0,5 … %50 arası), o riskteki yarıya düşme olasılığıyla. */
export function tersHesap(n, k, p, m = 0) {
  let en = null;
  for (let r = 0.005; r <= 0.5 + 1e-9; r += 0.005) {
    const s = senaryo(n, k, r, p, m);
    if (!en || s.ikiKat > en.ikiKat + 1e-12) en = s;
  }
  return en;
}

/** Şu anki riskle 2 kata ortalama kaç işlemde çıkılır (beklenen log büyüme); büyüme ≤ 0 ise null. */
export function ikiKatIslem(k, r, p, m = 0) {
  const g = p * Math.log(1 + r * (k - m)) + (1 - p) * Math.log(Math.max(1e-12, 1 - r * (1 + m)));
  return g > 0 ? Math.ceil(Math.log(2) / g) : null;
}

/** "Kaçıncı işlemde 2 kat?" — 2 kata ilk ulaşılan işlem numarasının olasılık dağılımı (2 kata ulaşınca durulur).
 *  Döner: { adim: [t=1..n için t. işlemde İLK kez 2 kata ulaşma olasılığı], birikimli: [t. işleme kadar toplam], toplam,
 *           enErken (en erken mümkün işlem), enOlasi (en olası işlem), enOlasiP, yariOnce (2 kat olmadan önce bir ara
 *           paranın yarıya düşmüş olma olasılığı; n işlem içinde) }. */
export function ilkIkiKat(n, k, r, p, m = 0) {
  // henüz 2 kata ulaşmamış yollar: "kazanç,kayıp,yarıyaDüştüMü" → olasılık
  let dur = new Map([["0,0,0", 1]]);
  const adim = new Array(n + 1).fill(0);
  for (let t = 1; t <= n; t++) {
    const yeni = new Map();
    for (const [anahtar, q] of dur) {
      const [w, l, y] = anahtar.split(",").map(Number);
      for (const [W, L, pp] of [[w + 1, l, p], [w, l + 1, 1 - p]]) {
        const kat = bakiyeKati(W, W + L, k, r, m);
        if (kat >= 2) adim[t] += q * pp;
        else { const a = `${W},${L},${y || kat <= 0.5 ? 1 : 0}`; yeni.set(a, (yeni.get(a) || 0) + q * pp); }
      }
    }
    dur = yeni;
  }
  let yariOnce = 0;
  for (const [anahtar, q] of dur) if (anahtar.endsWith(",1")) yariOnce += q;
  const birikimli = [0];
  let kum = 0, enErken = null, enOlasi = null, enOlasiP = 0;
  for (let t = 1; t <= n; t++) {
    kum += adim[t]; birikimli[t] = kum;
    if (adim[t] > 1e-12 && enErken === null) enErken = t;
    if (adim[t] > enOlasiP + 1e-15) { enOlasiP = adim[t]; enOlasi = t; }
  }
  return { n, k, r, p, m, adim, birikimli, toplam: kum, enErken, enOlasi, enOlasiP, yariOnce };
}
