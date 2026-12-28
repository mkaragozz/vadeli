/* GitHub otomatiğinin 30 dakikada bir hazırladığı dosyalar (haberler.json, vadeli.json).
 * Telefonun internet sağlayıcısı vadeli borsalarını engellediği için bu veriler GitHub'dan okunur.
 * Son başarılı dosya cihazda saklanır: internet yokken de son haberler görünür. */
const TABAN = "https://raw.githubusercontent.com/mkaragozz/vadeli/";   // + dal adı ("veri" ya da "simulator")
const bellek = {};

export async function veriAl(ad, { tazeDk = 10, dal = "veri" } = {}) {
  const anahtar = (dal === "veri" ? "veri:" : dal + ":") + ad, bk = dal + "/" + ad;
  const eldeki = bellek[bk] || (() => { try { return JSON.parse(localStorage.getItem(anahtar) || "null"); } catch { return null; } })();
  if (eldeki && Date.now() - eldeki.alindi < tazeDk * 60e3) return { ...eldeki, eski: false };
  try {
    const r = await fetch(TABAN + dal + "/" + ad + "?t=" + Math.floor(Date.now() / 60e3), { cache: "no-store" });
    if (!r.ok) throw new Error("HTTP " + r.status);
    const j = await r.json();
    delete j._ceviri;                               // çeviri önbelleği telefonda gerekmez
    const kayit = { alindi: Date.now(), veri: j };
    bellek[bk] = kayit;
    try { localStorage.setItem(anahtar, JSON.stringify(kayit)); } catch { /* yer yoksa yalnız bellekte */ }
    return { ...kayit, eski: false };
  } catch (e) {
    if (eldeki) return { ...eldeki, eski: true, hata: e.message };
    throw e;
  }
}

/** "5 dk önce", "3 saat önce", "2 gün önce" */
export function once(t) {
  const sn = (Date.now() - new Date(t).getTime()) / 1000;
  if (!isFinite(sn)) return "";
  if (sn < 90) return "az önce";
  if (sn < 3600) return Math.round(sn / 60) + " dk önce";
  if (sn < 86400) return Math.round(sn / 3600) + " saat önce";
  return Math.round(sn / 86400) + " gün önce";
}

/** Coin kartları için: son 3 günde bu coinle ilgili önemli haber sayısı (dosya daha önce alınmışsa; ağ isteği yapmaz) */
export function coinHaberleri(baz, saat = 72) {
  const k = bellek["veri/haberler.json"] || (() => { try { return JSON.parse(localStorage.getItem("veri:haberler.json") || "null"); } catch { return null; } })();
  if (!k) return null;
  const sinir = Date.now() - saat * 3600e3;
  return (k.veri.haberler || []).filter((h) => (h.coinler || []).includes(baz) && new Date(h.tarih).getTime() >= sinir);
}
