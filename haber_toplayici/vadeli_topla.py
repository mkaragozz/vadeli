"""📊 Piyasa nabzı toplayıcı (GitHub Actions'ta haberlerle birlikte 30 dakikada bir; ücretsiz, anahtarsız).

Telefonun internet sağlayıcısı vadeli borsalarını (Binance vadeli, OKX, Bybit) engellediği için bu veriler GitHub'da toplanır,
telefon hazır dosyayı (vadeli.json) okur. Hiçbir sayı tahmin edilmez; her alanın kaynağı ve zamanı dosyada yazar.

  • Korku ve Açgözlülük Endeksi ...... alternative.me (günlük, 2018'den bugüne tüm geçmiş)
  • Fonlama oranı + açık pozisyon .... Hyperliquid (büyük vadeli borsası; canlı, 30 dakikada bir)
  • Long/short oranı + açık pozisyon .. Binance'in herkese açık arşivi data.binance.vision (günlük dosya, 1 gün gecikmeli)
  • Vadeli coin listesi .............. aynı arşiv: dün dosyası yayınlanan USDT-M sözleşmeleri (kapanmışlar elenir)

Kullanım: python vadeli_topla.py --cikti cikti/vadeli.json
"""
from __future__ import annotations

import argparse
import csv
import io
import json
import sys
import time
import urllib.request
import zipfile
from datetime import datetime, timedelta, timezone
from pathlib import Path

UA = "Mozilla/5.0 (compatible; BorsaVeriAnalisti-nabiz/1.0; +https://github.com/mkaragozz/vadeli)"
FNG = "https://api.alternative.me/fng/?limit=0&format=json"   # limit=0: tüm geçmiş (Şubat 2018'den beri)
HL = "https://api.hyperliquid.xyz/info"
SPOT_TICKER = ["https://data-api.binance.vision/api/v3/ticker/24hr", "https://api.binance.com/api/v3/ticker/24hr"]
ARSIV = "https://data.binance.vision/data/futures/um/daily/metrics/{s}/{s}-metrics-{g}.zip"
SABIT = ["BTC", "ETH", "SOL", "XRP", "BNB", "DOGE", "ADA", "AVAX", "LINK", "SUI", "LTC", "DOT", "TRX", "BCH", "NEAR", "APT", "ARB",
         "OP", "INJ", "AAVE", "UNI", "TON", "HBAR", "XLM", "FIL", "ATOM", "ENA", "WLD", "SEI", "TIA"]
ARSIV_SAYI = 40          # Binance arşivinden en çok bu kadar coin (hacme göre)
DURAGAN = {"USDT", "USDC", "FDUSD", "TUSD", "DAI", "USDP", "BUSD", "EUR", "TRY", "USD1", "PYUSD", "USDE", "XUSD", "BFUSD"}


def al(url: str, veri: dict | None = None, deneme: int = 3, ham: bool = False):
    son = None
    for i in range(deneme):
        try:
            govde = json.dumps(veri).encode() if veri is not None else None
            req = urllib.request.Request(url, data=govde, headers={"User-Agent": UA, "Content-Type": "application/json"})
            with urllib.request.urlopen(req, timeout=30) as r:
                b = r.read()
            return b if ham else json.loads(b)
        except urllib.error.HTTPError as e:
            if e.code == 404:
                raise
            son = e
        except Exception as e:  # noqa: BLE001
            son = e
        time.sleep(2 * (i + 1))
    raise RuntimeError(f"{url}: {son}")


# ------------------------------------------------------------------ korku endeksi
def korku() -> dict:
    j = al(FNG)
    gecmis = sorted(((int(x["timestamp"]) // 86400, int(x["value"])) for x in j["data"]), key=lambda x: x[0])
    son = gecmis[-1]
    return {"deger": son[1], "gun": son[0], "dun": gecmis[-2][1] if len(gecmis) > 1 else None,
            "hafta": next((v for g, v in reversed(gecmis) if g <= son[0] - 7), None), "gecmis": gecmis}


# ------------------------------------------------------------------ Hyperliquid
def hyperliquid() -> dict:
    meta, ctx = al(HL, {"type": "metaAndAssetCtxs"})
    out = {}
    for u, c in zip(meta["universe"], ctx):
        ad = u["name"]
        if u.get("isDelisted"):
            continue
        sembol = ad[1:] if ad.startswith("k") and ad[1:].isupper() else ad      # kPEPE = 1000 PEPE
        try:
            fiyat, oi, fon = float(c["markPx"]), float(c["openInterest"]), float(c["funding"])
        except (KeyError, TypeError, ValueError):
            continue
        out[sembol] = {"fonlama8s": round(fon * 8, 8),          # saatlik oran → Binance gibi 8 saatlik
                       "oi_usd": round(oi * fiyat), "hacim24": round(float(c.get("dayNtlVlm") or 0))}
    return out


# ------------------------------------------------------------------ Binance arşivi
def coin_listesi() -> list[str]:
    for adres in SPOT_TICKER:
        try:
            t = al(adres, deneme=2)
            usdt = [x for x in t if x["symbol"].endswith("USDT") and x["symbol"][:-4] not in DURAGAN and float(x["quoteVolume"]) > 0]
            usdt.sort(key=lambda x: -float(x["quoteVolume"]))
            return [x["symbol"][:-4] for x in usdt[:ARSIV_SAYI]]
        except Exception:  # noqa: BLE001
            continue
    return SABIT


def arsiv_gun(sembol: str, gun: str) -> dict | None:
    try:
        b = al(ARSIV.format(s=sembol + "USDT", g=gun), deneme=2, ham=True)
    except urllib.error.HTTPError:
        return None                                # bu coin vadelide yok ya da dosya henüz yayınlanmadı
    with zipfile.ZipFile(io.BytesIO(b)) as z:
        satir = list(csv.DictReader(io.TextIOWrapper(z.open(z.namelist()[0]), "utf-8")))
    satir = [s for s in satir if s.get("sum_open_interest_value")]
    satir.sort(key=lambda s: s.get("create_time", ""))  # dosyada satırlar saat sırasında değil (00:00 satırı sonda olabiliyor)
    if len(satir) < 2:
        return None
    f = lambda s, k: float(s[k]) if s.get(k) not in (None, "") else None  # noqa: E731
    ilk, son = satir[0], satir[-1]
    return {"oi_usd": round(f(son, "sum_open_interest_value")),
            "oi_degisim": round(f(son, "sum_open_interest_value") / f(ilk, "sum_open_interest_value") - 1, 4),
            "ls_hesap": f(son, "count_long_short_ratio"),             # tüm hesaplar: long hesap / short hesap
            "ls_buyuk": f(son, "sum_toptrader_long_short_ratio"),     # büyük oyuncuların pozisyon oranı
            "alici_satici": round(sum(f(s, "sum_taker_long_short_vol_ratio") or 0 for s in satir) / len(satir), 3)}


MUM = "https://data.binance.vision/data/futures/um/daily/klines/{s}/1d/{s}-1d-{g}.zip"


def gun_hacmi(sembol: str, gun: str) -> float | None:
    """Vadeli piyasada o gün el değiştiren para ($, quote_volume)."""
    try:
        b = al(MUM.format(s=sembol + "USDT", g=gun), deneme=2, ham=True)
    except urllib.error.HTTPError:
        return None
    with zipfile.ZipFile(io.BytesIO(b)) as z:
        satir = list(csv.DictReader(io.TextIOWrapper(z.open(z.namelist()[0]), "utf-8")))
    return float(satir[0]["quote_volume"]) if satir and satir[0].get("quote_volume") else None


def hacim_ozeti(gunluk: list) -> dict | None:
    """gunluk: eskiden yeniye 14 günlük hacim. 1 gün = dün / önceki gün; 3 gün = son 3 gün toplamı / önceki 3 gün; 7 gün aynı şekilde."""
    if len(gunluk) < 14 or any(x is None or x <= 0 for x in gunluk):
        return None
    d = lambda n: round(sum(gunluk[-n:]) / sum(gunluk[-2 * n:-n]) - 1, 4)  # noqa: E731
    return {"dun": round(gunluk[-1]), "d1": d(1), "d3": d(3), "d7": d(7)}


def vadeli_hacim(coinler: list, gun: str) -> dict:
    from concurrent.futures import ThreadPoolExecutor
    son = datetime.strptime(gun, "%Y-%m-%d")
    gunler = [(son - timedelta(days=i)).strftime("%Y-%m-%d") for i in range(13, -1, -1)]
    with ThreadPoolExecutor(16) as h:
        seri = {c: list(h.map(lambda g, c=c: gun_hacmi(c, g), gunler)) for c in coinler}
    tam = {c: l for c, l in seri.items() if hacim_ozeti(l)}
    toplam = [sum(l[i] for l in tam.values()) for i in range(14)] if tam else []
    return {"gun": gun, "coin": {c: hacim_ozeti(l) for c, l in tam.items()}, "genel": hacim_ozeti(toplam), "genel_coin": len(tam)}


S3_LISTE = "https://s3-ap-northeast-1.amazonaws.com/data.binance.vision?prefix=data/futures/um/daily/metrics/&delimiter=/"


def vadeli_liste(gun: str) -> list[str]:
    """Binance USDT-M vadelide işlem gören coinler. Arşivdeki bütün klasörler listelenir (kapanmış sözleşmeler dahil),
    sonra yalnız `gun` tarihli dosyası olanlar tutulur: kapanmış sözleşmenin yeni günlük dosyası olmaz."""
    import re
    from concurrent.futures import ThreadPoolExecutor
    adlar, isaret = [], ""
    for _ in range(10):                                   # sayfa başına 1000 klasör
        x = al(S3_LISTE + (f"&marker={isaret}" if isaret else ""), deneme=2, ham=True).decode("utf-8")
        adlar += re.findall(r"<Prefix>data/futures/um/daily/metrics/([A-Z0-9]+USDT)/</Prefix>", x)
        m = re.search(r"<NextMarker>([^<]+)</NextMarker>", x)
        if "<IsTruncated>true" not in x or not m:
            break
        isaret = m.group(1)
    def var_mi(sem: str) -> str | None:
        r = urllib.request.Request(ARSIV.format(s=sem, g=gun), method="HEAD", headers={"User-Agent": UA})
        for _ in range(2):
            try:
                with urllib.request.urlopen(r, timeout=20) as y:
                    return sem[:-4] if y.status == 200 else None
            except urllib.error.HTTPError:
                return None
            except Exception:  # noqa: BLE001 — ağ hatası: bir kez daha dene
                time.sleep(1)
        return None
    with ThreadPoolExecutor(24) as h:
        l = sorted({x for x in h.map(var_mi, sorted(set(adlar))) if x})
    if len(l) < 100:
        raise RuntimeError(f"vadeli listesi şüpheli kısa ({len(l)})")
    return l


def binance_arsiv(simdi: datetime) -> dict:
    coinler = coin_listesi()
    for geri in (1, 2, 3):                         # dünün dosyası genelde sabah yayınlanır; yoksa önceki gün
        gun = (simdi - timedelta(days=geri)).strftime("%Y-%m-%d")
        btc = arsiv_gun("BTC", gun)
        if btc:
            break
    else:
        raise RuntimeError("son 3 günün arşiv dosyası bulunamadı")
    out = {"BTC": btc}
    for c in coinler:
        if c != "BTC":
            v = arsiv_gun(c, gun)
            if v:
                out[c] = v
    return {"gun": gun, "coin": out}


def main(argv=None) -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("--cikti", default="cikti/vadeli.json")
    a = ap.parse_args(argv)
    simdi = datetime.now(timezone.utc)
    sonuc: dict = {"surum": 1, "guncelleme": simdi.isoformat(timespec="seconds"), "kaynak_durumu": {}}
    for ad, fn in (("korku", korku), ("hyperliquid", hyperliquid), ("binance_arsiv", lambda: binance_arsiv(simdi))):
        try:
            sonuc[ad] = fn()
            n = len(sonuc[ad]) if ad == "hyperliquid" else len(sonuc[ad]["coin"]) if ad == "binance_arsiv" else 1
            sonuc["kaynak_durumu"][ad] = f"tamam ({n})"
        except Exception as e:  # noqa: BLE001 — bir kaynak düşerse diğerleri yazılır
            sonuc["kaynak_durumu"][ad] = f"HATA: {str(e)[:150]}"
    try:                                                  # vadeli işlem hacmi: 1 gün / 3 gün / 1 hafta değişim
        ar = sonuc.get("binance_arsiv") or {}
        if not ar.get("gun"):
            raise RuntimeError("arşiv günü yok")
        sonuc["vadeli_hacim"] = vadeli_hacim(list(ar["coin"]), ar["gun"])
        sonuc["kaynak_durumu"]["vadeli_hacim"] = f"tamam ({len(sonuc['vadeli_hacim']['coin'])})"
    except Exception as e:  # noqa: BLE001
        sonuc["kaynak_durumu"]["vadeli_hacim"] = f"HATA: {str(e)[:150]}"
    try:                                                  # telefondaki "V" işaretleri için
        gun = (sonuc.get("binance_arsiv") or {}).get("gun") or (simdi - timedelta(days=1)).strftime("%Y-%m-%d")
        sonuc["vadeli_liste"] = {"gun": gun, "coinler": vadeli_liste(gun)}
        sonuc["kaynak_durumu"]["vadeli_liste"] = f"tamam ({len(sonuc['vadeli_liste']['coinler'])})"
    except Exception as e:  # noqa: BLE001
        sonuc["kaynak_durumu"]["vadeli_liste"] = f"HATA: {str(e)[:150]}"
    Path(a.cikti).parent.mkdir(parents=True, exist_ok=True)
    Path(a.cikti).write_text(json.dumps(sonuc, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    print(json.dumps(sonuc["kaynak_durumu"], ensure_ascii=False))
    return 0 if any(v.startswith("tamam") for v in sonuc["kaynak_durumu"].values()) else 1


if __name__ == "__main__":
    sys.exit(main())
