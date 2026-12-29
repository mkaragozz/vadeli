"""Dipten alım araştırması (DENEYLER.md §15 A, önceden kayıtlı). Yalnız günlük, long.

D0 rastgele (her "dipte" gün), DA destekte alım, DB dönüş teyidiyle alım; hedef 1:1-1:4; süre dolan işlem 50. mum kapanışından
kapatılır. Ayrıca toparlanmama riski. Çıktı: raporlar/dip_alim.json + telefon özeti <depo>/dip_ozet.json.

    python -m vadeli.dip_alim /home/user/veri_yarisma
"""
from __future__ import annotations

import json
import math
import sys
import time
from concurrent.futures import ProcessPoolExecutor
from pathlib import Path

import numpy as np
import pandas as pd

from . import formasyon as F
from .strateji import atr as atr_hesap
from .yarisma import KOK, TEST_BAS, YARI, oku, evren, ust_uste_binmeden, _t_gunluk

EGITIM_BAS = pd.Timestamp("2019-01-01", tz="UTC")
UFUK = 50
KLER = (1.0, 2.0, 3.0, 4.0)
DIP_ORAN, ZIRVE_GUN, DESTEK_GUN, DESTEK_PAY, DONUS_GUN = 0.5, 365, 90, 0.03, 20
AD = {"D0": "Rastgele (dipteki her gün)", "DA": "Destekte dipten alım", "DB": "Dönüş teyidiyle alım"}


def isaretler(df: pd.DataFrame) -> dict:
    h, l, c = df["high"], df["low"], df["close"]
    zirve = h.rolling(ZIRVE_GUN, min_periods=1).max()
    dipte = (c <= DIP_ORAN * zirve).to_numpy()
    l90 = l.shift(1).rolling(DESTEK_GUN, min_periods=DESTEK_GUN).min()
    h20 = h.shift(1).rolling(DONUS_GUN, min_periods=DONUS_GUN).max()
    da = dipte & (l <= (1 + DESTEK_PAY) * l90).to_numpy() & (c > l90).to_numpy()
    db = dipte & (c > h20).to_numpy()
    return {"dipte": dipte, "DA": da, "DB": db, "l90": l90.to_numpy(), "zirve": zirve.to_numpy()}


def yuru_mesafe(df: pd.DataFrame, mesafe: np.ndarray, k: float) -> tuple[np.ndarray, np.ndarray, np.ndarray, np.ndarray]:
    """Long, giriş i+1 açılışı, stop = giriş − mesafe, hedef = giriş + k·mesafe; yarisma.yuru kuralı + süre dolunca kapanıştan çık.
    Döner (durum 1/0/-1, R, son, getiri)."""
    o, h, l, c = (df[x].to_numpy(float) for x in ("open", "high", "low", "close"))
    n = len(o)
    giris = np.full(n, np.nan)
    giris[:-1] = o[1:]
    stop, hedef = giris - mesafe, giris + k * mesafe
    durum = np.full(n, -1, np.int8)
    cikis = np.full(n, np.nan)
    son = np.full(n, UFUK + 1, np.int16)
    acik = np.isfinite(giris) & np.isfinite(mesafe) & (mesafe > 0)
    for j in range(1, UFUK + 1):
        idx = np.arange(n) + j
        ii = np.where(acik & (idx < n))[0]
        if not len(ii):
            break
        jj = idx[ii]
        ac = o[jj]
        bos, sv, hv = (j > 1) & (ac <= stop[ii]), l[jj] <= stop[ii], h[jj] >= hedef[ii]
        kayip = sv | bos
        kaz = hv & ~kayip
        s_i, k_i = ii[kayip], ii[kaz]
        durum[s_i], cikis[s_i], son[s_i] = 0, np.where(bos[kayip], ac[kayip], stop[s_i]), j
        durum[k_i], cikis[k_i], son[k_i] = 1, hedef[k_i], j
        acik[s_i] = acik[k_i] = False
    ii = np.where(acik & (np.arange(n) + UFUK < n))[0]
    cikis[ii] = c[ii + UFUK]
    with np.errstate(invalid="ignore", divide="ignore"):
        r = (cikis - giris) / mesafe - 2 * F.MALIYET * giris / mesafe
        getiri = cikis / giris - 1 - 2 * F.MALIYET
    return durum, r, son, getiri


def risk_olaylari(df: pd.DataFrame, dipte: np.ndarray, uni: np.ndarray, veri_son: pd.Timestamp) -> list[tuple]:
    """Dipte bölgesine yeni giriş (önceki 30 gün dipte değil). (tarih, iki_kat, yari, cikti) — 365 gün sonrası bilinenler."""
    c = df["close"].to_numpy(float)
    n = len(c)
    bitti_erken = df.index[-1] < veri_son - pd.Timedelta(days=30)
    out = []
    once = pd.Series(dipte).shift(1).rolling(30, min_periods=1).max().fillna(0).to_numpy() > 0
    for t in np.flatnonzero(dipte & ~once & uni):
        pencere = c[t + 1: t + 366]
        tam = t + 365 < n
        if not tam and not bitti_erken:
            continue
        out.append((df.index[t], bool((pencere >= 2 * c[t]).any()), bool((pencere <= 0.5 * c[t]).any()), bool(not tam and bitti_erken)))
    return out


def sembol_isle(args) -> tuple[list, list] | None:
    klasor, sembol, veri_son = args
    df = oku(Path(klasor), sembol, "1d")
    if len(df) < 300:
        return None
    uni = evren(df, "1d")
    t = df.index
    egitim = uni & (t >= EGITIM_BAS) & (t < TEST_BAS)
    test = uni & (t >= TEST_BAS) & (np.arange(len(df)) < len(df) - 1 - UFUK)
    donem = egitim | test
    i = isaretler(df)
    a = atr_hesap(df, 14).to_numpy()
    o = df["open"].to_numpy(float)
    giris = np.full(len(df), np.nan)
    giris[:-1] = o[1:]
    m15 = 1.5 * a
    stop_a = np.minimum(df["low"].to_numpy(float), i["l90"]) - 0.5 * a
    m_a = np.maximum(giris - stop_a, 0.5 * a)
    kayit = []
    for kod, mesafe in (("D0", m15), ("DA", m_a), ("DB", m15)):
        maske = (i["dipte"] if kod == "D0" else i[kod]) & donem
        for k in KLER:
            d, r, s, g = yuru_mesafe(df, mesafe, k)
            for j in ust_uste_binmeden(maske, s):
                if np.isfinite(r[j]):
                    kayit.append((kod, k, int(t[j].value), bool(test[j]), int(d[j]), float(r[j]), float(g[j]), sembol))
    return kayit, risk_olaylari(df, i["dipte"], uni, veri_son)


def ozetle(tablo: pd.DataFrame) -> dict:
    tablo = tablo.copy()
    tablo["gun"] = tablo["t"] // 86_400_000_000_000
    yari = pd.Timestamp(YARI).value
    out = {}
    for k, g in tablo.groupby("k"):
        taban = g[g.kod == "D0"]
        tb_te = taban[taban.test]
        t25, t26 = tb_te[tb_te.t < yari].r.mean(), tb_te[tb_te.t >= yari].r.mean()
        hucre = {}
        for kod, x in g.groupby("kod"):
            te, eg = x[x.test], x[~x.test]
            te25, te26 = te[te.t < yari], te[te.t >= yari]
            h = {"n_test": len(te), "isabet_test": float((te.durum == 1).mean()) if len(te) else None,
                 "sure_doldu": float((te.durum == -1).mean()) if len(te) else None,
                 "ort_r_test": float(te.r.mean()) if len(te) else None, "ort_getiri_test": float(te.getiri.mean()) if len(te) else None,
                 "ort_r_2025": float(te25.r.mean()) if len(te25) else None, "ort_r_2026": float(te26.r.mean()) if len(te26) else None,
                 "n_egitim": len(eg), "ort_r_egitim": float(eg.r.mean()) if len(eg) else None,
                 "t_taban": _t_gunluk(te, tb_te) if kod != "D0" else None}
            if kod != "D0":
                h["kosullar"] = {
                    "n": h["n_test"] >= 100,
                    "kar_ve_tabandan_iyi": h["ort_r_test"] is not None and h["ort_r_test"] > 0
                    and h["ort_r_test"] > hucre_taban_r(tb_te) and (h["t_taban"] or 0) >= 2,
                    "iki_yil": h["ort_r_2025"] is not None and h["ort_r_2026"] is not None and h["ort_r_2025"] > t25 and h["ort_r_2026"] > t26,
                    "egitim_kar": h["ort_r_egitim"] is not None and h["ort_r_egitim"] > 0,
                }
                h["ise_yaradi"] = all(h["kosullar"].values())
            hucre[kod] = h
        out[f"1:{int(k)}"] = hucre
    return out


def hucre_taban_r(tb_te: pd.DataFrame) -> float:
    return float(tb_te.r.mean()) if len(tb_te) else float("nan")


def calistir(klasor: str) -> dict:
    klasor = Path(klasor)
    semboller = sorted(p.name.split("_")[0] for p in klasor.glob("*_1d.csv"))
    veri_son = max(oku(klasor, s, "1d").index[-1] for s in ("BTCUSDT", "ETHUSDT"))
    t0 = time.time()
    kayit, olay = [], []
    with ProcessPoolExecutor(4) as ex:
        for x in ex.map(sembol_isle, [(str(klasor), s, veri_son) for s in semboller], chunksize=8):
            if x:
                kayit += x[0]
                olay += x[1]
    tablo = pd.DataFrame(kayit, columns=["kod", "k", "t", "test", "durum", "r", "getiri", "sembol"])
    tablo.to_pickle(klasor / "dip_islemler.pkl")
    ol = pd.DataFrame(olay, columns=["tarih", "iki_kat", "yari", "cikti"])
    risk = {"olay": len(ol), "iki_kat": float(ol.iki_kat.mean()), "yari": float(ol.yari.mean()), "cikti": float(ol.cikti.mean()),
            "hicbiri": float((~ol.iki_kat & ~ol.yari & ~ol.cikti).mean()),
            "ikisi_de": float((ol.iki_kat & ol.yari).mean())}
    rapor = {"olusturma": time.strftime("%Y-%m-%d"), "kural": "DENEYLER.md §15 A",
             "test_son": str(pd.to_datetime(tablo[tablo.test].t.max(), utc=True).date()),
             "hucreler": ozetle(tablo), "risk": risk, "sure_sn": round(time.time() - t0)}
    (KOK / "raporlar" / "dip_alim.json").write_text(json.dumps(rapor, ensure_ascii=False, indent=1, default=float))
    yv = lambda x: None if x is None or (isinstance(x, float) and math.isnan(x)) else round(x, 3)
    ozet = {"olusturma": rapor["olusturma"], "test_son": rapor["test_son"], "risk": {k: yv(v) if isinstance(v, float) else v for k, v in risk.items()},
            "alanlar": ["n", "isabet", "sure_doldu", "ort_r", "ort_getiri", "r25", "r26", "r_egitim", "t", "ise_yaradi"],
            "h": {k: {kod: [h["n_test"], yv(h["isabet_test"]), yv(h["sure_doldu"]), yv(h["ort_r_test"]), yv(h["ort_getiri_test"]),
                            yv(h["ort_r_2025"]), yv(h["ort_r_2026"]), yv(h["ort_r_egitim"]), yv(h["t_taban"]), bool(h.get("ise_yaradi", False))]
                       for kod, h in hc.items()} for k, hc in rapor["hucreler"].items()}}
    (KOK.parent / "dip_ozet.json").write_text(json.dumps(ozet, ensure_ascii=False, separators=(",", ":")))
    return rapor


if __name__ == "__main__":
    r = calistir(sys.argv[1])
    print("test sonu", r["test_son"], "süre", r["sure_sn"], "sn")
    print("risk", r["risk"])
    for k, hc in r["hucreler"].items():
        for kod, h in hc.items():
            f = lambda x: "-" if x is None or (isinstance(x, float) and math.isnan(x)) else f"{x:+.3f}"
            print(k, kod, f"n={h['n_test']:5} isabet={f(h['isabet_test'])} doldu={f(h['sure_doldu'])} R={f(h['ort_r_test'])} "
                  f"getiri={f(h['ort_getiri_test'])} 25={f(h['ort_r_2025'])} 26={f(h['ort_r_2026'])} eğitim={f(h['ort_r_egitim'])} "
                  f"t={f(h['t_taban'])} {'✓' if h.get('ise_yaradi') else ''}")
