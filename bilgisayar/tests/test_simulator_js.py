"""Telefon simülatörü (simulator.js) yarışma motoruyla (vadeli/yarisma.py) aynı hesabı yapar: Hurst, entropi, işlem yürütme,
üst üste binmeme, 100 $ kazanç ve yöntem sinyalleri (teyitli formasyon, hacim patlaması, kırılım)."""
from __future__ import annotations

import json
import shutil
import subprocess
from pathlib import Path

import numpy as np
import pandas as pd
import pytest

from vadeli import formasyon as F
from vadeli import yarisma as Y
from vadeli.meta import hurst, perm_entropi
from vadeli.strateji import ema
from vadeli.veri import rastgele_yuruyus, yeniden_ornekle

MOBIL = Path(__file__).resolve().parents[2]
pytestmark = pytest.mark.skipif(shutil.which("node") is None, reason="node yok")


def _veri(tohum=5, n_gun=700):
    df = yeniden_ornekle(rastgele_yuruyus(n=24 * n_gun, tohum=tohum, saatlik_vol=0.012), "1d")
    df["quote_volume"] = np.random.default_rng(tohum).lognormal(15, 0.6, len(df))   # ~3M $/gün, arada patlamalar
    return df


def _js(tmp_path: Path, girdi: dict) -> dict:
    for ad in ("sayi.js", "ikon.js", "simulator.js", "formasyon.js", "strateji.js"):
        (tmp_path / ad).write_text((MOBIL / ad).read_text())
    (tmp_path / "tarama.js").write_text("export const el = () => null, acilir = () => null, spotAl = async () => [];\n")
    (tmp_path / "veri_dosya.js").write_text("export const veriAl = async () => null;\n")
    (tmp_path / "girdi.json").write_text(json.dumps(girdi))
    (tmp_path / "c.mjs").write_text("""
import * as S from './simulator.js';
import fs from 'fs';
const g = JSON.parse(fs.readFileSync(new URL('./girdi.json', import.meta.url)));
const out = { H: S.hurst(g.m.c), PE: S.permEntropi(g.m.c), islem: {}, sinyal: {} };
for (const yon of [1, -1]) for (const k of [1, 2, 3, 4]) out.islem[`${yon}_${k}`] = S.islemler(g.m, g.sinyal, yon, k).map((x) => [x.i, x.durum, x.dolar, x.R]);
for (const kod of ['Y0', 'Y2', 'Y4', 'Y6', 'Y7']) for (const yon of [1, -1])
  out.sinyal[`${kod}_${yon}`] = S.yontemSinyali(kod, g.m, '1d', yon, { ust: g.ust, btc: g.btc, ozet: { esik: { '1d': g.esik } } });
console.log(JSON.stringify(out));
""")
    r = subprocess.run(["node", str(tmp_path / "c.mjs")], capture_output=True, text=True)
    assert r.returncode == 0, r.stderr
    return json.loads(r.stdout)


def _m(df):
    return {"t": (df.index.as_unit("ms").asi8).tolist(), "o": df["open"].tolist(), "h": df["high"].tolist(),
            "l": df["low"].tolist(), "c": df["close"].tolist(), "v": df["quote_volume"].tolist()}


def test_simulator_yarisma_ile_ayni(tmp_path, monkeypatch):
    df = _veri()
    btc = _veri(tohum=9)
    btc.index = df.index[: len(btc)]
    ust = yeniden_ornekle(df.assign(volume=0.0), "1w")
    rng = np.random.default_rng(1)
    sinyal = rng.random(len(df)) < 0.15
    esik = {"H": 0.5, "PE": 0.965}
    js = _js(tmp_path, {"m": _m(df), "sinyal": sinyal.tolist(), "ust": _m(ust), "btc": _m(btc), "esik": esik})
    # Hurst ve permütasyon entropisi
    H, PE = hurst(df["close"]).to_numpy(), perm_entropi(df["close"]).to_numpy()
    jH, jPE = np.array(js["H"], float), np.array(js["PE"], float)
    assert np.allclose(np.nan_to_num(H, nan=-9), np.nan_to_num(jH, nan=-9), atol=1e-9)
    assert np.allclose(np.nan_to_num(PE, nan=-9), np.nan_to_num(jPE, nan=-9), atol=1e-9)
    # işlemler: aynı girişler, aynı sonuç, aynı R ve 100 $ kazanç
    a = (F.STOP_ATR * __import__("vadeli.strateji", fromlist=["atr"]).atr(df, 14) / df["open"].shift(-1)).to_numpy()
    for yon in (1, -1):
        for k in (1.0, 2.0, 3.0, 4.0):
            monkeypatch.setattr(Y, "KAPAT", True)          # §15: süre dolan işlem 50. mum kapanışından (simülatörle aynı)
            d, r, s = Y.yuru(df, yon, k)
            sec = Y.ust_uste_binmeden(sinyal & np.isfinite(a), s)
            py = [[int(i), int(d[i])] for i in sec]
            jj = js["islem"][f"{yon}_{int(k)}"]
            assert [[x[0], x[1]] for x in jj] == py
            for (i, durum, dolar, R) in jj:
                if R is not None:
                    assert abs(R - r[i]) < 1e-9 and abs(dolar - 100 * r[i] * a[i]) < 1e-7
    # yöntem sinyalleri (evren: ≥ 200 mum + son 30 gün ort. hacim ≥ 1M $)
    uni = Y.evren(df, "1d")
    c, o = df["close"].to_numpy(), df["open"].to_numpy()
    qv = df["quote_volume"].to_numpy()
    hacim_ort = pd.Series(qv).rolling(20).mean().shift(1).to_numpy()
    with np.errstate(invalid="ignore"):
        hacim = qv >= 3 * hacim_ort
    tr = F.trend(df)
    tu = F.hizala(df.index, "1d", ust, "1w", F.trend(ust))
    S = F.sinyaller(df)
    mg = Y.MUM_GRAFIK
    e200 = ema(df["close"], 200).to_numpy()
    du = df["high"].rolling(20).max().shift(1).to_numpy()
    da = df["low"].rolling(20).min().shift(1).to_numpy()
    c1, du1, da1 = np.r_[np.nan, c[:-1]], np.r_[np.nan, du[:-1]], np.r_[np.nan, da[:-1]]
    bt = np.sign(btc["close"] - ema(btc["close"], 200)).reindex(df.index).to_numpy()
    mom = np.r_[np.full(20, np.nan), c[20:] / c[:-20] - 1]
    kaos = (H >= esik["H"]) & (PE < esik["PE"])
    with np.errstate(invalid="ignore"):
        bek = {
            "Y0_1": np.ones(len(df), bool), "Y0_-1": np.ones(len(df), bool),
            "Y2_1": np.logical_or.reduce([S[x][0] for x in mg]) & (tr == 1) & (tu == 1),
            "Y2_-1": np.logical_or.reduce([S[x][1] for x in mg]) & (tr == -1) & (tu == -1),
            "Y4_1": kaos & (mom > 0), "Y4_-1": kaos & (mom < 0),
            "Y6_1": hacim & (c > o), "Y6_-1": hacim & (c < o),
            "Y7_1": (c > du) & ~(c1 > du1) & (c > e200) & (bt == 1), "Y7_-1": (c < da) & ~(c1 < da1) & (c < e200) & (bt == -1),
        }
    for key, b in bek.items():
        b = np.nan_to_num(b, nan=0).astype(bool) & uni
        j = np.array(js["sinyal"][key], bool)
        assert (b == j).all(), (key, int((b != j).sum()), int(b.sum()))
        assert b.sum() > 0 or key.startswith("Y7"), key
