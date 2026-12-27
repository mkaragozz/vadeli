"""Haber toplayıcının saf fonksiyonları ve sahte kaynaklarla uçtan uca çalıştırma (ağsız, çevirisiz)."""
import json
import sys
from datetime import datetime, timedelta, timezone
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
import topla as T  # noqa: E402


def test_fed_yonu():
    k = {
        "Fed cuts rates by 50 bps, Powell says inflation is cooling": "indirim",
        "Federal Reserve raises interest rates by 25 basis points": "artis",
        "Federal Reserve Raises Rates For First Time Since 2023": "artis",
        "Fed holds rates steady as inflation stays sticky": "sabit",
        "Fed Holds Rates Steady, Signals Two Cuts in 2027": "sabit",
        "FOMC leaves rates unchanged": "sabit",
        "FED faiz indirimine gitti": "indirim",
        "Fed faizi sabit tuttu": "sabit",
        "Bitcoin ETFs See $1.2 Billion Outflows As Fed Rate Cut Hopes Fade": "beklenti",   # "cut" geçiyor ama karar değil
        "Markets price in three rate cuts after weak jobs report": "beklenti",
        "Powell says rate hike is not off the table": "beklenti",
        "Powell to speak on Thursday": "genel",
        "Bitcoin hits new all-time high": None,
    }
    for metin, beklenen in k.items():
        assert T.fed_yonu(metin) == beklenen, metin


def test_coinler():
    assert T.coinler("Bitcoin falls below $90,000 as ETH holds") == ["BTC", "ETH"]
    assert T.coinler("Binance Will List Pudgy Penguins (PENGU)") == ["PENGU"]
    assert T.coinler("SEC approves spot Solana ETF") == ["SOL"]
    assert T.coinler("Bitcoin Cash rallies 10%") == ["BCH"]
    assert T.coinler("Stellar and Cosmos partner") == ["ATOM", "XLM"]
    assert T.coinler("The SEC and the FED met") == []


def test_puan_ve_bosluk():
    assert T.puan("Hackers drain $40 million from DeFi protocol", 1) >= T.ESIK
    assert T.puan("Bitcoin price prediction: will BTC hit $200K?", 2) < 0
    assert T.puan("Some token partners with a startup", 1) < T.ESIK


def test_binance_sablon():
    assert T.binance_sablon("Binance Will List Pudgy Penguins (PENGU) with Seed Tag Applied") == "Binance Pudgy Penguins (PENGU) listeleyecek (Seed etiketi)"
    assert T.binance_sablon("Binance Will Delist ALPACA, PDA, VIDT on 2026-01-05") == "Binance ALPACA, PDA, VIDT listeden çıkaracak (2026-01-05)"
    assert T.binance_sablon("Binance Futures Will Launch USDⓈ-Margined XYZUSDT Perpetual Contract").startswith("Binance Vadeli")
    assert T.binance_sablon("Introducing something new") is None


def test_cumle_duzeni():
    assert T.cumle_duzeni("Bitcoin Falls Below $90,000 As Fed Signals Fewer Rate Cuts") == "Bitcoin falls below $90,000 as Fed signals fewer rate cuts"
    assert T.cumle_duzeni("SEC approves spot Solana ETF") == "SEC approves spot Solana ETF"   # zaten cümle düzeninde


def test_birlestir():
    t = datetime.now(timezone.utc).isoformat()
    a = {"baslik_en": "SEC approves spot Solana ETF applications", "baslik_tr": None, "kaynak": ["CoinDesk"], "onem": 5, "coinler": ["SOL"], "tarih": t}
    b = {"baslik_en": "SEC approves spot Solana ETF applications from three issuers", "baslik_tr": None, "kaynak": ["The Block"], "onem": 4, "coinler": ["SOL"], "tarih": t}
    c = {"baslik_en": "Ethereum upgrade date set", "baslik_tr": None, "kaynak": ["Decrypt"], "onem": 4, "coinler": ["ETH"], "tarih": t}
    out = T.birlestir([a, b, c])
    assert len(out) == 2 and out[0]["kaynak"] == ["CoinDesk", "The Block"] and out[0]["onem"] == 6


def test_takvim_adi():
    assert T.takvim_adi("Federal Funds Rate") == "FED faiz kararı"
    assert T.takvim_adi("Core CPI m/m") == "Çekirdek enflasyon (aylık, TÜFE)"
    assert T.takvim_adi("CPI m/m") == "Enflasyon (aylık, TÜFE)"
    assert T.takvim_adi("Bilinmeyen") == "Bilinmeyen"


def _rss(ogeler):
    gov = "".join(f"<item><title>{b}</title><link>https://ornek.com/{i}</link><pubDate>{d}</pubDate><description>x</description></item>"
                  for i, (b, d) in enumerate(ogeler))
    return f"<?xml version='1.0'?><rss><channel>{gov}</channel></rss>".encode()


def test_uctan_uca(tmp_path, monkeypatch):
    simdi = datetime.now(timezone.utc)
    taze = simdi.strftime("%a, %d %b %Y %H:%M:%S +0000")
    eski = (simdi - timedelta(days=5)).strftime("%a, %d %b %Y %H:%M:%S +0000")
    def sahte(url, deneme=3, json_mi=False):
        if "binance" in url:
            return {"data": {"catalogs": [{"catalogName": "New Cryptocurrency Listing", "articles": [
                {"title": "Binance Will List Pudgy Penguins (PENGU) with Seed Tag Applied", "code": "abc", "releaseDate": simdi.timestamp() * 1000}]}]}}
        if "faireconomy" in url:
            return [{"title": "Federal Funds Rate", "country": "USD", "date": simdi.isoformat(), "impact": "High", "forecast": "4.25%", "previous": "4.50%"},
                    {"title": "German ZEW", "country": "EUR", "date": simdi.isoformat(), "impact": "High"}]
        if "koinfinans" in url:
            raise OSError("bağlantı yok")
        if "tr.cointelegraph" in url:
            return _rss([("FED faiz indirimine gitti, Bitcoin yükseldi", taze)])
        return _rss([("Fed Cuts Rates By 50 Bps, Powell Says Inflation Is Cooling", taze),
                     ("Bitcoin price prediction: will BTC hit $200K?", taze), ("Old news about hack", eski)])
    monkeypatch.setattr(T, "al", sahte)
    cikti = tmp_path / "h.json"
    assert T.main(["--cikti", str(cikti), "--ceviri-yok"]) == 0
    j = json.loads(cikti.read_text())
    basliklar = [h["baslik_en"] or h["baslik_tr"] for h in j["haberler"]]
    assert "Bitcoin price prediction: will BTC hit $200K?" not in basliklar       # boş haber elendi
    assert "Old news about hack" not in basliklar                                 # 3 günden eski elendi
    fed = [h for h in j["haberler"] if h["baslik_en"] and "Fed Cuts" in h["baslik_en"]]
    assert len(fed) == 1 and fed[0]["fed"] == "indirim" and len(fed[0]["kaynak"]) > 3   # 7 İngilizce kaynakta aynı haber birleşti
    assert any(h["kaynak"] == ["Binance"] and h["baslik_tr"].startswith("Binance Pudgy") for h in j["haberler"])
    assert j["takvim"] == [{"tarih": j["takvim"][0]["tarih"], "olay_tr": "FED faiz kararı", "olay_en": "Federal Funds Rate", "tahmin": "4.25%",
                            "onceki": "4.50%", "gercek": None, "fed": True}]
    assert j["kaynak_durumu"]["Koin Finans"].startswith("HATA")
