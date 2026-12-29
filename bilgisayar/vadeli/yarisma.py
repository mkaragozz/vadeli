"""Aşama 4 — Yöntem yarışması (DENEYLER.md §12, ön kayıtlı). Bütün yöntemler aynı giriş/stop/hedef kuralıyla, üst üste
binmeden, eğitim (2019/2020-07 → 2024) ve hiç görülmemiş test (2025-01 → 2026-09) döneminde karşılaştırılır.

Çalıştırma:  python -m vadeli.yarisma /home/user/veri_yarisma
Çıktı: raporlar/yarisma.json (+ özet tablo ekrana)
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
from . import veri
from .meta import hurst, perm_entropi
from .strateji import atr as atr_hesap
from .strateji import ema

KOK = Path(__file__).resolve().parent.parent
TEST_BAS = pd.Timestamp("2025-01-01", tz="UTC")
TEST_SON = None   # §13: test dönemi verinin sonuna kadar uzar (her sembolde son 50 mum hariç: sonuç görülebilsin)
YARI = pd.Timestamp("2026-01-01", tz="UTC")           # test dönemi iki yarısı: 2025 | 2026
VERI_SON = pd.Timestamp("2026-12-01", tz="UTC")
EGITIM_BAS = {"1d": pd.Timestamp("2019-01-01", tz="UTC"), "4h": pd.Timestamp("2020-07-01", tz="UTC")}
GUNDE = {"1d": 1, "4h": 6}
UFUK = F.UFUK
HEDEF_K = (1.0, 2.0)
# §15 (1:3 / 1:4): YARISMA_K="1,2,3,4" YARISMA_KAPAT=1 YARISMA_ETIKET=k4 → süre dolan işlem 50. mum kapanışından kapatılıp
# sayılır; önbellek ve rapor ayrı adla yazılır, telefon özetleri (birlestir) değişmez.
import os as _os
if _os.environ.get("YARISMA_K"):
    HEDEF_K = tuple(float(x) for x in _os.environ["YARISMA_K"].split(","))
KAPAT = _os.environ.get("YARISMA_KAPAT") == "1"
ETIKET = _os.environ.get("YARISMA_ETIKET", "")
AYNA_UZ, AYNA_KOMSU, AYNA_ESIK, AYNA_KUTUP = 30, 50, 0.55, 300_000
YONTEM = {"Y0": "Rastgele (taban)", "Y1": "Mevcut yöntem", "Y2": "Teyitli mum/grafik formasyonları", "Y3": "Ayna (benzer grafik)",
          "Y4": "Kaos (Hurst + entropi)", "Y5": "Korku endeksi", "Y6": "Hacim patlaması", "Y7": "Eski kırılım stratejisi"}
MUM_GRAFIK = [k for k, (_, aile) in F.AD.items() if aile in ("mum", "grafik")]


# ------------------------------------------------------------------ veri
def oku(klasor: Path, sembol: str, tf: str) -> pd.DataFrame:
    yol = klasor / f"{sembol}_{tf}.csv"
    if not yol.exists():
        return pd.DataFrame()
    d = pd.read_csv(yol)
    if d.empty:
        return d
    d.index = pd.DatetimeIndex(pd.to_datetime(d.pop("t"), utc=True)).as_unit("ns")
    d["volume"] = 0.0
    d = d[(d.index < VERI_SON) & (d["close"] > 0)]
    return d[~d.index.duplicated()].sort_index()


def evren(df: pd.DataFrame, tf: str) -> np.ndarray:
    g = GUNDE[tf]
    gunluk_hacim = df["quote_volume"].rolling(30 * g, min_periods=30 * g).sum() / 30
    return ((np.arange(len(df)) >= 199) & (gunluk_hacim >= 1e6)).to_numpy()


def yuru(df: pd.DataFrame, yon: int, k: float) -> tuple[np.ndarray, np.ndarray, np.ndarray]:
    """formasyon.sonuclar ile aynı kural + çıkış mumu: (durum 1/0/-1, maliyet sonrası R, çıkışa kadar mum sayısı)."""
    o, h, l = (df[x].to_numpy(float) for x in ("open", "high", "low"))
    a = atr_hesap(df, 14).to_numpy()
    n = len(o)
    giris = np.full(n, np.nan)
    giris[:-1] = o[1:]
    mesafe = F.STOP_ATR * a
    stop, hedef = giris - yon * mesafe, giris + yon * k * mesafe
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
        if yon == 1:
            bos, sv, hv = (j > 1) & (ac <= stop[ii]), l[jj] <= stop[ii], h[jj] >= hedef[ii]
        else:
            bos, sv, hv = (j > 1) & (ac >= stop[ii]), h[jj] >= stop[ii], l[jj] <= hedef[ii]
        kayip = sv | bos
        kaz = hv & ~kayip
        s_i, k_i = ii[kayip], ii[kaz]
        durum[s_i], cikis[s_i], son[s_i] = 0, np.where(bos[kayip], ac[kayip], stop[s_i]), j
        durum[k_i], cikis[k_i], son[k_i] = 1, hedef[k_i], j
        acik[s_i] = acik[k_i] = False
    if KAPAT:                                          # §15: süre doldu → 50. mumun kapanışından çık
        c = df["close"].to_numpy(float)
        ii = np.where(acik & (np.arange(n) + UFUK < n))[0]
        cikis[ii] = c[ii + UFUK]
    with np.errstate(invalid="ignore", divide="ignore"):
        r = yon * (cikis - giris) / mesafe - 2 * F.MALIYET * giris / mesafe
    return durum, r, son


def ust_uste_binmeden(sinyal: np.ndarray, son: np.ndarray) -> np.ndarray:
    """Aynı coin + yön: önceki işlem kapanmadan (giriş i+1, çıkış i+son) yeni işlem yok. Seçilen giriş indeksleri."""
    secilen, bos = [], -1
    for i in np.flatnonzero(sinyal):
        if i >= bos:
            secilen.append(i)
            bos = i + int(son[i])
    return np.array(secilen, dtype=np.int64)


def ayna_ozellik(c: np.ndarray) -> np.ndarray:
    """Her mum için son 30 log getirinin z-normalize hali (satır i yalnız i ve öncesi)."""
    lr = np.diff(np.log(c), prepend=np.nan)
    from numpy.lib.stride_tricks import sliding_window_view as sw
    X = np.full((len(c), AYNA_UZ), np.nan, np.float32)
    if len(c) > AYNA_UZ:
        w = sw(lr, AYNA_UZ)
        m, s = w.mean(axis=1, keepdims=True), w.std(axis=1, keepdims=True)
        with np.errstate(invalid="ignore", divide="ignore"):
            X[AYNA_UZ - 1:] = ((w - m) / np.where(s > 0, s, np.nan)).astype(np.float32)
    return X


def _korku(klasor: Path) -> pd.Series:
    g = json.loads((klasor / "korku.json").read_text())
    return pd.Series({pd.Timestamp(d * 86400, unit="s", tz="UTC"): v for d, v in g}).sort_index()


# ------------------------------------------------------------------ 1. geçiş: sembol başına ön hesap
def gecis1(args) -> dict | None:
    klasor, sembol, tf, onbellek = args
    df = oku(Path(klasor), sembol, tf)
    if len(df) < 300:
        return None
    uni = evren(df, tf)
    t = df.index
    egitim = uni & (t >= EGITIM_BAS[tf]) & (t < TEST_BAS)
    test = uni & (t >= TEST_BAS) & (np.arange(len(df)) < len(df) - 1 - UFUK)
    if TEST_SON is not None:
        test &= t < TEST_SON
    if not (egitim.any() or test.any()):
        return None
    sonuc = {f"{yon}_{k}": yuru(df, yon, k) for yon in (1, -1) for k in HEDEF_K}
    S = F.sinyaller(df)
    # teyit: kendi trendi + bir üst zaman diliminin TAMAMLANMIŞ mumundaki trendi
    ust_tf = {"4h": "1d", "1d": "1w"}[tf]
    ust = veri.yeniden_ornekle(df, ust_tf)
    tr = F.trend(df)
    tu = F.hizala(df.index, tf, ust, ust_tf, F.trend(ust)) if len(ust) > 60 else np.zeros(len(df))
    teyit_l, teyit_s = (tr == 1) & (tu == 1), (tr == -1) & (tu == -1)
    # Y1 için eğitim istatistiği (formasyon.uret ile aynı: üst üste binen bütün sinyaller, 1:1)
    ist = {}
    for yon in (1, -1):
        durum, r, _ = sonuc[f"{yon}_1.0"]
        temel = egitim & (durum >= 0)
        ist[("_rastgele", yon)] = (int(temel.sum()), int((durum[temel] == 1).sum()), float(np.nansum(r[temel])))
        for ad, (ml, ms) in S.items():
            m = (ml if yon == 1 else ms)
            ist[(ad, yon)] = _say(durum, r, m & temel)
            if tf == "4h":
                ist[(ad + "+2tf", yon)] = _say(durum, r, m & temel & (teyit_l if yon == 1 else teyit_s))
    H = hurst(df["close"]).to_numpy()
    PE = perm_entropi(df["close"]).to_numpy()
    X = ayna_ozellik(df["close"].to_numpy(float))
    hacim_ort = df["quote_volume"].rolling(20).mean().shift(1).to_numpy()
    paket = {"t": t.asi8, "uni": uni, "egitim": egitim, "test": test, "H": H, "PE": PE, "X": X,
             "teyit_l": teyit_l, "teyit_s": teyit_s, "qv": df["quote_volume"].to_numpy(), "hacim_ort": hacim_ort,
             "yesil": (df["close"] > df["open"]).to_numpy(), "kirmizi": (df["close"] < df["open"]).to_numpy(),
             "c": df["close"].to_numpy(), "sm": (F.STOP_ATR * atr_hesap(df, 14) / df["open"].shift(-1)).to_numpy(), "ema200": ema(df["close"], 200).to_numpy(),
             "du": df["high"].rolling(20).max().shift(1).to_numpy(), "da": df["low"].rolling(20).min().shift(1).to_numpy()}
    for key, (d, r, s) in sonuc.items():
        paket[f"d{key}"], paket[f"r{key}"], paket[f"s{key}"] = d, r, s
    for ad, (ml, ms) in S.items():
        paket[f"S_{ad}_l"], paket[f"S_{ad}_s"] = ml, ms
    np.savez_compressed(Path(onbellek) / f"{sembol}_{tf}.npz", **paket)
    # ayna kütüphanesi adayları ve kaos örnekleri (yalnız eğitim)
    import zlib
    rng = np.random.default_rng(zlib.crc32(sembol.encode()))
    ei = np.flatnonzero(egitim & np.isfinite(X).all(axis=1))
    ei = ei[rng.random(len(ei)) < 0.5]
    return {"sembol": sembol, "ist": ist,
            "kutup": (X[ei], sonuc["1_1.0"][0][ei], sonuc["-1_1.0"][0][ei], t.asi8[ei]),
            "H": H[egitim & np.isfinite(H)][::3], "PE": PE[egitim & np.isfinite(PE)][::3]}


def _say(durum, r, m) -> tuple:
    return int(m.sum()), int((durum[m] == 1).sum()), float(np.nansum(r[m]))


# ------------------------------------------------------------------ ayna: en yakın komşu olasılıkları
def ayna_olasilik(sorgu: np.ndarray, kutup_X: np.ndarray, kutup_y: np.ndarray, parca: int = 1024) -> np.ndarray:
    """z-normalize vektörlerde en yakın = en büyük iç çarpım. kutup_y: (n, 2) etiket (long, short) 1/0/-1.
    Döner (m, 2): en yakın 50 komşunun sonuçlanmış olanlarında 1:1 tutma oranı."""
    import torch
    torch.set_num_threads(4)
    K = torch.from_numpy(np.ascontiguousarray(kutup_X, dtype=np.float32))
    Y = torch.from_numpy(kutup_y.astype(np.float32))
    out = np.full((len(sorgu), 2), np.nan, np.float32)
    if len(K) == 0:
        return out
    for b in range(0, len(sorgu), parca):
        q = torch.from_numpy(np.ascontiguousarray(sorgu[b:b + parca], dtype=np.float32))
        idx = (q @ K.T).topk(min(AYNA_KOMSU, len(K)), dim=1).indices
        y = Y[idx]                                   # (p, 50, 2)
        cozulmus = (y >= 0).float()
        out[b:b + parca] = ((y == 1).float().sum(1) / cozulmus.sum(1).clamp(min=1)).numpy()
    return out


# ------------------------------------------------------------------ 2. geçiş: yöntem sinyalleri → işlemler
def gecis2(args) -> list[tuple]:
    sembol, tf, onbellek, kabul, esik, ayna_yol, korku, btc = args
    p = dict(np.load(Path(onbellek) / f"{sembol}_{tf}.npz"))
    n = len(p["t"])
    t = pd.DatetimeIndex(pd.to_datetime(p["t"], utc=True))
    donem = p["egitim"] | p["test"]
    ayna = np.load(ayna_yol) if Path(ayna_yol).exists() else np.full((n, 2), np.nan)
    gun = t.normalize()
    fg = korku.reindex(gun).to_numpy()
    btc_ust = btc.reindex(t).to_numpy() if btc is not None else np.zeros(n)   # +1 / -1 / NaN
    H, PE = p["H"], p["PE"]
    mom = np.full(n, np.nan)
    mom[20:] = p["c"][20:] / p["c"][:-20] - 1
    hacim = p["qv"] >= 3 * p["hacim_ort"]
    c, e200 = p["c"], p["ema200"]
    c1 = np.concatenate([[np.nan], c[:-1]])
    du1, da1 = np.concatenate([[np.nan], p["du"][:-1]]), np.concatenate([[np.nan], p["da"][:-1]])
    kirilim_l = (c > p["du"]) & ~(c1 > du1)
    kirilim_s = (c < p["da"]) & ~(c1 < da1)
    kaos = (H >= esik["H"]) & (PE < esik["PE"])
    with np.errstate(invalid="ignore"):
        maske = {
            "Y0": (np.ones(n, bool), np.ones(n, bool)),
            "Y2": (np.logical_or.reduce([p[f"S_{a}_l"] for a in MUM_GRAFIK]) & p["teyit_l"],
                   np.logical_or.reduce([p[f"S_{a}_s"] for a in MUM_GRAFIK]) & p["teyit_s"]),
            "Y3": (ayna[:, 0] >= AYNA_ESIK, ayna[:, 1] >= AYNA_ESIK),
            "Y4": (kaos & (mom > 0), kaos & (mom < 0)),
            "Y5": (fg <= 20, fg >= 80),
            "Y6": (hacim & p["yesil"], hacim & p["kirmizi"]),
            "Y7": (kirilim_l & (c > e200) & (btc_ust == 1), kirilim_s & (c < e200) & (btc_ust == -1)),
        }
    y1 = []
    for yi, yon in enumerate((1, -1)):
        m = np.zeros(n, bool)
        for ad in kabul.get(yon, []):
            temel, teyit = (ad[:-4], True) if ad.endswith("+2tf") else (ad, False)
            s = p[f"S_{temel}_{'l' if yon == 1 else 's'}"]
            m |= s & (p["teyit_l" if yon == 1 else "teyit_s"] if teyit else True)
        y1.append(m)
    maske["Y1"] = tuple(y1)
    kayit = []
    for kod, (ml, ms) in maske.items():
        for yon, m in ((1, ml), (-1, ms)):
            m = np.nan_to_num(m, nan=0).astype(bool) & donem
            for k in HEDEF_K:
                key = f"{yon}_{k}"
                d, r, s = p[f"d{key}"], p[f"r{key}"], p[f"s{key}"]
                for i in ust_uste_binmeden(m, s):
                    if d[i] >= 0 or (KAPAT and np.isfinite(r[i])):
                        kayit.append((kod, tf, yon, k, int(p["t"][i]), bool(p["test"][i]), int(d[i]), float(r[i]), sembol, float(r[i] * p["sm"][i])))
    return kayit


# ------------------------------------------------------------------ özet ve karar
def _t_gunluk(a: pd.DataFrame, b: pd.DataFrame) -> float:
    """Giriş gününe göre eşleştirilmiş t: yöntemin işlem açtığı her gün (o günkü işlemler ortalanır) yöntem ortalaması − aynı
    günkü rastgele ortalaması; günler eşit ağırlıklı. (İlk sürüm eşleştirmesizdi; DENEYLER.md D21'de neden değiştiği yazılı.)"""
    ga = a.groupby("gun")["r"].mean()
    gb = b.groupby("gun")["r"].mean()
    d = (ga - gb.reindex(ga.index)).dropna()
    if len(d) < 3 or d.std() == 0:
        return float("nan")
    return float(d.mean() / (d.std() / math.sqrt(len(d))))


def ozet(tablo: pd.DataFrame, gun_ms: int) -> dict:
    tablo = tablo.copy()
    tablo["gun"] = tablo["t"] // 86_400_000_000_000
    sonuc = {}
    for (tf, yon, k), g in tablo.groupby(["tf", "yon", "k"]):
        hucre = {}
        taban = g[g.kod == "Y0"]
        tb_te, tb_eg = taban[taban.test], taban[~taban.test]
        yari = pd.Timestamp(YARI).value
        for kod, x in g.groupby("kod"):
            te, eg = x[x.test], x[~x.test]
            te25, te26 = te[te.t < yari], te[te.t >= yari]
            hucre[kod] = {
                "ad": YONTEM[kod], "n_test": len(te), "isabet_test": (te.durum == 1).mean() if len(te) else None,
                "ort_r_test": te.r.mean() if len(te) else None,
                "ort_r_2025": te25.r.mean() if len(te25) else None, "ort_r_2026": te26.r.mean() if len(te26) else None,
                "n_egitim": len(eg), "isabet_egitim": (eg.durum == 1).mean() if len(eg) else None,
                "ort_r_egitim": eg.r.mean() if len(eg) else None,
                "t_taban": _t_gunluk(te, tb_te) if kod != "Y0" else None,
            }
        t25, t26 = tb_te[tb_te.t < yari].r.mean(), tb_te[tb_te.t >= yari].r.mean()
        y0, y1 = hucre.get("Y0", {}), hucre.get("Y1", {})
        for kod, h in hucre.items():
            if kod in ("Y0", "Y1") and kod == "Y0":
                h["gecti"] = False
                continue
            kos = [h["n_test"] >= 200,
                   h["ort_r_test"] is not None and h["ort_r_test"] > 0 and h["ort_r_test"] > y0["ort_r_test"] and (h["t_taban"] or 0) >= 2,
                   kod != "Y1" and h["ort_r_test"] is not None and (y1.get("ort_r_test") is None or h["ort_r_test"] > y1["ort_r_test"]),
                   h["ort_r_2025"] is not None and h["ort_r_2026"] is not None and h["ort_r_2025"] > t25 and h["ort_r_2026"] > t26,
                   h["ort_r_egitim"] is not None and h["ort_r_egitim"] > y0["ort_r_egitim"]]
            h["kosullar"] = kos
            h["gecti"] = all(kos)
        gecen = [k_ for k_, h in hucre.items() if h.get("gecti")]
        kazanan = max(gecen, key=lambda k_: hucre[k_]["ort_r_test"]) if gecen else None
        sonuc[f"{tf}|{'long' if yon == 1 else 'short'}|1:{int(k)}"] = {"yontemler": hucre, "kazanan": kazanan}
    return sonuc


def coin_ozeti(tablo: pd.DataFrame) -> dict:
    """§13: coin bazında (1:1) eğitim ve test sonuçları + kalıcılık ölçüsü (eğitimde kazanan coinler testte de kazandı mı?)."""
    x = tablo[tablo.k == 1.0].assign(durum=lambda d: (d.durum == 1).astype(int))
    out = {}
    for (kod, yon), g in x.groupby(["kod", "yon"]):
        eg = g[~g.test].groupby("sembol").agg(n=("r", "size"), r=("r", "mean"))
        te = g[g.test].groupby("sembol").agg(n=("r", "size"), kaz=("durum", "sum"), r=("r", "mean"), dolar=("getiri", "sum"))
        te["dolar"] *= 100
        coin = {s: [int(v.n), int(v.kaz), round(float(v.r), 3), round(float(v.dolar), 1),
                    int(eg.n.get(s, 0)), None if s not in eg.index else round(float(eg.r[s]), 3)] for s, v in te.iterrows()}
        aday = eg[eg.n >= 10].join(te[te.n >= 5], rsuffix="_t", how="inner")
        kaz, diger = aday[aday.r > 0].r_t, aday[aday.r <= 0].r_t
        if len(kaz) >= 3 and len(diger) >= 3:
            fark = float(kaz.mean() - diger.mean())
            t = fark / math.sqrt(kaz.var() / len(kaz) + diger.var() / len(diger))
            kal = {"kazanan_coin": len(kaz), "diger_coin": len(diger), "kazanan_test_r": round(float(kaz.mean()), 3),
                   "diger_test_r": round(float(diger.mean()), 3), "t": round(float(t), 2), "kalici": bool(fark > 0 and t >= 2)}
        else:
            kal = None
        out[f"{kod}|{'long' if yon == 1 else 'short'}"] = {"coin": coin, "kalicilik": kal}
    return out


def calistir(klasor: str, tfler=("1d", "4h")) -> dict:
    klasor = Path(klasor)
    onbellek = klasor / ("onbellek" + (f"_{ETIKET}" if ETIKET else ""))
    onbellek.mkdir(exist_ok=True)
    korku = _korku(klasor)
    rapor = {"olusturma": time.strftime("%Y-%m-%d"), "kural": "DENEYLER.md §12", "hucreler": {}, "kabul_y1": {}, "esik": {}}
    for tf in tfler:
        t0 = time.time()
        semboller = sorted(p.name.split("_")[0] for p in klasor.glob(f"*_{tf}.csv"))
        with ProcessPoolExecutor(4) as ex:
            r1 = [x for x in ex.map(gecis1, [(str(klasor), s, tf, str(onbellek)) for s in semboller], chunksize=4) if x]
        print(tf, "geçiş 1:", len(r1), "sembol", round(time.time() - t0), "sn", flush=True)
        # Y1 kabul listesi (yalnız eğitim)
        top = {}
        for x in r1:
            for key, v in x["ist"].items():
                a = top.setdefault(key, [0, 0, 0.0])
                a[0] += v[0]; a[1] += v[1]; a[2] += v[2]
        kabul = {1: [], -1: []}
        for (ad, yon), (n, dogru, rt) in top.items():
            if ad == "_rastgele" or n < 300:
                continue
            nb, db, _ = top[("_rastgele", yon)]
            p0, p = db / nb, dogru / n
            z = (p - p0) / math.sqrt(p0 * (1 - p0) / n)
            if z >= 3.5 and rt / n > 0:
                kabul[yon].append(ad)
        rapor["kabul_y1"][tf] = {"long": kabul[1], "short": kabul[-1]}
        esik = {"H": float(np.quantile(np.concatenate([x["H"] for x in r1]), 2 / 3)),
                "PE": float(np.median(np.concatenate([x["PE"] for x in r1])))}
        rapor["esik"][tf] = esik
        print(tf, "Y1 kabul:", kabul, "eşik:", esik, flush=True)
        # Ayna kütüphanesi: eğitimden en çok 300 bin örnek; eğitim değerlendirmesi için yıl teklik/çiftliğine göre çapraz
        KX = np.concatenate([x["kutup"][0] for x in r1])
        KY = np.stack([np.concatenate([x["kutup"][1] for x in r1]), np.concatenate([x["kutup"][2] for x in r1])], 1)
        KT = np.concatenate([x["kutup"][3] for x in r1])
        rng = np.random.default_rng(0)
        sec = rng.permutation(len(KX))[:AYNA_KUTUP]
        KX, KY, KT = KX[sec], KY[sec], KT[sec]
        kyil = pd.to_datetime(KT, utc=True).year.to_numpy() % 2
        t1 = time.time()
        for x in r1:
            p = np.load(onbellek / f"{x['sembol']}_{tf}.npz")
            X, eg, te, tt = p["X"], p["egitim"], p["test"], p["t"]
            olas = np.full((len(X), 2), np.nan, np.float32)
            gecerli = np.isfinite(X).all(axis=1)
            i_te = np.flatnonzero(te & gecerli)
            if len(i_te):
                olas[i_te] = ayna_olasilik(X[i_te], KX, KY)
            yil = pd.to_datetime(tt, utc=True).year.to_numpy() % 2
            for par in (0, 1):
                i_eg = np.flatnonzero(eg & gecerli & (yil == par))
                if len(i_eg):
                    m = kyil != par
                    olas[i_eg] = ayna_olasilik(X[i_eg], KX[m], KY[m])
            np.save(onbellek / f"{x['sembol']}_{tf}_ayna.npy", olas)
        print(tf, "ayna:", round(time.time() - t1), "sn", flush=True)
        btc_df = oku(klasor, "BTCUSDT", tf)
        btc = pd.Series(np.sign(btc_df["close"] - ema(btc_df["close"], 200)).to_numpy(), index=btc_df.index)
        isler = [(x["sembol"], tf, str(onbellek), kabul, esik, str(onbellek / f"{x['sembol']}_{tf}_ayna.npy"), korku, btc) for x in r1]
        kayit = []
        with ProcessPoolExecutor(4) as ex:
            for k in ex.map(gecis2, isler, chunksize=4):
                kayit += k
        tablo = pd.DataFrame(kayit, columns=["kod", "tf", "yon", "k", "t", "test", "durum", "r", "sembol", "getiri"])
        tablo.to_pickle(klasor / f"islemler_{tf}{'_' + ETIKET if ETIKET else ''}.pkl")
        rapor.setdefault("test_son", {})[tf] = str(pd.to_datetime(tablo[tablo.test].t.max(), utc=True).date())
        rapor.setdefault("coinler", {})[tf] = coin_ozeti(tablo)
        rapor["hucreler"].update(ozet(tablo, 0))
        print(tf, "bitti", round(time.time() - t0), "sn", flush=True)
    for tf in tfler:
        (KOK / "raporlar" / f"yarisma_{tf}{'_' + ETIKET if ETIKET else ''}.json").write_text(json.dumps(
            {**rapor, "hucreler": {k: v for k, v in rapor["hucreler"].items() if k.startswith(tf + "|")},
             "kabul_y1": {tf: rapor["kabul_y1"][tf]}, "esik": {tf: rapor["esik"][tf]},
             "test_son": {tf: rapor["test_son"][tf]}, "coinler": {tf: rapor["coinler"][tf]}}, ensure_ascii=False, default=float))
    if ETIKET:
        return rapor
    return birlestir()


def birlestir() -> dict:
    """raporlar/yarisma_<tf>.json → raporlar/yarisma.json + telefon özeti <depo>/yarisma_ozet.json"""
    rapor = {"olusturma": time.strftime("%Y-%m-%d"), "kural": "DENEYLER.md §12", "hucreler": {}, "kabul_y1": {}, "esik": {}}
    for tf in ("1d", "4h"):
        yol = KOK / "raporlar" / f"yarisma_{tf}.json"
        if yol.exists():
            r = json.loads(yol.read_text())
            for k in ("hucreler", "kabul_y1", "esik", "test_son", "coinler"):
                rapor.setdefault(k, {}).update(r.get(k, {}))
    (KOK / "raporlar" / "yarisma.json").write_text(json.dumps({k: v for k, v in rapor.items() if k != "coinler"}, ensure_ascii=False, indent=1, default=float))
    yuvarla = lambda x, n=3: None if x is None or (isinstance(x, float) and math.isnan(x)) else round(x, n)
    ozet_ = {"olusturma": rapor["olusturma"], "egitim": "2019-01 → 2024-12 (4s: 2020-07'den)", "test_son": rapor.get("test_son", {}), "kabul_y1": rapor["kabul_y1"], "esik": rapor["esik"],
             "kalicilik": {f"{tf}|{k}": v["kalicilik"] for tf, c in rapor.get("coinler", {}).items() for k, v in c.items()},
             "alanlar": ["n", "isabet", "ort_r", "ort_r_2025", "ort_r_2026", "ort_r_egitim", "t", "gecti"],
             "adlar": YONTEM, "hucreler": {}}
    for hucre, v in rapor["hucreler"].items():
        if not hucre.endswith("1:1"):
            continue
        ozet_["hucreler"][hucre.rsplit("|", 1)[0]] = {
            "kazanan": v["kazanan"],
            "y": {kod: [h["n_test"], yuvarla(h["isabet_test"]), yuvarla(h["ort_r_test"]), yuvarla(h["ort_r_2025"]),
                        yuvarla(h["ort_r_2026"]), yuvarla(h["ort_r_egitim"]), yuvarla(h["t_taban"], 1), int(bool(h.get("gecti")))]
                  for kod, h in sorted(v["yontemler"].items())}}
    (KOK.parent / "yarisma_ozet.json").write_text(json.dumps(ozet_, ensure_ascii=False, separators=(",", ":")))
    # coin bazında sonuçlar (simülatörün coin sıralaması): alanlar n, kazanç sayısı, ort R, toplam $ (100 $/işlem), eğitim n, eğitim ort R
    coin_ = {"alanlar": ["n", "kazanc", "ort_r", "dolar", "egitim_n", "egitim_r"],
             "c": {f"{tf}|{k}": v["coin"] for tf, c in rapor.get("coinler", {}).items() for k, v in c.items()}}
    (KOK.parent / "simulator_coin.json").write_text(json.dumps(coin_, ensure_ascii=False, separators=(",", ":")))
    return rapor


def yeniden_ozetle(klasor: str, tf: str) -> None:
    """Kaydedilmiş işlemlerden (islemler_<tf>.pkl) özeti yeniden hesaplar; kabul/eşik eski rapordan alınır."""
    yol = KOK / "raporlar" / f"yarisma_{tf}.json"
    eski = json.loads(yol.read_text()) if yol.exists() else json.loads((KOK / "raporlar" / "yarisma.json").read_text())
    tablo = pd.read_pickle(Path(klasor) / f"islemler_{tf}.pkl")
    yol.write_text(json.dumps({**eski, "hucreler": ozet(tablo, 0), "kabul_y1": {tf: eski["kabul_y1"][tf]},
                               "esik": {tf: eski["esik"][tf]}}, ensure_ascii=False, indent=1, default=float))


if __name__ == "__main__":
    if sys.argv[1] == "ozetle":            # python -m vadeli.yarisma ozetle <klasör> <tf>
        yeniden_ozetle(sys.argv[2], sys.argv[3])
        r = birlestir()
    else:
        r = calistir(sys.argv[1], tuple(sys.argv[2:]) or ("1d", "4h"))
    for hucre, v in r["hucreler"].items():
        print("\n==", hucre, "kazanan:", v["kazanan"])
        for kod, h in sorted(v["yontemler"].items()):
            f = lambda x: "-" if x is None or (isinstance(x, float) and math.isnan(x)) else f"{x:+.3f}"
            print(f"  {kod} {h['ad'][:28]:28} n={h['n_test']:6} isabet={f(h['isabet_test'])} R={f(h['ort_r_test'])} "
                  f"25={f(h['ort_r_2025'])} 26={f(h['ort_r_2026'])} eğitimR={f(h['ort_r_egitim'])} t={f(h['t_taban'])} "
                  f"{'GEÇTİ' if h.get('gecti') else ''} {h.get('kosullar', '')}")
