"""Piyasa nabzı toplayıcı: sahte kaynaklarla (ağsız)."""
import io
import json
import sys
import urllib.error
import zipfile
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
import vadeli_topla as V  # noqa: E402


def _zip(satirlar):
    b = io.BytesIO()
    with zipfile.ZipFile(b, "w") as z:
        z.writestr("x.csv", "create_time,symbol,sum_open_interest,sum_open_interest_value,count_toptrader_long_short_ratio,"
                   "sum_toptrader_long_short_ratio,count_long_short_ratio,sum_taker_long_short_vol_ratio\n" + "\n".join(satirlar))
    return b.getvalue()


def test_hepsi(tmp_path, monkeypatch):
    def sahte(url, veri=None, deneme=3, ham=False):
        if "alternative" in url:
            return {"data": [{"value": "20", "timestamp": str(86400 * 100)}, {"value": "30", "timestamp": str(86400 * 99)},
                             {"value": "60", "timestamp": str(86400 * 93)}]}
        if "hyperliquid" in url:
            assert veri == {"type": "metaAndAssetCtxs"}
            return [{"universe": [{"name": "BTC"}, {"name": "kPEPE"}, {"name": "OLD", "isDelisted": True}]},
                    [{"markPx": "100000", "openInterest": "20000", "funding": "0.0000125", "dayNtlVlm": "5e9"},
                     {"markPx": "0.01", "openInterest": "1e9", "funding": "-0.00002"}, {"markPx": "1", "openInterest": "1", "funding": "0"}]]
        if "ticker" in url:
            return [{"symbol": "BTCUSDT", "quoteVolume": "9e9"}, {"symbol": "USDCUSDT", "quoteVolume": "8e9"}, {"symbol": "ETHUSDT", "quoteVolume": "5e9"}]
        if "metrics" in url:
            if "ETHUSDT" in url:
                raise urllib.error.HTTPError(url, 404, "yok", {}, None)
            return _zip(["2026-12-26 00:05:00,BTCUSDT,1,1000,1,2.0,1.5,1.2", "2026-12-26 23:55:00,BTCUSDT,1,1100,1,1.9,1.4,0.8"])
        raise AssertionError(url)
    monkeypatch.setattr(V, "al", sahte)
    monkeypatch.setattr(V, "vadeli_liste", lambda gun: ["BTC", "1000PEPE"])
    import datetime as dt
    monkeypatch.setattr(V, "datetime", type("D", (dt.datetime,), {"now": staticmethod(lambda tz=None: dt.datetime(2026, 12, 27, 12, tzinfo=dt.timezone.utc))}))
    cikti = tmp_path / "v.json"
    assert V.main(["--cikti", str(cikti)]) == 0
    j = json.loads(cikti.read_text())
    assert j["korku"]["deger"] == 20 and j["korku"]["dun"] == 30 and j["korku"]["hafta"] == 60
    assert j["hyperliquid"]["BTC"] == {"fonlama8s": 0.0001, "oi_usd": 2_000_000_000, "hacim24": 5_000_000_000}
    assert "PEPE" in j["hyperliquid"] and "OLD" not in j["hyperliquid"]                 # kPEPE → PEPE, listeden çıkan atlanır
    a = j["binance_arsiv"]
    assert a["gun"] == "2026-12-26" and list(a["coin"]) == ["BTC"]                       # USDC durağan coin atlandı, ETH dosyası yok
    assert a["coin"]["BTC"] == {"oi_usd": 1100, "oi_degisim": 0.1, "ls_hesap": 1.4, "ls_buyuk": 1.9, "alici_satici": 1.0}
    assert all(v.startswith("tamam") for v in j["kaynak_durumu"].values())


def test_kaynak_duserse_digerleri_yazilir(tmp_path, monkeypatch):
    def sahte(url, veri=None, deneme=3, ham=False):
        if "alternative" in url:
            return {"data": [{"value": "50", "timestamp": "86400"}]}
        raise RuntimeError("bağlantı yok")
    monkeypatch.setattr(V, "al", sahte)
    cikti = tmp_path / "v.json"
    assert V.main(["--cikti", str(cikti)]) == 0
    j = json.loads(cikti.read_text())
    assert j["korku"]["deger"] == 50 and j["kaynak_durumu"]["hyperliquid"].startswith("HATA") and "hyperliquid" not in j


def test_vadeli_liste(monkeypatch):
    """Arşiv klasörleri sayfa sayfa okunur; dün dosyası olmayan (kapanmış) sözleşme elenir; USDT dışı atlanır."""
    sayfa1 = ("<IsTruncated>true</IsTruncated><NextMarker>data/futures/um/daily/metrics/M/</NextMarker>"
              + "".join(f"<Prefix>data/futures/um/daily/metrics/C{i}USDT/</Prefix>" for i in range(120))
              + "<Prefix>data/futures/um/daily/metrics/BTCUSDC/</Prefix>")
    sayfa2 = "<IsTruncated>false</IsTruncated><Prefix>data/futures/um/daily/metrics/LUNAUSDT/</Prefix>"
    monkeypatch.setattr(V, "al", lambda url, deneme=3, ham=False: (sayfa2 if "marker=" in url else sayfa1).encode())

    class Yanit:
        status = 200
        def __enter__(self): return self
        def __exit__(self, *a): return False

    def ac(r, timeout=20):
        if "LUNA" in r.full_url:
            raise urllib.error.HTTPError(r.full_url, 404, "yok", {}, None)
        assert r.get_method() == "HEAD" and "2026-12-26" in r.full_url
        return Yanit()
    monkeypatch.setattr(V.urllib.request, "urlopen", ac)
    l = V.vadeli_liste("2026-12-26")
    assert len(l) == 120 and "C0" in l and "LUNA" not in l and not any(x.startswith("BTCUSDC") for x in l)
