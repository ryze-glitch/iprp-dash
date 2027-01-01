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
W, H, RISERVA = 566, 350, 48  # RISERVA: colori di ogni rampa per le lettere scritte dal Worker
FONDO, RIGA, GRIGIO, TARGA = "#17181d", "#33343c", "#a9abb3", "#33353d"
STATI = {  # scritta, colore, fondo della targhetta, icona
    "operativo": ("Operativo", "#4ade94", "#1d3a2c", '<path d="M5 12l5 5L19 7"/>'),
    "promosso": ("Promosso", "#58b0ff", "#1f3350", '<path d="M6 12l6-6 6 6M6 19l6-6 6 6"/>'),
    "congedato": ("Congedato", "#ff7a7f", "#42252d", '<path d="M6 6l12 12M18 6L6 18"/>'),
    "rimandato": ("Rimandato", "#f7c23c", "#3d3420", '<circle cx="12" cy="12" r="9"/><path d="M12 7v6h4"/>'),
    "altro": ("", "#ffffff", TARGA, ""),
}
CORPI = [64, 56, 48, 38, 36, 34, 32, 30, 28, 26, 24, 22, 20]
GRANDI = "0123456789hm —"  # al corpo 64, 56 e 48 servono solo le ore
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

def icona(d, x, y, colore, tratto=2):
    return f'<g transform="translate({x} {y})" fill="none" stroke="{colore}" stroke-width="{tratto}" stroke-linecap="round" stroke-linejoin="round">{d}</g>'
def grigio(x, y, t): return testo(x, y, 17, 600, GRIGIO, t)[0]

stemma = "data:image/png;base64," + base64.b64encode((REPO / "public/assets/stemma-polizia.png").read_bytes()).decode()
def fondo(scritta, colore, piano, icon):
    if scritta:
        largo = testo(0, 0, 20, 700, colore, scritta)[1] + 58
        x = W - 20 - largo
        targa = f'<rect x="{x}" y="31" width="{largo}" height="42" rx="21" fill="{piano}"/>' + icona(icon, x + 14, 41, colore, 3) + testo(x + 42, 59, 20, 700, colore, scritta)[0]
    else:  # stato non previsto: targhetta vuota, la scritta la mette il Worker
        targa = f'<rect x="386" y="31" width="160" height="42" rx="21" fill="{piano}"/>'
    riga = lambda x, y, w, h: f'<rect x="{x}" y="{y}" width="{w}" height="{h}" fill="{RIGA}"/>'
    return f'''<svg xmlns="http://www.w3.org/2000/svg" width="{W}" height="{H}"><defs><clipPath id="r"><rect width="{W}" height="{H}" rx="10"/></clipPath><linearGradient id="g" x1="0" y1="0" x2="1" y2=".2"><stop stop-color="#1c2a4a"/><stop offset=".75" stop-color="{FONDO}"/></linearGradient></defs><g clip-path="url(#r)">
<rect width="{W}" height="{H}" fill="{FONDO}"/><rect width="{W}" height="104" fill="url(#g)"/>{riga(0, 104, W, 2)}{riga(0, 190, W, 2)}{riga(320, 192, 2, H - 192)}{riga(322, 270, W - 322, 2)}
<image href="{stemma}" x="20" y="14" width="59" height="76"/>{testo(96, 50, 28, 700, "#ffffff", "Fascicolo Personale")[0]}{grigio(96, 78, "Polizia di Stato – Periodo di Prova")}{targa}
{grigio(22, 132, "Agente in Prova")}{grigio(22, 224, "Ore di Volante")}{grigio(342, 220, "Matricola")}{grigio(342, 300, "Ingresso")}</g></svg>'''

(tmp / "s.json").write_text(json.dumps({k: fondo(*v) for k, v in STATI.items()}))
subprocess.run(["node", str(QUI / "foto.mjs"), str(tmp)], check=True)

rgb = lambda s: tuple(int(s[i:i + 2], 16) for i in (1, 3, 5))
def rampa(sfondo, colore="#ffffff"):  # dal fondo al colore: lo stesso bordo sfumato delle scritte fisse
    a, b = rgb(sfondo), rgb(colore)
    return [tuple(round(a[c] + (b[c] - a[c]) * i / (RISERVA - 1)) for c in range(3)) for i in range(RISERVA)]

USCITA.mkdir(exist_ok=True)
for k in STATI:
    im = Image.open(tmp / f"{k}.png").convert("RGBA")
    # rampe: 0 bianco, 1 colore dello stato (le ore); "altro" ha anche la targhetta
    rampe = rampa(FONDO) + rampa(FONDO, STATI[k][1]) + (rampa(TARGA) if k == "altro" else [])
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
    for c in (GRANDI if corpo >= 48 else CARATTERI):
        F[700].load_char(c, MODO | ft.FT_LOAD_RENDER)
        g, b = F[700].glyph, F[700].glyph.bitmap
        voci[c] = [len(pixel), b.width, b.rows, g.bitmap_left, g.bitmap_top, round(g.advance.x / 64)]
        for r in range(b.rows):
            pixel += bytes(round(v * (RISERVA - 1) / 255) for v in b.buffer[r * b.pitch:r * b.pitch + b.width])
(USCITA / "lettere.bin").write_bytes(zlib.compress(bytes(pixel), 9))
(USCITA / "lettere.json").write_text(json.dumps(indice, ensure_ascii=False, separators=(",", ":")))
print("lettere", len(pixel), (USCITA / "lettere.bin").stat().st_size)
