"""Aşama 4 yöntem yarışması verisi (DENEYLER.md §12): Binance spot arşivinden tüm USDT çiftlerinin günlük ve 4 saatlik mumları.

Arşivde listeden çıkarılan coinler de durduğu için hayatta kalma yanlılığı azalır. Her sembol için önce S3 listesinden
var olan aylar okunur (boşa 404 isteği yok), sonra aylık ZIP'ler paralel indirilir. Çıktı: <klasör>/<SEMBOL>_<aralık>.csv
"""
from __future__ import annotations

import io
import re
import sys
import time
import zipfile
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

import pandas as pd
import requests

S3 = "https://s3-ap-northeast-1.amazonaws.com/data.binance.vision"
ARSIV = "https://data.binance.vision"
HARIC = {"USDC", "BUSD", "TUSD", "FDUSD", "USDP", "DAI", "EUR", "GBP", "PAX", "USDS", "AEUR", "UST", "SUSD", "USTC", "EURI",
         "XUSD", "USD1", "PAXG", "BFUSD", "RLUSD", "WBTC", "WBETH", "BETH", "USDE", "TRY", "BRL", "AUD", "RUB"}
KALDIRAC = re.compile(r"(UP|DOWN|BULL|BEAR)USDT$")
OTURUM = requests.Session()


def _liste(prefix: str) -> list[str]:
    """S3'te prefix altındaki alt klasörler (ya da dosyalar)."""
    out, marker = [], ""
    while True:
        for deneme in range(6):
            try:
                r = OTURUM.get(S3, params={"delimiter": "/", "prefix": prefix, "marker": marker}, timeout=60).text
                break
            except requests.RequestException:
                if deneme == 5:
                    raise
                time.sleep(3 * (deneme + 1))
        p = re.findall(r"<Prefix>" + re.escape(prefix) + r"([^<]+)</Prefix>", r) + re.findall(r"<Key>" + re.escape(prefix) + r"([^<]+)</Key>", r)
        out += p
        if "<IsTruncated>true" not in r or not p:
            return out
        marker = prefix + p[-1]


def semboller() -> list[str]:
    s = [x.rstrip("/") for x in _liste("data/spot/monthly/klines/")]
    return sorted(x for x in s if x.endswith("USDT") and not KALDIRAC.search(x) and x[:-4] not in HARIC)


def _indir(url: str) -> pd.DataFrame | None:
    for _ in range(4):
        try:
            r = OTURUM.get(url, timeout=60)
            if r.status_code == 404:
                return None
            r.raise_for_status()
            z = zipfile.ZipFile(io.BytesIO(r.content))
            d = pd.read_csv(z.open(z.namelist()[0]), header=None)
            if not str(d.iloc[0, 0]).isdigit():   # başlık satırı
                d = d.iloc[1:]
            d = d.iloc[:, [0, 1, 2, 3, 4, 7]].astype(float)
            d.columns = ["t", "open", "high", "low", "close", "quote_volume"]
            t = d["t"].astype("int64")
            d["t"] = pd.to_datetime(t.where(t < 1e14, t // 1000), unit="ms", utc=True)   # 2025+ mikrosaniye (satır satır)
            return d
        except Exception:
            continue
    return None


def sembol_indir(sembol: str, aralik: str, klasor: Path, bas: str = "2018-01") -> int:
    yol = klasor / f"{sembol}_{aralik}.csv"
    if yol.exists():
        return -1
    dosyalar = [f for f in _liste(f"data/spot/monthly/klines/{sembol}/{aralik}/") if f.endswith(".zip")]
    dosyalar = [f for f in dosyalar if f[-11:-4] >= bas]
    parca = [d for d in (_indir(f"{ARSIV}/data/spot/monthly/klines/{sembol}/{aralik}/{f}") for f in sorted(dosyalar)) if d is not None]
    if not parca:
        yol.write_text("t,open,high,low,close,quote_volume\n")
        return 0
    d = pd.concat(parca).drop_duplicates("t").sort_values("t")
    d.to_csv(yol, index=False)
    return len(d)


def hepsi(klasor: Path, aralik: str, bas: str, is_sayisi: int = 24) -> None:
    klasor.mkdir(parents=True, exist_ok=True)
    s = semboller()
    print(len(s), "sembol", aralik, flush=True)
    with ThreadPoolExecutor(is_sayisi) as ex:
        for i, n in enumerate(ex.map(lambda x: sembol_indir(x, aralik, klasor, bas), s)):
            if i % 50 == 0:
                print(i, n, flush=True)


if __name__ == "__main__":
    hepsi(Path(sys.argv[1]), sys.argv[2], sys.argv[3])
