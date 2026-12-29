"""Ortak Türkçe sayı biçimi (sayi.js): beklenen yazımlar."""
import json
import shutil
import subprocess
from pathlib import Path

KOK = Path(__file__).resolve().parents[2]


def test_sayi_bicimleri(tmp_path):
    shutil.copy(KOK / "sayi.js", tmp_path / "sayi.js")
    (tmp_path / "t.mjs").write_text('import * as S from "./sayi.js";\nconsole.log(JSON.stringify([\n'
        'S.fiyat(97123.4), S.fiyat(137.75), S.fiyat(3.45678), S.fiyat(0.2678), S.fiyat(0.00004718), S.fiyat(null), S.fiyat(NaN),\n'
        'S.yuzde(0.039), S.yuzde(-0.05), S.yuzde(0), S.yuzde(0.0001, 4), S.oran(0.61), S.dolar(1234.5), S.dolar(5), S.kisa(4.39e9), S.kisa(12.5e6), S.kisa(830e3),\n'
        'S.kat(3.44), S.adet(0.970312), S.ondalik(1.5, 2)]));\n')
    r = json.loads(subprocess.check_output(["node", str(tmp_path / "t.mjs")]))
    assert r == ["97.123,40", "137,75", "3,4568", "0,2678", "0,00004718", "-", "-",
                 "+%3,9", "−%5,0", "%0,0", "+%0,0100", "%61", "1.235", "5,00", "4,39 Mr", "12,5 Mn", "830 B",
                 "3,4×", "0,9703", "1,50"]
