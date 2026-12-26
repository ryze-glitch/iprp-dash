# Prepara la fascetta Prima e Dopo per il Worker: tutte le figure con la stessa tavolozza, pixel grezzi (1 byte l'uno).
import glob, json, os
from PIL import Image

qui = os.path.dirname(os.path.abspath(__file__))
nomi = sorted(glob.glob(f"{qui}/pezzi/*.png"))
img = {os.path.basename(f)[:-4]: Image.open(f).convert("RGB") for f in nomi}
foglio = Image.new("RGB", (max(i.width for i in img.values()), sum(i.height for i in img.values())))
y = 0
for i in img.values():
    foglio.paste(i, (0, y)); y += i.height
tav = foglio.quantize(256, method=Image.Quantize.MEDIANCUT, dither=0)
base = img["base"]
sfondo = base.getpixel((0, 0))
pal = tav.getpalette()[:768]
# lo sfondo deve essere esatto, o si vedrebbe lo stacco con la fascia
k = min(range(len(pal) // 3), key=lambda n: sum((pal[n * 3 + c] - sfondo[c]) ** 2 for c in range(3)))
pal[k * 3:k * 3 + 3] = sfondo
tav.putpalette(pal)
def scrivi(nome, dati): open(f"{qui}/file/pezzo-{nome}.bin", "wb").write(dati)
scrivi("tavolozza", bytes(pal))
for nome, i in img.items():
    px = i.quantize(palette=tav, dither=0).tobytes()
    if nome == "base": px = b"".join(b"\0" + px[r * i.width:(r + 1) * i.width] for r in range(i.height))
    scrivi(nome, px)
p = img["dopo-stemma"].size
centri = [(566 / 2 - 28 - 65) * 2, (566 / 2 + 28 + 65) * 2]
json.dump({"larga": base.width, "alta": base.height, "pezzo": list(p), "y": 37 * 2, "x": [round(c - p[0] / 2) for c in centri]}, open(f"{qui}/../src/misure.json", "w"))
print(len(img), "pezzi")
