"""Reduz a Archivo ao que o app usa: largura normal, pesos 400 a 750, alfabeto latino.
Uso: python tools/fonte.py archivo-latin-wdth-normal.woff2   (pip install fonttools brotli)"""
import sys, pathlib
from fontTools import subset
from fontTools.ttLib import TTFont
from fontTools.varLib import instancer
font = instancer.instantiateVariableFont(TTFont(sys.argv[1]), {"wdth": 100, "wght": (400, 750)})
opt = subset.Options(layout_features=["kern", "tnum", "ccmp", "mark", "locl"], flavor="woff2", hinting=False, name_IDs=[0, 1, 2, 13, 14])
s = subset.Subsetter(opt)
s.populate(unicodes=[*range(0x20, 0x7F), *range(0xA0, 0x100), 0x2013, 0x2014, 0x2018, 0x2019, 0x201C, 0x201D, 0x2022, 0x2026, 0x2212])
s.subset(font)
font.flavor = "woff2"
font.save(pathlib.Path(__file__).parent.parent / "app/fonts/archivo.woff2")
