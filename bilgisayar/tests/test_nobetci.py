"""Nöbetçi: kurallar telefondakiyle aynı, ilk çalıştırma sessiz, tekrar önleme, sessiz saat, gruplama."""
import json
import shutil
import subprocess
from datetime import datetime, timezone
from pathlib import Path

import numpy as np
import pandas as pd
import pytest

from vadeli import nobetci as N
from vadeli.strateji import atr as atr_hesap

KOK = Path(__file__).resolve().parents[2]
VERI = Path("/home/user/veri_yarisma")


def _df(n=400, tohum=1, patlama_son=False):
    rng = np.random.default_rng(tohum)
    c = 100 * np.exp(np.cumsum(rng.normal(0, 0.03, n)))
    o = np.r_[c[0], c[:-1]]
    h, l = np.maximum(o, c) * 1.01, np.minimum(o, c) * 0.99
    v = rng.uniform(1e7, 2e7, n)
    g = pd.date_range("2025-01-01", periods=n, freq="D", tz="UTC")
    return pd.DataFrame({"open": o, "high": h, "low": l, "close": c, "quote_volume": v, "volume": 0.0}, index=g)


def test_dagitim_js_ile_ayni(tmp_path):
    """dagitim_mi = piyasa_veri.js dagitimMi (gerçek coinlerde her gün)."""
    for ad in ("piyasa_veri.js", "strateji.js", "sayi.js"):
        shutil.copy(KOK / ad, tmp_path / ad)
    kaynak = (tmp_path / "piyasa_veri.js").read_text().replace("function dagitimMi(", "export function dagitimMi(")
    (tmp_path / "piyasa_veri.js").write_text(kaynak)
    vakalar = []
    dosyalar = [VERI / f"{s}_1d.csv" for s in ("SOLUSDT", "PEPEUSDT", "WIFUSDT", "DOGEUSDT")]
    if not all(p.exists() for p in dosyalar):
        pytest.skip("yarışma verisi yok")
    py = []
    for p in dosyalar:
        d = pd.read_csv(p).tail(700)
        h, l, c, v = (d[k].to_numpy(float) for k in ("high", "low", "close", "quote_volume"))
        a = atr_hesap(d.rename(columns={}), 14).to_numpy()
        vakalar.append({"h": h.tolist(), "l": l.tolist(), "c": c.tolist(), "v": v.tolist()})
        py.append([N.dagitim_mi(i, h, l, c, v, a) for i in range(len(c))])
    (tmp_path / "v.json").write_text(json.dumps(vakalar))
    (tmp_path / "t.mjs").write_text('import fs from "fs"; import { dagitimMi } from "./piyasa_veri.js"; import { atr } from "./strateji.js";\n'
        'const V = JSON.parse(fs.readFileSync(process.argv[2]));\n'
        'console.log(JSON.stringify(V.map((m) => { const a = atr(m.h, m.l, m.c, 14); return m.c.map((_, i) => dagitimMi(i, m.h, m.l, m.c, m.v, a)); })));\n')
    js = json.loads(subprocess.check_output(["node", str(tmp_path / "t.mjs"), str(tmp_path / "v.json")]))
    assert js == py
    assert sum(map(sum, py)) > 0                                  # en az bir dağıtım günü var (boş karşılaştırma değil)


def test_uc_gun_ve_patlama():
    assert N.uc_gun(np.array([1, 2, 3, 4.0])) and not N.uc_gun(np.array([1, 3, 2, 4.0]))
    assert N.patlama_kat(np.full(20, 10.0), 35) == 3.5 and N.patlama_kat(np.full(5, 10.0), 35) is None


def test_sessiz_saat():
    assert N.sessiz_mi(datetime(2026, 1, 1, 22, 0, tzinfo=timezone.utc))      # TR 01:00
    assert not N.sessiz_mi(datetime(2026, 1, 1, 6, 0, tzinfo=timezone.utc))   # TR 09:00


def _kaynak(hacim24=1.5e7, korku=50, haber=()):
    df = _df()
    return {"evren": lambda: [{"sembol": "ABCUSDT", "baz": "ABC", "fiyat": float(df.close.iloc[-1]), "hacim24": hacim24}],
            "mumlar": lambda s, a, n: df, "vadeli": lambda: {"korku": {"deger": korku}},
            "haberler": lambda: {"haberler": list(haber), "takvim": []}, "istatistik": {"s": {}}}


def test_ilk_sessiz_sonra_uyari_ve_tekrar_onleme(tmp_path, monkeypatch):
    giden = []
    monkeypatch.setattr(N, "gonder", lambda onek, kat, b, m, t, sessiz, etiket="": giden.append((kat, b, sessiz)) or True)
    d, s = tmp_path / "durum.json", tmp_path / "son.json"
    t0 = datetime(2026, 1, 1, 9, 0, tzinfo=timezone.utc)
    N.calistir(d, s, "test", t0, _kaynak())                                     # ilk: yalnız kayıt
    assert giden == [] and json.loads(s.read_text())["uyarilar"] == []
    h = {"id": "x1", "onem_seviye": "cok", "baslik_tr": "Önemli", "kaynak": ["Binance"]}
    u = N.calistir(d, s, "test", t0.replace(minute=15), _kaynak(hacim24=1e9, korku=10, haber=[h]))
    turler = sorted(x["tur"] for x in u)
    assert turler == ["haber", "korku", "patlama"], turler
    assert {g[0] for g in giden} == {"hacim", "piyasa", "haber"} and not any(g[2] for g in giden)
    giden.clear()
    u = N.calistir(d, s, "test", t0.replace(minute=30), _kaynak(hacim24=1e9, korku=10, haber=[h]))
    assert u == [] and giden == []                                             # aynı uyarılar tekrar gelmez
    son = json.loads(s.read_text())["uyarilar"]
    assert len(son) == 3 and son[0]["kategori"] in N.KATEGORI


def test_gruplama(monkeypatch):
    giden = []
    monkeypatch.setattr(N, "gonder", lambda onek, kat, b, m, t, sessiz, etiket="": giden.append((kat, b, m)) or True)
    u = [{"kategori": "hacim", "baslik": f"b{i}", "metin": "m", "tiklama": None} for i in range(7)]
    N._gonder_grupla("x", u, True)
    assert len(giden) == 4 and "4 uyarı daha" in giden[-1][1] and "b6" in giden[-1][2]


def test_kod_uret_js(tmp_path):
    """Telefondaki kod üretici: biçim doğru, her seferinde farklı, sabit girdiyle tekrarlanabilir."""
    for ad in ("nobetci.js", "ikon.js", "sayi.js", "tarama.js", "dip.js", "strateji.js", "veri_dosya.js"):
        shutil.copy(KOK / ad, tmp_path / ad)
    (tmp_path / "package.json").write_text('{"type":"module"}')
    (tmp_path / "t.mjs").write_text('import { kodUret, kodGecerli, KONULAR } from "./nobetci.js";\n'
        'const a = Array.from({length: 200}, () => kodUret());\n'
        'console.log(JSON.stringify({gecerli: a.every(kodGecerli), farkli: new Set(a).size, sabit: kodUret((n) => new Uint8Array(n)),'
        ' kotu: kodGecerli("bva-abc"), konu: KONULAR.map((k) => k[0])}));\n')
    r = json.loads(subprocess.check_output(["node", str(tmp_path / "t.mjs")], cwd=tmp_path))
    assert r["gecerli"] and r["farkli"] == 200 and r["sabit"] == "bva-" + "a" * 16 and not r["kotu"]
    assert r["konu"] == list(N.KATEGORI)                         # telefondaki konular = nöbetçinin kategorileri
