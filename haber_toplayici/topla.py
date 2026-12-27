"""📰 Haber toplayıcı (GitHub Actions'ta 30 dakikada bir çalışır; ücretsiz).

Kaynaklar: Binance duyuruları, büyük İngilizce kripto siteleri, Türkçe kripto siteleri, FED basın açıklamaları,
ekonomi takvimi (ABD, yüksek etkili). Yalnız ÖNEMLİ haberler kalır, aynı haber farklı sitelerde çıkarsa birleşir,
İngilizce başlıklar açık kaynak çeviri modeliyle (Helsinki-NLP opus-mt-tc-big-en-tr, CC-BY 4.0) Türkçeye çevrilir.
Çıktı: haberler.json (telefon uygulaması 'veri' dalından okur). Çeviriler önbelleklenir: aynı başlık iki kez çevrilmez.

Kullanım: python topla.py --cikti cikti/haberler.json [--onceki URL_veya_dosya] [--ceviri-yok]
"""
from __future__ import annotations

import argparse
import hashlib
import html
import json
import re
import sys
import time
import urllib.request
from datetime import datetime, timedelta, timezone
from email.utils import parsedate_to_datetime
from pathlib import Path
from xml.etree import ElementTree as ET

UA = "Mozilla/5.0 (compatible; BorsaVeriAnalisti-haber/1.0; +https://github.com/mkaragozz/vadeli)"
SURE_SAAT = 72                    # son 3 günün haberleri
EN_FAZLA = 80                     # listede en fazla bu kadar haber
ESIK = 3                          # önem puanı bu ve üstü olanlar kalır

# ------------------------------------------------------------------ kaynaklar
RSS = [
    # (ad, adres, dil, tür, ağırlık)
    ("Cointelegraph", "https://cointelegraph.com/rss", "en", "kripto", 2),
    ("CoinDesk", "https://www.coindesk.com/arc/outboundfeeds/rss/", "en", "kripto", 2),
    ("Decrypt", "https://decrypt.co/feed", "en", "kripto", 1),
    ("The Block", "https://www.theblock.co/rss.xml", "en", "kripto", 2),
    ("Bitcoin Magazine", "https://bitcoinmagazine.com/.rss/full/", "en", "kripto", 1),
    ("CryptoSlate", "https://cryptoslate.com/feed/", "en", "kripto", 1),
    ("Cointelegraph Türkçe", "https://tr.cointelegraph.com/rss", "tr", "kripto", 2),
    ("Koin Finans", "https://koinfinans.com/feed/", "tr", "kripto", 1),
    ("BTCHaber", "https://www.btchaber.com/feed/", "tr", "kripto", 1),
    ("Bitcoin Sistemi", "https://www.bitcoinsistemi.com/feed/", "tr", "kripto", 1),
    ("FED", "https://www.federalreserve.gov/feeds/press_monetary.xml", "en", "fed", 4),
]
BINANCE = ["https://www.binance.com/bapi/apex/v1/public/apex/cms/article/list/query?type=1&pageNo=1&pageSize=20",
           "https://www.binance.com/bapi/composite/v1/public/cms/article/list/query?type=1&pageNo=1&pageSize=20"]
TAKVIM = ["https://nfs.faireconomy.media/ff_calendar_thisweek.json", "https://nfs.faireconomy.media/ff_calendar_nextweek.json"]

# ------------------------------------------------------------------ önem kuralları
ONEMLI = [  # (desen, puan) — İngilizce ve Türkçe
    (r"\b(fed|fomc|powell|federal reserve|interest rate|rate cut|rate hike|faiz|merkez bankası)\b", 3),
    (r"\b(cpi|inflation|enflasyon|jobs report|nonfarm|tarım dışı|recession|resesyon)\b", 2),
    (r"\b(sec|etf|regulat\w*|düzenleme|lawsuit|dava|ban|yasak|approv\w*|onay\w*)\b", 2),
    (r"\b(hack\w*|exploit|stolen|çalındı|saldırı|bankrupt\w*|iflas|collapse|çöktü|liquidat\w*|likidasyon)\b", 3),
    (r"\b(list\w*|delist\w*|listele\w*|listeden)\b", 2),
    (r"\b(bitcoin|btc|ethereum|eth)\b", 1),
    (r"\b(all-time high|ath|rekor|record)\b", 2),
    (r"\b(blackrock|microstrategy|strategy inc|trump|white house|beyaz saray|treasury|hazine)\b", 1),
    (r"\b(\d{2,3}(\.\d)?\s?%|%\s?\d{2,3})", 1),
    (r"\$\d+(\.\d+)?\s?(billion|milyar|million|milyon)\b", 1),
]
BOSLUK = [r"\b(price prediction|fiyat tahmini|how to|nasıl yapılır|sponsored|sponsorlu|quiz|podcast|webinar|giveaway|çekiliş)\b",
          # geçmişe bakış / yorum yazıları: önemli haber değil
          r"\b(year in review|the year in|biggest stories|year in \w+ \d{4}|what happened in crypto today|kriptoda yaşananlar|"
          r"kripto paralarda yaşananlar|opinion|op-ed|can it stay|plan b|explained|explainer|nedir\?|weekly recap|haftalık özet)\b"]

# FED: gerçek KARAR (Fed öznesi + fiil + faiz) ile BEKLENTİ ("faiz indirimi umutları", "piyasalar 3 indirim fiyatlıyor") ayrılır.
_OZNE = r"(fed|fomc|federal reserve|central bank|powell)"
FED_KARAR = {
    "indirim": [rf"\b{_OZNE}\b[^.]{{0,40}}\b(cuts?|lowers?|lowered|slash(es|ed)?|reduc(es|ed))\b[^.]{{0,25}}\b(rates?|interest)",
                r"\bfaiz\w*\s+(indirdi|indiriyor|indirimine gitti|düşürdü)", r"\bfaiz indirimi (yaptı|kararı aldı)"],
    "artis": [rf"\b{_OZNE}\b[^.]{{0,40}}\b(rais(es|ed)|hik(es|ed)|increas(es|ed)|lift(s|ed))\b[^.]{{0,25}}\b(rates?|interest)",
              r"\bfaiz\w*\s+(artırdı|yükseltti|artırımına gitti)"],
    "sabit": [rf"\b{_OZNE}\b[^.]{{0,40}}\b(holds?|held|keeps?|kept|leaves?|left|pauses?|paused)\b[^.]{{0,25}}\b(rates?|interest)",
              rf"\b{_OZNE}\b[^.]{{0,40}}\brates? (unchanged|steady)", r"\bfaiz\w*\s+(sabit tuttu|değiştirmedi|sabit bıraktı)"],
}
FED_BEKLENTI = r"\b(rate[- ]cuts?|rate[- ]hikes?|(interest )?rate (cut|hike)s?|faiz (indirimi|artırımı|artışı)|faiz beklenti\w*|cuts? in \d{4})\b"
FED_KONU = r"\b(fed|fomc|powell|federal reserve|federal funds|faiz|merkez bankası)\b"

# Coin eşleme: yalnız bu listedeki adlar/kısaltmalar (yanlış eşleşmeyi önlemek için)
COIN = {
    "BTC": ["bitcoin"], "ETH": ["ethereum", "ether"], "SOL": ["solana"], "XRP": ["xrp", "ripple"], "BNB": ["bnb"],
    "DOGE": ["dogecoin"], "ADA": ["cardano"], "AVAX": ["avalanche"], "LINK": ["chainlink"], "DOT": ["polkadot"],
    "TRX": ["tron"], "TON": ["toncoin"], "SHIB": ["shiba inu"], "LTC": ["litecoin"], "BCH": ["bitcoin cash"],
    "SUI": ["sui"], "APT": ["aptos"], "ARB": ["arbitrum"], "OP": ["optimism"], "NEAR": ["near protocol"],
    "PEPE": ["pepe"], "UNI": ["uniswap"], "AAVE": ["aave"], "HBAR": ["hedera"], "XLM": ["stellar"],
    "ATOM": ["cosmos"], "FIL": ["filecoin"], "ICP": ["internet computer"], "INJ": ["injective"], "SEI": ["sei"],
    "TIA": ["celestia"], "RENDER": ["render"], "FET": ["fetch.ai"], "WLD": ["worldcoin"], "ENA": ["ethena"],
    "ONDO": ["ondo"], "JUP": ["jupiter"], "PENGU": ["pudgy penguins"], "TRUMP": ["official trump"], "HYPE": ["hyperliquid"],
    "USDT": ["tether"], "USDC": ["circle"], "XMR": ["monero"], "ETC": ["ethereum classic"], "KAS": ["kaspa"],
}

# ------------------------------------------------------------------ ekonomi takvimi (Türkçe adlar)
TAKVIM_AD = [
    (r"FOMC Statement|Federal Funds Rate", "FED faiz kararı"), (r"FOMC Press Conference", "FED Başkanı basın toplantısı"),
    (r"FOMC Meeting Minutes", "FED toplantı tutanakları"), (r"Fed Chair Powell Speaks", "FED Başkanı Powell konuşuyor"),
    (r"Core CPI m/m", "Çekirdek enflasyon (aylık, TÜFE)"), (r"^CPI m/m", "Enflasyon (aylık, TÜFE)"), (r"^CPI y/y", "Enflasyon (yıllık, TÜFE)"),
    (r"Core PCE Price Index", "Çekirdek PCE enflasyonu (FED'in izlediği)"), (r"Core PPI m/m", "Çekirdek üretici enflasyonu (ÜFE)"),
    (r"^PPI m/m", "Üretici enflasyonu (ÜFE)"), (r"Non-Farm Employment Change", "Tarım dışı istihdam"),
    (r"Unemployment Rate", "İşsizlik oranı"), (r"Unemployment Claims", "Haftalık işsizlik başvuruları"),
    (r"Advance GDP q/q|Prelim GDP q/q|Final GDP q/q", "Büyüme (GSYH, çeyreklik)"), (r"Retail Sales m/m", "Perakende satışlar"),
    (r"Core Retail Sales m/m", "Çekirdek perakende satışlar"), (r"ISM Manufacturing PMI", "ISM imalat PMI"),
    (r"ISM Services PMI", "ISM hizmet PMI"), (r"JOLTS Job Openings", "JOLTS açık iş ilanları"),
    (r"ADP Non-Farm Employment Change", "ADP özel sektör istihdamı"), (r"CB Consumer Confidence", "Tüketici güveni"),
    (r"Prelim UoM Consumer Sentiment", "Michigan tüketici güveni (öncü)"),
]


def takvim_adi(ad: str) -> str:
    for desen, tr in TAKVIM_AD:
        if re.search(desen, ad):
            return tr
    return ad


# ------------------------------------------------------------------ ağ
def al(url: str, deneme: int = 3, json_mi: bool = False):
    son = None
    for i in range(deneme):
        try:
            req = urllib.request.Request(url, headers={"User-Agent": UA, "Accept": "*/*"})
            with urllib.request.urlopen(req, timeout=25) as r:
                veri = r.read()
            return json.loads(veri) if json_mi else veri
        except Exception as e:  # noqa: BLE001 — kaynak düşerse diğerleri sürer
            son = e
            time.sleep(2 * (i + 1))
    raise RuntimeError(f"{url}: {son}")


def temizle(s: str) -> str:
    s = html.unescape(re.sub(r"<[^>]+>", " ", s or ""))
    return re.sub(r"\s+", " ", s).strip()


def tarih_coz(s: str | None) -> datetime | None:
    if not s:
        return None
    try:
        d = parsedate_to_datetime(s)
    except (TypeError, ValueError):
        try:
            d = datetime.fromisoformat(s.replace("Z", "+00:00"))
        except ValueError:
            return None
    return d if d.tzinfo else d.replace(tzinfo=timezone.utc)


def rss_coz_gevsek(veri: bytes) -> list[dict]:
    """Bozuk XML yayınlayan siteler için: <item> bloklarını düz metinden okur."""
    m = veri.decode("utf-8", "replace")
    out = []
    for blok in re.findall(r"<(?:item|entry)\b.*?</(?:item|entry)>", m, flags=re.S | re.I):
        def alan(ad):
            x = re.search(rf"<{ad}\b[^>]*>(.*?)</{ad}>", blok, flags=re.S | re.I)
            return re.sub(r"^<!\[CDATA\[|\]\]>$", "", x.group(1).strip()) if x else ""
        link = alan("link") or (re.search(r'<link[^>]+href="([^"]+)"', blok) or [None, ""])[1]
        out.append({"baslik": temizle(alan("title")), "link": temizle(link), "tarih": tarih_coz(alan("pubDate") or alan("published") or alan("updated")),
                    "ozet": temizle(alan("description") or alan("summary"))[:300]})
    return out


def rss_coz(veri: bytes) -> list[dict]:
    """RSS 2.0 ve Atom: başlık, bağlantı, tarih, özet."""
    try:
        kok = ET.fromstring(veri)
    except ET.ParseError:
        return rss_coz_gevsek(veri)
    out = []
    for it in kok.iter():
        etiket = it.tag.split("}")[-1]
        if etiket not in ("item", "entry"):
            continue
        alan = {c.tag.split("}")[-1]: c for c in it}
        link = alan.get("link")
        href = (link.get("href") if link is not None and link.get("href") else (link.text if link is not None else "")) or ""
        tarih = None
        for k in ("pubDate", "published", "updated", "date"):
            if k in alan and alan[k].text:
                tarih = tarih_coz(alan[k].text.strip())
                if tarih:
                    break
        ozet = alan.get("description") if "description" in alan else alan.get("summary")
        out.append({"baslik": temizle(alan["title"].text if "title" in alan else ""), "link": href.strip(), "tarih": tarih,
                    "ozet": temizle(ozet.text if ozet is not None else "")[:300]})
    return out


# ------------------------------------------------------------------ puan, etiket, birleştirme
def puan(metin: str, agirlik: int) -> int:
    k = metin.lower()
    if any(re.search(d, k) for d in BOSLUK):
        return -9
    return agirlik + sum(p for d, p in ONEMLI if re.search(d, k))


def fed_yonu(metin: str) -> str | None:
    """indirim / artis / sabit = açıklanmış karar; beklenti = olası indirim/artış konuşuluyor; genel = FED haberi; None = FED değil."""
    k = metin.lower()
    for yon in ("indirim", "artis", "sabit"):
        if any(re.search(d, k) for d in FED_KARAR[yon]):
            return yon
    if re.search(FED_BEKLENTI, k):
        return "beklenti"
    return "genel" if re.search(FED_KONU, k) else None


def coinler(metin: str) -> list[str]:
    k = " " + metin.lower() + " "
    bulunan = set()
    for s, adlar in COIN.items():
        if re.search(rf"(?<![A-Za-z0-9]){re.escape(s)}(?![A-Za-z0-9])", metin) and (len(s) > 2 or s in ("OP",) and "(OP)" in metin):
            bulunan.add(s)
        if any(re.search(rf"\b{re.escape(a)}\b", k) for a in adlar):
            bulunan.add(s)
    if "BCH" in bulunan or "ETC" in bulunan:   # "bitcoin cash" / "ethereum classic" ayrıca BTC/ETH saymaz
        if not re.search(r"\bbitcoin(?! cash)\b", k):
            bulunan.discard("BTC")
        if not re.search(r"\bethereum(?! classic)\b", k):
            bulunan.discard("ETH")
    return sorted(bulunan)


def kelimeler(s: str) -> set[str]:
    durak = {"the", "a", "an", "to", "of", "in", "on", "for", "and", "as", "at", "by", "with", "is", "are", "after", "from",
             "ve", "ile", "bir", "için", "da", "de", "bu", "mi", "mı"}
    return {w for w in re.findall(r"[a-zçğıöşü0-9$%.]+", s.lower()) if w not in durak and len(w) > 1}


def birlestir(liste: list[dict]) -> list[dict]:
    """Aynı olayın farklı sitelerdeki başlıkları (kelime benzerliği ≥ %50) tek kayıtta toplanır."""
    out: list[dict] = []
    for h in sorted(liste, key=lambda x: -x["onem"]):
        es = None
        for o in out:
            for a, b in ((h["baslik_en"], o["baslik_en"]), (h["baslik_tr"], o["baslik_tr"])):
                ka, kb = kelimeler(a or ""), kelimeler(b or "")
                if ka and kb and len(ka & kb) / len(ka | kb) >= 0.5:
                    es = o
                    break
            if es:
                break
        if es:
            for k in h["kaynak"]:
                if k not in es["kaynak"]:
                    es["kaynak"].append(k)
                    es["onem"] += 1                     # çok kaynakta çıkan haber daha önemli
            if not es.get("baslik_en") and h.get("baslik_en"):
                es["baslik_en"] = h["baslik_en"]
            es["coinler"] = sorted(set(es["coinler"]) | set(h["coinler"]))
        else:
            out.append(h)
    return out


# ------------------------------------------------------------------ çeviri
KORU = {"Binance", "Bitcoin", "Ethereum", "Solana", "Fed", "SEC", "ETF", "ETFs", "Powell", "Coinbase", "Arbitrum", "Ripple", "XRP",
        "Tether", "BlackRock", "Trump", "Federal", "Reserve", "CPI", "FOMC", "DeFi", "NFT", "Circle", "Kraken", "Strategy",
        "MicroStrategy", "Saylor", "Cardano", "Dogecoin", "Chainlink", "Avalanche", "Polkadot", "Uniswap", "Hyperliquid", "Wall", "Street"}
# Faiz başlıkları için ön sözlük (model "rate"i "oran", "cut"ı "kesinti" diye çeviriyor); sıra önemli
ON_SOZLUK = [(r"\brate[- ]cut hopes\b", "hopes for interest rate cuts"), (r"\brate[- ]hike fears\b", "fears of interest rate hikes"),
             (r"\b(one|two|three|four|fewer|more|\d+) (cuts|hikes)\b", r"\1 interest rate \2"),
             (r"\b(cuts?|raises?|hikes?|lowers?|holds?|keeps?|leaves?) rates\b", r"\1 interest rates"),
             (r"\brates (steady|unchanged)\b", r"interest rates \1"),
             (r"\brate cuts?\b", "interest rate cut"), (r"\brate hikes?\b", "interest rate hike"), (r"\bbps\b", "basis points"),
             (r"\bATH\b", "all-time high"), (r"\binterest interest\b", "interest")]
SON_DUZELT = [(r"%\s+(\d)", r"%\1"), (r"\s+%\s?(\d)", r" %\1"), (r"(\d)\s?%", r"%\1"),
              (r"\bFed oranları", "Fed faizleri"), (r"\bfaiz oranı indirim", "faiz indirim"), (r"\bfaiz oranı artır", "faiz artır"),
              (r"\bfaiz oranı kesinti\w*", "faiz indirimi"), (r"\$\s+'", "$'"), (r"\s+'(?=[a-zçğıöşü])", "'"), (r"(?<=[A-Za-zÇĞİÖŞÜçğıöşü])%(?=\d)", " %")]


def duzelt(c: str) -> str:
    for d, y in SON_DUZELT:
        c = re.sub(d, y, c)
    return c.strip()


def cumle_duzeni(s: str) -> str:
    """'Bitcoin Falls Below $90K As Fed...' → 'Bitcoin falls below $90K as Fed...' (model başlık düzeninde hata yapıyor)."""
    k = s.split()
    harf = [w for w in k if w[:1].isalpha()]
    if not harf or sum(w[:1].isupper() for w in harf) / len(harf) < 0.6:
        return s
    out = []
    for i, w in enumerate(k):
        t = re.sub(r"[^\w$]", "", w)
        if i == 0 or t in KORU or (t.isupper() and len(t) > 1) or re.search(r"\d", w) or "(" in w or t.upper() in COIN:
            out.append(w)
        else:
            out.append(w[:1].lower() + w[1:])
    return " ".join(out)


def binance_sablon(b: str) -> str | None:
    """Binance duyuruları kalıplıdır: model 'Binance' adını bozduğu için kalıpla çevrilir."""
    k = [
        (r"^Binance Will List (.+?)(?: with Seed Tag Applied)?$", lambda m: f"Binance {m[1]} listeleyecek" + (" (Seed etiketi)" if "Seed Tag" in b else "")),
        (r"^Binance Will Delist (.+?)(?: on (\d{4}-\d{2}-\d{2}))?$", lambda m: f"Binance {m[1]} listeden çıkaracak" + (f" ({m[2]})" if m[2] else "")),
        (r"^Binance Futures Will Launch (.+)$", lambda m: f"Binance Vadeli yeni sözleşme açıyor: {m[1]}"),
        (r"^Binance Will Add (.+?) on (.+)$", lambda m: f"Binance {m[1]} ekliyor: {m[2]}"),
        (r"^Binance Will Support (.+)$", lambda m: f"Binance destekleyecek: {m[1]}"),
        (r"^Notice of Removal of (.+)$", lambda m: f"Kaldırma duyurusu: {m[1]}"),
        (r"^Binance Will Halt (.+)$", lambda m: f"Binance durduracak: {m[1]}"),
    ]
    for desen, f in k:
        m = re.match(desen, b.strip())
        if m:
            return f(m)
    return None


class Cevirmen:
    def __init__(self, kapali: bool, onbellek: dict[str, str]):
        self.kapali, self.onbellek, self.model = kapali, onbellek, None

    def _yukle(self):
        from transformers import MarianMTModel, MarianTokenizer
        ad = "Helsinki-NLP/opus-mt-tc-big-en-tr"
        self.tok, self.model = MarianTokenizer.from_pretrained(ad), MarianMTModel.from_pretrained(ad)

    def cevir(self, basliklar: list[str]) -> dict[str, str]:
        istenen = [b for b in dict.fromkeys(basliklar) if b not in self.onbellek]
        if istenen and not self.kapali:
            if self.model is None:
                self._yukle()
            for i in range(0, len(istenen), 16):
                parca = istenen[i:i + 16]
                giris = []
                for b in parca:
                    s = cumle_duzeni(b)
                    for d, y in ON_SOZLUK:
                        s = re.sub(d, y, s, flags=re.I)
                    # Model 'Binance' adını bozuyor: aynı ses uyumlu, bozulmayan bir yer tutucuyla çevrilir
                    giris.append(s.replace("Binance", "Kraken") if "Kraken" not in s else s)
                b = self.tok(giris, return_tensors="pt", padding=True, truncation=True, max_length=256)
                o = self.model.generate(**b, num_beams=4, max_new_tokens=160)
                for kaynak, g, c in zip(parca, giris, self.tok.batch_decode(o, skip_special_tokens=True)):
                    if "Binance" in kaynak and "Kraken" not in kaynak:
                        c = c.replace("Kraken", "Binance")
                    for d, y in SON_DUZELT:
                        c = re.sub(d, y, c)
                    self.onbellek[kaynak] = c.strip()
        return {b: duzelt(self.onbellek[b]) if self.onbellek.get(b) else None for b in basliklar}


# ------------------------------------------------------------------ toplama
def kimlik(s: str) -> str:
    return hashlib.sha1(s.encode()).hexdigest()[:12]


def topla(cevirmen: Cevirmen, durum: dict) -> tuple[list[dict], list[dict]]:
    simdi = datetime.now(timezone.utc)
    sinir = simdi - timedelta(hours=SURE_SAAT)
    ham: list[dict] = []
    for ad, url, dil, tur, agirlik in RSS:
        try:
            ogeler = rss_coz(al(url))
            durum[ad] = f"tamam ({len(ogeler)})"
        except Exception as e:  # noqa: BLE001
            durum[ad] = f"HATA: {str(e)[:120]}"
            continue
        for o in ogeler:
            if not o["baslik"] or (o["tarih"] and o["tarih"] < sinir):
                continue
            if tur == "fed" and (not o["tarih"] or o["tarih"] < simdi - timedelta(days=60)):
                continue
            metin = o["baslik"] + " " + o["ozet"]
            p = puan(metin, agirlik) + (4 if tur == "fed" else 0)
            ham.append({"id": kimlik(o["link"] or o["baslik"]), "baslik_en": o["baslik"] if dil == "en" else None,
                        "baslik_tr": o["baslik"] if dil == "tr" else None, "kaynak": [ad], "link": o["link"],
                        "tarih": (o["tarih"] or simdi).isoformat(), "onem": p, "tur": tur,
                        "fed": fed_yonu(o["baslik"]) if tur != "fed" else (fed_yonu(o["baslik"]) or "genel"),
                        "coinler": coinler(o["baslik"])})
    # Binance duyuruları
    try:
        j, son_hata = None, None
        for adres in BINANCE:
            try:
                j = al(adres, deneme=2, json_mi=True)
                break
            except Exception as e:  # noqa: BLE001
                son_hata = e
        if j is None:
            raise RuntimeError(son_hata)
        katalog = (j.get("data") or {}).get("catalogs") or []
        n = 0
        for k in katalog:
            kat = k.get("catalogName", "")
            for a in k.get("articles", []):
                t = datetime.fromtimestamp(a["releaseDate"] / 1000, tz=timezone.utc)
                if t < sinir:
                    continue
                b = a.get("title", "")
                onemli = re.search(r"Listing|Delist", kat + " " + b, re.I)
                p = (5 if onemli else 2) + puan(b, 0)
                ham.append({"id": kimlik(a.get("code", b)), "baslik_en": b, "baslik_tr": binance_sablon(b), "kaynak": ["Binance"],
                            "link": f"https://www.binance.com/tr/support/announcement/{a.get('code', '')}", "tarih": t.isoformat(),
                            "onem": p, "tur": "binance", "fed": None, "coinler": coinler(b)})
                n += 1
        durum["Binance"] = f"tamam ({n})"
    except Exception as e:  # noqa: BLE001
        durum["Binance"] = f"HATA: {str(e)[:120]}"
    secili = [h for h in ham if h["onem"] >= ESIK or h["fed"] in ("indirim", "artis", "sabit", "beklenti")]
    secili.sort(key=lambda h: (h["onem"], h["tarih"]), reverse=True)
    secili = secili[:EN_FAZLA * 2]
    # Çeviri (İngilizce başlıklar; Binance kalıbı tutmayanlar dahil), sonra Türkçe başlıklar üzerinden de birleştirme
    cev = cevirmen.cevir([h["baslik_en"] for h in secili if h["baslik_en"] and not h["baslik_tr"]])
    for h in secili:
        if h["baslik_en"] and not h["baslik_tr"]:
            h["baslik_tr"] = cev.get(h["baslik_en"]) or h["baslik_en"]
    secili = birlestir(secili)
    secili.sort(key=lambda h: h["tarih"], reverse=True)
    secili = secili[:EN_FAZLA]
    for h in secili:
        h["onem_seviye"] = "cok" if h["onem"] >= 7 else "yuksek" if h["onem"] >= 5 else "orta"
    # Ekonomi takvimi
    takvim: list[dict] = []
    try:
        olaylar, gorulen = [], set()
        for adres in TAKVIM:
            try:
                olaylar += al(adres, deneme=2, json_mi=True)
            except Exception:  # noqa: BLE001 — gelecek hafta dosyası bazen henüz yok
                if adres == TAKVIM[0]:
                    raise
        for o in olaylar:
            fed_olay = bool(re.search(r"FOMC|Federal Funds|Powell", o.get("title", "")))
            if o.get("country") != "USD" or not (o.get("impact") == "High" or fed_olay):
                continue
            if (o.get("title"), o.get("date")) in gorulen:
                continue
            gorulen.add((o.get("title"), o.get("date")))
            takvim.append({"tarih": o.get("date"), "olay_tr": takvim_adi(o.get("title", "")), "olay_en": o.get("title"),
                           "tahmin": o.get("forecast") or None, "onceki": o.get("previous") or None, "gercek": o.get("actual") or None,
                           "fed": bool(re.search(r"FOMC|Federal Funds|Powell", o.get("title", "")))})
        durum["Ekonomi takvimi"] = f"tamam ({len(takvim)})"
    except Exception as e:  # noqa: BLE001
        durum["Ekonomi takvimi"] = f"HATA: {str(e)[:120]}"
    return secili, takvim


def onceki_yukle(kaynak: str | None) -> dict:
    if not kaynak:
        return {}
    try:
        veri = Path(kaynak).read_bytes() if Path(kaynak).exists() else al(kaynak, deneme=2)
        return json.loads(veri)
    except Exception:  # noqa: BLE001 — ilk çalıştırmada yoktur
        return {}


def main(argv=None) -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("--cikti", default="cikti/haberler.json")
    ap.add_argument("--onceki", default=None)
    ap.add_argument("--ceviri-yok", action="store_true")
    a = ap.parse_args(argv)
    onceki = onceki_yukle(a.onceki)
    onbellek = dict(onceki.get("_ceviri", {}))
    cevirmen = Cevirmen(a.ceviri_yok, onbellek)
    durum: dict[str, str] = {}
    haberler, takvim = topla(cevirmen, durum)
    kullanilan = {h["baslik_en"] for h in haberler if h["baslik_en"]}
    cikti = {"surum": 1, "guncelleme": datetime.now(timezone.utc).isoformat(timespec="seconds"), "kaynak_durumu": durum,
             "haberler": haberler, "takvim": takvim,
             "_ceviri": {k: v for k, v in onbellek.items() if k in kullanilan}}
    Path(a.cikti).parent.mkdir(parents=True, exist_ok=True)
    Path(a.cikti).write_text(json.dumps(cikti, ensure_ascii=False, indent=1), encoding="utf-8")
    print(json.dumps(durum, ensure_ascii=False, indent=1))
    print(f"{len(haberler)} haber, {len(takvim)} takvim olayı → {a.cikti}")
    return 0 if any(v.startswith("tamam") for v in durum.values()) else 1


if __name__ == "__main__":
    sys.exit(main())
