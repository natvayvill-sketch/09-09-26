# Exports the layers of public/images/vtuber/vtuber.psd as half-size, cropped
# .webp parts plus parts.json (positions), for the 2D Living Portrait puppet.
# Needs Python 3 with psd-tools:  pip install psd-tools
# Usage:  python3 scripts/export-vtuber-parts.py public/images/vtuber/vtuber.psd public/images/vtuber/parts
# Layer names in the PSD are generic, so parts are matched by their position
# in the layer tree (NAMES below). Moving/adding layers means updating NAMES.
import sys, json, os, warnings
warnings.filterwarnings("ignore")
from psd_tools import PSDImage
psd = PSDImage.open(sys.argv[1]); out = sys.argv[2]; os.makedirs(out, exist_ok=True)
SCALE = 0.5
# path -> (name, unfinished?)
NAMES = {
 "1.0":"halo","2.0":"hair-back","3":"sleeve-l","4":"sleeve-r","5":"torso","6":"head",
 "7.0":"eye-white-l","7.1":"eye-white-r","8.0.0":"iris-l","8.0.1":"iris-r",
 "8.1.0":"highlight-l","8.1.1":"highlight-r",
 "8.2.0.0":"eyelid-l","8.2.0.1":"eyelid-r","8.2.1.0":"eyelid-closed-l","8.2.1.1":"eyelid-closed-r",
 "8.2.2.0":"lash-lower-closed-l","8.2.2.1":"lash-lower-closed-r","8.2.3.0":"lash-lower-l","8.2.3.1":"lash-lower-r",
 # 8.2.4 / 8.2.5 are hidden mouth-inside sketches; each mouth shape below is complete on its own.
 "8.2.6":"mouth-f","8.2.7":"mouth-l","8.2.8":"mouth-t","8.2.9":"mouth-m","8.2.10":"mouth-o",
 "8.2.11":"mouth-e","8.2.13":"mouth-closed",
 "8.2.14":"nose","8.2.15.0":"brow-l","8.2.15.1":"brow-r","9.0":"crown",
 "10.0":"lash-upper-l","10.1":"lash-upper-r","11.0":"lash-closed-l","11.1":"lash-closed-r",
 "12":"hair-curl","13":"hair-sidecurls","14":"hair-front",
}
UNFINISHED = set()  # every part is finished as of the Dec 1 file
parts = []
def walk(layers, path):
    for i, l in enumerate(layers):
        p = path + [str(i)]; pid = ".".join(p)
        if l.is_group(): walk(l, p); continue
        name = NAMES.get(pid)
        if not name: continue
        im = l.topil().convert("RGBA"); bb = im.getbbox()
        if not bb: continue
        im = im.crop(bb)
        im = im.resize((max(1,round(im.width*SCALE)), max(1,round(im.height*SCALE))))
        im.save(f"{out}/{name}.webp", "WEBP", quality=88, method=6)
        parts.append({"name":name,"x":round(bb[0]*SCALE),"y":round(bb[1]*SCALE),"w":im.width,"h":im.height,"unfinished":name in UNFINISHED})
walk(psd, [])
json.dump({"width":round(psd.width*SCALE),"height":round(psd.height*SCALE),"parts":parts}, open(f"{out}/parts.json","w"), indent=1)
print(len(parts), "parts")
