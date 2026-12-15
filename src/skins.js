/* RAIDBOUND — #45 hero skins: recoloured versions of each hero painting (skins/make_skins.py). Bought in the Market. */
(function (RB) {
  RB.SKIN_PRICE = 400;
  RB.SKINS = {
   "aldric_shadow": {
    "hero": "aldric",
    "name": "Blackguard Aldric",
    "desc": "Obsidian plate with a violet sheen. The crimson cape stays."
   },
   "aldric_gilded": {
    "hero": "aldric",
    "name": "Sunforged Aldric",
    "desc": "Polished gold plate fit for a lord commander."
   },
   "thorgrim_shadow": {
    "hero": "thorgrim",
    "name": "Thorgrim the Black",
    "desc": "Blackened iron helm, mail and crossbow."
   },
   "thorgrim_gilded": {
    "hero": "thorgrim",
    "name": "Goldbeard Thorgrim",
    "desc": "Gilded helm and mail, polished for the feast hall."
   },
   "hruna_shadow": {
    "hero": "hruna",
    "name": "Hruna of the Dusk",
    "desc": "Robes dyed the deep violet of a storm at nightfall."
   },
   "hruna_frost": {
    "hero": "hruna",
    "name": "Hruna Frostcaller",
    "desc": "Pale ice-blue robes and frosted silver charms."
   },
   "lyssara_crimson": {
    "hero": "lyssara",
    "name": "Bloodmoon Lyssara",
    "desc": "Crimson robes embroidered in gold."
   },
   "lyssara_frost": {
    "hero": "lyssara",
    "name": "Frostweave Lyssara",
    "desc": "Robes of pale winter blue."
   },
   "snix_shadow": {
    "hero": "snix",
    "name": "Snix Nightcloak",
    "desc": "A hood and leathers black as a moonless alley."
   },
   "snix_crimson": {
    "hero": "snix",
    "name": "Redcap Snix",
    "desc": "A blood-red hood so everyone knows who robbed them."
   },
   "grukka_shadow": {
    "hero": "grukka",
    "name": "Grukka Ironhide",
    "desc": "Charcoal leathers and black iron spikes."
   },
   "grukka_gilded": {
    "hero": "grukka",
    "name": "Warlord Grukka",
    "desc": "Gold-capped spikes and a golden axe, taken from a king."
   },
   "vaelith_frost": {
    "hero": "vaelith",
    "name": "Moonsilver Vaelith",
    "desc": "Leathers of pale moonlit silver."
   },
   "brannoc_gilded": {
    "hero": "brannoc",
    "name": "Goldvow Brannoc",
    "desc": "A shield-oath sealed in gold."
   },
   "tavra_shadow": {
    "hero": "tavra",
    "name": "Obsidian Tavra",
    "desc": "Her golden plate turned to black glass."
   },
   "korga_frost": {
    "hero": "korga",
    "name": "Frostfang Korga",
    "desc": "Ice-blue steel and a frost-touched bow."
   },
   "zizzik_arcane": {
    "hero": "zizzik",
    "name": "Starweave Zizzik",
    "desc": "His singed orange robe swapped for royal blue."
   },
   "seraphine_shadow": {
    "hero": "seraphine",
    "name": "Seraphine of the Veil",
    "desc": "Black robes of a priestess who walks among the dead."
   },
   "dawnarchon_eclipse": {
    "hero": "dawnarchon",
    "name": "Eclipse Archon",
    "desc": "Radiant plate and wings dimmed to obsidian and violet, like the sun in eclipse."
   },
   "redwarlord_gilded": {
    "hero": "redwarlord",
    "name": "Warlord of the Gilded Moon",
    "desc": "Black plate gilded in plundered gold."
   },
   "vaelith_crimson": {
    "hero": "vaelith",
    "name": "Bloodbloom Vaelith",
    "desc": "Leathers dyed deep crimson."
   },
   "brannoc_shadow": {
    "hero": "brannoc",
    "name": "Brannoc Ironshadow",
    "desc": "Blackened steel and a tabard of deep violet."
   },
   "tavra_frost": {
    "hero": "tavra",
    "name": "Silverhorn Tavra",
    "desc": "Her golden plate turned to winter silver."
   },
   "korga_shadow": {
    "hero": "korga",
    "name": "Korga Nightfang",
    "desc": "Black leathers for hunting under the moon."
   },
   "zizzik_jade": {
    "hero": "zizzik",
    "name": "Rosefire Zizzik",
    "desc": "His singed orange robe dyed rose magenta."
   },
   "seraphine_gilded": {
    "hero": "seraphine",
    "name": "Seraphine of the Red Vigil",
    "desc": "Robes and charms dyed the deep red of a vigil flame."
   },
   "dawnarchon_frost": {
    "hero": "dawnarchon",
    "name": "Archon of the Frozen Dawn",
    "desc": "Radiant plate and wings turned to pale ice-blue silver."
   },
   "redwarlord_frost": {
    "hero": "redwarlord",
    "name": "Warlord of the Blood Moon",
    "desc": "Black plate enamelled blood red."
   },
   "tempestavatar_ember": {
    "hero": "tempestavatar",
    "name": "Avatar of the Ember Storm",
    "desc": "Its storm burns orange, like a wildfire sky."
   },
   "tempestavatar_void": {
    "hero": "tempestavatar",
    "name": "Avatar of the Void Storm",
    "desc": "Its storm crackles deep violet, torn from the night."
   },
   "fenna_frost": {
    "hero": "fenna",
    "name": "Moonglade Fenna",
    "desc": "Leaves and robes silvered by moonlight."
   },
   "fenna_crimson": {
    "hero": "fenna",
    "name": "Bloodthorn Fenna",
    "desc": "Robes the deep red of thorn berries."
   },
   "murgo_frost": {
    "hero": "murgo",
    "name": "Murgo Frostpelt",
    "desc": "Frost-white hides, like a bear of the far north."
   },
   "murgo_gilded": {
    "hero": "murgo",
    "name": "Goldmane Murgo",
    "desc": "Golden hides and gilded claws."
   },
   "briar_frost": {
    "hero": "briar",
    "name": "Frostbough Briar",
    "desc": "Robes white with the first frost of winter."
   },
   "briar_violet": {
    "hero": "briar",
    "name": "Nightbloom Briar",
    "desc": "Robes of deep violet, like flowers that open at night."
   },
   "morvane_gilded": {
    "hero": "morvane",
    "name": "Morvane the Gilded",
    "desc": "Gold-chased robes of a very rich soul-broker."
   },
   "morvane_void": {
    "hero": "morvane",
    "name": "Voidbound Morvane",
    "desc": "Robes of deep void violet."
   },
   "grizzik_gilded": {
    "hero": "grizzik",
    "name": "Grizzik Goldgrin",
    "desc": "Gold coat, gold goggles, gold everything."
   },
   "grizzik_crimson": {
    "hero": "grizzik",
    "name": "Redcoat Grizzik",
    "desc": "A crimson coat to match his imps."
   },
   "xalthera_frost": {
    "hero": "xalthera",
    "name": "Xal'thera of the Pale Star",
    "desc": "Robes of white starlight and pale blue."
   },
   "xalthera_gilded": {
    "hero": "xalthera",
    "name": "Gilded Xal'thera",
    "desc": "Robes, armour and charms of burnished gold. Her hair stays silver-white."
   },
   "torvak_frost": {
    "hero": "torvak",
    "name": "Torvak Frostcaller",
    "desc": "Ice-blue garb and frosted steel."
   },
   "torvak_gilded": {
    "hero": "torvak",
    "name": "Goldtusk Torvak",
    "desc": "Deep red garb and gilded charms."
   },
   "bryn_shadow": {
    "hero": "bryn",
    "name": "Bryn Coalheart",
    "desc": "Coal-black garb and blackened mail."
   },
   "bryn_storm": {
    "hero": "bryn",
    "name": "Bryn Stormbraid",
    "desc": "Storm-blue garb and silver mail."
   },
   "kaelo_gilded": {
    "hero": "kaelo",
    "name": "Kaelo Redwind",
    "desc": "Robes the deep red of a prairie sunset."
   },
   "kaelo_violet": {
    "hero": "kaelo",
    "name": "Kaelo Greenwind",
    "desc": "Robes the green of spring grass on the plains."
   },
   "kessa_shadow": {
    "hero": "kessa",
    "name": "Kessa Shadowmane",
    "desc": "Charcoal leathers for hunting by night."
   },
   "kessa_gilded": {
    "hero": "kessa",
    "name": "Kessa Sunstalker",
    "desc": "Golden leathers for the savanna hunt."
   },
   "drogg_crimson": {
    "hero": "drogg",
    "name": "Drogg Bloodhide",
    "desc": "Blood-red furs and blackened iron."
   },
   "drogg_frost": {
    "hero": "drogg",
    "name": "Drogg Frostride",
    "desc": "White winter furs and frosted steel."
   },
   "sylvi_violet": {
    "hero": "sylvi",
    "name": "Sylvi Duskleaf",
    "desc": "A hood and leathers of dusk violet."
   },
   "sylvi_ember": {
    "hero": "sylvi",
    "name": "Sylvi Emberleaf",
    "desc": "A hood and leathers of autumn orange."
   },
   "hagra_gilded": {
    "hero": "hagra",
    "name": "Hagra Gravegold",
    "desc": "Black robes hung with gilded bones."
   },
   "hagra_crimson": {
    "hero": "hagra",
    "name": "Hagra Bloodbone",
    "desc": "Robes dyed blood red."
   },
   "gub_gilded": {
    "hero": "gub",
    "name": "Gub the Gilded Rat",
    "desc": "Somehow, all of it is gold now."
   },
   "gub_frost": {
    "hero": "gub",
    "name": "Frostbite Gub",
    "desc": "Rags frozen pale blue."
   },
   "morwen_crimson": {
    "hero": "morwen",
    "name": "Morwen Bloodmoon",
    "desc": "A gown of deep blood red."
   },
   "morwen_frost": {
    "hero": "morwen",
    "name": "Morwen Starlace",
    "desc": "A gown of silver-blue starlight."
   },
   "pell_emerald": {
    "hero": "pell",
    "name": "Pell in Emerald",
    "desc": "A doublet of rich emerald green."
   },
   "pell_sapphire": {
    "hero": "pell",
    "name": "Pell in Amethyst",
    "desc": "A doublet of rich amethyst purple."
   },
   "brokka_shadow": {
    "hero": "brokka",
    "name": "Brokka Ashhide",
    "desc": "Ash-black fur and a blackened harness."
   },
   "brokka_gilded": {
    "hero": "brokka",
    "name": "Brokka Golddrum",
    "desc": "A golden harness and gilded drum."
   },
   "lirael_rose": {
    "hero": "lirael",
    "name": "Lirael Rosesong",
    "desc": "Robes of soft rose pink."
   },
   "lirael_gilded": {
    "hero": "lirael",
    "name": "Lirael Goldenvoice",
    "desc": "Robes of shining gold."
   }
  };
})(globalThis.RB);
