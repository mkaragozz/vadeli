"""Yeni nesil model sınavı (DENEYLER.md §14, önceden kayıtlı).

Chronos-2, TiRex-2 ve TabICLv2'nin "h gün sonra (maliyet düşülünce) daha yukarıda mı?" olasılığını, uygulamanın şu anki
hesabı (coin.js coinHesap) ve "coin bilmeyen" tabanla karşılaştırır. Ağır adımlar <klasör>/model_onbellek'e yazılır.

    python -m vadeli.model_sinavi /home/user/veri_yarisma
"""
from __future__ import annotations

import json
import math
import sys
import time
from pathlib import Path

import numpy as np
import pandas as pd

KOK = Path(__file__).resolve().parent.parent
UFUKLAR = (1, 7, 30)
MALIYET = 0.003
EGITIM_BAS = pd.Timestamp("2019-01-01", tz="UTC")
TEST_BAS = pd.Timestamp("2025-01-01", tz="UTC")
SECIM_GUNU = pd.Timestamp("2024-12-31", tz="UTC")
BAGLAM, BAGLAM_MIN, M1_PENCERE = 512, 120, 1000
TABICL_ORNEK = 8000
UST, ALT = 0.55, 0.45


# ---------------------------------------------------------------- veri
def oku(klasor: Path, sembol: str) -> pd.DataFrame:
    d = pd.read_csv(klasor / f"{sembol}_1d.csv")
    d.index = pd.DatetimeIndex(pd.to_datetime(d.pop("t"), utc=True)).as_unit("ns")
    d = d[d["close"] > 0]
    return d[~d.index.duplicated()].sort_index()


def evren_sec(klasor: Path) -> list[str]:
    adaylar = []
    for yol in sorted(klasor.glob("*_1d.csv")):
        s = yol.name.split("_")[0]
        d = oku(klasor, s)
        once = d[d.index <= SECIM_GUNU]
        if len(once) < 200 or once.index[-1] < SECIM_GUNU:
            continue
        if once["quote_volume"].iloc[-30:].mean() < 1e6:
            continue
        hacim24 = once.loc[once.index >= pd.Timestamp("2024-01-01", tz="UTC"), "quote_volume"].sum()
        adaylar.append((s, hacim24))
    adaylar.sort(key=lambda x: -x[1])
    ilk = [s for s, _ in adaylar[:50]]
    kalan = [s for s, _ in adaylar[50:]]
    rng = np.random.default_rng(14)
    secilen = list(rng.choice(kalan, size=min(100, len(kalan)), replace=False))
    return ilk + sorted(secilen)


def ema_np(x: np.ndarray, n: int) -> np.ndarray:
    return pd.Series(x).ewm(span=n, adjust=False, min_periods=n).mean().to_numpy()


def rsi(c: np.ndarray, n: int = 14) -> np.ndarray:
    d = np.diff(c, prepend=np.nan)
    up = pd.Series(np.clip(d, 0, None)).ewm(alpha=1 / n, adjust=False, min_periods=n).mean()
    dn = pd.Series(np.clip(-d, 0, None)).ewm(alpha=1 / n, adjust=False, min_periods=n).mean()
    return (100 - 100 / (1 + up / dn.replace(0, np.nan))).fillna(100).to_numpy()


def ozellikler(d: pd.DataFrame, btc: pd.DataFrame, korku: pd.Series) -> pd.DataFrame:
    c = d["close"].to_numpy(float)
    lc = np.log(c)
    r1 = np.diff(lc, prepend=np.nan)
    f = pd.DataFrame(index=d.index)
    for k in (1, 3, 7, 14, 30, 60):
        f[f"g{k}"] = lc - np.roll(lc, k)
        f.iloc[:k, f.columns.get_loc(f"g{k}")] = np.nan
    f["oy14"] = pd.Series(r1).rolling(14).std().to_numpy()
    f["oy30"] = pd.Series(r1).rolling(30).std().to_numpy()
    for n in (20, 50, 200):
        f[f"e{n}"] = lc - np.log(ema_np(c, n))
    f["rsi"] = rsi(c)
    q = d["quote_volume"].to_numpy(float)
    f["hacim"] = pd.Series(q).rolling(7).mean().to_numpy() / pd.Series(q).rolling(30).mean().to_numpy()
    bl = np.log(btc["close"])
    b = pd.DataFrame({"b7": bl - bl.shift(7), "b30": bl - bl.shift(30),
                      "be200": bl - np.log(btc["close"].ewm(span=200, adjust=False, min_periods=200).mean())})
    f = f.join(b.reindex(f.index))
    f["korku"] = korku.reindex(f.index.normalize()).to_numpy()
    return f


# ---------------------------------------------------------------- yarışanlar
def m1_olasilik(c: np.ndarray, t: int, h: int) -> float | None:
    """coin.js coinHesap 'yükselme olasılığı' birebir: t'ye kadarki son 1000 mum, EMA50 durumu aynı günler."""
    w = c[max(0, t - M1_PENCERE + 1): t + 1]
    N = len(w)
    if N < 120:
        return None
    e = ema_np(w, 50)
    son = N - 1
    if not np.isfinite(e[son]):
        return None
    durum = 1 if w[son] > e[son] else -1
    i = np.arange(60, N - h)
    i = i[np.isfinite(e[i])]
    ayni = np.where(w[i] > e[i], 1, -1) == durum
    if not ayni.any():
        return None
    g = w[i + h] / w[i] - 1 - MALIYET
    return float((g[ayni] > 0).mean())


def nicelikten_olasilik(q: np.ndarray, duzey: np.ndarray, esik: float) -> float:
    """q: artan nicelik değerleri (log fiyat), duzey: nicelik düzeyleri. P(X > esik), uçlar uç düzeyde kırpılır."""
    q = np.maximum.accumulate(q)
    if esik <= q[0]:
        return float(1 - duzey[0])
    if esik >= q[-1]:
        return float(1 - duzey[-1])
    return float(1 - np.interp(esik, q, duzey))


# ---------------------------------------------------------------- değerlendirme
def nw_t(x: np.ndarray, gecikme: int) -> float:
    x = np.asarray(x, float)
    x = x[np.isfinite(x)]
    n = len(x)
    if n < 10:
        return float("nan")
    m = x.mean()
    e = x - m
    v = (e @ e) / n
    for L in range(1, gecikme + 1):
        w = 1 - L / (gecikme + 1)
        v += 2 * w * (e[L:] @ e[:-L]) / n
    return float(m / math.sqrt(max(v, 1e-30) / n))


def islem(p: np.ndarray, getiri: np.ndarray) -> tuple[int, float | None]:
    yon = np.where(p >= UST, 1, np.where(p <= ALT, -1, 0))
    m = yon != 0
    if not m.any():
        return 0, None
    return int(m.sum()), float((yon[m] * getiri[m] - MALIYET).mean())


def degerlendir(tablo: pd.DataFrame, modeller: list[str], h: int) -> dict:
    t = tablo
    y = t["y"].to_numpy(float)
    sonuc = {"n": int(len(t)), "y_orani": float(y.mean()), "modeller": {}}
    br = {m: (t[m].to_numpy(float) - y) ** 2 for m in modeller + ["M0", "M1", "P50"]}
    gun = t["tarih"].to_numpy()
    yil = pd.DatetimeIndex(t["tarih"]).year.to_numpy()
    lag = math.ceil(h / 3)
    for m in modeller + ["M0", "M1", "P50"]:
        n_is, ort = islem(t[m].to_numpy(float), t["getiri"].to_numpy(float))
        kayit = {"brier": float(br[m].mean()), "brier_2025": float(br[m][yil == 2025].mean()),
                 "brier_2026": float(br[m][yil == 2026].mean()), "islem_n": n_is, "islem_ort": ort}
        for rakip in ("M0", "M1", "P50"):
            if rakip == m:
                continue
            fark = pd.Series(br[m] - br[rakip]).groupby(gun).mean().sort_index().to_numpy()
            kayit[f"t_{rakip}"] = nw_t(fark, lag)
        sonuc["modeller"][m] = kayit
    m1 = sonuc["modeller"]["M1"]
    for m in modeller:
        k = sonuc["modeller"][m]
        m0 = sonuc["modeller"]["M0"]
        kos = {
            "brier_iyi": k["brier"] < m0["brier"] and k["brier"] < m1["brier"],
            "anlamli": (k.get("t_M0", 0) <= -2) and (k.get("t_M1", 0) <= -2),
            "iki_yil": all(k[f"brier_{y_}"] < m0[f"brier_{y_}"] and k[f"brier_{y_}"] < m1[f"brier_{y_}"] for y_ in (2025, 2026)),
            "islem": k["islem_n"] >= 200 and (k["islem_ort"] or -1) > 0 and (k["islem_ort"] or -1) > (m1["islem_ort"] if m1["islem_ort"] is not None else -9),
        }
        k["kosullar"] = kos
        k["gecti"] = all(kos.values())
    return sonuc


# ---------------------------------------------------------------- ana akış
def noktalar(klasor: Path, evren: list[str]) -> tuple[pd.DataFrame, dict]:
    korku = pd.Series(dict((pd.Timestamp(g * 86400, unit="s", tz="UTC"), v) for g, v in json.loads((klasor / "korku.json").read_text())))
    btc = oku(klasor, "BTCUSDT")
    veriler, satirlar = {}, []
    for s in evren:
        d = oku(klasor, s)
        veriler[s] = d
        c = d["close"].to_numpy(float)
        gunler = ((d.index - TEST_BAS).days.to_numpy())
        for t in np.where((gunler >= 0) & (gunler % 3 == 0))[0]:
            if t < BAGLAM_MIN - 1 or t + 1 >= len(c):
                continue
            satirlar.append({"sembol": s, "t": int(t), "tarih": d.index[t]})
    return pd.DataFrame(satirlar), {"veriler": veriler, "btc": btc, "korku": korku}


def zaman_serisi_modeli(ad: str, klasor: Path, nk: pd.DataFrame, veriler: dict) -> dict:
    """Her nokta için 30 adımlık nicelik tahmini; h. adım kullanılır. Önbellekli."""
    ob = klasor / "model_onbellek" / f"{ad}.npz"
    if ob.exists():
        z = np.load(ob)
        return {"q": z["q"], "duzey": z["duzey"]}
    import torch
    torch.set_num_threads(4)
    baglamlar = []
    for s, t in zip(nk["sembol"], nk["t"]):
        lc = np.log(veriler[s]["close"].to_numpy(float)[max(0, t - BAGLAM + 1): t + 1])
        baglamlar.append(torch.tensor(lc, dtype=torch.float32))
    t0 = time.time()
    if ad == "chronos2":
        from chronos import Chronos2Pipeline
        p = Chronos2Pipeline.from_pretrained("amazon/chronos-2", device_map="cpu")
        duzey = np.array([0.01, 0.05, 0.1, 0.2, 0.3, 0.4, 0.5, 0.6, 0.7, 0.8, 0.9, 0.95, 0.99])
        qs = []
        for i in range(0, len(baglamlar), 256):
            q, _ = p.predict_quantiles(baglamlar[i:i + 256], prediction_length=30, quantile_levels=list(duzey))
            qs += [x[0].numpy() for x in q]                     # [30, Q]
            print(ad, i, round(time.time() - t0), "sn", flush=True)
        Q = np.stack(qs)                                         # [N, 30, Q]
    else:
        import tirex2
        mdl = tirex2.load_model("NX-AI/TiRex-2", device="cpu")
        duzey = mdl.model.quantiles.numpy().astype(float)
        qs = []
        for i in range(0, len(baglamlar), 128):
            out = mdl.forecast([tirex2.TimeseriesType(x[None], None, None) for x in baglamlar[i:i + 128]], prediction_length=30)
            qs += [o[0].numpy().T for o in out]                  # [Q, 30] → [30, Q]
            print(ad, i, round(time.time() - t0), "sn", flush=True)
        Q = np.stack(qs)
    ob.parent.mkdir(exist_ok=True)
    np.savez(ob, q=Q, duzey=duzey)
    return {"q": Q, "duzey": duzey}


def tabicl_olasilik(klasor: Path, evren: list[str], ek: dict, nk_h: pd.DataFrame, h: int) -> np.ndarray:
    ob = klasor / "model_onbellek" / f"tabicl_h{h}.npy"
    if ob.exists():
        return np.load(ob)
    from tabicl import TabICLClassifier
    X_eg, y_eg = [], []
    oz = {}
    for s in evren:
        d = ek["veriler"][s]
        f = ozellikler(d, ek["btc"], ek["korku"])
        oz[s] = f
        c = d["close"].to_numpy(float)
        idx = np.arange(len(d))
        gun = (d.index - EGITIM_BAS).days.to_numpy()
        ok = idx + h < len(d)
        etiket_ok = np.zeros(len(d), bool)
        etiket_ok[ok] = d.index[idx[ok] + h] <= SECIM_GUNU
        m = (gun >= 0) & (gun % 3 == 0) & etiket_ok
        m &= f.notna().all(axis=1).to_numpy()
        for t in idx[m]:
            X_eg.append(f.iloc[t].to_numpy(float))
            y_eg.append(int(c[t + h] / c[t] - 1 - MALIYET > 0))
    X_eg, y_eg = np.array(X_eg), np.array(y_eg)
    rng = np.random.default_rng(14)
    sec = rng.choice(len(X_eg), size=min(TABICL_ORNEK, len(X_eg)), replace=False)
    print(f"tabicl h={h}: eğitim havuzu {len(X_eg)}, bağlam {len(sec)}", flush=True)
    X_te = np.array([oz[s].iloc[t].to_numpy(float) for s, t in zip(nk_h["sembol"], nk_h["t"])])
    medyan = np.nanmedian(X_eg, axis=0)
    X_te = np.where(np.isfinite(X_te), X_te, medyan)            # eksik özellik (ör. kısa geçmiş): eğitim medyanı
    clf = TabICLClassifier(device="cpu", random_state=14)
    clf.fit(X_eg[sec], y_eg[sec])
    t0, p = time.time(), []
    for i in range(0, len(X_te), 2000):
        p.append(clf.predict_proba(X_te[i:i + 2000])[:, list(clf.classes_).index(1)])
        print(f"tabicl h={h} {i} {round(time.time() - t0)} sn", flush=True)
    p = np.concatenate(p)
    np.save(ob, p)
    return p


def m0_orani(evren: list[str], veriler: dict, h: int) -> float:
    ya, yn = 0, 0
    for s in evren:
        d = veriler[s]
        c = d["close"].to_numpy(float)
        idx = np.arange(len(d) - h)
        ok = (d.index[idx] >= EGITIM_BAS) & (d.index[idx + h] <= SECIM_GUNU)
        g = c[idx[ok] + h] / c[idx[ok]] - 1 - MALIYET
        ya += int((g > 0).sum()); yn += len(g)
    return ya / yn


def calistir(klasor: str) -> dict:
    klasor = Path(klasor)
    (klasor / "model_onbellek").mkdir(exist_ok=True)
    evren = evren_sec(klasor)
    import os
    if os.environ.get("KUCUK"):                                  # hızlı deneme: birkaç coin
        evren = evren[: int(os.environ["KUCUK"])]
    print("evren:", len(evren), evren[:10], flush=True)
    nk, ek = noktalar(klasor, evren)
    print("test noktası:", len(nk), flush=True)
    zs = {ad: zaman_serisi_modeli(ad, klasor, nk, ek["veriler"]) for ad in ("chronos2", "tirex2")}
    rapor = {"evren": evren, "ufuklar": {}, "olusturma": pd.Timestamp.now(tz="UTC").strftime("%Y-%m-%d")}
    for h in UFUKLAR:
        satir = []
        for j, (s, t) in enumerate(zip(nk["sembol"], nk["t"])):
            c = ek["veriler"][s]["close"].to_numpy(float)
            if t + h >= len(c):
                continue
            m1 = m1_olasilik(c, t, h)
            if m1 is None:
                continue
            esik = math.log(c[t]) + math.log(1 + MALIYET)
            kayit = {"sembol": s, "t": t, "tarih": nk["tarih"].iloc[j], "j": j, "M1": m1,
                     "getiri": c[t + h] / c[t] - 1, "y": int(c[t + h] / c[t] - 1 - MALIYET > 0)}
            for ad, z in zs.items():
                kayit[ad] = nicelikten_olasilik(z["q"][j, h - 1], z["duzey"], esik)
            satir.append(kayit)
        tab = pd.DataFrame(satir)
        tab["M0"] = m0_orani(evren, ek["veriler"], h)
        tab["P50"] = 0.5
        tab["tabicl2"] = tabicl_olasilik(klasor, evren, ek, tab, h)
        tab.drop(columns=["j"]).to_pickle(klasor / "model_onbellek" / f"tablo_h{h}.pkl")
        rapor["ufuklar"][str(h)] = degerlendir(tab, ["chronos2", "tirex2", "tabicl2"], h)
        rapor["ufuklar"][str(h)]["test_son"] = str(tab["tarih"].max().date())
        print(json.dumps({h: {m: {k: v for k, v in x.items()} for m, x in rapor["ufuklar"][str(h)]["modeller"].items()}},
                         ensure_ascii=False, default=str), flush=True)
    (KOK / "raporlar" / "model_sinavi.json").write_text(json.dumps(rapor, ensure_ascii=False, indent=1, default=str))
    return rapor


if __name__ == "__main__":
    calistir(sys.argv[1])
