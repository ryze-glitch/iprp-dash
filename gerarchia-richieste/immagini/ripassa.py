# Ripassa leggermente i bordi delle fasce: Discord le comprime e senza sembrano morbide.
import glob, os
from PIL import Image, ImageFilter
for f in glob.glob(os.path.join(os.path.dirname(os.path.abspath(__file__)), "file", "fascia-*.png")):
    Image.open(f).convert("RGB").filter(ImageFilter.UnsharpMask(radius=2.5, percent=35, threshold=3)).save(f, optimize=True)
