"""🔔 Nöbetçi (Aşama 5): GitHub otomatiği 15 dakikada bir çalıştırır; uyarı koşulu oluşunca ntfy ile telefona bildirim gönderir.

Uyarılar (kategori → ntfy konusu "<önek>-<kategori>", kullanıcı yalnız istediği konulara abone olur):
  hacim  · 🔥 hacim patlaması (son 24 saat ≥ 3 × önceki 20 günün ortalaması), 📈 hacim 3 gündür artıyor, 💤→⚠️ dağıtım evresi
  fiyat  · dağıtım bandının altına inme (📉 çöküş başlangıcı) / üstüne çıkma (🚀 kırılım), 🟢🔴 yeni güçlü fırsat
           (günlük ya da 4 saatlik mum kapanışında formasyon sinyali; geçmişte ≥ %51 tutmuş, doğrulanmış ya da umut verici)
  piyasa · 😱 aşırı korku (≤ 20) / 🤑 aşırı açgözlülük (≥ 80) bölgesine giriş
  haber  · "çok önemli" haber, FED olayından 1 saat önce hatırlatma
Tanımlar telefondaki tarama.js / piyasa_veri.js / firsat.js ile aynıdır. Aynı coinde aynı uyarı belli süre tekrar gönderilmez;
Türkiye saatiyle 00:00-08:00 arası bildirimler sessiz gelir. İlk çalıştırma yalnız durumu kaydeder (eski olaylar yağmasın).

    python -m vadeli.nobetci <durum.json> <son.json>          # NTFY_ONEK ortam değişkeni yoksa bildirim gönderilmez (yalnız kayıt)
    python -m vadeli.nobetci --deneme                          # dört konuya deneme bildirimi
"""
from __future__ import annotations

import json
import os
import sys
import time
from concurrent.futures import ThreadPoolExecutor
from datetime import datetime, timedelta, timezone
from pathlib import Path

import numpy as np
import pandas as pd
import requests

from . import formasyon as F
from .strateji import atr as atr_hesap
from .tarama import varlik_turu

KOK = Path(__file__).resolve().parent.parent
TABAN = "https://data-api.binance.vision"
VERI = "https://raw.githubusercontent.com/mkaragozz/vadeli/veri/"
NTFY = "https://ntfy.sh"
UYGULAMA = "https://mkaragozz.github.io/vadeli/"
KATEGORI = {"hacim": "📊 Hacim", "fiyat": "📈 Fiyat ve fırsat", "piyasa": "🌡️ Piyasa", "haber": "📰 Haber"}
MIN_HACIM = 1e7                     # telefondaki Fırsatlar varsayılanı (24 saatlik işlem hacmi ≥ 10 M $)
PATLAMA, ESIK_P = 3.0, 0.51
TR = timezone(timedelta(hours=3))
SESSIZ = (0, 8)                     # Türkiye saati
TEKRAR_SAAT = {"patlama": 24, "ucgun": 72, "dagitim": 240, "kirilim": 72, "firsat_1d": 24, "firsat_4h": 8}
STABIL = {"USDC", "BUSD", "TUSD", "FDUSD", "USDP", "DAI", "EUR", "GBP", "PAX", "USDS", "AEUR", "UST", "SUSD", "USTC", "EURI",
          "XUSD", "USD1", "PAXG", "BFUSD", "RLUSD", "WBTC", "WBETH", "BETH", "USDE", "TRY", "BRL", "AUD", "RUB"}
OTURUM = requests.Session()
OTURUM.headers["User-Agent"] = "borsa-veri-analisti-nobetci"


# ------------------------------------------------------------------ veri
YEDEK = "https://api.binance.com"     # data-api ulaşılamazsa (GitHub sunucusunun bölgesine göre biri engelli olabilir)


def _al(yol: str, **p):
    son = None
    for taban in (TABAN, YEDEK):
        for deneme in range(2):
            try:
                r = OTURUM.get(taban + yol, params=p, timeout=20)
                if r.status_code in (403, 451):           # bölge engeli: diğer adrese geç
                    break
                r.raise_for_status()
                return r.json()
            except requests.RequestException as e:
                son = e
                time.sleep(2 * (deneme + 1))
    raise RuntimeError(f"Binance verisi alınamadı: {yol} ({son})")


def kaldiracli(baz: str) -> bool:
    return baz.endswith(("UP", "DOWN", "BULL", "BEAR")) and len(baz) > 4


def evren() -> list[dict]:
    t = _al("/api/v3/ticker/24hr")
    out = []
    for x in t:
        s = x["symbol"]
        if not s.endswith("USDT") or int(x.get("count", 0)) <= 0:
            continue
        baz = s[:-4]
        if baz in STABIL or kaldiracli(baz) or float(x["quoteVolume"]) < MIN_HACIM:
            continue
        out.append({"sembol": s, "baz": baz, "fiyat": float(x["lastPrice"]), "hacim24": float(x["quoteVolume"])})
    return out


def mumlar(sembol: str, aralik: str, limit: int) -> pd.DataFrame:
    ham = _al("/api/v3/klines", symbol=sembol, interval=aralik, limit=limit)
    simdi = time.time() * 1000
    k = [x for x in ham if x[6] < simdi]                          # yalnız kapanmış mumlar
    df = pd.DataFrame({"open": [float(x[1]) for x in k], "high": [float(x[2]) for x in k], "low": [float(x[3]) for x in k],
                       "close": [float(x[4]) for x in k], "quote_volume": [float(x[7]) for x in k]},
                      index=pd.to_datetime([x[0] for x in k], unit="ms", utc=True))
    df["volume"] = 0.0
    return df


# ------------------------------------------------------------------ kurallar (saf; testli)
def ort(a) -> float:
    a = np.asarray(a, float)
    return float(a.mean()) if len(a) else float("nan")


def patlama_kat(v_kapanmis: np.ndarray, hacim24: float) -> float | None:
    """Son 24 saatin hacmi / kapanmış son 20 günün ortalaması (tarama.js patlama tanımının anlık hâli)."""
    if len(v_kapanmis) < 20:
        return None
    h20 = ort(v_kapanmis[-20:])
    return hacim24 / h20 if h20 > 0 else None


def uc_gun(v: np.ndarray) -> bool:
    """piyasa_veri.js hacimDurumu.ucGun: son 3 kapanmış günün her biri bir öncekinden yüksek."""
    return len(v) >= 4 and v[-1] > v[-2] > v[-3] > v[-4]


DAGITIM = {"yukselis": 0.15, "patlamaKat": 2, "durmaOran": 0.6, "bantAtr": 3}


def dagitim_mi(i: int, h, l, c, v, a14, P=DAGITIM) -> bool:
    """piyasa_veri.js dagitimMi ile birebir."""
    if i < 120 or not np.isfinite(a14[i]):
        return False
    if not (c[i] >= min(c[i - 60: i - 19]) * (1 + P["yukselis"])):
        return False
    once = sorted(v[i - 90: i - 30])
    taban = once[len(once) >> 1]
    tepe5 = 0.0
    for j in range(i - 30, i - 4):
        tepe5 = max(tepe5, ort(v[j - 4: j + 1]))
    if not (taban > 0 and tepe5 >= P["patlamaKat"] * taban):
        return False
    if not (ort(v[i - 4: i + 1]) <= P["durmaOran"] * tepe5):
        return False
    return max(h[i - 9: i + 1]) - min(l[i - 9: i + 1]) <= P["bantAtr"] * a14[i]


def istatistik(ist: dict, ad: str, tf: str, yon: int, k: str):
    x = ist["s"].get(f"{ad}|{tf}|{'long' if yon == 1 else 'short'}|{k}")
    if not x:
        return None
    n, isabet, rastgele, ort_r, _, dog, umut = x
    return {"n": n, "isabet": isabet, "rastgele": rastgele, "ort_r": ort_r, "dogrulanmis": bool(dog), "umut": bool(umut)}


def guclu_firsatlar(df: pd.DataFrame, tf: str, ust_trend: int, ist: dict) -> list[dict]:
    """Son kapanmış mumdaki formasyon sinyalleri; firsat.js kuralı (n ≥ 30, teyitli varsa +2tf) + 'güçlü' süzgeci:
    isabet ≥ %51, ortalama R > 0, doğrulanmış ya da umut verici. Her sinyal için en iyi (en yüksek ort. R) hedef."""
    if len(df) < 60:
        return []
    S = F.sinyaller(df)
    tr = int(F.trend(df)[-1])
    a = float(atr_hesap(df, 14).iloc[-1])
    c = float(df["close"].iloc[-1])
    out = []
    for ad, (ml, ms) in S.items():
        for yon, m in ((1, ml), (-1, ms)):
            if not bool(np.nan_to_num(m[-1], nan=0)):
                continue
            teyitli = tf == "4h" and tr == yon and ust_trend == yon
            en_iyi = None
            for k in ("1:1", "1:2", "1:3"):
                st = (teyitli and istatistik(ist, ad + "+2tf", tf, yon, k)) or None
                if not st or st["n"] < 30:
                    st = istatistik(ist, ad, tf, yon, k)
                if not st or st["n"] < 30:
                    continue
                if st["isabet"] >= ESIK_P and st["ort_r"] > 0 and (st["dogrulanmis"] or st["umut"]):
                    if en_iyi is None or st["ort_r"] > en_iyi[1]["ort_r"]:
                        en_iyi = (k, st)
            if en_iyi and np.isfinite(a) and a > 0:
                k, st = en_iyi
                kat = int(k[2])
                out.append({"ad": ad, "yon": yon, "k": k, "teyitli": teyitli, "giris": c, "stop": c - yon * 1.5 * a,
                            "hedef": c + yon * kat * 1.5 * a, **st})
    return out


def korku_bolge(deger) -> str:
    if deger is None:
        return "?"
    return "korku" if deger <= 20 else "acgozluluk" if deger >= 80 else "normal"


def sessiz_mi(simdi: datetime) -> bool:
    s = simdi.astimezone(TR).hour
    return SESSIZ[0] <= s < SESSIZ[1]


# ------------------------------------------------------------------ bildirim
def fiyat_y(x: float) -> str:
    """Türkçe fiyat: 1.234,56 · 3,4567 · 0,00004718 (bilimsel gösterim yok)."""
    if x >= 10:
        return f"{x:,.2f}".replace(",", "X").replace(".", ",").replace("X", ".")
    if x >= 1:
        return f"{x:.4f}".replace(".", ",")
    if x <= 0:
        return "0"
    basamak = min(12, max(4, 3 - int(np.floor(np.log10(x)))))
    return f"{x:.{basamak}f}".rstrip("0").replace(".", ",")


def yuzde_y(x: float) -> str:
    """+%12,3 / −%4,5"""
    return f"{'+' if x >= 0 else '−'}%{abs(100 * x):.1f}".replace(".", ",")


def gonder(onek: str | None, kategori: str, baslik: str, metin: str, tiklama: str | None, sessiz: bool, etiket: str = "") -> bool:
    if not onek:
        return False
    govde = {"topic": f"{onek}-{kategori}", "title": baslik, "message": metin, "priority": 2 if sessiz else 3}
    if tiklama:
        govde["click"] = tiklama
    if etiket:
        govde["tags"] = [etiket]
    for deneme in range(3):
        try:
            r = requests.post(NTFY, json=govde, timeout=15)
            if r.status_code < 300:
                return True
        except requests.RequestException:
            pass
        time.sleep(2)
    return False


def coin_link(sembol: str) -> str:
    return f"{UYGULAMA}#/coin?sembol={sembol}"


# ------------------------------------------------------------------ çalıştırma
def calistir(durum_yol: Path, son_yol: Path, onek: str | None, simdi: datetime | None = None, kaynak=None) -> list[dict]:
    """kaynak: test için sahte veri sağlayıcı (evren, mumlar, vadeli, haberler, istatistik)."""
    simdi = simdi or datetime.now(timezone.utc)
    ts = simdi.timestamp()
    K = kaynak or {}
    evren_f = K.get("evren", evren)
    mum_f = K.get("mumlar", mumlar)
    durum = json.loads(durum_yol.read_text()) if durum_yol.exists() else {}
    ilk = not durum
    durum.setdefault("gonderildi", {})
    durum.setdefault("coin", {})
    uyarilar: list[dict] = []

    def ekle(kategori, tur, sembol, baslik, metin, tiklama=None, etiket=""):
        anahtar = f"{tur}|{sembol}"
        son = durum["gonderildi"].get(anahtar)
        sure = TEKRAR_SAAT.get(tur)
        if sure and son and ts - son < sure * 3600:
            return
        durum["gonderildi"][anahtar] = ts
        uyarilar.append({"t": int(ts), "kategori": kategori, "tur": tur, "sembol": sembol, "baslik": baslik, "metin": metin,
                         "tiklama": tiklama, "etiket": etiket})

    ev = [x for x in evren_f() if varlik_turu(x["baz"], np.array([])) not in ("hisse", "emtia")]
    fiyat = {x["sembol"]: x for x in ev}
    # --- günlük adım (yeni günlük mum kapandıysa): hacim geçmişi, 3 gün artış, dağıtım, günlük fırsat, 1d trend
    gun = simdi.astimezone(timezone.utc).strftime("%Y-%m-%d")
    ist = K.get("istatistik") or json.loads((KOK.parent / "formasyon_istatistik.json").read_text())
    if durum.get("son_gun") != gun:
        def gunluk(x):
            try:
                return x["sembol"], mum_f(x["sembol"], "1d", 400)
            except Exception:
                return x["sembol"], None
        with ThreadPoolExecutor(8) as ex:
            for s, df in ex.map(gunluk, ev):
                if df is None or len(df) < 31:
                    continue
                h, l, c, v = (df[k].to_numpy(float) for k in ("high", "low", "close", "quote_volume"))
                a14 = atr_hesap(df, 14).to_numpy()
                bilgi = durum["coin"].setdefault(s, {})
                bilgi["tur"] = varlik_turu(s[:-4], c)            # telefondaki gibi: yalnız kripto (hisse/emtia/stabil hariç)
                if bilgi["tur"] != "kripto":
                    continue
                bilgi["h20"] = ort(v[-20:])
                bilgi["trend"] = int(F.trend(df)[-1])
                baz = s[:-4]
                if uc_gun(v):
                    ekle("hacim", "ucgun", s, f"📈 {baz}: hacim 3 gündür artıyor",
                         "Son 3 günün her birinde hacim bir öncekinden yüksek · fiyat 3 günde " + yuzde_y(c[-1] / c[-4] - 1),
                         coin_link(s))
                if len(df) >= 121 and dagitim_mi(len(df) - 1, h, l, c, v, a14):
                    alt, ust = float(min(l[-10:])), float(max(h[-10:]))
                    bilgi["bant"] = {"alt": alt, "ust": ust, "t": ts}
                    ekle("hacim", "dagitim", s, f"⚠️ {baz}: hacim tükendi (dağıtım evresi)",
                         f"Hacim yükseldi, sonra durdu, fiyat yatay. Bandın altı ({fiyat_y(alt)}) kırılırsa düşüş başlayabilir.", coin_link(s))
                for f in guclu_firsatlar(df, "1d", 0, ist):
                    _firsat_ekle(ekle, s, "1d", f)
        durum["son_gun"] = gun
    # --- 4 saatlik adım (yeni 4 saatlik mum kapandıysa): 4h fırsatları (teyit: günlük trend)
    dilim = simdi.astimezone(timezone.utc).strftime("%Y-%m-%d ") + str(simdi.astimezone(timezone.utc).hour // 4)
    if durum.get("son_4h") != dilim:
        def dort(x):
            try:
                return x["sembol"], mum_f(x["sembol"], "4h", 300)
            except Exception:
                return x["sembol"], None
        with ThreadPoolExecutor(8) as ex:
            for s, df in ex.map(dort, ev):
                if df is None or durum["coin"].get(s, {}).get("tur", "kripto") != "kripto":
                    continue
                for f in guclu_firsatlar(df, "4h", durum["coin"].get(s, {}).get("trend", 0), ist):
                    _firsat_ekle(ekle, s, "4h", f)
        durum["son_4h"] = dilim
    # --- her çalıştırma: anlık hacim patlaması, dağıtım bandı kırılımı
    for s, x in fiyat.items():
        bilgi = durum["coin"].get(s, {})
        if bilgi.get("tur", "kripto") != "kripto":
            continue
        baz = s[:-4]
        h20 = bilgi.get("h20")
        if h20 and h20 > 0 and x["hacim24"] / h20 >= PATLAMA:
            ekle("hacim", "patlama", s, f"🔥 {baz}: hacim patlaması",
                 f"Son 24 saatin hacmi önceki 20 günün ortalamasının {x['hacim24'] / h20:.1f} katı".replace(".", ",") + f" · fiyat {fiyat_y(x['fiyat'])}",
                 coin_link(s))
        b = bilgi.get("bant")
        if b and ts - b["t"] < 10 * 86400:
            if x["fiyat"] < b["alt"]:
                ekle("fiyat", "kirilim", s, f"📉 {baz}: dağıtım bandı aşağı kırıldı",
                     f"Fiyat {fiyat_y(x['fiyat'])}, bandın altı {fiyat_y(b['alt'])} idi. Çöküş başlangıcı olabilir.", coin_link(s))
            elif x["fiyat"] > b["ust"]:
                ekle("fiyat", "kirilim", s, f"🚀 {baz}: dağıtım bandı yukarı kırıldı",
                     f"Fiyat {fiyat_y(x['fiyat'])}, bandın üstü {fiyat_y(b['ust'])} idi.", coin_link(s))
        elif b:
            bilgi.pop("bant", None)
    # --- piyasa: korku endeksi bölge değişimi
    vadeli = K["vadeli"]() if "vadeli" in K else _json(VERI + "vadeli.json")
    deger = (vadeli or {}).get("korku", {}).get("deger")
    bolge = korku_bolge(deger)
    if bolge != "?" and bolge != durum.get("korku_bolge"):
        if durum.get("korku_bolge") is not None and bolge != "normal":
            baslik = "😱 Aşırı korku" if bolge == "korku" else "🤑 Aşırı açgözlülük"
            ekle("piyasa", "korku", bolge, f"{baslik}: endeks {deger}",
                 "Korku ve Açgözlülük Endeksi bu bölgeye girdi. Geçmişte bu bölgeler çoğu zaman dönüş öncesi görüldü ama kesin değil.",
                 f"{UYGULAMA}#/piyasa")
        durum["korku_bolge"] = bolge
    # --- haber: çok önemli + FED hatırlatma
    haber = K["haberler"]() if "haberler" in K else _json(VERI + "haberler.json")
    gorulen = set(durum.get("haber_gorulen", []))
    for h in (haber or {}).get("haberler", []):
        if h.get("onem_seviye") == "cok" and h["id"] not in gorulen:
            ekle("haber", "haber", h["id"], "📰 " + (h.get("baslik_tr") or h.get("baslik_en", ""))[:120],
                 ", ".join(h.get("kaynak", [])) or "Haber", f"{UYGULAMA}#/haberler")
        gorulen.add(h["id"])
    durum["haber_gorulen"] = sorted(gorulen)[-300:]
    for olay in (haber or {}).get("takvim", []):
        try:
            t = datetime.fromisoformat(olay["tarih"])
        except (KeyError, ValueError):
            continue
        kalan = (t - simdi).total_seconds()
        if olay.get("fed") and 0 < kalan <= 3600:
            ekle("haber", "takvim", olay["tarih"], f"⏰ 1 saat sonra: {olay.get('olay_tr') or olay.get('olay_en')}",
                 f"Türkiye saatiyle {t.astimezone(TR):%H:%M}. FED olaylarında fiyat sert oynayabilir.", f"{UYGULAMA}#/haberler")
    # --- eski kayıtları temizle
    durum["gonderildi"] = {k: v for k, v in durum["gonderildi"].items() if ts - v < 15 * 86400}
    # --- gönder (ilk çalıştırmada gönderme: yalnız durum kaydı)
    sessiz = sessiz_mi(simdi)
    if not ilk:
        _gonder_grupla(onek, uyarilar, sessiz)
    durum["son_calisma"] = int(ts)
    durum_yol.write_text(json.dumps(durum, ensure_ascii=False, separators=(",", ":")))
    eski = json.loads(son_yol.read_text()).get("uyarilar", []) if son_yol.exists() else []
    yeni = ([] if ilk else [{k: u[k] for k in ("t", "kategori", "sembol", "baslik", "metin")} for u in uyarilar]) + eski
    son_yol.write_text(json.dumps({"guncelleme": int(ts), "uyarilar": yeni[:100]}, ensure_ascii=False, separators=(",", ":")))
    return uyarilar


def _firsat_ekle(ekle, s, tf, f):
    baz = s[:-4]
    yon = "Long ▲" if f["yon"] == 1 else "Short ▼"
    ad = F.AD.get(f["ad"], (f["ad"], ""))[0]
    tf_ad = "günlük" if tf == "1d" else "4 saatlik"
    ekle("fiyat", f"firsat_{tf}", f"{s}|{f['ad']}|{f['yon']}", f"{'🟢' if f['yon'] == 1 else '🔴'} {baz} {tf_ad} {yon}: {ad}",
         f"Geçmişte %{round(f['isabet'] * 100)} tuttu ({f['n']} olay, hedef {f['k']}{', teyitli' if f['teyitli'] else ''}). "
         f"Giriş ≈ {fiyat_y(f['giris'])} · stop {fiyat_y(f['stop'])} · hedef {fiyat_y(f['hedef'])}", coin_link(s))


def _gonder_grupla(onek, uyarilar, sessiz):
    """Her kategoride en çok 3 ayrı bildirim; fazlası tek özet bildirimde."""
    for kat in KATEGORI:
        l = [u for u in uyarilar if u["kategori"] == kat]
        for u in l[:3]:
            gonder(onek, kat, u["baslik"], u["metin"], u["tiklama"], sessiz)
        if len(l) > 3:
            kalan = l[3:]
            gonder(onek, kat, f"{KATEGORI[kat]}: {len(kalan)} uyarı daha",
                   "\n".join(u["baslik"] for u in kalan[:12]) + ("\n…" if len(kalan) > 12 else ""), f"{UYGULAMA}#/ben", sessiz)


def _json(url: str):
    try:
        r = requests.get(url, timeout=20)
        return r.json() if r.ok else None
    except (requests.RequestException, ValueError):
        return None


def deneme(onek: str | None) -> None:
    for kat, ad in KATEGORI.items():
        ok = gonder(onek, kat, f"🔔 Deneme: {ad}", "Nöbetçi çalışıyor. Bu konudaki uyarılar böyle gelecek.", UYGULAMA, False)
        print(kat, "gönderildi" if ok else "GÖNDERİLEMEDİ (NTFY_ONEK yok ya da ntfy'a ulaşılamadı)")


if __name__ == "__main__":
    onek = os.environ.get("NTFY_ONEK") or None
    if sys.argv[1:2] == ["--deneme"]:
        deneme(onek)
    else:
        u = calistir(Path(sys.argv[1]), Path(sys.argv[2]), onek)
        print(len(u), "uyarı", "(bildirim kapalı: NTFY_ONEK yok)" if not onek else "")
        for x in u:
            print(" ", x["kategori"], x["baslik"])
