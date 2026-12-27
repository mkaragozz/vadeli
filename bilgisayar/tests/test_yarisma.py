"""Yöntem yarışması motoru (DENEYLER.md §12): ortak işlem kuralı araştırma koduyla aynı, üst üste binme yok, ayna sızıntısız."""
import numpy as np
import pandas as pd

from vadeli import formasyon as F
from vadeli import yarisma as Y
from vadeli.veri import rastgele_yuruyus, yeniden_ornekle


def _gunluk():
    df = yeniden_ornekle(rastgele_yuruyus(n=24 * 900, tohum=3), "1d")
    return df


def test_yuru_arastirma_koduyla_ayni():
    df = _gunluk()
    for yon in (1, -1):
        for k in (1.0, 2.0):
            d, r, s = Y.yuru(df, yon, k)
            d2, r2 = F.sonuclar(df, yon, k)
            assert (d == d2).all() and np.allclose(np.nan_to_num(r), np.nan_to_num(r2))
            cozulen = d >= 0
            assert (s[cozulen] >= 1).all() and (s[cozulen] <= F.UFUK).all() and (s[~cozulen] == F.UFUK + 1).all()


def test_ust_uste_binmeden():
    sinyal = np.array([1, 1, 1, 0, 1, 1, 0, 1], bool)
    son = np.array([2, 1, 1, 1, 3, 1, 1, 1])
    # 0'da giriş, 2. muma kadar açık → 1 atlanır; 2'de giriş (1 mum) → 3; 4'te giriş (3 mum) → 5 atlanır; 7
    assert Y.ust_uste_binmeden(sinyal, son).tolist() == [0, 2, 4, 7]


def test_ayna_ozellik_gelecege_bakmaz():
    c = np.exp(np.cumsum(np.random.default_rng(1).normal(0, 0.02, 300))) * 100
    X = Y.ayna_ozellik(c)
    c2 = c.copy()
    c2[200:] *= 1.5                      # gelecek değişirse geçmişteki özellikler aynı kalmalı
    X2 = Y.ayna_ozellik(c2)
    assert np.allclose(X[:200], X2[:200], equal_nan=True)
    assert np.isnan(X[:Y.AYNA_UZ - 1]).all() and np.isfinite(X[Y.AYNA_UZ:]).all()
    assert np.allclose(np.nanmean(X[50]), 0, atol=1e-5) and np.allclose(np.nanstd(X[50]), 1, atol=1e-4)


def test_ayna_olasilik_en_yakin_komsu():
    rng = np.random.default_rng(0)
    K = rng.normal(size=(500, Y.AYNA_UZ)).astype(np.float32)
    y = np.zeros((500, 2), np.int8)
    y[:60, 0] = 1                        # ilk 60 örneğin long'u tutmuş
    olas = Y.ayna_olasilik(K[:5], K, y)  # kendisi en yakın: komşuların çoğu rastgele → oran düşük ama kendisi 1
    assert olas.shape == (5, 2) and (olas[:, 0] >= 1 / Y.AYNA_KOMSU).all() and (olas[:, 1] == 0).all()


def test_evren_hacim_ve_gecmis():
    df = _gunluk()
    df["quote_volume"] = 2e6
    u = Y.evren(df, "1d")
    assert not u[:199].any() and u[199:].all()
    df["quote_volume"] = 5e5
    assert not Y.evren(df, "1d").any()
