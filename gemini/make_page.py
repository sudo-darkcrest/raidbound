# Builds gemini/prompts.html (the Gemini prompt kit). Run: python3 gemini/make_page.py
import sys, json, base64, io, pathlib
here = pathlib.Path(__file__).parent; root = here.parent
sys.path.insert(0, str(here))
from subjects import S, SKINS_PROMPT, REDO, SENTINEL_PROMPT, DBOSS_PROMPT, REDO_EDIT
from PIL import Image
skins = json.load(open(root / 'skins/skins.json'))
in_game = set(json.load(open(here / 'in_game.json')))
refs = pathlib.Path('/mnt/user-data/outputs/gemini_refs')
def thumb(path, w=150):
    im = Image.open(path).convert('RGB'); im.thumbnail((w, w)); b = io.BytesIO(); im.save(b, 'JPEG', quality=70); return 'data:image/jpeg;base64,' + base64.b64encode(b.getvalue()).decode()
style_th = [thumb(refs / f'style_{i+1}.png') for i in range(4)]
HEROES = ['aldric','thorgrim','lyssara','grukka','hruna','snix','vaelith','brannoc','tavra','zizzik','seraphine','korga','dawnarchon','redwarlord','tempestavatar']
hero_th = {h: thumb(refs / f'hero_{h}.png', 120) for h in HEROES}
hero_th['ref_sentinel'] = thumb(refs / 'ref_sentinel.png', 120)
hero_th['ref_gnarlroot'] = thumb(root / 'gen/raw/thw_crush.jpg', 120)
hero_th['ref_gorrash'] = thumb(root / 'gen/raw/bfw_cleave.jpg', 120)
hero_th['ref_hrimgar'] = thumb(root / 'gen/raw/boss_hrimgar.jpg', 120)
from subjects_paths import ASC_PATHS, ASC_LEAD, ASC_TAIL
for h in ASC_PATHS: hero_th['ref_' + h] = hero_th[h] = thumb(root / f'gen/raw/{h}.jpg', 120)
for k in REDO_EDIT: hero_th['ref_' + k] = thumb(root / f'gen/raw/{k}.jpg', 120)
REDO_SEC = 'Redo (do these first, top to bottom)'
PREFIX = 'Painted digital fantasy card art for a high-fantasy collectible card game, matching the style of the attached reference images: rich painterly colour, dark ink outlines, dramatic lighting, lots of detail. '
SUFFIX = ' Wide 16:9 landscape image, full-bleed to every edge. No text, no letters, no logo, no border, no frame, no card layout, no watermark. Do not include any real-world logos, emblems, crests or symbols from existing games, films or brands; invent original designs.'
DBOSS_SEC = 'Dungeon bosses (new: each gets its own picture)'
NEW_SECS = ["New raid: The Ogre's Larder", "New raid treasure: The Ogre's Larder", 'New raid: The Broodmaw Caverns', 'New raid treasure: The Broodmaw Caverns', 'New dungeon: Ravenhold Keep', 'New dungeon: The Frostfang Den', 'New raid: Greywater, the Quarantine City', 'New raid treasure: Greywater, the Quarantine City', 'New dungeon: Stormcrag Aerie', 'New dungeon: Glimmercap Grotto', 'New dungeon: The Twilight Court', 'New dungeon: The Serpent Sun Temple']
ASC_SEC = "Ascended heroes: the Six Paths (attach that hero's painting)"
SKIN_SEC = "Hero skins: Market, 400 gold (attach that hero's painting)"
VET_SEC = "Hero skins: Veteran, hero level 5 (attach that hero's painting)"
EXA_SEC = "Hero skins: Exalted, hero level 10 (attach that hero's painting)"
PATH_SECS = ['New heroes: the Six Paths', ASC_SEC, SKIN_SEC, VET_SEC, EXA_SEC, 'New class: Druid', 'New class: Warlock', 'New class: Shaman', 'New class: Hunter', 'New class: Necromancer', 'New class: Bard', 'The Six Paths: land and guide']
ORDER = [REDO_SEC, *PATH_SECS, *NEW_SECS, 'Land cards (new: 21 resource cards)', DBOSS_SEC, 'Omen: Crypt of the Hollow King', 'Omen: The Molten Spire', 'Omen: The Sunken Cathedral', 'Legendaries', 'Emberfall set (fire, forge and fury)', 'Frostwing set (ice, beasts and the far north)', 'Voidshade set (shadow, stars and secrets)', 'Core set',
         'Raid treasure: Crypt of the Hollow King', 'Raid treasure: The Molten Spire', 'Raid treasure: The Sunken Cathedral', 'Loot card (rare prize)', 'Dungeon under-boss', 'Dungeon boss card: Thornwood Hollow', 'Dungeon boss card: Bloodfang Warcamp', 'Dungeon boss card: The Runebound Vault', 'Summoned creatures & minions', 'Boss cards']
items = []
for k, (grp, subj) in S.items():
    if grp == 'Legendary': sec = ORDER[1]
    elif grp.startswith('Boss card'): sec = 'Boss cards'
    elif grp in ('Summoned creature', 'Boss minion'): sec = 'Summoned creatures & minions'
    elif grp.startswith('New '): sec = grp.split(' (')[0]
    elif grp.startswith('Raid treasure') or grp.startswith('Dungeon boss card') or grp.startswith('Omen'): sec = grp.split(' (')[0]
    else: sec = grp
    theme = '' if grp in ('Legendary', 'Summoned creature', 'Boss minion') else ' Theme: ' + grp + '.'
    it = dict(sec=sec, file=k + '.png', refs='style', have=k in in_game, prompt=PREFIX + 'Subject: ' + subj + '.' + theme + SUFFIX)
    if k in REDO:  # #97: stays in the game until the new picture replaces it
        it.update(sec=REDO_SEC, have=False, redo=True)
        if k.startswith('vis_'): it['refnote'] = 'your new <b>sentinel.png</b> (in the refs folder), plus the 4 style pictures'
        if k == 'fd_claws': it.update(refimg='ref_hrimgar', refnote='<b>ref_hrimgar.png</b> (the Hrimgar boss picture, in your refs folder, shown here) first, plus the 4 style pictures')
        if k in REDO_EDIT:  # #120: an edit of the current painting (attach it first)
            it.update(refimg='ref_' + k, prompt=REDO_EDIT[k] + SUFFIX, refnote=f'<b>ref_{k}.png</b> (the current picture, in your refs folder, shown here) first, plus the 4 style pictures')
    items.append(it)
if 'sentinel' in REDO: items.append(dict(sec=REDO_SEC, file='sentinel.png', refs='style', refimg='ref_sentinel', title='The Iron Sentinel (Vault boss)', have=False, redo=True,
                  refnote='<b>ref_sentinel.png</b> (in your refs folder, shown here), plus the 4 style pictures', prompt=SENTINEL_PROMPT + SUFFIX))
items.append(dict(sec=DBOSS_SEC, file='boss_gnarlroot.png', refs='style', refimg='ref_gnarlroot', title='Elder Gnarlroot (Thornwood Hollow boss)', have='boss_gnarlroot' in in_game,
                  refnote='<b>thw_crush.png</b> (Root Crush, in your refs folder) so it is the same tree giant, plus the 4 style pictures', prompt=PREFIX + 'Subject: ' + DBOSS_PROMPT['boss_gnarlroot'] + '.' + SUFFIX))
items.append(dict(sec=DBOSS_SEC, file='boss_gorrash.png', refs='style', refimg='ref_gorrash', title='Gorrash Bloodfang (Bloodfang Warcamp boss)', have='boss_gorrash' in in_game,
                  refnote='<b>bfw_cleave.png</b> (Savage Cleave, in your refs folder) so he looks like the same orc, plus the 4 style pictures', prompt=PREFIX + 'Subject: ' + DBOSS_PROMPT['boss_gorrash'] + '.' + SUFFIX))
names = {'aldric':'Aldric','thorgrim':'Thorgrim','lyssara':'Lyssara','grukka':'Grukka','hruna':'Hruna','snix':'Snix','vaelith':'Vaelith','brannoc':'Brannoc','tavra':'Tavra','zizzik':'Zizzik','seraphine':'Seraphine','korga':'Korga','dawnarchon':'Archon of the Dawn','redwarlord':'Warlord of the Red Moon','tempestavatar':'Avatar of the Tempest'}
hinfo = json.load(open(root / 'gemini/hero_info.json'))
lvl_skins = json.load(open(root / 'gemini/level_skins.json'))
FUR = {'Minotaur': ', fur, horns', 'Orc': ' (green skin), tusks', 'Goblin': ' (green skin), big ears', 'Dwarf': ', beard'}
def keep(h):
    i = hinfo.get(h, {}); return f"Keep their skin{FUR.get(i.get('race'), '')}, hair, face and expression exactly as painted."
SAME = ('Repaint the attached picture of {who} exactly, as an alternate colour version: keep the same pose, body, face, hair, weapons, any companions or creatures, '
        'the same composition and the same background with its colours unchanged. ')
def hname(h): return hinfo.get(h, {}).get('name', h)
for sid, sk in skins.items():
    h = sk['hero']; base = sid.split('_', 1)[1]
    if base in SKINS_PROMPT and h in HEROES and (('skin_' + sid) in in_game or sid == 'aldric_shadow'):  # the original heroes' first skins: keep the old prompt
        pr = SKINS_PROMPT.get(base, '') + ' Keep the same painted fantasy card-art style.' + SUFFIX
    else:
        pr = SAME.format(who=hname(h)) + 'Change only their clothing, armour, trim and accessories: ' + sk['desc'] + ' ' + keep(h) + ' Keep the same painted fantasy card-art style with dark ink outlines and rich colour.' + SUFFIX
    items.append(dict(sec=SKIN_SEC, file='skin_' + sid + '.png', refs='hero_' + h, title=sk['name'], have=('skin_' + sid) in in_game,
                      refnote="your own painting of this hero (shown here)" + ('' if ('skin_' + sid) in in_game else '; the game shows a recolour of it for now'), prompt=pr))
# Dec 15: detailed prompts for every skin that is still a recolour or a SpriteCook edit (gemini/skin_prompts.py)
import skin_prompts as SP, os as _os
_tt = json.load(open(root / 'gemini/art_tiers.json')); _SC = set(x for k in ('2_credit_edit', '9_credit_edit') for x in _tt.get(k, []))
def mine(sid): return _os.path.exists(root / f'skins/painted/{sid}.webp') and ('skin_' + sid) not in _SC and sid not in SP.REPAINT  # the user's own painting
for it in items:
    if it.get('sec') != SKIN_SEC: continue
    sid = it['file'][5:-4]
    if mine(sid): continue
    rp = SP.prompt(sid, skins[sid]['hero'], hinfo.get(skins[sid]['hero'], {}).get('cls'), None, SUFFIX)
    if rp: it.update(prompt=rp, have=False, refnote='your own painting of this hero (shown here); the game shows ' + ('a SpriteCook edit' if ('skin_' + sid) in _SC else 'a quick recolour') + ' of it for now')
EXALT_LOOK = ('Turn them into their Exalted form: all their armour and metal becomes radiant polished white-gold, their clothing becomes ivory and cream with rich gold trim and embroidery, '
              'small gold details catch the light, and a soft warm golden halo glows behind them. ')
for sid, sk in lvl_skins.items():
    h = sk['hero']; lv = sk['level']
    look = EXALT_LOOK if lv == 10 else 'Change only their clothing, armour, trim and accessories: ' + sk['desc'].replace(' Earned at hero level 5.', '') + ' '
    items.append(dict(sec=EXA_SEC if lv == 10 else VET_SEC, file='skin_' + sid + '.png', refs='hero_' + h, title=sk['name'] + f' (hero level {lv})', have=('skin_' + sid) in in_game and mine(sid),
                      refnote='your own painting of this hero (shown here); the game shows a recolour of it for now',
                      prompt=(None if mine(sid) else SP.prompt(sid, h, hinfo.get(h, {}).get('cls'), 'exalted' if lv == 10 else 'veteran', SUFFIX)) or SAME.format(who=hname(h)) + look + keep(h) + ' Keep the same painted fantasy card-art style with dark ink outlines and rich colour.' + SUFFIX))
for h in HEROES:
    items.append(dict(sec="Ascended heroes (attach that hero's picture)", file='asc_' + h + '.png', refs='hero_' + h, title=names[h] + ' (Ascended)', have=('asc_' + h) in in_game,
                      prompt='Repaint the attached character as an ascended, empowered version of themselves: the same character, face and pose, now wearing grander ornate armour or robes with gold filigree, surrounded by a radiant glowing aura and light rays, floating sparkles, epic and heroic. Keep the same painted fantasy card-art style.' + SUFFIX))
_t = json.load(open(root / 'gemini/art_tiers.json')); SC_EDITS = set(_t.get('9_credit_edit', []) + _t.get('2_credit_edit', []))
for h, (nm, desc) in ASC_PATHS.items():
    items.append(dict(sec=ASC_SEC, file='asc_' + h + '.png', refs='style', refimg='ref_' + h, title=nm + ' (Ascended)' + (' · now a SpriteCook edit' if 'asc_' + h in SC_EDITS else ''), have=('asc_' + h) in in_game and 'asc_' + h not in SC_EDITS,
                      refnote='your own painting of this hero (shown here) first, plus the 4 style pictures',
                      prompt=ASC_LEAD + desc + '.' + ASC_TAIL + SUFFIX))
items.append(dict(sec='The Six Paths: land and guide', file='pack_paths.png', refs='style', title='Booster pack wrapper: The Six Paths (tall 9:16)', have='pack_paths' in in_game,
                  prompt='Painted front of a fantasy booster pack wrapper for a high-fantasy collectible card game, matching the style of the attached reference images: rich painterly colour, dark ink outlines, lots of detail. Tall 9:16 portrait image. Six heroes of six different paths stand together at a crossroads under a violet twilight sky: an elf druid with a staff of living wood, a hooded warlock with green fire in one hand, an orc shaman with lightning around a stone axe, a huntress with a longbow and a lynx at her side, a pale necromancer with a skull-topped staff, and a bard with a lute. Keep the top fifth and the bottom fifth of the picture calm and simple (a logo and a ribbon go there). Correct anatomy: every person has exactly two arms, two hands, two legs and two feet; weapons held firmly by the grip. No text, no letters, no logo, no border, no frame, no watermark. Do not include any real-world logos, emblems, crests or symbols from existing games, films or brands.'))
# Vault items still drawn by code: card backs (tall), table themes (wide) and companions (cut out from a green background)
from subjects import COS
COS_SEC = {'back': 'Vault: card backs (tall 5:7)', 'board': 'Vault: table themes (wide 16:9)', 'pet': 'Vault: companions (on a plain green background)'}
COS_NO = ' No text, no letters, no numbers, no logo, no watermark. Do not include any real-world logos, emblems, crests or symbols from existing games, films or brands; invent original designs.'
COS_PROMPT = {
    'back': 'Painted ornate back of a fantasy trading card for a high-fantasy collectible card game, matching the style of the attached reference images: rich painterly colour, dark ink outlines, lots of fine detail. A perfectly symmetrical design with one large central emblem framed by an ornate decorative border with filigree. Design: {s}. Tall portrait image in a 5:7 ratio (like a playing card), full-bleed to every edge.',
    'board': 'Painted background for the play area of a fantasy card game table, matching the style of the attached reference images: rich painterly colour, dark ink outlines, lots of detail. Cards will be laid on top of it, so keep the middle calm, even and fairly dark, with the richest detail toward the edges and corners. Scene: {s}. Wide 16:9 landscape image, full-bleed to every edge.',
    'pet': 'A cute small companion creature for a fantasy card game, painted in the same style as the attached reference images: rich painterly colour, dark ink outlines. Creature: {s}. Full body, centred, filling most of the picture, on a plain flat solid bright green background (pure #00FF00) with nothing else: no ground, no shadow, no scenery, no green on the creature itself. Square 1:1 image.',
}
for cid, (kind, name, subj) in COS.items():
    items.append(dict(sec=COS_SEC[kind], file='cos_' + cid + '.png', refs='style', title=name, have=('cos_' + cid) in in_game,
                      prompt=COS_PROMPT[kind].format(s=subj) + COS_NO))
tpl = (here / 'page_tpl.html').read_text()
items.sort(key=lambda it: (ORDER.index(it['sec']) if it['sec'] in ORDER else 99, REDO.index(it['file'][:-4]) if it.get('redo') else 0))
html = tpl.replace('__COUNT__', str(len(items))).replace('__HAVE__', str(sum(1 for i in items if i['have']))).replace('__ITEMS__', json.dumps(items)).replace('__VER__', __import__('hashlib').sha1(json.dumps(sorted(in_game)).encode()).hexdigest()[:10]).replace('__HERO__', json.dumps(hero_th)).replace('__STYLE__', json.dumps(style_th)) \
          .replace('__STYLEFIG__', ''.join(f'<figure><img src="{t}" alt="style reference {i+1}">style_{i+1}.png</figure>' for i, t in enumerate(style_th)))
(here / 'prompts.html').write_text(html)
print(len(items), 'items,', sum(1 for i in items if i['have']), 'already in the game')
