# Pezzi della scheda degli Agenti in Prova: un fondo per ogni stato e le lettere per i dati.
# Uso: python -I immagini/genera.py  (servono freetype-py fonttools brotli pillow imagequant e node con playwright)
# La foto è larga 600 px, quanto la mostra Discord: più grande verrebbe rimpicciolita e sfocata.
# Le lettere sono agganciate ai pixel (hinting), così i bordi restano netti.
import base64, io, json, pathlib, subprocess, tempfile, zlib
import freetype as ft
import imagequant
from fontTools.ttLib import TTFont
from PIL import Image

QUI = pathlib.Path(__file__).resolve().parent
REPO, USCITA = QUI.parent.parent, QUI.parent / "src/file"
W, H, RISERVA = 600, 344, 48  # RISERVA: colori della tavolozza per le lettere scritte dal Worker
FONDO, FASCIA, GRIGIO = "#1c1f26", "#2b2e37", "#c4c7d0"
STATI = {  # scritta, colore, fondo della targhetta, icona
    "operativo": ("Operativo", "#3fdc88", "#24483a", '<path d="M5 12l5 5L19 7"/>'),
    "promosso": ("Promosso", "#58b0ff", "#26415c", '<path d="M6 12l6-6 6 6M6 19l6-6 6 6"/>'),
    "congedato": ("Congedato", "#ff7a7f", "#53303a", '<path d="M6 6l12 12M18 6L6 18"/>'),
    "rimandato": ("Rimandato", "#f7c23c", "#4d4229", '<circle cx="12" cy="12" r="9"/><path d="M12 7v6h4"/>'),
    "altro": ("", "#8b91a0", "", ""),
}
CORPI = [36, 34, 32, 30, 28, 26, 24, 22, 20]
CARATTERI = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789 '’-–—./,()&:?ÀÁÂÄÇÈÉÊËÌÍÎÏÑÒÓÔÖÙÚÛÜàáâäçèéêëìíîïñòóôöùúûü"

tmp = pathlib.Path(tempfile.mkdtemp())
def carattere(peso):
    f = TTFont(REPO / f"sito-principale/qualifiche/node_modules/@astryxdesign/theme-neutral/fonts/figtree-latin-{peso}-normal.woff2")
    f.flavor = None
    f.save(tmp / f"{peso}.ttf")
    return ft.Face(str(tmp / f"{peso}.ttf"))
F = {p: carattere(p) for p in (600, 700)}
MODO = ft.FT_LOAD_FORCE_AUTOHINT | ft.FT_LOAD_TARGET_NORMAL

def testo(x, y, corpo, peso, colore, t):
    face, X, out = F[peso], 0, []
    face.set_pixel_sizes(0, corpo)
    q = lambda p: f"{p.x / 64:.3f} {-p.y / 64:.3f}"
    for c in t:
        face.load_char(c, MODO | ft.FT_LOAD_NO_BITMAP)
        d = []
        face.glyph.outline.decompose(d, move_to=lambda a, z: z.append("M" + q(a)), line_to=lambda a, z: z.append("L" + q(a)),
            conic_to=lambda a, b, z: z.append(f"Q{q(a)} {q(b)}"), cubic_to=lambda a, b, e, z: z.append(f"C{q(a)} {q(b)} {q(e)}"))
        if d: out.append(f'<path transform="translate({x + X} {y})" d="{"".join(d)}"/>')
        X += round(face.glyph.advance.x / 64)
    return f'<g fill="{colore}">{"".join(out)}</g>', X

ICONE = {
    "agente": '<circle cx="12" cy="8" r="4"/><path d="M4 21v-1a5 5 0 0 1 5-5h6a5 5 0 0 1 5 5v1"/>',
    "matricola": '<rect x="2" y="5" width="20" height="14" rx="3"/><path d="M14 10h4M14 14h4M6 15h4"/><circle cx="8" cy="10" r="1"/>',
    "ore": '<circle cx="12" cy="12" r="9"/><path d="M12 7v6h4"/>',
    "ingresso": '<rect x="3" y="5" width="18" height="16" rx="3"/><path d="M3 11h18M8 2v5M16 2v5"/>',
}
def icona(d, x, y, colore, tratto=2):
    return f'<g transform="translate({x} {y})" fill="none" stroke="{colore}" stroke-width="{tratto}" stroke-linecap="round" stroke-linejoin="round">{d}</g>'
def voce(x, y, k, t): return icona(ICONE[k], x, y - 20, GRIGIO) + testo(x + 32, y, 23, 600, GRIGIO, t)[0]

stemma = "data:image/png;base64," + base64.b64encode((REPO / "public/assets/stemma-polizia.png").read_bytes()).decode()
def fondo(scritta, colore, piano, icon):
    targa = ""
    if scritta:
        largo = testo(0, 0, 24, 700, colore, scritta)[1] + 58
        x = 576 - largo
        targa = f'<rect x="{x}" y="31" width="{largo}" height="46" rx="23" fill="{piano}"/>' + icona(icon, x + 12, 42, colore, 3) + testo(x + 42, 62, 24, 700, colore, scritta)[0]
    return f'''<svg xmlns="http://www.w3.org/2000/svg" width="{W}" height="{H}"><defs><clipPath id="r"><rect width="{W}" height="{H}" rx="26"/></clipPath></defs><g clip-path="url(#r)">
<rect width="{W}" height="{H}" fill="{FONDO}"/><rect width="{W}" height="106" fill="{FASCIA}"/><rect y="106" width="{W}" height="4" fill="{colore}"/><rect x="306" y="110" width="2" height="234" fill="#3e424d"/><rect x="24" y="226" width="552" height="2" fill="#3e424d"/>
<image href="{stemma}" x="20" y="14" width="61" height="78"/>{testo(96, 51, 34, 700, "#ffffff", "Scheda di Servizio")[0]}{testo(96, 82, 23, 600, GRIGIO, "Agente in Prova")[0]}{targa}
{voce(24, 152, "agente", "Agente")}{voce(328, 152, "matricola", "Matricola")}{voce(24, 270, "ore", "Ore di Volante")}{voce(328, 270, "ingresso", "Data di Ingresso")}</g></svg>'''

(tmp / "s.json").write_text(json.dumps({k: fondo(*v) for k, v in STATI.items()}))
subprocess.run(["node", str(QUI / "foto.mjs"), str(tmp)], check=True)

rgb = lambda s: tuple(int(s[i:i + 2], 16) for i in (1, 3, 5))
def rampa(sfondo):  # dal fondo al bianco: lo stesso bordo sfumato delle scritte fisse
    a = rgb(sfondo)
    return [tuple(round(a[c] + (255 - a[c]) * i / (RISERVA - 1)) for c in range(3)) for i in range(RISERVA)]

USCITA.mkdir(exist_ok=True)
for k in STATI:
    im = Image.open(tmp / f"{k}.png").convert("RGBA")
    # "altro" ha una seconda rampa: lo stato non previsto si scrive sulla fascia
    rampe = rampa(FONDO) + (rampa(FASCIA) if k == "altro" else [])
    q = imagequant.quantize_pil_image(im, dithering_level=0, max_colors=256 - len(rampe), max_quality=100)
    pal = (q.getpalette("RGBA") + [0] * 1024)[:1024]
    n = 256 - len(rampe)
    colori = [(*c, 255) for c in rampe] + [tuple(pal[i * 4:i * 4 + 4]) for i in range(n)]
    px = bytes(p + len(rampe) for p in q.tobytes())
    diff = max(max(abs(a - b) for a, b in zip(o, colori[p])) if o[3] else 0 for o, p in zip(im.getdata(), px))
    dati = bytes(v for c in colori for v in c[:3]) + bytes(c[3] for c in colori) + b"".join(b"\0" + px[r * W:(r + 1) * W] for r in range(H))
    (USCITA / f"scheda-{k}.bin").write_bytes(zlib.compress(dati, 9))
    print(k, (USCITA / f"scheda-{k}.bin").stat().st_size, "scarto massimo", diff)

# Lettere: per ogni corpo e carattere [posizione, larghezza, altezza, x, y, avanzamento], coperture 0..RISERVA-1
pixel, indice = bytearray(), {}
for corpo in CORPI:
    F[700].set_pixel_sizes(0, corpo)
    voci = indice[corpo] = {}
    for c in CARATTERI:
        F[700].load_char(c, MODO | ft.FT_LOAD_RENDER)
        g, b = F[700].glyph, F[700].glyph.bitmap
        voci[c] = [len(pixel), b.width, b.rows, g.bitmap_left, g.bitmap_top, round(g.advance.x / 64)]
        for r in range(b.rows):
            pixel += bytes(round(v * (RISERVA - 1) / 255) for v in b.buffer[r * b.pitch:r * b.pitch + b.width])
(USCITA / "lettere.bin").write_bytes(zlib.compress(bytes(pixel), 9))
(USCITA / "lettere.json").write_text(json.dumps(indice, ensure_ascii=False, separators=(",", ":")))
print("lettere", len(pixel), (USCITA / "lettere.bin").stat().st_size)
