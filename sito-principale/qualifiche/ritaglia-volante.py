# Ritaglia la Defender dalla foto notturna della Questura: src/foto/notte.jpg -> src/foto/volante.webp
from PIL import Image, ImageDraw, ImageFilter
src = Image.open('src/foto/notte.jpg').convert('RGB').crop((330, 500, 1150, 900)).resize((1640, 800), Image.LANCZOS)
P = [(18,480),(45,420),(60,380),(90,325),(125,285),(165,262),(230,246),(330,238),(450,236),(590,232),(655,214),(720,176),(780,137),(830,115),(905,103),(915,94),(945,92),(960,99),(1060,102),(1090,95),(1160,100),(1168,116),(1250,130),(1330,152),(1370,170),(1385,210),(1400,290),(1408,380),(1405,430),(1388,455),(1380,490),(1300,500),(1212,520),(1100,538),(1000,548),(800,560),(650,572),(600,568),(560,600),(260,640),(212,615),(150,618),(95,592),(45,550),(16,508)]
k = 3
m = Image.new('L', (1640 * k, 800 * k), 0); d = ImageDraw.Draw(m)
d.polygon([(x * k, y * k) for x, y in P], fill=255)
w = Image.new('L', m.size, 0); ImageDraw.Draw(w).ellipse([213 * k, 402 * k, 597 * k, 726 * k], fill=255)
w = w.rotate(14, center=(405 * k, 564 * k))
m.paste(255, mask=w); d.ellipse([1209 * k, 392 * k, 1386 * k, 592 * k], fill=255)
m = m.filter(ImageFilter.GaussianBlur(12)).point(lambda v: 255 if v > 136 else 0).resize((1640, 800), Image.LANCZOS).filter(ImageFilter.GaussianBlur(.8))
src = src.filter(ImageFilter.UnsharpMask(2, 60, 2)).point(lambda v: min(255, int(255 * (v / 255) ** .82)))
o = src.convert('RGBA'); o.putalpha(m); o.crop((0, 80, 1420, 740)).save('src/foto/volante.webp', quality=90)
