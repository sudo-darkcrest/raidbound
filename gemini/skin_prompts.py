# Detailed repaint prompts for every hero skin that is still a code recolour or a SpriteCook edit (Dec 15, 2026).
# Each prompt is an edit of that hero's own painting: same pose, face, companions and background; only the outfit changes.
# make_page.py uses RICH[skin_id] in place of the short generic prompt.

# what is in each hero's painting (kept exactly) and which parts of the outfit change
HERO = {
 'thorgrim': ('Thorgrim Ashbeard, a stocky dwarf ranger with a thick brown beard and a horned helm, aiming a heavy crossbow from a snowy mountain ledge, a grey wolf snarling beside him, pine forests and white peaks behind',
              'his fur cloak, leather and mail armour, helm, bracers and boots', 'his brown beard, face and the grey wolf'),
 'lyssara': ('Lyssara Moonwhisper, an elf mage with long blonde hair, striding across a tower balcony with a crystal-topped staff in one hand and a swirling galaxy of arcane light in the other, a starry violet sky and falling stars behind',
             'her robes, long cloak, sleeves, trim and boots', 'her long blonde hair, pointed ears and face'),
 'grukka': ('Grukka Bloodtusk, a huge orc warrior with a red mohawk and tusks, roaring with a great axe raised in his right hand, in a golden grassland under a hazy amber sky',
            'his spiked shoulder armour, leather and plate harness, belt, loincloth, bracers and greaves', 'his green skin, tusks, red mohawk and face'),
 'hruna': ('Hruna Stormhorn, a minotaur priestess with brown fur and curved horns, holding a carved wooden totem staff, in a windswept grassland under a stormy sky with lightning',
           'her layered robes, striped sash, wraps and charms', 'her brown fur, horns and face'),
 'snix': ('Snix Quickfingers, a small green goblin rogue in a hood, crouched on a slate rooftop with a curved dagger in each hand, a big full moon and a sleeping city at night behind',
          'his hood, cloak, leather armour, belts and boots', 'his green skin, big ears, face and both daggers'),
 'brannoc': ('Brannoc Stonevow, a broad dwarf warrior with a braided red beard and a horned helm, holding a big war hammer and a tall shield with a golden sun emblem, inside a glowing dwarven forge hall',
             'his plate armour, horned helm, tabard, the face of his shield and his boots', 'his red beard, face and war hammer'),
 'tavra': ('Tavra Sunhorn, a tall minotaur paladin with curved horns, in full golden plate, holding a hammer and a round shield, standing in a red-grass field at sunrise with rays of light behind',
           'her full plate armour, helm details, round shield face and cape', 'her horns, fur and face'),
 'zizzik': ('Zizzik Sparkwhistle, a grinning goblin mage with brass goggles on his head, in a singed robe, flicking a wand that throws a swirl of orange fire, inside a cluttered workshop full of rockets and bottles',
            'his robe, sleeves, sash, pouches and boots', 'his green skin, big ears, goggles and grin'),
 'seraphine': ('Seraphine Vale, a human priestess with wavy auburn hair, praying with her hands together, in a cathedral aisle with tall stained-glass windows, white feathers of light floating around her',
               'her long robes, stole, sleeves and trim', 'her auburn hair, face and praying hands'),
 'briar': ('Old Mother Briar, an elderly minotaur druid with grey fur and worn curved horns, leaning on a twisted wooden staff in a mossy green forest, a small sapling treant at her side',
           'her mossy shawl, hooded robes, wraps and charms', 'her grey fur, horns, face and the little treant'),
 'morvane': ('Morvane Ashgrave, a pale human warlock with short black hair and a beard, in a hooded robe, a green fel flame in one hand and an open spellbook in the other, ruined towers under a violet night sky behind',
             'his hooded robe, cloak, trim and belts', 'his face, beard, the green fel flame and the spellbook'),
 'grizzik': ('Grizzik Felspark, a grinning goblin warlock with brass goggles, holding a wand with a green flame, three small red winged imps around him, a volcanic landscape with lava behind',
             'his robe, coat, belts, pouches and boots', 'his green skin, big ears, goggles, the green flame and the imps'),
 'xalthera': ("Xal'thera the Hollow, a tall elf warlock with long silver-white hair and glowing green eyes, both hands raised with green fel fire, green meteors falling from a dark violet sky over ruins behind",
              'her high-collared robes, cloak, gown and trim', 'her face, glowing eyes and the green fel fire'),
 'torvak': ('Torvak Stormcaller, a broad orc shaman with tusks and a white-streaked mohawk, holding a stone-headed axe, lightning crackling from his raised hand, a stormy plain behind',
            'his fur mantle, mail and leather armour, belts and charms', 'his green skin, tusks, mohawk, face, axe and the lightning'),
 'kaelo': ('Kaelo Windwalker, a tall minotaur shaman with brown fur and long curved horns, holding a carved totem staff, two glowing translucent blue spirit wolves beside him, open grassland under a cloudy sky',
           'his robes, sash, wraps and the cloth markings on them', 'his brown fur, horns, face and the blue spirit wolves'),
 'kessa': ('Kessa Wildmane, a human huntress with wild red hair, drawing a longbow, a big spotted wild cat stalking beside her, a moonlit forest behind',
           'her leather and mail armour, fur collar, bracers, belts and boots', 'her red hair, face, the bow and the spotted cat'),
 'drogg': ('Drogg Tuskrider, a big orc hunter with tusks riding a huge brown bear and pointing a long spear forward, a red sky and a battlefield with banners behind',
           'his fur and leather armour, harness and the bear\'s saddle straps', 'his green skin, tusks, face, the spear and the brown bear (the bear keeps its brown fur)'),
 'sylvi': ('Sylvi Thornshot, a wiry elf huntress with short blonde hair under a hood, kneeling to set a steel snare trap, a short bow in her other hand, a sunlit forest clearing behind',
           'her hood, cloak, leathers, bracers and boots', 'her short blonde hair, face, the bow and the trap'),
 'hagra': ('Hagra Bonewhisper, an orc necromancer woman with tusks, holding a staff topped with a horned skull, a hand raised with cold blue light, skeletons rising from a graveyard under a full moon behind',
           'her robes, bone charms, skull necklace and wraps', 'her green skin, tusks, face, the skull staff and the skeletons'),
 'gub': ('Rattlebones Gub, a small hunched goblin necromancer with a toothy grin, holding a crooked wand topped with a small skull, a cloud of sickly green plague gas swirling around him, a misty graveyard behind',
         'his ragged hood, robe and wraps', 'his green skin, big ears, grin, the wand and the green plague gas'),
 'morwen': ('Lady Morwen Duskveil, a pale regal elf necromancer with long white hair and a thin silver crown, both hands glowing with cold teal light, translucent ghosts and skeletons around her in a stone crypt hall',
            'her elegant gown, sleeves, bodice and trim', 'her white hair, crown, face and the ghosts'),
 'pell': ('Pell Merriweather, a cheerful human bard with curly golden hair and a feathered cap, playing a lute, inside a warm tavern with a roaring fireplace',
          'his doublet, cape, cap (keep the feather) and hose', 'his curly golden hair, smile, face and the lute'),
 'brokka': ('Brokka Drumhide, a big minotaur war-drummer with horns, beating a huge war drum with two drumsticks, rings of sound in the air, a war camp under a red sunset behind',
            'his leather harness, belts, wraps and the drum\'s rim and straps', 'his fur, horns, face and the drumsticks'),
 'redwarlord': ('the Warlord of the Red Moon, a towering orc warlord in spiked black plate armour with a horned helm and a long crest, holding a huge axe, a battlefield of countless soldiers under a blood-red moon behind',
                'his plate armour, helm, spikes, pauldrons and cloak', 'his helm\'s shape, the axe and the army'),
 'bryn': ('Bryn Emberbrow, a stout dwarf shaman woman with a thick red braid, holding a stone hammer and a round wooden shield, a burning carved totem on her left and a water-wrapped carved totem on her right, mountains behind',
          'her mail and leather armour, fur trim, belts and the face of her shield', 'her red braid, face, the hammer and both totems'),
 'fenna': ('Fenna Oakenheart, a young elf druid woman with long auburn hair in braids woven with leaves and flowers, holding a living-wood staff, a swirl of green magic from her other hand, a sunlit ancient forest behind',
           'her leaf-trimmed robes, mantle of leaves, sleeves and cloak', 'her auburn braids, flower crown, face and staff'),
 'lirael': ('Lirael Silvertongue, an elf bard with long blonde hair and a thin circlet, playing a silver harp, golden glowing music notes floating around her, a dim magical forest behind',
            'her robes, long flowing sleeves, trim and circlet', 'her long blonde hair, face, the harp and the music notes'),
 'murgo': ('Murgo Thornhide, a huge roaring orc druid with tusks and a black mohawk, a bear-skin cloak with the bear head as a hood on his shoulder, holding a wooden club, a glowing ghostly spirit bear rearing behind him in a dusky forest',
           'his bear-skin cloak, leather armour, spiked shoulder guards, bracers and belts', 'his green skin, tusks, mohawk, face, the club and the spirit bear'),
}
FIX = {'gub': ' In the graveyard, replace any cross-shaped grave markers with plain rounded headstones carved with runes.'}

# what the outfit becomes, per skin
CHANGE = {
 # ---- Market recolours ----
 'brannoc_shadow': 'blackened steel plate with dark iron rivets and a tabard of deep violet; the sun emblem on his shield becomes a dull silver sun on violet',
 'tavra_frost': 'her golden plate becomes polished winter silver with pale ice-blue enamel in the grooves, a little frost on the edges, and her cape turns pale blue',
 'zizzik_jade': 'his singed orange robe is dyed a rich rose magenta with darker plum scorch marks, the trim and pouches turn deep pink-red',
 'seraphine_gilded': 'her white robes and stole are dyed the deep red of a vigil flame, with gold embroidery along the edges',
 'redwarlord_frost': 'his black plate is enamelled a deep blood red with black edges, and his crest and cloak turn dark crimson',
 'briar_frost': 'her robes and shawl turn white and pale silver-blue like the first frost of winter, with frost crystals on the moss',
 'morvane_gilded': 'his robe becomes deep black velvet richly chased with gold thread, gold clasps and gold trim, like a very rich soul-broker',
 'grizzik_gilded': 'his coat and robe become bright gold cloth with gold buttons, gold buckles and gold-rimmed goggles',
 'xalthera_frost': 'her black and violet robes become white starlight and pale ice blue with silver embroidery',
 'xalthera_gilded': 'her robes become black and gold; her trim, collar and charms turn to gold (keep her hair silver-white)',
 'torvak_gilded': 'his garb turns deep red with gilded charms, gold buckles and gold-capped bone ornaments',
 'kaelo_gilded': 'his blue robes become the deep red of a prairie sunset, with the ancestral markings in cream and gold',
 'kaelo_violet': 'his blue robes become the bright green of spring grass on the plains, with the ancestral markings in white',
 'kessa_gilded': 'her leathers become golden tan and sun-gold for the savanna hunt, with bronze buckles',
 'drogg_crimson': 'his furs become blood red and his armour plates blackened iron; the bear\'s harness straps turn black',
 'sylvi_ember': 'her hood and leathers become warm autumn orange and rust, with brown leather straps',
 'hagra_gilded': 'robes of rich tarnished gold with darker bronze folds, while her bone charms, skulls and necklace stay pale bone-white',
 'gub_gilded': 'his hood and robe become gaudy gold cloth with gold trim and little gold coins sewn on',
 'morwen_crimson': 'her gown becomes a deep blood red with black lace trim (keep her crown silver)',
 'pell_emerald': 'his doublet and cape become a rich emerald green with gold trim and his cap matches',
 'pell_sapphire': 'his doublet and cape become a warm saffron yellow with rich brown trim and brass buttons, and his cap matches',
 'brokka_gilded': 'his harness and belts become gilded leather with gold studs, and the drum rim and straps turn gold',
 # ---- SpriteCook edits ----
 'briar_violet': 'her shawl and robes become deep violet and lilac, the moss on them tinted with tiny purple flowers',
 'brokka_shadow': 'his harness and wraps become black leather with dark iron studs, the drum rim blackened iron',
 'bryn_storm': 'her armour becomes storm-grey steel with silver-blue trim and small glowing blue lightning-rune lines',
 'drogg_frost': 'his furs become thick white winter furs and his armour frosted silver-grey (the bear stays brown)',
 'fenna_crimson': 'her robes and leaf mantle become deep crimson and dark red autumn leaves with gold trim',
 'grizzik_crimson': 'his robe becomes a smart crimson coat with gold buttons and black trim',
 'gub_frost': 'his hood and robe become pale frost-blue and white with icicle-fringed edges',
 'hagra_crimson': 'her robes become deep crimson with black trim; the bone charms stay bone-white',
 'kessa_shadow': 'her leathers become black and charcoal with dark violet trim, like a night stalker',
 'lirael_rose': 'her robes become soft rose pink with deeper rose-red folds, rose-gold trim and tiny pink rose blossoms embroidered along the hem; her circlet becomes rose-gold',
 'morvane_void': 'his robe becomes deep void purple and black with faint swirling violet starlight inside the cloth',
 'morwen_frost': 'her gown becomes pale ice blue and white with silver frost patterns (keep her crown silver)',
 'murgo_frost': 'his bear-skin cloak becomes the thick white fur of a polar bear with frost on the fur tips, his leathers pale grey-blue with frosted silver studs, small icicles on the spiked shoulder guards',
 'sylvi_violet': 'her hood and leathers become deep violet and plum with silver buckles',
 'torvak_frost': 'his fur mantle becomes white winter fur and his mail frosted silver with ice-blue charms',
}
# Veteran (level 5) by class, and Exalted (level 10)
VET = {
 'paladin': 'crimson: a crimson tabard or surcoat and crimson-enamelled armour with gold edges',
 'warrior': 'blued steel: dark blue-black tempered steel with bright silver edges and dark blue cloth',
 'ranger': 'deep forest green leathers and cloth with brown straps and bronze buckles',
 'mage': 'rich teal and deep blue-green robes with silver embroidery',
 'priest': 'pale gold and sky blue robes with white trim',
 'rogue': 'venom green: dark green leathers with bright poison-green trim',
 'druid': 'autumn russet: rust-red, amber and brown cloth and leaves',
 'warlock': 'soulflame teal: black robes with glowing teal trim and teal embroidery (any fel fire stays green)',
 'shaman': 'earthcaller ochre: ochre-yellow and clay-red cloth with brown leather',
 'hunter': 'moonhunt night blue: dark night-blue leathers and furs with silver buckles',
 'necromancer': 'bone white: off-white and pale grey robes with darker grey trim',
 'bard': 'midnight blue: a deep midnight blue outfit with silver trim',
}
EXA_HOLY = 'radiant white and gold: gleaming white cloth or enamel with ornate gold trim and engraving, and a soft golden halo of light glowing behind the head'
EXA = {  # Dec 16: each class's Exalted (level 10) look fits the class
 'paladin': EXA_HOLY, 'priest': EXA_HOLY,
 'warrior': 'polished war-gold plate and fittings with deep engraving, a long crimson cloak and crimson cloth, and a faint fiery glow around the figure',
 'ranger': 'moonsilver: pale silver-white leathers and fittings with silver leaf engraving, and a faint glowing spirit-light around any animal companion',
 'hunter': 'moonsilver: pale silver-white leathers and fittings with silver engraving, and a faint glowing spirit-light around any animal companion',
 'mage': 'starlit robes of deep midnight blue embroidered with tiny glowing silver stars, and a few small glowing runes orbiting the hands',
 'rogue': 'black and polished silver: black leathers with bright silver trim and buckles, and thin wisps of dark shadow trailing from the cloak',
 'druid': 'living bark and blossoms: clothing grown of smooth pale bark and fresh green leaves dotted with small white flowers, softly glowing green',
 'shaman': 'storm-blue: deep storm-blue cloth and leather with silver fittings, small arcs of blue lightning crackling around the hands and charms',
 'warlock': 'black and fel-green: black robes edged with glowing fel-green runes and burning sigils, and a small horned crown of green fel fire floating above the head',
 'necromancer': 'lich-lord: black robes over pieces of pale bone armour (bone pauldrons and a bone collar), and a crown of cold blue soulfire floating above the head',
 'bard': 'gold-thread finery: a performer\'s outfit of deep red velvet embroidered all over with gold thread, gold buttons, and a few glowing golden music notes in the air',
}
VET_OVERRIDE = {  # heroes whose own colours already match their class look
 'lirael': 'silver and pale grey robes with darker grey trim',
 'snix': 'nightshade: deep violet leathers and hood with bright poison-green trim and stitching',
 'kaelo': 'bright ochre-yellow robes with black ancestral markings and black trim',
 'briar': 'deep summer green: her shawl and robes in rich leaf green, embroidered and tucked with small bright wildflowers (yellow, white and pink)',
}

def prompt(sid, hero, cls, level, suffix):
    h = HERO.get(hero)
    if not h: return None
    who, garb, keep = h
    if level == 'veteran': ch = VET_OVERRIDE.get(hero) or VET.get(cls)
    elif level == 'exalted': ch = EXA_OVERRIDE.get(hero) or EXA.get(cls, EXA_HOLY)
    else: ch = CHANGE.get(sid)
    if not ch: return None
    return (f'Repaint the attached picture exactly as an alternate colour version of the same card. It shows {who}. '
            f'Keep the same pose, body, composition, lighting and background with its colours unchanged. '
            + (f'Change only {garb}: {ch}. ' if ch.startswith(('his ', 'her ', 'every ', 'its ')) else f'Change only {garb}, to {ch}. ') + f'Keep {keep} exactly as painted.' + FIX.get(hero, '') +
            ' Correct anatomy: exactly two arms, two hands and two legs; anything held stays firmly in the same hand. '
            'Keep the same painted fantasy card-art style with dark ink outlines and rich colour.' + suffix)

EXA_OVERRIDE = {  # heroes whose own colours already match their class's Exalted look
 'drogg': 'sun-gold: bright gold armour plates and fittings, tan-gold furs, and a faint glowing spirit-light around the bear (the bear keeps its brown fur)',
 'kaelo': 'storm-white: robes of white and pale silver-grey with silver fittings and the markings in pale blue, and small arcs of blue lightning crackling around his hands and totem',
}
# painted skins the user wants repainted with the new look (they stay in the game until then)
REPAINT = {'morvane_exalted', 'xalthera_exalted'}
