"""§15 dipten alım: yürüyüş kuralı yarisma.yuru ile aynı, işaretler ileriye bakmıyor, risk olayları doğru sayılıyor."""
from pathlib import Path

import numpy as np
import pandas as pd
import pytest

from vadeli import dip_alim as D
from vadeli import yarisma as Y
from vadeli.strateji import atr as atr_hesap

VERI = Path("/home/user/veri_yarisma")
pytestmark = pytest.mark.skipif(not (VERI / "SOLUSDT_1d.csv").exists(), reason="yarışma verisi yok")


def test_yuru_yarisma_ile_ayni(monkeypatch):
    monkeypatch.setattr(Y, "KAPAT", True)
    df = Y.oku(VERI, "SOLUSDT", "1d")
    a = atr_hesap(df, 14).to_numpy()
    for k in (1.0, 4.0):
        d1, r1, s1 = Y.yuru(df, 1, k)
        d2, r2, s2, _ = D.yuru_mesafe(df, 1.5 * a, k)
        assert (d1 == d2).all() and (s1 == s2).all()
        assert np.allclose(r1, r2, equal_nan=True)
        m = (d2 == -1) & np.isfinite(a) & (np.arange(len(a)) < len(a) - 60)
        assert m.any() and np.isfinite(r2[m]).all()   # süre dolanlar kapanıştan sayılıyor


def test_isaretler_ileriye_bakmiyor():
    df = Y.oku(VERI, "LUNAUSDT", "1d")
    if df.empty:
        df = Y.oku(VERI, "SOLUSDT", "1d")
    tam = D.isaretler(df)
    kesik = D.isaretler(df.iloc[:900])
    for ad in ("dipte", "DA", "DB"):
        assert (tam[ad][:900] == kesik[ad]).all()


def test_risk_olaylari():
    g = pd.date_range("2020-01-01", periods=900, freq="D", tz="UTC")
    c = np.r_[np.full(400, 100.0), np.full(100, 40.0), np.full(400, 90.0)]   # 400. gün dipte (zirvenin yarısının altı), sonra 2 kat
    df = pd.DataFrame({"open": c, "high": c, "low": c, "close": c}, index=g)
    dip = D.isaretler(df)["dipte"]
    ol = D.risk_olaylari(df, dip, np.ones(900, bool), g[-1])
    assert len(ol) == 1 and ol[0][0] == g[400] and ol[0][1] and not ol[0][2] and not ol[0][3]


def test_telefon_dip_durumu_ayni(tmp_path):
    """dip.js dipDurumu (son gün) = dip_alim.isaretler; birkaç coin ve kesim noktasında."""
    import json, shutil, subprocess
    kok = Path(__file__).resolve().parents[2]
    for ad in ("sayi.js", "ikon.js", "dip.js", "strateji.js"):
        shutil.copy(kok / ad, tmp_path / ad)
    (tmp_path / "tarama.js").write_text("export const el = () => null, acilir = () => null;\n")
    vakalar, beklenen = [], []
    for s in ("SOLUSDT", "LUNAUSDT", "FTTUSDT", "DOGEUSDT"):
        df = Y.oku(VERI, s, "1d")
        if len(df) < 500:
            continue
        isr = D.isaretler(df)
        for kes in (400, len(df) // 2, len(df) - 1):
            w = df.iloc[max(0, kes - 399): kes + 1]           # telefon 400 mum alır
            vakalar.append({"h": w.high.tolist(), "l": w.low.tolist(), "c": w.close.tolist()})
            beklenen.append([bool(isr["dipte"][kes]), bool(isr["DA"][kes]), bool(isr["DB"][kes])])
    (tmp_path / "v.json").write_text(json.dumps(vakalar))
    (tmp_path / "t.mjs").write_text('import fs from "fs"; import { dipDurumu } from "./dip.js";\n'
                                    'const v = JSON.parse(fs.readFileSync(process.argv[2]));\n'
                                    'console.log(JSON.stringify(v.map((m) => { const d = dipDurumu(m); return [d.dipte, d.A, d.B]; })));\n')
    js = json.loads(subprocess.check_output(["node", str(tmp_path / "t.mjs"), str(tmp_path / "v.json")]))
    assert js == beklenen and any(b[0] for b in beklenen)
