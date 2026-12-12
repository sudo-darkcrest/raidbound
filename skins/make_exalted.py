# Hero level 10 "Exalted" looks for the painted heroes: metal turns to radiant white-gold and the clothes to ivory and gold,
# inside the figure only, with a soft warm halo. Run: python3 skins/make_exalted.py   (writes gen/skin_<hero>_exalted.webp)
import numpy as np, pathlib
from PIL import Image, ImageFilter
from make_skins import hsv, rgb, figure_mask, SKINS
here = pathlib.Path(__file__).parent; gen = here.parent / 'gen'
FIG = {v['hero']: v['fig'] for v in SKINS.values() if 'fig' in v}
FIG.update({'tempestavatar': (0.5, 0.52, 0.34, 0.62), 'zizzik': FIG.get('zizzik', (0.5, 0.6, 0.3, 0.6))})
SRC = {'dawnarchon': 'archon', 'redwarlord': 'warlord', 'tempestavatar': 'tempest'}
NEW = ['fenna', 'murgo', 'briar', 'morvane', 'grizzik', 'xalthera', 'torvak', 'bryn', 'kaelo', 'kessa', 'drogg', 'sylvi', 'hagra', 'gub', 'morwen', 'pell', 'brokka', 'lirael']
HEROES = ['aldric', 'thorgrim', 'lyssara', 'grukka', 'hruna', 'snix', 'vaelith', 'brannoc', 'tavra', 'zizzik', 'seraphine', 'korga', 'dawnarchon', 'redwarlord', 'tempestavatar']
GREEN = {'grukka', 'snix', 'zizzik', 'korga', 'redwarlord', 'murgo', 'grizzik', 'torvak', 'drogg', 'hagra', 'gub'}  # orc and goblin skin stays green
def exalt(src, fig, green=False):
    a = np.asarray(Image.open(src).convert('RGB')).astype(float) / 255
    h, s, v = hsv(a); fm = figure_mask(h.shape, *fig)
    skin = ((h > 0.0) & (h < 0.11) & (s > 0.2) & (s < 0.6) & (v > 0.35)).astype(float)  # keep faces and hands as painted
    if green: skin = np.maximum(skin, ((h > 0.14) & (h < 0.42) & (s > 0.15)).astype(float))
    metal = np.clip((0.3 - s) / 0.14, 0, 1) * np.clip((v - 0.16) / 0.15, 0, 1) * fm
    cloth = np.clip((s - 0.18) / 0.12, 0, 1) * fm * (1 - skin)
    out = a.copy()
    mrec = rgb(np.full_like(h, 0.12), np.full_like(s, 0.45), np.clip(0.12 + v * 1.05, 0, 1))
    out = out * (1 - metal[..., None]) + mrec * metal[..., None]
    crec = rgb(np.where(v > 0.55, 0.13, 0.11), np.clip(0.3 + s * 0.35, 0, 1), np.clip(0.06 + v * 1.12, 0, 1))
    out = out * (1 - cloth[..., None] * 0.85) + crec * cloth[..., None] * 0.85
    im = Image.fromarray((np.clip(out, 0, 1) * 255).astype('uint8'))
    # a soft warm halo behind the figure
    H, W = h.shape; yy, xx = np.mgrid[0:H, 0:W]; cx, cy, rx, ry = fig
    d = ((xx / W - cx) / (rx * 1.6)) ** 2 + ((yy / H - (cy - 0.12)) / (ry * 1.1)) ** 2
    halo = np.clip(1 - d, 0, 1) ** 2 * 0.28 * (1 - fm * 0.7)
    arr = np.asarray(im).astype(float) / 255; arr = arr + halo[..., None] * np.array([1.0, 0.92, 0.6]) * (1 - arr)
    return Image.fromarray((np.clip(arr, 0, 1) * 255).astype('uint8'))
# level 5 "Veteran" looks for the six new classes: the clothes take the class's new colour
VET = {'druid': (0.06, 1.0, 1.0), 'warlock': (0.99, 1.1, 0.95), 'shaman': (0.08, 0.9, 1.05), 'hunter': (0.6, 0.12, 1.35), 'necromancer': (0.75, 0.25, 1.3), 'bard': (0.63, 1.0, 0.85)}
CLS = {'fenna': 'druid', 'murgo': 'druid', 'briar': 'druid', 'morvane': 'warlock', 'grizzik': 'warlock', 'xalthera': 'warlock', 'torvak': 'shaman', 'bryn': 'shaman', 'kaelo': 'shaman',
       'kessa': 'hunter', 'drogg': 'hunter', 'sylvi': 'hunter', 'hagra': 'necromancer', 'gub': 'necromancer', 'morwen': 'necromancer', 'pell': 'bard', 'brokka': 'bard', 'lirael': 'bard'}
def veteran(src, fig, cls, green=False):
    a = np.asarray(Image.open(src).convert('RGB')).astype(float) / 255
    h, s, v = hsv(a); fm = figure_mask(h.shape, *fig)
    skin = ((h > 0.0) & (h < 0.11) & (s > 0.2) & (s < 0.6) & (v > 0.35)).astype(float)
    if green: skin = np.maximum(skin, ((h > 0.14) & (h < 0.42) & (s > 0.15)).astype(float))
    cloth = np.clip((s - 0.16) / 0.12, 0, 1) * fm * (1 - skin)
    th, sm, vm = VET[cls]
    rec = rgb(np.full_like(h, th), np.clip(s * sm, 0, 1), np.clip(v * vm, 0, 1))
    out = a * (1 - cloth[..., None] * 0.92) + rec * cloth[..., None] * 0.92
    return Image.fromarray((np.clip(out, 0, 1) * 255).astype('uint8'))
if __name__ == '__main__':
    import sys
    if 'new' in sys.argv: HEROES = NEW
    for hid in (NEW if 'new' in sys.argv else []):
        im = veteran(gen / f'{hid}.webp', FIG.get(hid, (0.5, 0.55, 0.36, 0.62)), CLS[hid], hid in GREEN)
        p = gen / f'skin_{hid}_veteran.webp'; im.save(p, 'WEBP', quality=80, method=6); print(p.name)
    for hid in HEROES:
        im = exalt(gen / f"{SRC.get(hid, hid)}.webp", FIG.get(hid, (0.5, 0.55, 0.36, 0.62)), hid in GREEN)
        p = gen / f'skin_{hid}_exalted.webp'; im.save(p, 'WEBP', quality=80, method=6); print(p.name)
