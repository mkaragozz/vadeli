/* Ortak Türkçe sayı biçimleri: bütün ekranlar aynı yazımı kullanır (1.234,56 · +%3,9 · %61 · 4,39 Mr $).
 * Saf fonksiyonlar; node ile test edilir. */
const F = new Map();
const nf = (o) => { const k = JSON.stringify(o); if (!F.has(k)) F.set(k, new Intl.NumberFormat("tr-TR", o)); return F.get(k); };
const yok = (x) => x == null || typeof x !== "number" || !isFinite(x);

/** 1.234,56 — n: en çok ondalık, min: en az ondalık */
export const ondalik = (x, n = 2, min = n) => (yok(x) ? "-" : nf({ minimumFractionDigits: min, maximumFractionDigits: n }).format(x));
/** Fiyat: 97.123,40 · 137,75 · 3,4567 · 0,2678 · 0,00004718 */
export function fiyat(x) {
  if (yok(x)) return "-";
  const a = Math.abs(x);
  if (a >= 10) return nf({ minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(x);
  if (a >= 1) return nf({ minimumFractionDigits: 2, maximumFractionDigits: 4 }).format(x);
  if (a === 0) return "0";
  return nf({ maximumSignificantDigits: 4 }).format(x);
}
/** Oran → işaretli yüzde: 0.039 → "+%3,9", −0.05 → "−%5,0" */
export const yuzde = (x, n = 1) => (yok(x) ? "-" : (x > 0 ? "+" : x < 0 ? "−" : "") + "%" + nf({ minimumFractionDigits: n, maximumFractionDigits: n }).format(Math.abs(x * 100)));
/** Oran → işaretsiz yuvarlak yüzde: 0.61 → "%61" */
export const oran = (x) => (yok(x) ? "-" : "%" + Math.round(x * 100));
/** Dolar tutarı (işaretsiz biçim; $ eklenmez): 1.234 · 123 · 5,00 */
export function dolar(x) {
  if (yok(x)) return "-";
  const n = Math.abs(x) >= 100 ? 0 : 2;
  return nf({ minimumFractionDigits: n, maximumFractionDigits: n }).format(x);
}
/** Büyük tutarlar: 4,39 Mr · 12,5 Mn · 830 B (bin) */
export function kisa(x) {
  if (yok(x)) return "-";
  const a = Math.abs(x);
  if (a >= 1e9) return ondalik(x / 1e9, 2) + " Mr";
  if (a >= 1e6) return ondalik(x / 1e6, 1) + " Mn";
  if (a >= 1e3) return ondalik(x / 1e3, 0) + " B";
  return ondalik(x, 0);
}
/** Kat: 3,4× */
export const kat = (x, n = 1) => (yok(x) ? "-" : ondalik(x, n) + "×");
/** Adet (4 anlamlı basamak): 0,9703 · 12,35 · 1.235 */
export const adet = (x) => (yok(x) ? "-" : nf({ maximumSignificantDigits: 4 }).format(x));
