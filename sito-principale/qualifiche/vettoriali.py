"""Spalline PNG (240 px) -> SVG senza fondo, nitide a ogni misura. Uso: python3 vettoriali.py"""
import glob, os, json
from concurrent.futures import ProcessPoolExecutor
import numpy as np
from PIL import Image
from scipy import ndimage as nd
import potrace

QUI = os.path.dirname(os.path.abspath(__file__))
SRC = os.path.join(QUI, "../../public/assets/gradi")
K = 6

def traccia(m):
    d = []
    f = lambda p: f"{p.x / K:.1f} {p.y / K:.1f}"
    percorsi = potrace.Bitmap(~m).trace(turdsize=24, alphamax=0.9, opttolerance=0.7)  # Bitmap traccia gli zeri
    for c in percorsi:
        d.append("M" + f(c.start_point))
        for s in c.segments:
            d.append(f"L{f(s.c)}L{f(s.end_point)}" if s.is_corner else f"C{f(s.c1)} {f(s.c2)} {f(s.end_point)}")
        d.append("Z")
    return "".join(d)

def fai(p):
    os.makedirs(os.path.join(QUI, "insegne"), exist_ok=True)
    nome = os.path.basename(p)[: -len("-spallina.png")]
    im = Image.open(p).convert("RGBA")
    fondo = Image.new("RGBA", im.size, (8, 0, 42, 255)); fondo.alpha_composite(im)
    w, h = im.size
    a = np.asarray(fondo.convert("RGB").resize((w * K, h * K), Image.LANCZOS)).astype(int)
    r, g, b = a[..., 0], a[..., 1], a[..., 2]
    rosso = (r > 120) & (g < 100)
    oro = (r > 150) & ~rosso
    pieno = nd.label(oro | rosso)
    for i, s in enumerate(nd.find_objects(pieno[0]), 1):  # via la cornice
        if s[0].stop - s[0].start > h * K * 0.9:
            via = nd.binary_dilation(pieno[0] == i, iterations=2 * K)
            oro &= ~via; rosso &= ~via
    ys, xs = np.where(oro | rosso)
    x0, x1, y0, y1 = xs.min() / K, xs.max() / K, ys.min() / K, ys.max() / K
    vb = f"{x0 - 1:.0f} {y0 - 1:.0f} {x1 - x0 + 2:.0f} {y1 - y0 + 2:.0f}"
    svg = f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="{vb}">'
    if rosso.sum() > 400: svg += f'<path fill="#d6281f" d="{traccia(rosso)}"/>'
    svg += f'<path fill="#e6c619" fill-rule="evenodd" d="{traccia(oro)}"/></svg>'
    open(os.path.join(QUI, "insegne", nome + ".svg"), "w").write(svg)
    return nome, [round(x1 - x0 + 2), round(y1 - y0 + 2), round(x0 - 1), round(y0 - 1) + 447 - h], len(svg)

if __name__ == "__main__":
    with ProcessPoolExecutor() as ex:
        r = sorted(ex.map(fai, sorted(glob.glob(SRC + "/*-spallina.png"))))
    json.dump({n: s for n, s, _ in r}, open(os.path.join(QUI, "insegne/misure.json"), "w"), indent=0)
    print(len(r), sum(x[2] for x in r) // 1024, "KB")
