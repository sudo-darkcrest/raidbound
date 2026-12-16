# Hero level 10 "Exalted" looks for the painted heroes: metal turns to radiant white-gold and the clothes to ivory and gold,
# inside the figure only, with a soft warm halo. Run: python3 skins/make_exalted.py   (writes gen/skin_<hero>_exalted.webp)
import numpy as np, pathlib
from PIL import Image, ImageFilter
from make_skins import hsv, rgb, figure_mask, SKINS, PFIG
here = pathlib.Path(__file__).parent; gen = here.parent / 'gen'
FIG = {v['hero']: v['fig'] for v in SKINS.values() if 'fig' in v}
FIG.update({k: v for k, v in PFIG.items() if k not in FIG})
FIG.update({'tempestavatar': (0.5, 0.52, 0.34, 0.62), 'zizzik': FIG.get('zizzik', (0.5, 0.6, 0.3, 0.6))})
SRC = {'dawnarchon': 'archon', 'redwarlord': 'warlord', 'tempestavatar': 'tempest'}
NEW = ['fenna', 'murgo', 'briar', 'morvane', 'grizzik', 'xalthera', 'torvak', 'bryn', 'kaelo', 'kessa', 'drogg', 'sylvi', 'hagra', 'gub', 'morwen', 'pell', 'brokka', 'lirael']
HEROES = ['aldric', 'thorgrim', 'lyssara', 'grukka', 'hruna', 'snix', 'vaelith', 'brannoc', 'tavra', 'zizzik', 'seraphine', 'korga', 'dawnarchon', 'redwarlord', 'tempestavatar']
GREEN = {'grukka', 'snix', 'zizzik', 'korga', 'redwarlord', 'murgo', 'grizzik', 'torvak', 'drogg', 'hagra', 'gub'}  # orc and goblin skin stays green
# Dec 16: each class's Exalted look: (metal hue, metal sat, cloth hue, cloth sat base, cloth brightness x, cloth brightness +, halo colour)
EXA = {'holy': (0.12, 0.45, 0.12, 0.3, 1.12, 0.06, (1.0, 0.92, 0.6)),
       'warrior': (0.11, 0.6, 0.99, 0.75, 0.85, 0.0, (1.0, 0.6, 0.3)),
       'moon': (0.58, 0.08, 0.58, 0.12, 1.15, 0.12, (0.75, 0.85, 1.0)),
       'mage': (0.6, 0.25, 0.64, 0.75, 0.75, 0.0, (0.55, 0.6, 1.0)),
       'rogue': (0.6, 0.05, 0.72, 0.15, 0.45, 0.0, (0.6, 0.5, 0.9)),
       'druid': (0.09, 0.35, 0.2, 0.22, 1.1, 0.14, (0.6, 1.0, 0.45)),  # pale bark and blossom, not deep green
       'shaman': (0.55, 0.2, 0.58, 0.7, 0.85, 0.0, (0.5, 0.8, 1.0)),
       'warlock': (0.3, 0.45, 0.3, 0.55, 0.4, 0.0, (0.4, 1.0, 0.25)),
       'necromancer': (0.12, 0.18, 0.12, 0.08, 0.4, 0.0, (0.4, 0.7, 1.0)),
       'bard': (0.12, 0.5, 0.99, 0.7, 0.8, 0.0, (1.0, 0.85, 0.5))}
EXFIG = {'grukka': (0.45, 0.55, 0.2, 0.45), 'thorgrim': (0.44, 0.5, 0.17, 0.4), 'snix': (0.43, 0.6, 0.17, 0.34), 'seraphine': (0.47, 0.58, 0.17, 0.52)}  # tight outlines
EXA_HERO = {'drogg': (0.12, 0.6, 0.1, 0.5, 1.05, 0.05, (1.0, 0.85, 0.5)), 'kaelo': (0.58, 0.08, 0.58, 0.1, 1.2, 0.15, (0.6, 0.8, 1.0))}
EXHUE = {'kaelo': (0.5, 0.9), 'drogg': (0.5, 0.95)}  # only these cloth hues change (keeps Kaelo's fur and Drogg's bear brown)
EXA_OF = {'paladin': 'holy', 'priest': 'holy', 'ranger': 'moon', 'hunter': 'moon'}
def exalt(src, fig, green=False, cls='paladin', hue=None, spec=None):
    mh, ms, ch, cs, cv, cb, hc = spec or EXA[EXA_OF.get(cls, cls)]
    a = np.asarray(Image.open(src).convert('RGB')).astype(float) / 255
    h, s, v = hsv(a); fm = figure_mask(h.shape, *fig)
    skin = ((h > 0.0) & (h < 0.11) & (s > 0.2) & (s < 0.6) & (v > 0.35)).astype(float)  # keep faces and hands as painted
    if green: skin = np.maximum(skin, ((h > 0.14) & (h < 0.42) & (s > 0.15)).astype(float))
    metal = np.clip((0.3 - s) / 0.14, 0, 1) * np.clip((v - 0.16) / 0.15, 0, 1) * fm
    cloth = np.clip((s - 0.18) / 0.12, 0, 1) * fm * (1 - skin)
    if hue: cloth = cloth * ((h >= hue[0]) & (h <= hue[1]))
    out = a.copy()
    mrec = rgb(np.full_like(h, mh), np.full_like(s, ms), np.clip(0.12 + v * 1.05, 0, 1))
    out = out * (1 - metal[..., None]) + mrec * metal[..., None]
    crec = rgb(np.full_like(h, ch), np.clip(cs + s * 0.35, 0, 1), np.clip(cb + v * cv, 0, 1))
    out = out * (1 - cloth[..., None] * 0.85) + crec * cloth[..., None] * 0.85
    im = Image.fromarray((np.clip(out, 0, 1) * 255).astype('uint8'))
    # a soft warm halo behind the figure
    H, W = h.shape; yy, xx = np.mgrid[0:H, 0:W]; cx, cy, rx, ry = fig
    d = ((xx / W - cx) / (rx * 1.6)) ** 2 + ((yy / H - (cy - 0.12)) / (ry * 1.1)) ** 2
    halo = np.clip(1 - d, 0, 1) ** 2 * 0.28 * (1 - fm * 0.7)
    arr = np.asarray(im).astype(float) / 255; arr = arr + halo[..., None] * np.array(hc) * (1 - arr)
    return Image.fromarray((np.clip(arr, 0, 1) * 255).astype('uint8'))
# level 5 "Veteran" looks for the six new classes: the clothes take the class's new colour
VET = {'paladin': (0.99, 1.1, 0.85), 'warrior': (0.6, 0.7, 0.85), 'ranger': (0.33, 0.9, 0.85), 'mage': (0.48, 1.0, 0.9), 'priest': (0.13, 0.6, 1.25), 'rogue': (0.4, 1.0, 0.7),
       'druid': (0.06, 1.0, 1.0), 'warlock': (0.5, 1.0, 0.9), 'shaman': (0.08, 0.9, 1.05), 'hunter': (0.62, 1.0, 0.75), 'necromancer': (0.75, 0.25, 1.3), 'bard': (0.63, 1.0, 0.85)}
CLS = {'fenna': 'druid', 'murgo': 'druid', 'briar': 'druid', 'morvane': 'warlock', 'grizzik': 'warlock', 'xalthera': 'warlock', 'torvak': 'shaman', 'bryn': 'shaman', 'kaelo': 'shaman',
       'aldric': 'paladin', 'tavra': 'paladin', 'dawnarchon': 'paladin', 'grukka': 'warrior', 'brannoc': 'warrior', 'redwarlord': 'warrior', 'thorgrim': 'ranger', 'korga': 'ranger',
       'lyssara': 'mage', 'zizzik': 'mage', 'tempestavatar': 'mage', 'hruna': 'priest', 'seraphine': 'priest', 'snix': 'rogue', 'vaelith': 'rogue',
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
    if 'oldvet' in sys.argv:  # Dec 13: the older heroes' Veteran looks use make_skins' tighter all-cloth recolour
        from make_skins import skin as _skin
        VFIX = {'thorgrim': dict(fig=(0.44, 0.5, 0.17, 0.4), vmax=0.6), 'grukka': dict(fig=(0.45, 0.55, 0.2, 0.45), vmax=0.55),
                'vaelith': dict(vmax=0.6),
                'korga': dict(fig=(0.47, 0.42, 0.12, 0.36), vmax=0.5, onlyhue=(0.96, 0.09)), 'dawnarchon': dict(fig=(0.49, 0.44, 0.09, 0.3), vmax=0.75, metal='crimson', metalSat=0.42),
                'redwarlord': dict(metal='steelblue', metalV=0.04, metalSat=0.38, fig=(0.58, 0.5, 0.3, 0.66)), 'seraphine': dict(metal='dawn', metalSat=0.5, metalV=0.3, fig=(0.47, 0.58, 0.17, 0.52)), 'snix': dict(fig=(0.43, 0.6, 0.17, 0.34), vmax=0.75, onlyhue=(0.0, 0.13), allcloth=(0.78, 1.4, 0.8))}
        for hid in HEROES:
            cfg = dict(allcloth=VET[CLS[hid]], green=hid in GREEN, fig=FIG.get(hid, (0.5, 0.55, 0.36, 0.62))); cfg.update(VFIX.get(hid, {}))
            im = _skin(gen / f'{SRC.get(hid, hid)}.webp', cfg)
            p = gen / f'skin_{hid}_veteran.webp'; (print('painted, kept', p.name) if (here / 'painted' / (p.stem[5:] + '.webp')).exists() else (im.save(p, 'WEBP', quality=80, method=6), print(p.name)))
        raise SystemExit
    if 'new' in sys.argv:  # Dec 13: new heroes' Veteran looks use make_skins' outlines (PFIG), red-hair and orc-green rules
        import make_skins as _ms
        for hid in NEW:
            cfg = dict(allcloth=VET[CLS[hid]], green=hid in _ms.GRN, fig=_ms.PFIG[hid])
            if hid in _ms.RED: cfg['keepred'] = _ms.RED[hid]
            if hid == 'pell': cfg.pop('allcloth'); cfg['cloth'] = [(0.82, 0.995) + VET['bard']]
            if hid == 'xalthera': cfg.update(metal='teal', metalSat=0.5, metalV=0.3)
            if hid == 'kaelo': cfg.update(vmax=0.62, onlyhue=(0.55, 0.88))
            if hid == 'briar': cfg['allcloth'] = (0.3, 1.1, 1.0)
            if hid == 'kaelo': cfg['allcloth'] = (0.13, 1.3, 1.25)  # bright ochre-yellow (his Gilded skin is red)  # Dec 16: summer green (her own robes are brown)
            im = _ms.skin(gen / f'{hid}.webp', cfg)
            p = gen / f'skin_{hid}_veteran.webp'; (print('painted, kept', p.name) if (here / 'painted' / (p.stem[5:] + '.webp')).exists() else (im.save(p, 'WEBP', quality=80, method=6), print(p.name)))
    for hid in (HEROES if 'oldvet' in sys.argv else []):
        im = veteran(gen / f'{SRC.get(hid, hid)}.webp', FIG.get(hid, (0.5, 0.55, 0.36, 0.62)), CLS[hid], hid in GREEN)
        p = gen / f'skin_{hid}_veteran.webp'; (print('painted, kept', p.name) if (here / 'painted' / (p.stem[5:] + '.webp')).exists() else (im.save(p, 'WEBP', quality=80, method=6), print(p.name)))
    if 'oldvet' in sys.argv: raise SystemExit
    for hid in HEROES:
        im = exalt(gen / f"{SRC.get(hid, hid)}.webp", EXFIG.get(hid) or FIG.get(hid, (0.5, 0.55, 0.36, 0.62)), hid in GREEN, CLS[hid], EXHUE.get(hid), EXA_HERO.get(hid))
        p = gen / f'skin_{hid}_exalted.webp'; (print('painted, kept', p.name) if (here / 'painted' / (p.stem[5:] + '.webp')).exists() else (im.save(p, 'WEBP', quality=80, method=6), print(p.name)))
