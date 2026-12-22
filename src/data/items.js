// Every carryable thing in LOWBELL. Pure data, no DOM.
//
// ITEMS[id] = { id, name, kind, tier, value, stack, desc, ...fields }
//   tier   0 common, 1 good, 2 fine, 3 rare, 4 storied, 5 singular
//   value  in pennies, before haggling
//   region only on things from outside Amberlow (see REGIONS)
// Fields by kind:
//   weapon    dmg, reach (px), speed (swings per second), slot 'hand', style; bows add ammo
//   armour    slot, def, warm, fx?, slots? (extra pack slots)
//   trinket   slot 'charm', fx
//   tool      tool, power, fx?, slot? (worn tools), light? (radius in px)
//   food      heal, stamina, fx?, secs?         potion  heal?, fx, secs
//   fish      size [min,max] cm, where, when, rarity 0..5
//   insect / plant   where, when, rarity         seed  crop
//   book      text (what you read on opening it), teaches? (recipe id), translates?
//   map       shows (place id)                   key   opens (lock id)
//   letter    address?, sealed?, seal?           artefact  era, set?
//   coin      worth                              furniture place (furniture name)
// fx is always an object { stat: amount }; the stats are listed in FX.

export const FX = {
  speed: 'Quicker on your feet (fraction)', dmg: 'Harder blows (fraction)', def: 'Armour', warm: 'Warmth',
  light: 'Light radius (px)', quiet: 'Quieter steps (fraction; negative is louder)', luck: 'Better finds (fraction)',
  fishing: 'Fish bite sooner (fraction)', forage: 'Chance of a second pick (fraction)', mining: 'Faster digging and mining (fraction)',
  haggle: 'Better prices (fraction)', regen: 'Health per second', stam: 'Stamina recovers faster (fraction)', breath: 'Extra seconds under water',
  hear: 'Tiles at which buried bells and hollows can be heard', steady: 'Resist being knocked about (fraction)',
  nightsight: 'See in the dark (0..1)', hushproof: 'Resist the hush (0..1)', cure: 'Cures venom and sickness (flag)',
};
export const REGIONS = ['amberlow', 'evergreen', 'drowned', 'ironspine', 'golden', 'shattered', 'ashen', 'mire', 'imperial', 'frozen', 'verdant', 'silent'];

export const ITEMS = {};
const put = (kind, id, name, tier, value, stack, desc, f) => { ITEMS[id] = { id, name, kind, tier, value, stack, desc, ...f }; };

// ------------------------------------------------------------------ weapons
const W = (id, name, tier, value, dmg, reach, speed, style, desc, x) => put('weapon', id, name, tier, value, 1, desc, { dmg, reach, speed, slot: 'hand', style, ...x });
const BOW = { ammo: 'arrow' };
W('walking_stick', "Walking Stick", 0, 4, 3, 22, 1.7, 'staff', "Ash, iron-shod, notched in inches by whoever had it before you. The notches stop at four feet and then start again.");
W('short_sword', "Short Sword, Parish Issue", 0, 18, 6, 18, 1.8, 'sword', "One per parish, to be signed for and returned clean. The last signature in the log is eleven years old and rather shaky.");
W('bread_knife', "Bread Knife", 0, 5, 4, 12, 2.4, 'dagger', "Ansel Crumb's second best. Somebody has been cutting string with it and he intends to find out who.");
W('hunting_knife', "Hunting Knife", 1, 26, 6, 13, 2.5, 'dagger', "Thornby pattern, hollow-ground, with a notch for every deer that got away. There are a good many notches.");
W('cudgel', "Blackthorn Cudgel", 0, 10, 6, 17, 1.5, 'mace', "Seasoned two winters up a chimney. Somebody has carved SORRY into the business end, backwards, so that it prints.");
W('taproom_poker', "Taproom Poker", 1, 14, 7, 20, 1.6, 'mace', "Has settled eleven arguments and lit four thousand fires. Maudlin would like it back by the weekend.");
W('hay_fork', "Hay Fork", 0, 12, 7, 28, 1.3, 'spear', "Two tines and five foot of ash. Prod every haystack before you lean on it; that is most of farming.");
W('boar_spear', "Boar Spear", 1, 44, 10, 30, 1.2, 'spear', "The crossbar is there to stop the boar walking up the shaft to discuss things.");
W('billhook', "Hedger's Billhook", 1, 30, 9, 19, 1.4, 'axe', "For laying hedges. Every parish has its own shape and will explain, at length, what is wrong with the next parish's.");
W('ash_bow', "Ash Bow", 0, 20, 6, 150, 1.1, 'bow', "Strung by a nine-year-old and better than it has any right to be. The nine-year-old wants a cut.", BOW);
W('yew_longbow', "Churchyard Longbow", 2, 90, 12, 210, 0.9, 'bow', "Six foot of churchyard yew. The tree was asked first, which is still the custom at Much Tolling.", BOW);
W('gatehouse_crossbow', "Gatehouse Crossbow", 2, 120, 18, 200, 0.45, 'bow', "Pulled from an arrow-loop at Hallow Castle, still spanned. It had been aimed at the kitchens.", BOW);
W('shepherds_crook', "Shepherd's Crook", 0, 9, 5, 28, 1.4, 'staff', "Cass Underhay's spare. The hook fits a ewe's neck exactly and most bandits' ankles nearly.");
W('iron_sword', "Iron Sword", 1, 65, 10, 21, 1.6, 'sword', "Corrow Stamp's plain work: no name, no scrollwork. He'll sharpen it free so long as you don't say what blunted it.");
W('reeves_falchion', "Reeve's Falchion", 2, 140, 14, 22, 1.4, 'sword', "Carried in front of the reeve on feast days, padlocked into its scabbard. Halloran Stott has been looking for the key since Lammas.");
W('tollmans_mace', "The Persuader", 2, 95, 14, 19, 1.2, 'mace', "Tollman's mace, with a ledger on a little chain. Last entry: one traveller, unpersuaded, refunded.");
W('cutlass', "Cutter's Cutlass", 2, 110, 12, 19, 1.9, 'sword', "From the ship on the hill. The blade is pitted with salt, sixty miles from any salt.");
W('knell_blade', "Bell-Guard's Sword", 3, 260, 17, 24, 1.4, 'sword', "Four hundred years on watch and never drawn in temper. Towards dusk it leans in your hand, very slightly, at the nearest church.");
W('wick_halberd', "Wick Halberd", 3, 280, 20, 34, 0.9, 'spear', "Too long for any doorway in the castle it came from. Either the doors were taller or the guards never went in.");
W('clapper_maul', "Clapper Maul", 3, 240, 24, 20, 0.8, 'mace', "Someone has fitted a haft to a bell clapper. It is a superb weapon and no curate must ever see it.", { fx: { hushproof: 0.3 } });
W('vergers_wand', "Verger's Wand", 2, 80, 7, 26, 1.8, 'staff', "For parting congregations. A silver church mouse sits on top with its back to you.");
W('last_watch', "Last Watch", 4, 900, 23, 25, 1.5, 'sword', "The captain of the bell-guard was told to hold the stair until relieved. As far as anyone can tell, you are the relief.", { fx: { steady: 0.4 } });
W('ninth_striker', "Striker of the Ninth Hour", 5, 2400, 34, 22, 0.9, 'mace', "A Carillon hammer, made to hit one bell, once a day, for ever. Swing it at anything else and you can feel it being patient with you.", { fx: { hushproof: 0.6, steady: 0.3 } });
W('thornwood_staff', "Thornwood Staff", 2, 85, 9, 28, 1.5, 'staff', "Hedge-thorn from the Evergreen Wilds, still growing. Trim the new shoots on Sundays or it gets ideas.", { region: 'evergreen', fx: { regen: 0.2 } });
W('fluke_axe', "Anchor-Fluke Axe", 2, 130, 16, 20, 1.0, 'axe', "One arm of an anchor, fitted to a pew-end in the Drowned Kingdom. It has never quite dried.", { region: 'drowned' });
W('pit_mattock', "Pit Mattock", 2, 115, 15, 19, 1.1, 'axe', "Stamped VOSK & DAUGHTERS, IRONSPINE. The daughters have been struck twice, to be sure.", { region: 'ironspine', fx: { mining: 0.1 } });
W('harvest_blade', "Harvest Blade", 2, 125, 13, 22, 1.7, 'sword', "On the Golden Expanse they reap in a line a mile long, and nobody walks in front of it. This is why.", { region: 'golden' });
W('half_an_oar', "Half an Oar", 1, 22, 9, 27, 1.2, 'staff', "The other half is on a different island. So, by now, is the man who was rowing.", { region: 'shattered' });
W('fulgurite_dagger', "Lightning-Glass Dagger", 3, 210, 13, 13, 2.6, 'dagger', "Lightning struck the Ashen sand and left this standing up in it. The hilt goes warm the morning before a storm.", { region: 'ashen' });
W('reed_knife', "Reed Knife", 1, 34, 7, 12, 2.8, 'dagger', "For cutting reeds to sing through. In the Mire they hand it to you blade first, and watch what your face does.", { region: 'mire' });
W('heartland_rapier', "Heartland Rapier", 3, 230, 14, 25, 2.1, 'sword', "Comes with a small printed card for the person being stabbed. The Heartland thinks of everything.", { region: 'imperial' });
W('floe_spear', "Floe Spear", 3, 245, 17, 31, 1.2, 'spear', "Narwhal ivory. Begun by a hunter in the Frozen North and finished, the same afternoon, by his grandson.", { region: 'frozen' });
W('blowpipe', "Canopy Blowpipe", 2, 105, 8, 170, 1.4, 'bow', "Nine foot of hollow cane, cut down to something you can take indoors. Whatever happens, do not inhale.", { region: 'verdant', ...BOW });
W('quiet_knife', "Quiet Knife", 3, 220, 12, 13, 2.7, 'dagger', "From the Silent Coast, where even the cutlery keeps its voice down. It makes no sound when dropped. You have tried it on slate.", { region: 'silent', fx: { quiet: 0.3 } });

// ------------------------------------------------------------------ armour
const Ar = (id, name, tier, value, slot, def, warm, desc, x) => put('armour', id, name, tier, value, 1, desc, { slot, def, warm, ...x });
Ar('carrier_cap', "Carrier's Cap", 0, 8, 'head', 1, 1, "Post Office blue, with a pale patch where the badge was. Dogs recognise it and have opinions.");
Ar('straw_hat', "Straw Hat", 0, 5, 'head', 0, 0, "Ida Hobday plaits them of an evening. The pattern round the brim is a field plan, though not of any field she'll name.", { fx: { stam: 0.05 } });
Ar('wool_hood', "Wool Hood", 0, 12, 'head', 1, 3, "Undyed, close-woven, and still holding a little of somebody else's rain.");
Ar('miner_helmet', "Old Patience Helmet", 1, 30, 'head', 3, 1, "Boiled leather with a candle in a socket of clay. The candle has burnt down by exactly one shift.", { fx: { light: 48 } });
Ar('bee_veil', "Bee Veil", 1, 24, 'head', 1, 1, "Keeps out bees and most conversation.");
Ar('kettle_helm', "Kettle Helm", 1, 55, 'head', 5, 0, "Turned upside down it holds six pints, and has.");
Ar('bell_guard_helm', "Bell-Guard's Helm", 3, 240, 'head', 8, 1, "There was nobody in it when it fell over and there's nobody in it now. It still turns to look at doors.", { fx: { hushproof: 0.2 } });
Ar('fur_hat', "Two-Fur Hat", 2, 70, 'head', 2, 7, "Northern trappers wear one fur in and one fur out, and argue over which of them is the hat.", { region: 'frozen' });
Ar('carrier_coat', "Carrier's Coat", 0, 25, 'body', 2, 3, "Eleven pockets, according to the regulations. You have only ever found ten.");
Ar('leather_jerkin', "Cooper's Jerkin", 1, 48, 'body', 5, 2, "Cut for a cooper, so it's strongest where barrels hit you.");
Ar('quilted_jack', "Quilted Jack", 1, 40, 'body', 4, 4, "Stuffed with rag, horsehair and one folded letter, which you can feel but not reach.");
Ar('mail_shirt', "Mail Shirt", 2, 170, 'body', 9, 1, "Nine thousand rings, each closed by hand. The one out of true is under the left arm, and signed.", { fx: { quiet: -0.2 } });
Ar('bell_guard_cuirass', "Bell-Guard's Cuirass", 3, 380, 'body', 13, 1, "Engraved on the inside of the breastplate, where only the wearer could know of it: LISTEN.", { fx: { hushproof: 0.25 } });
Ar('monks_habit', "Habit of the Last Hour", 2, 60, 'body', 2, 5, "Priory pattern. The left sleeve is cut deep enough to hide a lit candle, and is scorched.", { fx: { quiet: 0.15 } });
Ar('winter_coat', "Cold-Weather Coat", 2, 130, 'body', 4, 12, "Issued to carriers on the northern round. This one came back, which is how they knew to change the buttons.");
Ar('oilskin_coat', "Gill's Old Oilskin", 1, 45, 'body', 3, 4, "Water gives up on it at once. Smells have been more persistent.", { fx: { fishing: 0.1 } });
Ar('pewscale_vest', "Pewscale Vest", 3, 290, 'body', 10, 2, "Fish scale stitched over chapel oak by people who saw the water coming and got on with it.", { region: 'drowned', fx: { breath: 10 } });
Ar('wool_breeches', "Wool Breeches", 0, 14, 'legs', 1, 3, "Patched at the knee by three different hands, each neater than the last.");
Ar('leather_leggings', "Hedger's Leggings", 1, 36, 'legs', 4, 2, "Proof against thorn, bramble and most geese. There is a story about the goose.");
Ar('waders', "Waders", 1, 42, 'legs', 2, 3, "Waxed canvas to the armpit. The tide-mark on them is higher than any river hereabouts.", { fx: { fishing: 0.1 } });
Ar('mail_chausses', "Mail Chausses", 2, 120, 'legs', 6, 1, "They sound like a cutlery drawer going downstairs. In the Hushwood they don't, and that's when to worry.", { fx: { quiet: -0.15 } });
Ar('bell_guard_greaves', "Bell-Guard's Greaves", 3, 230, 'legs', 9, 0, "Polished at the shin, worn through at the knee. They knelt a good deal, then, even when they were in there.", { fx: { steady: 0.2 } });
Ar('carrier_boots', "Carrier's Boots", 0, 20, 'feet', 1, 2, "Resoled nine times. There's an argument, which you have lost, about whether they are still the same boots.", { fx: { speed: 0.05 } });
Ar('clogs', "Alder Clogs", 0, 7, 'feet', 1, 1, "You can tell who's coming down a Much Tolling lane by the tune. This pair belonged to somebody hurrying.", { fx: { quiet: -0.1 } });
Ar('hobnail_boots', "Hobnail Boots", 1, 45, 'feet', 3, 2, "Forty nails a side. Good grip on rock, and a very handsome spark on cobbles.", { fx: { steady: 0.15 } });
Ar('fur_boots', "Sealskin Boots", 2, 85, 'feet', 2, 7, "Seal without, hare within. In the North, boots are left to people in wills, and contested.", { region: 'frozen' });
Ar('felt_slippers', "Felt Slippers", 2, 60, 'feet', 0, 3, "Undertenant house shoes. It's thought ill-bred to be heard through one's own floor, it being somebody's ceiling.", { fx: { quiet: 0.4 } });
Ar('dune_sandals', "Dune Sandals", 1, 40, 'feet', 1, 0, "Soles like small tables. You don't so much walk the Golden Expanse as stay on top of it.", { region: 'golden', fx: { speed: 0.08 } });
Ar('work_gloves', "Work Gloves", 0, 11, 'hands', 1, 1, "Stiff with pitch and set to the last owner's grip. He was left-handed and was carrying something heavy.", { fx: { mining: 0.05 } });
Ar('mittens', "Granny Damp's Mittens", 1, 18, 'hands', 0, 5, "Knitted by feel, in the dark, to her own pattern. There's room in each for a second, smaller hand.");
Ar('ringers_gloves', "Ringer's Gloves", 2, 65, 'hands', 2, 2, "Fifty years of rope have worn a groove in the palm you could lay a finger along. Ambrose does, when he thinks he's alone.", { fx: { stam: 0.15 } });
Ar('iron_gauntlets', "Iron Gauntlets", 2, 95, 'hands', 5, 0, "Good for holding a sword and hopeless for holding a cup. Take them off before you sign anything.", { fx: { dmg: 0.05 } });
Ar('carrier_satchel', "Carrier's Satchel", 0, 15, 'back', 0, 0, "Holds seven letters, a heel of bread and the good name of the Imperial Post. The buckle is yours; the rest must go back.", { slots: 12 });
Ar('wool_cloak', "Forester's Cloak", 1, 38, 'back', 1, 5, "Hushwood green. They weave it a shade duller than the trees, so as not to seem to be competing.", { fx: { quiet: 0.1 } });
Ar('oilskin_cape', "Oilskin Cape", 1, 34, 'back', 1, 3, "Folds to the size of a loaf. Has, on at least one occasion, been buttered.");
Ar('quill_cloak', "Thatchback Cape", 3, 210, 'back', 6, 4, "Straw-coloured spines, laid like thatch. Sit still in a field and someone will try to tie you up.");
Ar('pack_frame', "Porter's Frame", 1, 55, 'back', 0, 0, "Ash and withy, rated for two hundredweight or one grandmother. The strap marks suggest the grandmother.", { slots: 24, fx: { speed: -0.05 } });
Ar('ash_veil', "Ash Veil", 2, 90, 'back', 1, 2, "Nine layers of Frontier muslin, each a slightly greyer grey. The innermost still smells of whoever breathed through it.", { region: 'ashen', fx: { cure: 1 } });
Ar('choir_mantle', "Choir Mantle", 2, 100, 'back', 2, 5, "Moss-dyed, with a stone sewn into the hem at every hand's breadth to stop it floating. You didn't think to ask on what.", { region: 'mire', fx: { hushproof: 0.2 } });
Ar('dress_cape', "Postmaster's Dress Cape", 3, 260, 'back', 1, 4, "Worn once a year, to be shouted at by the Crown. The lining has been cried on, in moderation.", { region: 'imperial', fx: { haggle: 0.1 } });

// ------------------------------------------------------------------ trinkets
const Tr = (id, name, tier, value, fx, desc, x) => put('trinket', id, name, tier, value, 1, desc, { slot: 'charm', fx, ...x });
Tr('doorstep_ring', "Doorstep Ring", 0, 12, { luck: 0.05 }, "Left under a step in a twist of paper marked 'for those below'. They sent it back up, cleaned.");
Tr('pocket_plumb', "Pocket Plumb", 1, 30, { hear: 5 }, "Hang it from a finger and it points down, which is a comfort. Over certain floors it points a little to one side.");
Tr('wolf_tooth', "Wolf Tooth", 1, 28, { dmg: 0.08 }, "On a bootlace. The wolf is still alive and, they say, careful about apples.");
Tr('rabbits_foot', "Rabbit's Foot", 0, 10, { luck: 0.08 }, "Lucky for three of its four owners so far, if you count the rabbit.");
Tr('bell_button', "Bell Button", 2, 75, { hushproof: 0.35 }, "Turned from the filings of St Tolleth's bell. Hushlings dislike it out of all proportion to its size.");
Tr('earplugs', "Ambrose's Earplugs", 1, 20, { hushproof: 0.2, hear: -4 }, "Beeswax and lint. Ambrose Knell wore them for fifty years and only began to go deaf when he stopped.");
Tr('pressed_clover', "Five-Leaved Clover", 1, 25, { luck: 0.12 }, "The fifth leaf has been glued on, neatly. The luck seems not to have noticed.");
Tr('hag_stone', "Hag Stone", 1, 32, { nightsight: 0.25 }, "A flint with a hole the river made. Look through it and everything is exactly as it was, only you are less sure.");
Tr('bone_whistle', "Bone Whistle", 1, 24, { stam: 0.12 }, "Gives one note, too high for people. Button, the Underhay dog, would like a word about it.");
Tr('tin_saint', "Tin St Tolleth", 1, 22, { def: 2 }, "Patron of ringers, cellars and anyone who goes back for their hat. Half a thumb tall and bent a little with care.");
Tr('quills_compass', "Quill's Compass", 1, 40, { forage: 0.1 }, "Property of T. Quill, Mapmaker. It points with enormous confidence.");
Tr('wick_locket', "Wick Locket", 2, 95, { light: 40, warm: 1 }, "Opens on a curl of black lamp-wick where the hair should be. Somebody meant to have them relit.");
Tr('cats_bell', "Cat's Bell", 1, 26, { hushproof: 0.25, quiet: -0.15 }, "The collar tag says TREASON. A very small bell, and it has outlasted most of the large ones.");
Tr('miners_tally', "Miner's Tally", 1, 30, { mining: 0.15 }, "Brass, number 61. You hung it up going down and took it with you coming out. This one was still on the hook.");
Tr('inch_cord', "Inch Cord", 1, 28, { steady: 0.25 }, "A knot for every inch the owner's house went down. The last three are tied in a different hand.");
Tr('couriers_garter', "Courier's Garter", 2, 80, { speed: 0.1 }, "Embroidered HASTE, POST, HASTE. The embroiderer ran out of room and finished round the back.", { region: 'imperial' });
Tr('ash_beads', "Ash Beads", 2, 85, { warm: 4, regen: 0.1 }, "Ninety-nine of burnt clay and one of plain wood. The wooden one comes last and is always warm.", { region: 'ashen' });
Tr('tuned_bangle', "Tuned Bangle", 4, 650, { hear: 14, hushproof: 0.3 }, "Strike it and it gives an A, faultless after fifteen centuries. Something a long way under Much Tolling gives it back.");

// ------------------------------------------------------------------ tools
const To = (id, name, tier, value, tool, power, desc, x) => put('tool', id, name, tier, value, 1, desc, { tool, power, ...x });
To('tin_lantern', "Tin Lantern", 0, 25, 'lantern', 1, "Pierced tin and horn windows. It belonged to the carrier before you, whose thumb is still scorched into the handle.", { light: 80 });
To('brass_lantern', "Brass Lantern", 2, 70, 'lantern', 2, "Ship's pattern, slung to stay upright in a gale. It swings in cellars, too, where there oughtn't to be any call for it.", { light: 120 });
To('keepers_lamp', "Keeper's Lamp", 4, 700, 'lantern', 3, "A Wick lamp that has been handed on, set down and carried off by thieves, but so far as the wick can tell never once put out.", { light: 170, fx: { hushproof: 0.2 } });
To('hatchet', "Hatchet", 0, 20, 'axe', 1, "For kindling, and for matters relating to chickens.");
To('felling_axe', "Felling Axe", 1, 48, 'axe', 2, "Rook Aldous whets his on the lodge doorstep, and has very nearly got through the doorstep.");
To('smoor_axe', "Smoor Axe", 3, 210, 'axe', 3, "Forged by one twin and hafted by the other. The balance is perfect and neither will say whose doing that is.");
To('worn_pick', "Worn Pick", 0, 14, 'pick', 1, "Stamped PROPERTY OF THE OLD PATIENCE COMPANY. The company isn't in a position to ask for it back.");
To('iron_pick', "Iron Pick", 1, 55, 'pick', 2, "Good for copper, iron and stubborn cellar floors. Corrow puts his stamp on both cheeks, so it can be sent home from either direction.");
To('ironspine_pick', "Ironspine Pick", 3, 240, 'pick', 3, "It rings when it strikes. In the mountains they stop after the first blow and wait to hear whether anything rings back.", { region: 'ironspine' });
To('spade', "Spade", 0, 21, 'shovel', 1, "Ash shaft, iron tongue. In Amberlow you knock before you dig.");
To('sextons_spade', "Sexton's Spade", 2, 75, 'shovel', 2, "Narrow, long and bright with use. The sexton's rule was six foot and stop, whatever you hear.");
To('quarries_trowel', "Quarrie's Trowel", 2, 40, 'shovel', 1, "A four-inch trowel worn to three. Dr Quarrie says the missing inch is distributed over eleven parishes.", { fx: { luck: 0.15 } });
To('hazel_rod', "Hazel Rod", 0, 8, 'rod', 1, "Stick, string, hook, optimism.");
To('cane_rod', "Split-Cane Rod", 1, 60, 'rod', 2, "Six slivers of cane, planed to a hair and glued. It takes a winter to make and one careless door to finish.");
To('gills_rod', "Gill's Second Rod", 3, 230, 'rod', 3, "For Stillmere, and Stillmere only. Emeric Gill's first rod went in after the Old Reeve and has not been returned.");
To('sickle', "Sickle", 0, 19, 'sickle', 1, "For nettles, reed and herb. It's left-handed, like a surprising number of things that come up out of the ground.");
To('smith_hammer', "Smith's Hammer", 0, 16, 'hammer', 1, "Three pounds. Tib Stamp has filed off PROPERTY OF DAD and not yet put anything in its place.");
To('rope', "Hemp Rope", 0, 10, 'rope', 1, "Sixty feet when bought. Rope shortens with use, as does the patience of the man at the other end.");
To('climbing_irons', "Climbing Irons", 2, 90, 'climb', 1, "Strap-on spikes. The left one is a good deal newer than the right.", { slot: 'feet' });
To('ice_axe', "Step-Cutter", 3, 190, 'climb', 2, "Cuts one step at a time. In the North that's a fortnight's work or done before breakfast, depending on the valley.", { region: 'frozen' });
To('diving_helm', "Diving Helm", 3, 260, 'dive', 1, "Copper, four bolts, one small window. Somebody has polished the glass from the inside.", { slot: 'head', fx: { breath: 90 } });
To('grappling_hook', "Grappling Hook", 2, 110, 'grapple', 1, "Three flukes and a swivel. It was used on the castle twice: once to get in and once, faster, to get out.");
To('tuning_fork', "Tuning Fork", 3, 300, 'lens', 2, "Two tines of pale bronze. Strike it and old metal answers: through brick, through clay, through whatever you'd been told was solid ground.", { fx: { hear: 10 }, reveals: ['bell', 'carillon'] });
To('handbell', "Handbell", 1, 45, 'bell', 1, "School pattern, oak handle. Hushlings fold up at it like washing. As for knellwights, ring it and be ready to stand up straight.", { stuns: ['hushling', 'knellwight'] });
To('reading_glass', "Reading Glass", 1, 38, 'lens', 1, "For small print, splinters and lighting fires. Of the three the small print has done the most damage.");
To('butterfly_net', "Butterfly Net", 0, 9, 'net', 1, "Muslin on a hazel hoop. Pip Sluice will rent it to you, and his terms are worse than the Toll's.");
To('casting_net', "Casting Net", 2, 60, 'net', 2, "Weighted round the hem with lead shot, except in one corner, where there's a chess bishop.");
To('billy_can', "Billy Can", 0, 15, 'cookpot', 1, "Dented to fit a carrier's hip. Everything cooked in it tastes slightly of the previous thing.");
To('cooking_pot', "Cooking Pot", 1, 35, 'cookpot', 2, "Cast iron, three legs, never washed with soap. The bottom quarter-inch is thought to be older than the Crown.");
To('flint_and_steel', "Flint and Steel", 0, 6, 'flint', 1, "With a tin of charred linen for tinder. It was a christening gown, and there were eight children, so it had done its bit.");
To('waterskin', "Waterskin", 0, 11, 'waterskin', 1, "Holds a day's water and gives all of it a faint opinion of goat.");
To('fiddle', "Sill's Old Fiddle", 2, 85, 'fiddle', 1, "The bass string won't hold its note. In the cellar of The Sunk Chimney it slips, every time, to the same wrong one.");
To('hoe', "Hoe", 0, 18, 'hoe', 1, "For weeds. Bartle Hobday's turns up a brick about once a row, and he puts it back.");
To('bronze_hoe', "Bronze-Shod Hoe", 2, 64, 'hoe', 2, "Somebody has shod a hoe with a strip of old green bronze. Things come up quicker behind it, and lean towards the bell.");
To('post_horn', "Post Horn", 0, 14, 'horn', 1, "One blast for arrival, two for departure, three for a fire. The regulations give no signal for lost.");

// ------------------------------------------------------------------ food
const F = (id, name, tier, value, heal, stamina, desc, x) => put('food', id, name, tier, value, 20, desc, { heal, stamina, ...x });
const fx = (o, secs) => ({ fx: o, secs });
F('bread', "Quartern Loaf", 0, 3, 10, 15, "Ansel Crumb's. The cross on top is to let the steam out, or whatever else has got in.");
F('stale_bread', "Yesterday's Bread", 0, 1, 5, 8, "Half price. In Little Tolling they buy it for the ducks, and for wedging doors.");
F('oatcake', "Oatcake", 0, 2, 6, 14, "Will keep a week in a pocket. The pocket is thought to benefit.");
F('cheese', "Lull Cheese", 0, 6, 14, 12, "Washed in river water and turned every Thursday. It slumps a little as it ripens, like everything round here.");
F('blue_cheese', "Cellar Blue", 2, 24, 26, 20, "Ripened in Nether Tolling, in the dark, where they sing to it. They won't tell you what.", fx({ steady: 0.2 }, 120));
F('apple', "Amberlow Pippin", 0, 1, 5, 8, "Wilmot Pellow grows nineteen sorts and can be got to talk about nothing else, and hardly about those.");
F('pear', "Priory Pear", 0, 2, 6, 9, "Hard as a knocker until one particular afternoon in October, and soup by the evening.");
F('blackberries', "Blackberries", 0, 1, 4, 6, "Free to anyone with the sleeves for it.");
F('strawberries', "Strawberries", 0, 3, 6, 8, "Small, warm, gone.");
F('carrot', "Carrot", 0, 1, 4, 6, "It grew round something square on the way down.");
F('turnip', "Turnip", 0, 1, 4, 5, "Has ended two famines and never mentions it.");
F('onion', "Onion", 0, 1, 2, 5, "Thick skins mean a hard winter, says Ida Hobday. This one's dressed for a siege.");
F('leek', "Leek", 0, 2, 3, 6, "Earthed up to keep it white. Amberlow people do this job with a certain fellow feeling.");
F('cabbage', "Cabbage", 0, 2, 5, 6, "Jory Marl has used one as a football, a stool and, in a bad week, a confidant.");
F('potato', "Potato", 0, 1, 3, 5, "Eyes on every side, all of them shut.");
F('pumpkin', "Pumpkin", 0, 6, 8, 8, "Took second at the Much Tolling show. First went to a larger one with somebody's hat still in it.");
F('beans', "Runner Beans", 0, 2, 4, 6, "Orla Pell's have gone up the drainpipe and in at the bedroom window, which is now a perfectly easy height to pick from.");
F('jam', "Bramble Jam", 0, 7, 8, 14, "There's a small fingerprint in the wax seal, and another, more hopeful, in the jam.");
F('roast_chestnuts', "Roast Chestnuts", 0, 4, 10, 14, "Score them first, or they go off like a small war.", fx({ warm: 3 }, 120));
F('baked_potato', "Baked Potato", 0, 3, 12, 14, "Hand-warmer first, supper second.", fx({ warm: 3 }, 150));
F('roast_meat', "Roast Joint", 0, 10, 28, 20, "Rest it, says Ida, for as long as you'd like to be rested yourself.");
F('grilled_fish', "Fish on a Stick", 0, 6, 18, 14, "Burnt at one end, raw at the other, and perfect for about an inch in the middle.");
F('trout_in_oatmeal', "Trout in Oatmeal", 1, 16, 32, 26, "Caught by dawn, fried by seven, lied about by noon.", fx({ fishing: 0.1 }, 240));
F('smoked_eel', "Smoked Eel", 1, 15, 26, 18, "Keeps for a month and lets everyone know it's keeping.", fx({ steady: 0.2 }, 180));
F('fish_pie', "Fish Pie", 1, 18, 38, 28, "Three kinds of fish under one lid, with a pastry tail sticking out at the wrong end.");
F('venison_pie', "Raised Venison Pie", 2, 34, 55, 35, "Stamped with a stag, so that you know. The stag looks as if it didn't.", fx({ dmg: 0.1 }, 240));
F('jugged_rabbit', "Jugged Rabbit", 1, 18, 36, 24, "Slow, dark, and not to be explained to Dot Sluice.");
F('mushroom_stew', "Mushroom Stew", 0, 10, 26, 20, "Every cook in Amberlow has the only proper recipe, and will not eat anybody else's.");
F('pottage', "Everything Pottage", 0, 7, 20, 22, "There's a pot at The Sunk Chimney that hasn't been empty since the reeve before the reeve before this one. This is its grandchild.");
F('nettle_soup', "Nettle Soup", 0, 5, 14, 18, "Tastes green. Perrin Oate serves it to people who've been rude about the turnips.", fx({ cure: 1 }, 1));
F('bone_broth', "Bone Broth", 0, 8, 24, 16, "It sets like glue when it's cold and does much the same job when it's hot.", fx({ regen: 0.3 }, 90));
F('crab_bisque', "Pot-Crab Bisque", 2, 28, 42, 30, "Cooked in the pot it had been living in. There's a neatness to that which you try not to dwell on.", fx({ def: 3 }, 240));
F('dumplings', "Suet Dumplings", 0, 6, 18, 24, "Sinkers, properly made. Nether Tolling holds out for floaters and it has come to blows at weddings.", fx({ steady: 0.25 }, 180));
F('pasty', "Miner's Pasty", 1, 14, 30, 32, "Meat at one end, jam at the other. The crust is a handle, and you leave it on the ledge for whatever does the knocking.", fx({ mining: 0.15 }, 240));
F('underpie', "Underpie", 2, 22, 40, 30, "Nether Tolling's Sunday dish: mushroom and root, with a crust on the bottom only. A lid, they say, is a surface affectation.", fx({ nightsight: 0.3 }, 300));
F('omelette', "Mushroom Omelette", 0, 9, 24, 18, "Two eggs, one pan, no second chances.");
F('boiled_egg', "Boiled Egg", 0, 3, 10, 10, "Four minutes. Smash the shell afterwards, or somebody will go to sea in it.");
F('porridge', "Porridge", 0, 4, 14, 24, "Stirred the way the sun goes round. Below, they stir it the other way, and will show you their reasoning.", fx({ stam: 0.1 }, 180));
F('ploughmans', "Ploughman's Lunch", 0, 12, 30, 30, "Bread, cheese, onion, and a gate to lean on while you look at what's left to do.");
F('apple_pie', "Apple Pie", 1, 20, 28, 28, "Set on a sill to cool. Much Tolling has a by-law about what you're thinking.");
F('jam_tart', "Jam Tart", 0, 5, 10, 18, "One bite for an adult. Eleven for a child who is making it last.");
F('honey_cake', "Honey Cake", 1, 16, 24, 34, "Dark, sticky, baked for wakes. People have been known to enquire after the poorly with a plate in hand.", fx({ luck: 0.08 }, 240));
F('seed_cake', "Seed Cake", 0, 10, 18, 26, "The thing to bring when visiting downstairs. If they offer you a second slice you may ask about the ceiling.", fx({ haggle: 0.08 }, 240));
F('pickled_onions', "Pickled Onions", 0, 6, 6, 14, "Sharp enough to make your ears move.", fx({ hushproof: 0.15 }, 120));
F('carrier_ration', "Carrier's Ration", 0, 8, 16, 30, "Oats, dried meat and lard, pressed into a brick. The Post hasn't altered the recipe in ninety years, nor, by the date on this one, the brick.");
F('funeral_biscuit', "Funeral Biscuit", 0, 4, 8, 12, "Wrapped in black paper and handed out after a burying. The stamp on this one is of a house.");
F('ships_biscuit', "Ship's Biscuit", 0, 3, 8, 16, "From the forward locker of the cutter on the hill. Quite sound, if you tap it first and give them time to leave.");
F('ale', "Sunk Chimney Ale", 0, 4, 4, 16, "Brewed upstairs and cooled in what used to be upstairs.", fx({ warm: 2, steady: -0.1 }, 120));
F('cider', "Pellow's Cider", 0, 5, 5, 18, "Cloudy, flat, and a good deal stronger on the walk home.", fx({ dmg: 0.05, steady: -0.15 }, 150));
F('mead', "Priory Mead", 3, 60, 20, 30, "The monks' last batch. They left off the year and wrote only 'soon'.", fx({ regen: 0.4, hushproof: 0.2 }, 240));
F('tea', "Pot of Tea", 0, 3, 8, 22, "Hot, brown, load-bearing.", fx({ warm: 3, stam: 0.1 }, 180));
F('elderflower_cordial', "Elderflower Cordial", 0, 6, 8, 24, "June, with a cork in it.");
F('hot_milk', "Hot Milk", 0, 6, 12, 12, "With a skin on. Echo, who is eight, will trade you one secret for the skin.", fx({ warm: 4 }, 180));
F('resin_bun', "Resin Bun", 1, 10, 18, 26, "Pine honey, pine nuts, possibly pine. In the Evergreen Wilds you chew forty times, because something is counting.", { region: 'evergreen', ...fx({ forage: 0.1 }, 240) });
F('vestry_cod', "Vestry Cod", 1, 12, 22, 20, "Dried along the pew-backs between tides. Wants soaking overnight and forgiving in the morning.", { region: 'drowned', ...fx({ breath: 8 }, 240) });
F('furnace_loaf', "Furnace Loaf", 1, 11, 20, 28, "Baked in nine seconds at the mouth of an Ironspine smelter. The crust has been used as a door.", { region: 'ironspine', ...fx({ def: 1 }, 240) });
F('date_brick', "Date Brick", 1, 12, 16, 34, "A caravan's breakfast for a week, sawn off by the slice. The saw is included in the price and they check you brought it back.", { region: 'golden' });
F('sea_grapes', "Sea Grapes", 1, 10, 12, 18, "They pop, and taste of very nearly drowning, but pleasantly.", { region: 'shattered', ...fx({ breath: 12 }, 180) });
F('cinder_stew', "Cinder Stew", 2, 20, 34, 24, "The Frontier serves it with a glass of milk, and a second glass of milk to hold.", { region: 'ashen', ...fx({ warm: 10 }, 300) });
F('sung_eel', "Sung Eel", 2, 22, 34, 26, "In the Mire an eel is sung through, not cooked through. The bitter bits are where the cook went flat.", { region: 'mire', ...fx({ hushproof: 0.3 }, 300) });
F('sugar_mouse', "Sugar Mouse", 1, 8, 4, 30, "From a shop by the palace. The tail is string. Everyone eats the string once.", { region: 'imperial', ...fx({ speed: 0.08 }, 90) });
F('long_cake', "Long Cake", 3, 40, 40, 40, "Baked for a wedding in the Frozen North, and still warm. The couple have grandchildren.", { region: 'frozen', ...fx({ warm: 8, regen: 0.2 }, 360) });
F('lantern_mango', "Lantern Mango", 2, 18, 20, 28, "Glows a little when ripe and hums a little when it's over. There are about nine hours in between.", { region: 'verdant', ...fx({ light: 40 }, 300) });
F('samphire', "Samphire", 1, 7, 8, 14, "Salt, green and crisp. On the Silent Coast it's a serious matter to be heard eating it.", { region: 'silent', ...fx({ quiet: 0.1 }, 180) });

// ------------------------------------------------------------------ potions
const Po = (id, name, tier, value, heal, fxo, secs, desc, x) => put('potion', id, name, tier, value, 10, desc, { heal, fx: fxo, secs, ...x });
Po('woundwort_tonic', "Woundwort Tonic", 0, 14, 40, {}, 0, "Bramwell Tansy's standard mixture. It tastes of hedge and works like being shouted at by someone who cares.");
Po('double_tonic', "Double Tonic", 2, 40, 95, {}, 0, "The same again, boiled down by half. So, for a moment, is the patient.");
Po('barkskin_salve', "Barkskin Salve", 1, 28, 0, { def: 6 }, 120, "Rub in before trouble. You'll creak a little on stairs until it wears off.");
Po('fox_tincture', "Fox Tincture", 1, 30, 0, { speed: 0.25 }, 60, "Contains no fox. A fox was, however, consulted, and took some persuading to leave.");
Po('hush_draught', "Hush Draught", 2, 38, 0, { quiet: 0.8 }, 90, "Half a spoon and your boots stop talking. A whole one and so do you, until about Tuesday.");
Po('lamp_drops', "Lamp Drops", 1, 32, 0, { nightsight: 0.8 }, 180, "Two in each eye. The dark gets no lighter, but it does become better company.");
Po('mossbreath', "Mossbreath", 2, 36, 0, { breath: 60 }, 120, "Moss, packed in syrup. Hold it under the tongue and for a minute or so you forget to need air.");
Po('adder_cure', "Adder Cure", 0, 18, 10, { cure: 1 }, 1, "Contains the thing that bit you, in moderation.");
Po('warming_cordial', "Warming Cordial", 1, 22, 5, { warm: 12 }, 300, "Ginger, spirits and a very small amount of chimney.");
Po('ringers_linctus', "Ringer's Linctus", 1, 24, 5, { stam: 0.5 }, 150, "For the throat, the chest and the rope-arm. Ambrose Knell takes his spread on toast.");
Po('loud_syrup', "Loud Syrup", 2, 34, 0, { hushproof: 1, quiet: -0.6 }, 150, "One spoonful and your footsteps can be heard in the next parish. Nothing has ever been able to eat them.");
Po('damps_remedy', "Granny Damp's Own", 3, 65, 30, { regen: 1.5 }, 60, "For chills, rising damp, falling damp and husbands. She won't say which of them is in it.");
Po('magpie_water', "Magpie Water", 2, 45, 0, { luck: 0.35 }, 240, "Rain collected from a magpie's nest. You will find things. Not all of them will have been lost.");
Po('sleepers_milk', "Sleeper's Milk", 4, 300, 60, { hear: 24, quiet: 0.5 }, 180, "White, cold, and no cow was involved. The label, in a Carillon hand, gives the dose as one drop, and doesn't say for whom.");

// ------------------------------------------------------------------ ingredients
const In = (id, name, tier, value, desc, x) => put('ingredient', id, name, tier, value, 50, desc, x);
In('wheat', "Sheaf of Wheat", 0, 2, "Bartle ploughs round the chimney. This grew right up against it, an inch taller than the rest and slightly warm.");
In('barley', "Barley", 0, 2, "Bread, broth or beer. Most parishes put it to a vote and get beer.");
In('oats', "Oats", 0, 1, "Meant for the horse. The horse has noticed the level in the sack.");
In('flour', "Flour", 0, 3, "Stone-ground at Sluice's mill. Nell does her sums on the sacks, and they aren't about flour.");
In('salt', "Salt", 0, 3, "Everybody in Amberlow buys salt and nobody asks where it's dug, which is directly underneath.");
In('sugar', "Sugar Cone", 1, 9, "Loaf sugar in blue paper. The paper gets saved for dyeing, and the string for a drawer full of string.");
In('butter', "Butter", 0, 4, "Stamped with a cow, for the avoidance of doubt.");
In('honey', "Church Honey", 0, 7, "From the hives on St Tolleth's roof. It tastes of lime blossom and, very faintly, of bell.");
In('lard', "Lard", 0, 2, "White, useful, uncomplaining. There ought to be a saint for it.");
In('barm', "Barm", 0, 3, "Living froth off the top of the ale. Ansel's is older than Ansel and was mentioned in his father's will.");
In('vinegar', "Vinegar", 0, 3, "Pellow's cider, after an unhappy summer.");
In('malt', "Malt", 0, 3, "Barley that was allowed to begin and then told to stop. Maudlin says you get used to it.");
In('hops', "Hops", 0, 3, "A pillow of them cures sleeplessness. A barrel does the same, with singing.");
In('potherbs', "Potherbs", 0, 2, "Thyme, sage, and something out of Bramwell Tansy's garden that wasn't labelled.");
In('caraway', "Caraway", 0, 2, "Looks like mouse, tastes like Sunday.");
In('raw_meat', "Raw Meat", 0, 5, "Wants cooking, and before that wants wrapping. The local wolves are decent enough but they aren't saints.");
In('venison', "Haunch of Venison", 1, 12, "By law it belongs to the castle. There's nobody in the castle, or nobody who eats.");
In('rabbit_meat', "Rabbit", 0, 4, "There's never as much rabbit as the fur led you to expect.");
In('fish_fillet', "Fish Fillet", 0, 4, "Lately a fish. Now more of a decision about supper.");
In('egg', "Egg", 0, 1, "Brown, warm, with a feather stuck on as proof.");
In('milk', "Milk", 0, 2, "From the Hobdays' cow, Duchess, who parts with it one squirt at a time and keeps a tally.");
In('ember_pepper', "Ember Pepper", 1, 8, "Grown in hot ash. Pick it with gloves on, then put the gloves down somewhere that isn't wood.", { region: 'ashen' });

// ------------------------------------------------------------------ materials
const M = (id, name, tier, value, desc, x) => put('material', id, name, tier, value, 99, desc, x);
M('log', "Log", 0, 2, "Bark on, and half a nest in the fork.");
M('plank', "Plank", 0, 3, "Sawn at Adze's yard. Joss pencils the name of the tree on the end.");
M('stick', "Stick", 0, 1, "A perfectly good stick. A dog has already had one end of it.");
M('straw', "Straw", 0, 1, "Bedding, roofing, hats. If it's breathing, put it down.");
M('reeds', "Reeds", 0, 1, "Cut at Stillmere. There's a wind in them that carries on for a bit after you've brought them indoors.");
M('stone', "Fieldstone", 0, 1, "The fields grow them, a fresh crop every spring. Bartle says they're coming up; Tam says no, we're going down.");
M('flint', "Flint", 0, 1, "Knaps to an edge you could shave with, once.");
M('clay', "River Clay", 0, 1, "Blue-grey, from the inside bend of the Lull. It already has a thumbprint in it, and a very large one.");
M('brick', "Brick", 0, 2, "Much Tolling red. There's a paw-print baked in the underside; every kiln had its dog.");
M('charcoal', "Charcoal", 0, 2, "Smoor work. Ebb stacks it, Flo fires it, and when it's right it clinks like glass.");
M('nails', "Nails", 0, 2, "Square-cut, sold by the handful. Joss counts them in and counts them out, and it never comes to the same.");
M('glass', "Pane of Glass", 1, 6, "Greenish, with a bubble in the corner. The bubble is some glazier's breath, and he's been dead a century.");
M('wool', "Wool", 0, 3, "Off Cass Underhay's hill flock, with a fair amount of hill still in it.");
M('yarn', "Yarn", 0, 4, "Spun of an evening, to gossip. You can feel the places where it got interesting.");
M('homespun', "Homespun", 0, 9, "Grey as a wet Tuesday and about as hard to wear out.");
M('flax', "Flax", 0, 2, "Blue flower, grey straw, white shirt. In between it's drowned, broken and combed.");
M('thread', "Waxed Thread", 0, 3, "Linen, double-twisted. It'll outlast whatever you sew with it, and probably you.");
M('linen', "Linen", 0, 9, "Every bride in Amberlow weaves nine yards. Eight of them get used.");
M('leather', "Leather", 0, 8, "A year in the oak-bark pit, and you can smell every month of it.");
M('strap', "Leather Strap", 0, 3, "Cut straight, on the second attempt.");
M('deer_hide', "Deer Hide", 0, 7, "Tawny, soft, with one small hole you're welcome to call a good shot.");
M('wolf_pelt', "Wolf Pelt", 1, 16, "Winter coat. In the fur at the neck there's the mark of an old collar.");
M('rabbit_fur', "Rabbit Fur", 0, 3, "Two make a mitten. Three make an argument about whose turn it is to go out.");
M('bear_pelt', "Bear Pelt", 2, 48, "It takes two people to carry and a larger house to put it in.");
M('snake_skin', "Adder Skin", 1, 9, "Shed whole, down to the caps of the eyes. Somewhere there's an adder feeling new.");
M('feather', "Feather", 0, 1, "Grey goose. Writes well, but flies badly on its own.");
M('straw_quill', "Straw Quill", 1, 8, "Off a thatchback: a foot long, hollow and stiff. The thatchers pay over the odds for them and ask you not to say.");
M('bone', "Bone", 0, 1, "Cow. The butcher's mark is a relief.");
M('antler', "Antler", 1, 10, "Dropped in March, so nobody was hurt. One tine has been gnawed by something wanting the salt.");
M('boar_tusk', "Boar Tusk", 1, 9, "Yellow, curved, and chipped on a tree, or a gate, or a gamekeeper.");
M('crab_shell', "Pot-Crab Shell", 1, 7, "It grew to fit a jar. On the inside, raised and backwards, you can read PICKLES.");
M('hush_ear', "Hushling Ear", 2, 22, "Thin as a petal. Hold it up and the room goes quiet. Hold it to your own ear and you can hear the last room it was in.");
M('glow_lure', "Lanternjaw Lure", 2, 26, "Still alight. It looks exactly like the lamp of someone you'd be glad to see.");
M('wight_plate', "Knellwight Plate", 2, 30, "Cold without and warm within, as if somebody had that moment stepped out.");
M('spider_silk', "Spider Silk", 1, 8, "Cellar-spun. It stops sound as well as flies, and the better class of Nether Tolling curtain is made of it.");
M('moth_dust', "Moth Dust", 1, 9, "Rub it on a lens and lamplight goes gold. Breathe it in and you'll find you've gone to stand by a window.");
M('bat_wing', "Bat Wing", 1, 5, "Found, not taken. Softer than any glove, and there's a thumb.");
M('eel_slime', "Eel Slime", 0, 4, "In a jar. With the lid on. Tied down.");
M('tallow_lump', "Tallow", 0, 3, "Mutton fat, rendered twice. Nether Tolling runs on it, and has been known to name a daughter after it.");
M('beeswax', "Beeswax", 0, 6, "Church grade. Smells of summer and obligation.");
M('candle', "Tallow Candle", 0, 4, "Four hours' light. Amberlow houses burn one in the lowest room and don't discuss the expense.");
M('paper', "Rag Paper", 0, 3, "Post Office weight. Held to the light it shows a little bell, and a crack in the bell.");
M('ink', "Oak-Gall Ink", 0, 5, "Goes on pale and blackens overnight, like most news.");
M('resin', "Pine Resin", 0, 3, "Mends anything. It's mending something at this moment, very likely your pocket.");
M('pitch', "Pitch", 0, 4, "Boats, roofs, and one memorable reeve.");
M('glue', "Hoof Glue", 0, 4, "Joss Adze says the smell means it's working. By that measure it has never once been idle.");
M('wire', "Copper Wire", 1, 7, "Drawn through smaller and smaller holes until it gave in.");
M('gear', "Gear Wheel", 1, 14, "Sixty teeth, one missing. Something somewhere hiccups once a minute.");
M('spring', "Clock Spring", 1, 12, "Wound since the Quiet War. Open the box facing away from you.");
M('button', "Bone Button", 0, 1, "Four holes, bone. It's money two streets down, so mind your coat.");
M('madder_dye', "Madder Red", 1, 10, "The root wants three years in the ground and the colour never altogether leaves your hands.");
M('woad_dye', "Woad Blue", 1, 10, "The cloth comes out of the vat yellow and turns blue as you look at it. It still makes the dyers jump.");
M('weld_dye', "Weld Yellow", 1, 10, "The sunniest thing ever got out of a ditch.");
M('lamp_oil', "Lamp Oil", 0, 4, "Pressed from Hobday rapeseed. It burns clean and makes the whole house hungry for toast.");
M('blasting_powder', "Blasting Powder", 2, 32, "One keg, slightly damp, from the stores at Old Patience. DO NOT DROP is painted on the bottom.");
M('arrow', "Arrow", 0, 2, "Goose and ash. Always worth going to look for, which is how most people find most things.", { ammo: true });
M('bait', "Lobworms", 0, 1, "A tin of them, all trying to go down. They'd know.", { fx: { fishing: 0.2 } });
M('sulphur', "Sulphur", 1, 8, "Yellow crust off the Ashen Frontier. The smell is just what you're thinking, and it gets into cheese.", { region: 'ashen' });
M('peat', "Cut Peat", 0, 2, "A slab of extremely old marsh. It burns slowly, and now and then somebody in the smoke hums a line.", { region: 'mire' });
M('copper_ingot', "Copper Ingot", 0, 14, "Pink as a scrubbed face, for about a day.");
M('tin_ingot', "Tin Ingot", 0, 14, "Bend it by your ear and it cries. That's the trade word for it as well.");
M('bronze_ingot', "Bronze Ingot", 1, 34, "Nine of copper to one of tin, or thereabouts. Men have been buried with the thereabouts.");
M('iron_ingot', "Iron Ingot", 0, 18, "Corrow's bar stock. It wants to be a horseshoe and you'll have to be firm with it.");
M('steel_ingot', "Steel Ingot", 2, 46, "Iron that has spent nine days shut in with charcoal and come out changed.");
M('silver_ingot', "Silver Ingot", 2, 80, "Soft and white, with an assay stamp that nobody at the assay office will admit to.");
M('gold_ingot', "Gold Ingot", 3, 220, "Smaller than you'd expect and heavier than you quite believe. Crows aren't interested; that's a myth.");
M('bellmetal_ingot', "Bellmetal Ingot", 3, 150, "Four of copper, one of tin. Put it down carelessly and it hums, and everyone in the room looks at you.");
const G = (region, id, name, value, desc) => M(id, name, 2, value, desc, { region, trade: true });
G('amberlow', 'tolling_damask', "Tolling Damask", 40, "White on white, a pattern of little roofs. You only see it when the cloth is wet.");
G('evergreen', 'tar_soap', "Pine-Tar Soap", 28, "Black, fierce and good for you. The wrapper shows a tree with its arms folded.");
G('drowned', 'drowned_lace', "Drowned Lace", 62, "Worked under water, where the thread will hang wherever you leave it. It has never been known to dry, or to fray.");
G('ironspine', 'rose_salt', "Rose Salt", 36, "Sawn from the mountain in slabs, a pink band to every year. Somebody has licked the year your grandmother was born.");
G('golden', 'saffron', "Expanse Saffron", 70, "Sold by the grain, by people with very small scales and very steady eyes.");
G('shattered', 'split_coral', "Split Coral", 48, "Pink on one side and white on the other since the day the Isles cracked. Divers sell the halves to people who are parting.");
G('ashen', 'cinder_glass', "Cinder Glass", 52, "Blown out of Frontier ash with the smoke still in it. The smoke moves about when you aren't rude enough to stare.");
G('mire', 'bog_oak', "Bog Oak", 44, "Black to the heart and older than any bell. The Mire gives up one trunk a year and is thanked for it by name.");
G('imperial', 'court_silk', "Court Silk", 75, "Imperial purple, worn by licence. The licence is woven into the selvedge, and so is the fine.");
G('frozen', 'slow_ivory', "Slow Ivory", 66, "Scratched with a picture of a ship. Old people there will tell you it's moved a little since they were children.");
G('verdant', 'temple_cocoa', "Temple Cocoa", 46, "The Depths take it bitter, once a year, sitting in front of a bell that nobody may ring. Everyone else adds sugar and lies awake.");
G('silent', 'hush_velvet', "Hush Velvet", 58, "Silent Coast weave. Drop a plate on it. Go on.");

// ------------------------------------------------------------------ ores and gems
const Or = (id, name, tier, value, desc, x) => put('ore', id, name, tier, value, 99, desc, x);
Or('copper_ore', "Copper Ore", 0, 5, "Green outside and pink within. Old Patience gave it up quite readily, at first.");
Or('tin_ore', "Tin Ore", 0, 5, "Heavy, dull, looks like nothing. Men went down a quarter of a mile for it and came up describing it the same way.");
Or('iron_ore', "Iron Ore", 0, 6, "Red enough to paint a barn with, and people do.");
Or('coal', "Coal", 0, 3, "A forest, once. Now and then a lump splits and there's a leaf in it, looking as if it had only just been told.");
Or('silver_ore', "Silver Ore", 1, 26, "White quartz with grey threads. The seam at Old Patience runs as straight as a ruled line, which seams don't.");
Or('gold_ore', "Gold Ore", 2, 70, "Real, for once. Hob Lantern bites everything he picks up and has the teeth to show for it.");
Or('bellmetal_scrap', "Bellmetal Scrap", 2, 40, "A broken curve of bell with two letters on it. You find that you're carrying it carefully.");
Or('star_iron', "Star Iron", 4, 260, "Fell on the Golden Expanse one suppertime. It's the only old thing anyone has ever found by looking up.", { region: 'golden' });
const Ge = (id, name, tier, value, desc, x) => put('gem', id, name, tier, value, 20, desc, x);
Ge('amber', "Amber", 1, 32, "The parish is named for lamplight, not for this. The dealers in Much Tolling let you go on thinking so.");
Ge('quartz', "Cellar Quartz", 0, 14, "Six clean sides, grown in the dark, by nobody, for nothing.");
Ge('garnet', "Garnet", 1, 36, "Dark as old wine. Quarrymen's wives all seem to have a pair, and quarrymen all seem to have no idea.");
Ge('river_pearl', "River Pearl", 1, 45, "Lopsided and faintly pink, out of a Lull mussel. The mussel had plainly put some work in.");
Ge('amethyst', "Amethyst", 2, 60, "Monks carried it to ward off drunkenness. On the evidence of the priory's bottle heap, they kept leaving it in the other habit.");
Ge('jet', "Jet", 1, 30, "Drowned wood, light and warm in the hand. Widow Marl has a whole string of it, and no grave.");
Ge('sapphire', "Sapphire", 3, 140, "The blue of a carrier's coat before its first winter.");
Ge('hearth_opal', "Hearth Opal", 3, 150, "There's a coal alight in the middle. Frontier jewellers won't set one in anything wooden.", { region: 'ashen' });
Ge('ruby', "Pit Ruby", 3, 160, "Ironspine miners call them night-lights. Every shift carries one down in somebody's pocket, and it's nobody's business whose.", { region: 'ironspine' });
Ge('emerald', "Canopy Emerald", 3, 170, "So green that leaves look tired beside it. In the Depths they use the small ones for paths.", { region: 'verdant' });
Ge('frost_diamond', "Frost Diamond", 4, 320, "From the North, where it took even longer.", { region: 'frozen' });
Ge('singing_crystal', "Singing Crystal", 4, 380, "Grown by the Carillon, not cut. Shut two in a drawer overnight and by morning they'll have settled on a chord.");

// ------------------------------------------------------------------ fish
const Fi = (id, name, tier, value, size, where, when, rarity, desc, x) => put('fish', id, name, tier, value, 20, desc, { size, where, when, rarity, ...x });
Fi('minnow', "Minnow", 0, 1, [4, 9], 'river', 'any', 0, "Bait, strictly. But turn it to the light a moment before you decide.");
Fi('gudgeon', "Gudgeon", 0, 2, [9, 16], 'river', 'day', 0, "Will take any hook, at any hour, on any pretext. We all know someone.");
Fi('dace', "Dace", 0, 3, [14, 26], 'river', 'day', 0, "Silver, quick, and always just leaving.");
Fi('roach', "Roach", 0, 3, [15, 32], 'lake', 'any', 0, "Red about the eye, as if it had been up all night worrying about pike.");
Fi('chub', "Chub", 0, 5, [25, 52], 'river', 'day', 1, "Eats cherries, slugs, cheese and small change. This one has a penny in it from the reign before last.");
Fi('perch', "Perch", 0, 6, [18, 42], 'lake', 'day', 1, "Striped like a convict and about as sorry.");
Fi('bream', "Bream", 0, 7, [30, 64], 'lake', 'night', 1, "The size and weight of a tea tray. On still nights you can hear them in Stillmere, bumping along the bottom like furniture being moved.");
Fi('tench', "Tench", 1, 10, [28, 60], 'lake', 'dawn', 2, "The doctor-fish: others are said to rub against it when they're ill. It has the look of someone cornered at parties.");
Fi('grayling', "Grayling", 1, 11, [24, 48], 'river', 'dusk', 2, "It smells of thyme, truly. Somewhere upstream there must be a bank that nobody has found.");
Fi('brown_trout', "Brown Trout", 1, 12, [22, 58], 'river', 'dawn', 2, "Gold flank, red spots, old grudges. The best one lives behind the second pier of the bridge and is known to the vicar.");
Fi('river_eel', "River Eel", 1, 10, [40, 95], 'river', 'night', 2, "On its way to a sea it was born in and has never been asked about.");
Fi('pike', "Pike", 2, 24, [55, 120], 'lake', 'dusk', 3, "All teeth and intention.");
Fi('mirror_carp', "Mirror Carp", 2, 28, [45, 98], 'lake', 'night', 3, "Priory stock, with a few great scales like coins sewn on. The monks counted them in every night, and somebody still leaves crumbs.");
Fi('the_old_reeve', "The Old Reeve", 5, 400, [168, 182], 'lake', 'dusk', 5, "The pike of Stillmere, forty years uncaught, with four hooks in the jaw and a wedding ring. You feel you ought to apologise, and do.");
Fi('blind_loach', "Blind Loach", 0, 6, [7, 15], 'cave', 'any', 0, "No eyes, no colour, no hurry.");
Fi('well_trout', "Well Trout", 1, 14, [16, 34], 'cave', 'any', 1, "Went down a well as an egg and has never seen a bank. Undertenants keep one in the cistern and ask it how the water is.");
Fi('pale_crayfish', "Pale Crayfish", 1, 12, [8, 17], 'cave', 'any', 1, "White as a teacup and about as forgiving as the edge of a broken one.");
Fi('candle_eel', "Candle Eel", 2, 30, [30, 70], 'cave', 'any', 3, "Thin, waxy, and alight at one end, apparently to its own surprise.");
Fi('ceiling_char', "Ceiling Char", 3, 48, [20, 46], 'cave', 'any', 4, "Swims on its back under the roofs of flooded rooms. From where it is, you're the one on the ceiling.");
Fi('needle_gar', "Needle Gar", 1, 16, [30, 75], 'river', 'day', 2, "Hangs upright among sunken pine needles, being one. In the Wilds they cast for twigs and hope.", { region: 'evergreen' });
Fi('pew_flounder', "Pew Flounder", 1, 18, [22, 50], 'sea', 'any', 2, "Lies along the drowned pews facing the pulpit. Both its eyes have come round to one side, for the view.", { region: 'drowned' });
Fi('slag_trout', "Slag Trout", 1, 17, [20, 48], 'river', 'any', 2, "Rust-red, from the warm water below the smelters. Knock on it and it's faintly metallic. So is the taste.", { region: 'ironspine' });
Fi('dust_lungfish', "Dust Lungfish", 3, 55, [40, 90], 'river', 'rain', 4, "Sleeps seven years in dry mud and wakes for one wet night. You've caught it on the night, and it knows.", { region: 'golden' });
Fi('split_wrasse', "Split Wrasse", 2, 26, [18, 40], 'sea', 'day', 2, "Blue on the left, gold on the right, and divided exactly down the nose. The islands are the same.", { region: 'shattered' });
Fi('ember_goby', "Ember Goby", 2, 27, [6, 14], 'spring', 'any', 3, "Lives in water you couldn't put a hand in. It greys as it cools, so keep it by the stove, where it'll lean.", { region: 'ashen' });
Fi('choir_catfish', "Choir Catfish", 2, 30, [50, 130], 'mire', 'dusk', 3, "Joins in, at dusk, a long way below the basses. The singers say it's flat, but never within its hearing.", { region: 'mire' });
Fi('court_goldfish', "Court Goldfish", 3, 60, [12, 30], 'lake', 'day', 4, "Fortieth of its line in the palace pond. It has a title, and won't eat while you're sitting down.", { region: 'imperial' });
Fi('slow_cod', "Slow Cod", 2, 32, [60, 140], 'sea', 'any', 3, "Takes the bait on a Monday. You feel the tug about Thursday.", { region: 'frozen' });
Fi('idol_angelfish', "Idol Angelfish", 3, 58, [10, 24], 'river', 'day', 4, "The fins are gold leaf, put on by a priest with a very small brush. There's a number under the gill and a request to put it back.", { region: 'verdant' });
Fi('mute_mackerel', "Mute Mackerel", 1, 15, [24, 46], 'sea', 'any', 1, "Bars along the back like a stave of music, and not a note on it.", { region: 'silent' });

// ------------------------------------------------------------------ insects and other small lives
const Is = (id, name, tier, value, where, when, rarity, desc, x) => put('insect', id, name, tier, value, 20, desc, { where, when, rarity, ...x });
Is('glow_worm', "Glow-Worm", 1, 9, 'forest', 'night', 2, "A beetle, really: a female one, waiting. The light says here, here, here.");
Is('cabbage_white', "Cabbage White", 0, 2, 'field', 'day', 0, "Weighs nothing. The Hobdays have been at war with it for four generations.");
Is('red_admiral', "Red Admiral", 0, 5, 'meadow', 'day', 1, "Winters in the church roof and comes down for weddings.");
Is('lull_damselfly', "Lull Damselfly", 1, 7, 'water', 'day', 1, "Enamel blue. It'll sit on your float when nothing else will.");
Is('mayfly', "Mayfly", 0, 4, 'water', 'dusk', 1, "Two years as mud and one day as this. Try not to keep it.");
Is('stag_beetle', "Stag Beetle", 1, 12, 'forest', 'dusk', 2, "They wrestle for the stump at dusk. The winner gets the stump.");
Is('deathwatch_beetle', "Deathwatch Beetle", 1, 11, 'house', 'night', 2, "Taps in old beams like a finger on a table. In Nether Tolling they tap back.");
Is('field_cricket', "Field Cricket", 0, 3, 'meadow', 'night', 0, "Sings at its own front door. When they all stop at once it's either you or a hushling, so check which.");
Is('bumblebee', "Bumblebee", 0, 3, 'meadow', 'day', 0, "Late home and covered in evidence.");
Is('ladybird', "Ladybird", 0, 2, 'field', 'day', 0, "Seven spots. You tell her that her house is on fire and she goes. You'd think, by now, that they'd have a system.");
Is('garden_snail', "Garden Snail", 0, 1, 'field', 'rain', 0, "Brought its own cellar.");
Is('cellar_spider', "Cellar Spider", 0, 3, 'cave', 'any', 0, "All leg. Keeps a beautiful ceiling, and trembles at you if you disturb it.");
Is('knell_moth', "Knell Moth", 3, 34, 'crypt', 'night', 4, "It has a bell on its back where others have a skull. It turns up at funerals, and squeaks at the right moments.");
Is('wick_moth', "Wick Moth", 2, 18, 'house', 'night', 3, "Goes round the flame but never in. The monks thought it the only sensible animal, and drew it in all their margins.");
Is('cave_cricket', "Cave Cricket", 1, 6, 'cave', 'any', 1, "Its feelers are twice as long as it is. By the time you notice it, it's been all round you.");
Is('leaf_insect', "Leaf Insect", 2, 20, 'forest', 'any', 3, "It's a leaf until you've paid for it.", { region: 'evergreen' });

// ------------------------------------------------------------------ wild plants and fungi
const Pl = (id, name, tier, value, where, rarity, desc, x) => put('plant', id, name, tier, value, 50, desc, { where, when: 'any', rarity, ...x });
Pl('nettle', "Nettle", 0, 1, 'field', 0, "Grows wherever people used to live. Old carriers read nettles like a street directory.");
Pl('yarrow_sprig', "Yarrow", 0, 2, 'meadow', 0, "Staunches a cut. The shopkeeper was named after it and has roughly the same effect on conversation.");
Pl('water_mint', "Water Mint", 0, 2, 'water', 0, "You'll smell it, look about for it, and find you're standing on it in the stream.");
Pl('comfrey', "Comfrey", 0, 3, 'water', 1, "Knitbone, the old name was. There's a big clump by the smithy, by arrangement.");
Pl('foxglove', "Foxglove", 1, 5, 'forest', 1, "Good for the heart, in either direction.");
Pl('bluebell', "Bluebell", 0, 2, 'forest', 0, "Hushwood children are told not to shake them. They nod in no wind at all, every one of them downhill.");
Pl('poppy', "Poppy", 0, 2, 'field', 0, "Comes up where the ground has been opened.");
Pl('lavender', "Lavender", 0, 3, 'meadow', 0, "Keeps moths out of a drawer and, under the pillow, keeps yesterday out of tomorrow.");
Pl('woundwort', "Woundwort", 0, 3, 'forest', 0, "Square stem, soft leaf, dreadful smell. Bramwell Tansy says all the useful ones have it.");
Pl('meadowsweet', "Meadowsweet", 0, 2, 'water', 0, "Strewn on floors to hide the smell of floors.");
Pl('elderflower', "Elderflower", 0, 2, 'forest', 0, "You ask the tree before cutting. It isn't that it answers. It's that you'd notice if it did.");
Pl('wild_garlic', "Wild Garlic", 0, 2, 'forest', 0, "A whole wood of it, white and green, smelling like a cook's coat.");
Pl('hawthorn_berries', "Haws", 0, 2, 'field', 0, "Never bring the flower indoors, they say. There's no saying about the berry, and nobody seems to have noticed the gap.");
Pl('sloes', "Sloes", 0, 3, 'field', 1, "Wait for the first frost. If you've already bitten one, you needn't have it explained.");
Pl('rosehips', "Rosehips", 0, 2, 'field', 0, "Syrup outside, itching powder inside. Jory Marl knows precisely how far down a collar they need to go.");
Pl('watercress', "Watercress", 0, 2, 'water', 0, "Peppery and cold. It will only grow in water that's going somewhere.");
Pl('mistletoe', "Mistletoe", 1, 9, 'forest', 2, "Don't let it touch the ground when you cut it. It has, after all, managed so far.");
Pl('sill_moss', "Sill Moss", 0, 3, 'house', 1, "Grows on the damp side of a window-sill about a year before the sill goes under. Not a thing to give as a present.");
Pl('woad_leaf', "Woad", 0, 3, 'field', 1, "Looks like a weed with nothing to hide. Crush a leaf and see.");
Pl('madder_root', "Madder Root", 0, 3, 'field', 1, "Red all the way through. Hens fed on it have pink bones, which means that somebody looked.");
Pl('weld_sprig', "Weld", 0, 3, 'meadow', 1, "The brightest yellow in Amberlow has been standing in the ditch this whole time, looking green.");
Pl('field_mushroom', "Field Mushroom", 0, 2, 'field', 0, "They come up in rings. Tam Weatherall says the ring is a wall, and has the measurements.");
Pl('chanterelle', "Chanterelle", 1, 7, 'forest', 2, "Yolk-yellow, smelling of apricots. Nobody who finds them will say where, including, very politely, the curate.");
Pl('ink_cap', "Ink Cap", 0, 3, 'forest', 1, "Turns to ink by evening. If you've anything to say with it, be brief.");
Pl('puffball', "Puffball", 1, 6, 'meadow', 1, "The size of a head. Slice it, fry it, and don't mention that at the table.");
Pl('lamp_cap', "Lamp-Cap", 1, 8, 'cave', 1, "Grows on cellar ceilings, lit from within. Granny Damp keeps a bed of them marked READING.");
Pl('cellar_fern', "Cellar Fern", 1, 6, 'cave', 1, "White as paper. Stand it in the sun and it slowly goes green, as you might on being told something.");
Pl('choir_orchid', "Choir Orchid", 3, 40, 'mire', 4, "Opens if you sing to it. One flat note and that's it shut until next year.", { region: 'mire' });
Pl('fireweed', "Fireweed", 0, 5, 'ash', 0, "The first thing to grow where the Frontier burned. Also the second and the third.", { region: 'ashen' });
Pl('frost_lichen', "Frost Lichen", 2, 18, 'rock', 2, "Puts on an inch a century. In the North it's considered impulsive.", { region: 'frozen' });
Pl('bellvine', "Bellvine", 2, 22, 'jungle', 3, "It has climbed the same bell for a thousand years, and by now it makes its flowers that shape from habit.", { region: 'verdant' });

// ------------------------------------------------------------------ seeds
const Se = (crop, id, name, value, desc) => put('seed', id, name, 0, value, 99, desc, { crop });
Se('wheat', 'wheat_seed', "Seed Wheat", 1, "The Hobdays hold back one sack in nine and sleep above it.");
Se('barley', 'barley_seed', "Seed Barley", 1, "Sow when the soil's warm enough to sit on, bare. Bartle insists on testing this himself.");
Se('oats', 'oat_seed', "Seed Oats", 1, "The surest thing to grow on wet ground, and there is always wet ground.");
Se('turnip', 'turnip_seed', "Turnip Seed", 1, "As fine as gunpowder, and sown with less excitement.");
Se('carrot', 'carrot_seed', "Carrot Seed", 1, "Mix it with sand, sow it thin, and don't say 'carrot' aloud. The fly hears.");
Se('cabbage', 'cabbage_seed', "Cabbage Seed", 1, "Eleven hundred to the packet. One is usually enough.");
Se('onion', 'onion_set', "Onion Sets", 2, "Push them in. In the morning, push them in again. It isn't the birds.");
Se('leek', 'leek_seed', "Leek Seed", 2, "Make a hole with a stick, drop one in, and don't fill the hole. It likes to see out.");
Se('beans', 'bean_seed', "Bean Seed", 2, "Purple and black, like a bishop who has walked into something.");
Se('potato', 'seed_potato', "Seed Potato", 2, "An old potato with ambitions.");
Se('pumpkin', 'pumpkin_seed', "Pumpkin Seed", 3, "Handed over in a twist of paper by last year's winner, who smiled, and said it was the same sort.");
Se('strawberry', 'strawberry_runner', "Strawberry Runner", 3, "A plant on a string, already trying to get away.");
Se('flax', 'flax_seed', "Flax Seed", 2, "Slippery and brown. Sow it barefoot, the old women say, and if you ask why, sow it further off.");

// ------------------------------------------------------------------ books
const Bk = (id, name, tier, value, desc, text, x) => put('book', id, name, tier, value, 1, desc, { text, ...x });
Bk('carillon_primer', "Carillon Primer", 3, 240, "A founder-child's first reader: a picture, a word, a note to hum. The word for 'down' and the word for 'asleep' are the same word.",
  "A for the bell, and the bell is awake.\nB for the bough, and the bough may not break.\nBelow the last letter there is one more picture. It has been coloured in, many times, by small hands, and always in the dark colours.", { translates: 'carillon' });
Bk('carriers_handbook', "The Carrier's Handbook", 0, 6, "Rule 1: the letter goes to the address. Rule 2: the address may have moved. There are forty-one rules and a number of stains.",
  "Rule 7. A carrier does not read the post.\nRule 8. A carrier who has read the post does not say so.\nRule 19. If the door is below ground, knock on the roof. Wait a decent interval. People may be coming up some way.");
Bk('dead_letter_register', "Dead Letter Register", 1, 20, "Every letter the Post has failed to deliver, and why, in Hesper Vane's own hand. One sender appears on nineteen separate lines.",
  "No such street. No such house. House present, street gone. Addressee moved (down). Refused. Refused. Addressee is a hill.\nBeside the nineteen she has not written a reason. She has written: 'again'.");
Bk('bells_of_amberlow', "The Bells of Amberlow", 1, 22, "A ringer's guide to every bell in the region, with weights and temper. One entry has a weight and no tower.",
  "Much Tolling, St Tolleth: eleven hundredweight, sweet, a little sharp before rain.\nLittle Tolling: six hundredweight. Stolen.\nAmberlow, the Low: four hundred tons. I have the figure from my grandfather, who had it from a man who wouldn't sit down while he said it.");
Bk('parish_minutes', "Parish Minutes", 0, 8, "Reeve Stott in the chair. Item nine, the Ground, has been held over to the next meeting since before he was reeve.",
  "Item 7. Geese. Resolved, that there be fewer.\nItem 8. Mr Weatherall asked again to show the meeting his stick.\nItem 9. The Ground. Held over.");
Bk('the_plumb_line', "The Plumb-Line", 0, 5, "Quarterly journal of the Surveyors' Guild, price twopence. This quarter's quarrel is about where you measure from.",
  "Sir, your correspondent gives the fall at Little Tolling as two feet. I ask him: two feet below what? He says, the church. I ask him to go and look at the church.");
Bk('upstairs_a_guide', "Upstairs: A Guide", 2, 48, "Undertenant travel writing. Chapter four, Weather, is marked in pencil as probably invented.",
  "Upstairs people are friendly but do not know when to stop. They have no ceiling, and it tells on them.\nDo not be alarmed by the large lamp. It is put out every evening by someone we were not able to meet.");
Bk('damps_mushrooms', "Granny Damp Her Mushrooms", 1, 26, "Her own drawings, life size. Three of the pages have been eaten, one hopes by mice.",
  "Lamp-Cap. Will read to you if you're patient.\nInk Cap. Good for letters you don't mean to send.\nThis one. Not this one.");
Bk('quills_gazetteer', "Quill's Gazetteer", 0, 7, "Every place in Amberlow, alphabetically, and nowhere near where it says.",
  "CASTLE, Hallow. To the south-west, across the sea.\nSTILLMERE. A large flat field, remarkable for its colour. I lost a boot.");
Bk('psalter_last_hour', "Psalter of the Last Hour", 3, 160, "Eleven of the hours have prayers. The twelfth has a line of music, and one word that the monks have drawn a hand across.",
  "At the eleventh hour we give thanks for the day.\nAt the twelfth we go down, quietly, in our stockings, and we sing the under-part, and we wait, and we come up.\nAt the first hour we count.");
Bk('beasts_with_corrections', "Beasts, with Corrections", 1, 24, "A bestiary with two sets of notes in the margin: one from a scholar, one from somebody who had been bitten.",
  "THATCHBACK. A docile beast of the hayfield. (No.)\nPOT-CRAB. Seldom leaves its jar. (It leaves it when you're asleep, to look at yours.)\nHUSHLING. Eats sound. Keep talking. (Keep singing. It doesn't like a tune, it can't find the end.)");
Bk('hushwood_songbook', "Songs of the Hushwood", 2, 40, "Every page is ruled for music and there isn't a note on any of them. It has been well thumbed.",
  "You turn the pages for some time. Near the back someone has marked a rest, very small, with an arrow to it, and written: lovely.");
Bk('toll_ledger', "Ledger of The Toll", 1, 32, "Income, outgoings and apologies, in Captain Dainty's round hand. The largest sum in it is paid out, every quarter, to nobody named.",
  "Mon. Two carts, one bishop. Bishop let off, having no change.\nTues. Rain. Refunded four pence to a widow.\nQuarter day. Paid, as agreed, for the road to stay where it is. Did not ask again who collects.");
Bk('cutters_log', "Log of the Cutter", 2, 55, "Wind, heading and depth of water, every day for a month. After that the depth of water is nil, for nineteen days, in the same calm hand.",
  "14th. Wind SW, fresh. Eleven fathoms. Cargo quiet.\n15th. Wind SW. Nil fathoms. Cargo ringing.\n16th. Nil fathoms. Mr Hask sent over the side to ask the way, and met a sheep.");
Bk('wick_ledger', "Wick Mint Ledger", 2, 60, "Weight of bells received, weight of coin issued. The columns don't agree. The clerk has circled the difference, which grows.",
  "Received, one bell, Priory: 9 cwt. Issued: 8 cwt 3 qr.\nReceived, one bell, Hallow: 14 cwt. Issued: 12 cwt.\nNote. It is not theft, my lord. We weighed the men. It goes out of the metal when the bell stops.");
Bk('wrays_notes', "Wray's Field Notes, vol. II", 2, 70, "Volume one is about rivers. This one is about staying.",
  "Day 3. Passage trends down and east. I have charted it carefully.\nDay 9. They gave me soup.\nDay 40. I've stopped putting north on things. Nobody here uses it, and I find I don't miss it.");
Bk('ringers_diary', "A Ringer's Diary", 2, 50, "Forty years of Ambrose Knell, one word a day: 'Rang.' On a single evening, eleven years back, there are two.",
  "Rang.\nRang.\nRang.\nRang. Answered.\nRang.");
Bk('oates_cookery', "Oate's Cookery", 0, 9, "Perrin Oate's notebook. Every recipe ends with 'or whatever there is'.",
  "Take a hen, or whatever there is.\nMaudlin says a menu should not contain the word 'probably'.");
Bk('constant_lodger', "The Constant Lodger", 0, 7, "A novel, much borrowed. Somebody has torn out the last page and written it better.",
  "...and he looked at the wallpaper, and the wallpaper, at last, looked away. THE END.\n(In pencil:) He pays the rent. She takes the stairs down. They have eleven happy years and one bad one. THE END.");
Bk('tide_tables', "Tide Tables", 2, 45, "High and low water, to the minute, for a Silent Coast harbour that isn't on any chart. They run ninety years ahead and then stop.",
  "The last entry reads: High water, 6.14. Low water, ----.", { region: 'silent' });

const Pg = (recipe, name, value, desc, x) => put('book', 'page_' + recipe, "Page: " + name, 1, value, 1, desc, { teaches: recipe, ...x });
Pg('venison_pie', "Raised Venison Pie", 24, "Torn from the kitchen-book at Hallow Castle. The quantities are for two hundred. Someone has pencilled beside them: '4'.");
Pg('pasty', "Miner's Pasty", 16, "Copied off a slate at Old Patience by somebody's widow. 'Jam END' is underlined twice.");
Pg('underpie', "Underpie", 24, "Ember Nethercott's own, given with reluctance. 'No lid' is written at the top, in the middle and at the bottom.");
Pg('mead', "Priory Mead", 45, "Out of the cellarer's book. The last line of the method isn't a quantity but a time of day.");
Pg('honey_cake', "Honey Cake", 18, "Found folded small in a hymnal, marking the burials.");
Pg('crab_bisque', "Pot-Crab Bisque", 24, "Step one: make certain of the jar.");
Pg('hush_draught', "Hush Draught", 36, "Mother Lichen's hand. She has left a gap where one word ought to be, and when you read it aloud, so do you.");
Pg('lamp_drops', "Lamp Drops", 30, "Written so small that you'd need the drops to read it.");
Pg('mossbreath', "Mossbreath", 34, "A diver's recipe. The page has been soaked several times and dried once.");
Pg('magpie_water', "Magpie Water", 40, "Stolen from Bramwell Tansy. It says so on the back, in Bramwell Tansy's writing.");
Pg('damps_remedy', "Granny Damp's Own", 55, "One ingredient is blacked out. Hold it up to a strong light and it says 'more of the first one'.");
Pg('fox_tincture', "Fox Tincture", 28, "Begins with a stern paragraph addressed to the fox.");
Pg('loud_syrup', "Loud Syrup", 32, "WRITTEN ENTIRELY IN CAPITALS.");
Pg('quill_cloak', "Thatchback Cape", 60, "A master thatcher's pattern. The diagram is plainly of a roof, with armholes.");
Pg('clapper_maul', "Clapper Maul", 70, "Unsigned. The apology takes up most of the sheet.");
Pg('steel_ingot', "Blister Steel", 50, "Ironspine method, in Vosk family shorthand. The part about timing is a song, and it's the third verse that matters.");
Pg('bellmetal_ingot', "Bellmetal", 80, "Founder's notes, copied from something far older by somebody who didn't know what the numbers were.");
Pg('grappling_hook', "Grappling Hook", 45, "Drawn by the quartermaster of the Toll. Pinned to it is a receipt for the drawing.");
Pg('felt_slippers', "Felt Slippers", 34, "Undertenant pattern, for feet a size smaller than yours. There's a kind note in the margin about that.");
Pg('bell_button', "Bell Button", 40, "Tib Stamp's own design. It shows a button, a bell, a button and a tick.");
Pg('blasting_powder', "Blasting Powder", 42, "The last third of the page is missing, and what's left has a brown edge.");
Pg('handbell', "Handbell", 38, "Ambrose Knell on small bells. He's written the note it should give as a row of dots, getting closer together.");

// ------------------------------------------------------------------ maps
const Ma = (id, name, tier, value, shows, desc, x) => put('map', id, name, tier, value, 1, desc, { shows, ...x });
Ma('map_amberlow', "Post Office Map of Amberlow", 0, 10, 'amberlow', "Correct as of sixteen years ago, when the hills were a foot taller.");
Ma('quills_map', "Quill's Amberlow", 0, 6, 'quills_mistakes', "Beautifully drawn. North is wherever he happened to be facing.");
Ma('wrays_survey', "Wray's River Survey", 2, 60, 'the_swallow', "The Lull from spring to Swallow, sounded every ten yards. Past the Swallow the pencil carries on, quite steadily, off the edge of the sheet.");
Ma('mine_plan', "Plan of Old Patience", 1, 35, 'old_patience', "Five levels in ink. A sixth in pencil, rubbed out, by someone who pressed too hard for it to go.");
Ma('castle_plan', "Hallow Castle, Kitchen Copy", 1, 38, 'hallow_castle', "Drawn for the cooks. Every room is labelled with how far it is from the soup.");
Ma('nether_plan', "Street Plan of Nether Tolling", 2, 50, 'nether_tolling', "You have to hold it over your head to read it.");
Ma('cutters_chart', "Cutter's Chart", 2, 65, 'ship_on_the_hill', "The last fix puts the ship exactly where you found it. The chart shows the coast as two miles off.");
Ma('toll_map', "Captain Dainty's Rounds", 1, 25, 'toll_camp', "Every pitch the Toll keeps, with hours, tea breaks and a courteous note of when nobody will be minding the chest.");
Ma('floor_rubbing', "Floor Rubbing", 2, 55, 'priory_crypt', "Charcoal on paper, from the floor of the Priory of the Last Hour. The worn place in the middle is a door, seen from above.");
Ma('map_scrap', "Corner of a Map", 1, 20, 'buried_cache', "A dotted line, half a cross, and a note in brown ink: 'under the second roof, not the first'.");
Ma('bottle_map', "Map in a Bottle", 2, 60, 'lost_island', "An island, drawn from memory by someone who'd have paid a good deal to lose it.", { region: 'shattered' });
Ma('mosaic_map', "Mosaic Map", 4, 480, 'twelve_bells', "Twelve cities in glass and gold with one line running through them all. From across the room it's a stave.");

// ------------------------------------------------------------------ keys
const Ke = (id, name, tier, value, opens, desc, x) => put('key', id, name, tier, value, 1, desc, { opens, ...x });
Ke('brass_key', "Small Brass Key", 0, 8, 'small_lock', "Fits something. Trying it in everything is a perfectly respectable method.", { stack: 9 });
Ke('church_key', "St Tolleth's Key", 1, 10, 'st_tolleth', "Nine inches of iron. Ambrose lends it freely and asks after it as you would a relative.");
Ke('tithe_barn_key', "Tithe Barn Key", 0, 10, 'tithe_barn', "Dr Quarrie has tied on a label reading MUSEUM, and a second, smaller label: 'eventually'.");
Ke('sunk_chimney_key', "Lower Cellar Key", 1, 10, 'sunk_chimney_cellar', "For the cellar beneath the cellar of The Sunk Chimney. The tag says 'not the brown door', so there's a brown door.");
Ke('little_tolling_key', "Belfry Key, Little Tolling", 1, 10, 'little_tolling_belfry', "For a belfry with nothing in it. Orla Pell has kept it oiled for three years.");
Ke('damper_key', "Damper Key", 1, 12, 'wheat_chimney', "An iron flue-key, dropped in the wheat beside Bartle's chimney. The soot on it is this week's.");
Ke('hallow_gate_key', "Hallow Gate Key", 1, 18, 'hallow_gate', "The gate fell down two hundred years ago. The key still turns in it beautifully.");
Ke('hallow_stair_key', "Third Stair Key", 2, 30, 'hallow_third_stair', "The bow has been worn thin by a thumb, and quite recently.");
Ke('patience_key', "Winding-House Key", 1, 18, 'old_patience_winding', "Wired to it is a brass tag: IF BELL RINGS FROM BELOW, DO NOT SEND CAGE.");
Ke('priory_key', "Prior's Key", 2, 30, 'priory_crypt', "One ward cut for each of the twelve hours, and then one more.");
Ke('cutter_cabin_key', "Cabin Key", 2, 28, 'cutter_cabin', "Brass, and green with a sea that isn't here.");
Ke('toll_strongbox_key', "Strongbox Key", 1, 22, 'toll_strongbox', "Captain Dainty's. There's a ribbon on it so that it won't be lost, and a deposit on it so that it will be returned.");
Ke('nether_door_key', "Nether Tolling Latchkey", 2, 20, 'nether_lodgings', "Lent, not given. The tag has your name, then 'upstairs', underlined, not unkindly.");
Ke('tone_key', "Tone Key", 4, 350, 'carillon_door', "Carillon work: no teeth, only a curve. You don't turn it. You strike it, and the door considers.");

// ------------------------------------------------------------------ letters
const Le = (n, name, seal, address, desc) => put('letter', 'letter_' + n, name, 2, 0, 1, desc, { address, sealed: true, seal, dead: n });
Le(1, "Letter for Mrs Pell", 'madder', "Mrs Orla Pell, The Last House, Little Tolling", "Stamped RETURN, NO SUCH STREET, by somebody who can't have gone to look.");
Le(2, "Letter for the Chimney", 'russet', "The Occupant, The Chimney, Bartle's Wheat", "No house number. No house. The envelope smells, a little, of someone's supper.");
Le(3, "Letter for the Keeper", 'bronze', "The Keeper of the Low Bell, beneath the Bell", "It doesn't say which bell. It's a good deal heavier than its paper.");
Le(4, "Letter for E. Wray", 'woad', "E. Wray, Wherever the River Goes In", "Damp, though the rest of the satchel is dry. The ink has run, all in the one direction.");
Le(5, "Letter for the Captain", 'teal', "The Captain, The Ship on the Hill", "White with salt along the fold. It has come a long way inland to be as salty as that.");
Le(6, "Letter for the Tenant", 'plum', "Tenant, Third Stair Down, Hallow Castle", "The stamp is four hundred years out of date, and some clerk has accepted it anyway.");
Le(7, "Letter to Myself", 'ink', "To myself, when I come back", "The handwriting is yours. You would remember writing it.");
const Lt = (id, name, tier, value, desc, x) => put('letter', id, name, tier, value, 1, desc, { sealed: false, ...x });
Lt('toll_receipt', "Receipt from The Toll", 0, 1, "For the use of one road. Signed, stamped and numbered, and good until the next bandit.");
Lt('notice_to_quit', "Notice to Quit", 1, 6, "Served on a house, not its tenants, requiring it to stop going down. Three reeves have signed it, one after another.");
Lt('unsent_letter', "Unsent Letter", 1, 5, "'My dear Ambrose,' it begins, and there it ends. It has been unfolded and refolded until it's nearly four letters.");
Lt('rent_demand', "Account Rendered", 1, 6, "From Below, to Above. Footsteps, four hundred years of. Dripping. One piano.");
Lt('tams_tally', "Tam's Tally", 1, 6, "Tam Weatherall's figures for Little Tolling, week by week. This month's is in red. He'd have had to go out and buy red.");
Lt('yarrows_card', "Birthday Card, Not Sent", 1, 4, "From Yarrow to her mother, signed, stamped, and dated two years ago. The distance is a mile and a quarter.");
Lt('isles_postcard', "Postcard from the Isles", 1, 5, "'Weather lovely. Island moved again. Will write when we know where we are.'", { region: 'shattered' });

// ------------------------------------------------------------------ artefacts
const Af = (era, set, id, name, tier, value, desc) => put('artefact', id, name, tier, value, 5, desc, set ? { era, set } : { era });
Af('crowned', 'doorstep', 'old_house_key', "Doorstep House-Key", 0, 14, "Buried under the step for those below, with a label tied on: 'kettle's on the left'.");
Af('crowned', 'doorstep', 'childs_shoe', "Child's Shoe", 1, 22, "Bricked into a chimney breast for luck. Left foot only. They never hide the pair.");
Af('crowned', 'doorstep', 'bearded_jug', "Bearded Jug", 1, 30, "Salt-glaze, with a scowling face. It was buried upside down and full of pins, which is the correct way.");
Af('crowned', 'doorstep', 'door_knocker', "Door Knocker", 1, 26, "A hand holding a ball. You found it at knee height, on a wall, and somebody had been polishing it.");
Af('crowned', 'hearth', 'clay_pipe', "Clay Pipe", 0, 8, "The bowl is a portrait of some reeve. The stem has been chewed by somebody with something on their mind.");
Af('crowned', 'hearth', 'bone_comb', "Nit Comb", 0, 9, "Fine-toothed on both sides. History tends to leave this sort of thing out.");
Af('crowned', 'hearth', 'lead_horse', "Lead Horse", 0, 12, "One leg has been mended with a dab of pewter, very carefully, by someone with large hands.");
Af('crowned', 'hearth', 'silver_thimble', "Silver Thimble", 1, 24, "Pitted by ten thousand stitches. Scratched inside, with the needle: 'nearly done'.");
Af('crowned', 'parish', 'measuring_stick', "Measuring Stick", 1, 28, "Notches an inch apart with a date to each: five hands, one family. The last date hasn't happened yet.");
Af('crowned', 'parish', 'chimney_shard', "Chimney-Pot Shard", 0, 10, "Dug up at four feet. The soot is on the outside.");
Af('crowned', 'parish', 'flood_medal', "Sinking Medal", 1, 32, "For services on the night Nether Street went under. By the date, it was struck in advance.");
Af('crowned', 'parish', 'mail_badge', "Old Mail Badge", 1, 34, "Imperial Post, the pattern before last. The motto then was WE WILL FIND YOU. It was felt to strike the wrong note.");
Af('crowned', 'parish', 'tenants_rent_book', "Tenant's Rent Book", 2, 55, "Paid weekly and stamped weekly for a hundred and sixty years, all in the one hand.");
Af('wick', 'lights', 'wick_candlestick', "Wick Candlestick", 1, 40, "Pewter, for a candle as thick as your wrist. The drips down one side are still soft.");
Af('wick', 'lights', 'kings_snuffer', "King's Snuffer", 2, 75, "Silver. By law only the king could put out a light, and he kept a man for it.");
Af('wick', 'lights', 'hour_candle', "Hour Candle", 2, 60, "Banded in red, an hour to a band. It's been lit many times and always pinched out at the same line.");
Af('wick', 'lights', 'lamp_cup', "Lamp Cup", 1, 38, "Blue glass, one of thousands that ran along the castle walls. The Undertenants remember it chiefly as a nuisance.");
Af('wick', 'bellguard', 'guard_spur', "Bell-Guard's Spur", 1, 42, "The bell-guard had no horses. They wore the one spur, on the left, so as to be heard coming.");
Af('wick', 'bellguard', 'guard_badge', "Bell-Guard's Badge", 1, 44, "A hollow silver bell with a plug of lead in it to stop it sounding. Regulation, in the last year of the war.");
Af('crowned', 'sea', 'ship_bell_rope', "Ship's Bell-Rope", 2, 64, "Four fathoms of tarred plait, far too thick for a ship's bell. The end was not cut or worn. It was let go.");
Af('wick', 'bellguard', 'guard_whistle', "Relief Whistle", 2, 58, "To be blown when the next watch comes on. There's no wear on it at all.");
Af('wick', 'priory', 'priory_censer', "Priory Censer", 2, 70, "Still smells of something. It isn't incense. It's more the smell of a lamp just after.");
Af('wick', 'priory', 'reliquary', "Reliquary", 3, 130, "A silver box with a crystal window and behind it, on velvet, a perfectly ordinary bootlace.");
Af('wick', 'priory', 'illuminated_leaf', "Illuminated Leaf", 2, 85, "In the margin a snail is ringing a bell. All the monks in the picture are looking at the floor.");
Af('wick', 'priory', 'priors_ring', "Prior's Ring", 3, 120, "Amethyst, sized to go over a glove. Inscribed, on the outside where others would see it: WHOSE HOUR IS IT.");
Af('wick', 'quietwar', 'slumped_bell', "Slumped Bell", 2, 90, "Half melted for coin, and then for some reason they stopped. Down the good side it still says COME ALL.");
Af('wick', 'quietwar', 'coin_die', "Coin Die", 2, 80, "For striking bell-shillings. Somebody has filed the king's mouth shut.");
Af('wick', 'quietwar', 'felted_dice', "Quiet War Dice", 1, 36, "Felted on all six sides, for playing within earshot of the enemy. Also loaded.");
Af('wick', 'quietwar', 'chess_king', "Chess King", 1, 40, "Bone, crowned with a little candle. The other side's king would have had a bell.");
Af('wick', 'quietwar', 'castle_tile', "Kitchen Tile", 1, 30, "Glazed with a hare, running left. On every other one they've found, it's running right.");
Af('wick', null, 'salt_cellar', "Salt Cellar", 2, 66, "A pewter castle with a dish for a roof. The tiny door at the bottom opens, on salt.");
Af('carillon', 'measure', 'bronze_plumb', "Bronze Plumb-Bob", 2, 95, "So exact that it comes to rest in a single swing. Anywhere in Amberlow it rests a hair off true, and always towards the same field.");
Af('carillon', 'measure', 'spirit_level', "Bubble Level", 2, 90, "A bronze rule, a glass tube, a bead of air. The bead has found something more interesting than the middle.");
Af('carillon', 'measure', 'water_clock_cup', "Water-Clock Cup", 2, 85, "Bronze, with a pinhole in the base. It takes an hour to fill, and tips, and you realise you'd been keeping still.");
Af('carillon', 'measure', 'escapement', "Escapement Wheel", 2, 100, "Twelve teeth, cut by eye. Breathe on it and it turns one click, and waits.");
Af('carillon', 'mosaic', 'blue_tesserae', "Blue Tesserae", 1, 48, "A fistful of glass cubes the colour of evening. The Carillon's skies had eleven blues in them, and this is the ninth.");
Af('carillon', 'mosaic', 'gold_tesserae', "Gold Tesserae", 2, 78, "Gold leaf between two skins of glass. They used it only for sound: where there's a gold line, someone's ringing.");
Af('carillon', 'mosaic', 'mosaic_eye', "Mosaic Eye", 3, 170, "An eye, closed, the size of a dinner plate. Every person they ever pictured has theirs open.");
Af('carillon', 'mosaic', 'mosaic_hand', "Mosaic Hand", 3, 160, "A hand, palm down, fingers a little spread. It might be pressing. It might be patting.");
Af('carillon', 'founders', 'verdigris_tile', "Verdigris Roof Tile", 1, 45, "Copper, green as a pond, stamped underneath with a note where you'd expect a number.");
Af('carillon', 'founders', 'founders_mark', "Founder's Mark", 3, 150, "A bronze seal: a bell inside a bell inside a bell. Under the reading glass there's a smallest one, and it isn't a bell.");
Af('carillon', 'founders', 'founder_statuette', "Founder Statuette", 3, 180, "A woman in an apron, a hammer over her shoulder and a finger to her lips.");
Af('carillon', 'founders', 'tone_plate', "Tone Plate, A", 3, 190, "One of twelve, for tuning by. Lay it on the ground at Much Tolling and the puddles shiver.");
Af('carillon', 'founders', 'solid_bell', "Solid Bell", 2, 110, "No taller than a thumb, perfect in every line, and cast solid. Somebody practised on it for years.");
Af('carillon', 'lullaby', 'wrapped_clapper', "Wrapped Clapper", 3, 200, "Swaddled in forty turns of linen, as they all were on the day it stopped. Not thrown down. Put away.");
Af('carillon', 'lullaby', 'pinned_cylinder', "Pinned Cylinder", 3, 210, "The drum of some self-playing chime. Run a thumbnail along the pins and you get eight notes, going down, and a yawn.");
Af('carillon', 'lullaby', 'falling_weight', "Falling Weight", 2, 105, "Bronze, with a ring to lift it by. Underneath it's polished flat, from landing on the same spot, gently, for a hundred years.");
Af('carillon', 'lullaby', 'bronze_ear', "Bronze Ear", 3, 175, "Life size, with a spike behind for pushing into the ground. They've been found by the dozen, all of them listening.");
Af('carillon', 'lullaby', 'bronze_rocker', "Bronze Rocker", 4, 420, "A long curved runner, one of a pair, bright on the underside. The label says 'from a chair'. Dr Quarrie has since crossed out 'chair'.");
Af('below', 'sleeper', 'warm_stone', "Warm Stone", 3, 140, "Black, smooth, blood-warm. It cools when you're frightened, and you'd rather not have noticed that.");
Af('below', 'sleeper', 'breathing_pebble', "Breathing Pebble", 4, 360, "It rises and falls in your palm, eleven times to the minute. After a while, ten.");
Af('below', 'sleeper', 'length_of_hair', "Length of Hair", 4, 340, "White, thick as rope, forty feet of it and no sign of an end. It came up with the bucket.");
Af('below', 'sleeper', 'sleep_sand', "Sleep-Sand", 4, 320, "Grey grit off the floor of the lowest place. There was a great deal of it, in two heaps, side by side.");
Af('below', 'sleeper', 'milk_tooth', "Milk Tooth", 5, 1200, "White, hollow, and the size of a hat. Somebody really ought to have left a penny.");
Af('below', 'sleeper', 'lump_of_quiet', "Lump of Quiet", 4, 380, "It weighs nothing. Set it on a table and you stop hearing the clock. After that you stop hearing the table.");

// ------------------------------------------------------------------ fossils
const Fo = (id, name, tier, value, desc) => put('fossil', id, name, tier, value, 10, desc, {});
Fo('ammonite', "Ammonite", 0, 18, "Coiled tight as a clock spring. At Old Patience you knocked twice on the big one before you passed it.");
Fo('trilobite', "Trilobite", 1, 28, "A woodlouse with a better tailor.");
Fo('fern_fossil', "Stone Fern", 0, 16, "A frond on slate with every vein in place. It was pressed by the same thing that presses everything here, given longer.");
Fo('sea_lily', "Sea Lily", 1, 26, "It isn't a plant; it had a mouth. It has been sixty miles from the sea for some time, and it isn't the only thing that is.");
Fo('stone_fish', "Stone Fish", 1, 34, "Caught in the act of swallowing a smaller fish. Neither of them has resolved it.");
Fo('giant_tooth', "Great Tooth", 2, 60, "Serrated, longer than your hand. It didn't eat ferns.");
Fo('stone_egg', "Stone Egg", 2, 70, "Cold, heavy, uncracked. Ida Hobday offered to put it under a hen and wasn't altogether joking.");
Fo('stone_footprint', "Stone Footprint", 2, 64, "Three toes, a yard across. There's just the one. The next would be in the next parish.");
Fo('amber_gnat', "Gnat in Amber", 2, 75, "One leg raised, as if about to make a point. It has been waiting to be asked for longer than there have been people.");

// ------------------------------------------------------------------ curios
const Cu = (id, name, tier, value, desc, x) => put('curio', id, name, tier, value, 1, desc, x);
Cu('bottled_silence', "Bottled Silence", 2, 50, "Corked, empty, and labelled in pencil: 'Hushwood, 4 a.m.' When you take it out of your bag the birds look round.");
Cu('warm_doorknob', "Warm Doorknob", 1, 24, "Brass, belonging to no door, and warm, as though somebody had just gone through.");
Cu('left_glove', "Left Glove", 0, 3, "It has been on a great many fence posts. It turns up. That's really all it does.");
Cu('snowball', "Patient Snowball", 3, 90, "Thrown in the Frozen North by a boy who is now a bishop. As far as he's concerned, it's still on its way.", { region: 'frozen' });
Cu('jar_of_echo', "Jar with an Echo In", 2, 55, "You're meant to say something and screw down the lid. It was full when you got it. It says: 'Is it still there?'");
Cu('inch_clock', "Clock That Tells Inches", 3, 120, "The dial runs from nought to seventy-two. The hand's at forty-one, and it ticks about twice a year.");
Cu('teacup_crab', "Teacup Crab", 2, 60, "A pot-crab the size of a walnut, in a cup with a gilt rim. It's saving up for the saucer.");
Cu('two_tailed_penny', "Two-Tailed Penny", 1, 20, "A bell on both sides. The reeve must be in there somewhere.");
Cu('small_door', "Very Small Door", 2, 45, "Oak, three inches high, with a working latch. It was set in a skirting-board, and it opened outwards.");
Cu('matchbox_theatre', "Matchbox Theatre", 2, 48, "Paper scenery and four paper actors. In the second act somebody has added a fifth, in a carrier's coat.");
Cu('downward_compass', "Compass That Points Down", 3, 100, "The needle hangs straight through the card and hums. It isn't broken. Everybody has had a look.");
Cu('tin_of_fog', "Tin of Fog", 1, 22, "Stillmere, October. Open away from the face.");
Cu('ringing_potato', "Ringing Potato", 1, 16, "Flick it and you get a clear B flat. Dr Quarrie has written four pages and won't have it peeled.");
Cu('odd_spectacles', "Odd Spectacles", 2, 52, "One lens is for reading. Through the other all the houses are taller, and there's washing out.");

// ------------------------------------------------------------------ treasure
const Tz = (id, name, tier, value, desc, x) => put('treasure', id, name, tier, value, 5, desc, x);
Tz('silver_goblet', "Silver Goblet", 2, 110, "Wick silver. There's a dent in the rim from the night two kings agreed on something.");
Tz('silver_spoon', "Christening Spoon", 1, 48, "One of twelve. Corvin Slate has the other eleven and would be so pleased to see you.");
Tz('pearl_string', "String of Pearls", 3, 220, "Forty-four pearls and a knot where the forty-fifth was. Each one was somebody's bad afternoon under water.");
Tz('beetle_brooch', "Beetle Brooch", 3, 190, "Rubies down the back and a hinge at the side. The compartment under the wings is empty and has been dusted.");
Tz('lesser_crown', "Lesser Crown", 4, 620, "Wick gold: eight points, and a candle-socket on each. It must have dripped.");
Tz('music_box', "Music Box", 2, 95, "Plays nine notes of a ten-note tune. People have been known to leave the room and come back in with the tenth.");
Tz('gilt_salver', "Gilt Salver", 2, 105, "Good enough to steal, and has been, twice, by both sides of the same family.");
Tz('portrait_miniature', "Portrait Miniature", 2, 80, "A young man in a blue coat, painted on ivory. The back says: 'Wait'.");
Tz('priory_candelabrum', "Priory Candelabrum", 3, 210, "Three branches, gilt. The middle one has never been lit; there's still a cobweb in the cup, and it's older than the priory.");
Tz('figurehead_hand', "Figurehead's Hand", 3, 160, "Gilded oak, off the cutter on the hill. Fit it back on her arm and she'd be pointing inland.");
Tz('captains_purse', "Captain's Purse", 2, 130, "Sharkskin, with a ship's fortune in five sorts of gold. At the bottom, wrapped in a handkerchief, one Amberlow penny.");
Tz('speaking_fan', "Speaking Fan", 3, 170, "On the Silent Coast they talk with these. Open, shut, shut, tap. You've no idea what you've just agreed to.", { region: 'silent' });
Tz('jade_frog', "Jade Frog", 3, 180, "Carved in the Verdant Depths to sit facing a door. You've had it in a bag, facing nothing, and you rather feel it.", { region: 'verdant' });
Tz('state_necklace', "State Necklace", 3, 240, "On loan from the Imperial Treasury, according to the clasp, since a date that would make the borrower a hundred and nine.", { region: 'imperial' });

// ------------------------------------------------------------------ coin
const Co = (id, name, tier, value, desc, x) => put('coin', id, name, tier, value, 999, desc, { worth: value, ...x });
Co('penny', "Penny", 0, 1, "Copper, with a reeve on one side and a bell on the other. In Amberlow most people call bell.");
Co('silver_mark', "Silver Mark", 1, 100, "A hundred pennies, and about as easy to spend in a village as a horse.");
Co('wick_groat', "Wick Groat", 1, 12, "Old silver, clipped all round by four centuries of small dishonesties.");
Co('bell_shilling', "Bell-Shilling", 2, 30, "Struck from a melted church bell. Towards evening, in a purse, they shift about.");
Co('tone_bit', "Carillon Tone-Bit", 2, 40, "Bronze, pierced and tuned. The Carillon didn't count its money. It shook it.");
Co('nether_button', "Nether Button", 0, 3, "Undertenant currency. Two holes is small change, four is respectable, and a toggle will buy you a house with a view of another house.");
Co('toll_token', "Toll Token", 0, 2, "Good for one passage along one road that you could have walked down anyway.");
Co('song_token', "Song Token", 1, 14, "Clay, with one line of a song pressed into it. In the Mire you pay by singing the line; the token's only for when you have a cold.", { region: 'mire' });
Co('split_cowrie', "Split Cowrie", 1, 10, "Shell money. The two halves are spent on different islands, and some marriages depend on it.", { region: 'shattered' });
Co('sovereign', "Heartland Sovereign", 2, 240, "The Crown in profile, in gold, looking at something just behind you.", { region: 'imperial' });

// ------------------------------------------------------------------ furniture
const Fu = (id, name, tier, value, place, desc, x) => put('furniture', id, name, tier, value, 5, desc, { place, ...x });
Fu('oak_chair', "Oak Chair", 0, 18, 'chair', "Joss Adze's pattern. One back leg is cut a quarter-inch long, to allow for the floor.");
Fu('milking_stool', "Milking Stool", 0, 8, 'stool', "Three legs, there never having been a floor flat enough for four.");
Fu('patched_armchair', "Patched Armchair", 1, 40, 'armchair', "Four reeves have sat in it and it's kept something from each of them, chiefly buttons.");
Fu('pine_table', "Pine Table", 0, 26, 'table_small', "Scrubbed white on top. On the underside somebody has done a year's accounts and not liked the answer.");
Fu('writing_desk', "Writing Desk", 1, 55, 'desk', "Post Office surplus. There's a secret drawer, and in it a note to say there's another.");
Fu('feather_bed', "Feather Bed", 1, 60, 'bed_single', "Goose down, oak ends. If you lie awake in it you can hear the house going down, so don't lie awake.");
Fu('blanket_chest', "Blanket Chest", 1, 38, 'chest', "Cedar-lined. Under the lid three generations of children have signed for their hiding place.");
Fu('corner_cupboard', "Corner Cupboard", 1, 36, 'cupboard', "Built for a corner of ninety-one degrees, that being the corner they had.");
Fu('bookcase', "Bookcase", 1, 45, 'bookshelf', "Comes with a set of wedges for the feet, numbered by year.");
Fu('coat_rack', "Antler Coat Rack", 1, 24, 'coat_hooks', "Five hooks at the usual height and one a good deal lower, for visitors from downstairs.");
Fu('rag_rug', "Rag Rug", 0, 14, 'rug', "Made of everybody's old clothes. Your coat is probably related to it.");
Fu('caravan_rug', "Caravan Rug", 2, 90, 'rug', "Woven on the move, somewhere on the Golden Expanse, so the pattern leans.", { region: 'golden', v: 3 });
Fu('longcase_clock', "Longcase Clock", 2, 120, 'clock', "It stood nearly seven feet when it was made. The case has been shortened twice, from the bottom.");
Fu('looking_glass', "Looking Glass", 2, 70, 'mirror', "The silvering's old. It is, at most, a quarter of a second late.");
Fu('framed_view', "View of Little Tolling", 1, 30, 'painting', "Painted twelve years ago from the churchyard wall. There are steps up to all the doors.");
Fu('iron_stove', "Iron Stove", 2, 85, 'stove', "Ironspine casting. Allow for one flue per roof, it says on the plate, and leaves a space for the number.");
Fu('candle_stand', "Candle Stand", 0, 17, 'candlestick', "For the lowest room. You know the one.");
Fu('mushroom_lamp', "Mushroom Lamp", 2, 46, 'undertenant_lamp', "A Nether Tolling parlour lamp: one lamp-cap, one pot, water weekly, and compliment it if it droops.");
Fu('potted_fern', "Potted Fern", 0, 10, 'plant_pot', "Thrives on neglect, gossip and cold tea.");
Fu('birdcage', "Canary Cage", 1, 22, 'birdcage', "Wicker, the door wired open. The canary at Old Patience came and went as it liked, and one morning it went.");
Fu('stuffed_pike', "Stuffed Pike", 1, 34, 'trophy', "Glass eye, plaster weed. The brass plate gives a weight that nobody at The Sunk Chimney has ever agreed to.");
Fu('museum_case', "Museum Case", 1, 50, 'museum_case', "Glass on four sides and a blank card. Dr Quarrie recommends beginning with the card.");
Fu('harmonium', "Parlour Harmonium", 2, 110, 'harmonium', "Two octaves and a wheeze. The bottom A has been tied down with string, from the inside.");

export const ITEM_IDS = Object.keys(ITEMS);
export const itemsOfKind = (kind) => ITEM_IDS.filter((id) => ITEMS[id].kind === kind);
