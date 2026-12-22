// Everything in LOWBELL that can be read: books, letters, notices, signs, stones.
// BOOKS[id] = { title, by, pages: [<= 260 characters], journal? }  ASCII only. Check with: node tools/check-text.mjs
// journal is a line the player writes down after reading.

export const BOOKS = {

  // ------------------------------------------------------------------------------------- the seven dead letters
  letter_1: { title: "Mrs Orla Pell", by: "posted in the capital", pages: [
    "Mother. The Post won't take a letter for Little Tolling. It's been struck off. So I've sent this to the capital, where they don't know that, and it can come round by them. It's two miles. It'll have gone four hundred. That sounds about right for us.",
    "I said you'd sooner have the house than me. I've had three years to be right in, and nobody comes to see me there either.",
    "The blue jug's on my dresser. I dust it. The back bedroom is made up and I change the bed on Fridays. If you won't come up, say so, and I'll come down. I know about the door. I stoop anyway, you always said.",
    "The parcels are from me. I expect you knew by the string. Yarrow."] },
  letter_2: { title: "The Occupant, The Chimney", by: "Imperial Assessor of Hearths", pages: [
    "To the Occupant. It has come to the notice of this Office that a chimney is in use upon agricultural land with no house attached. You are required to state (a) the house, (b) its value, and (c) where it is.",
    "Arrears of hearth duty are estimated at four hundred and six years. Failure to reply will be taken as a reply.",
    "(Underneath, smaller, in pencil.) I'm not supposed to add anything. I go by on the coach, first Thursdays, and it's always lit at suppertime. Is it always stew? I've a room over a hatter's. I only wondered who was in. J. Penhallow, Third Desk."] },
  letter_3: { title: "The Keeper of the Low Bell", by: "Ironspine", pages: [
    "Sir, or Madam. This is my nineteenth. I send one every midwinter when the pass shuts, and it comes back when it opens. They write 'no such place' on it. I've begun to look forward to the handwriting.",
    "I keep the E. It goes by itself, once in about a hundred years, and it's ninety-seven since. My great-grandmother had the watch. She left a note for whoever got the next one. It says, 'Not loud. Take your hat off.'",
    "Some nights I put my ear against it and there's another one in there, a long way down, a fifth below. An A. That's you, isn't it? So I know there's a bell. I don't know that there's anybody with it.",
    "What I'd like to ask is, what do you do between two and five in the morning? I knit. I've nobody to ask. If there's no one there, please disregard this. Nan Kessrick, Keeper."] },
  letter_4: { title: "E. Wray, Wherever the River Goes In", by: "in a mapmaker's hand, badly", pages: [
    "E. I've put 'wherever the river goes in' because it's the last true thing I know about you. You said back for tea. I kept it warm for a bit. Then I drank it. Then I made another.",
    "I can't do the job by myself. I go out with the wheel and the book and I count, and I get to about two hundred and I start thinking. You know what my left banks are like.",
    "I've got the new sheet of the Lull and I keep drawing it coming out again. I've had it come out in nine different places. I know it doesn't. I wanted it to look, on paper, as if you could.",
    "If you're dead I'd sooner be told. If you're only busy, I'd sooner be told that. What does the E stand for? I've been leaving a space. Tobias."] },
  letter_5: { title: "The Captain, The Ship on the Hill", by: "from the Silent Coast", pages: [
    "To the Captain of the Patient Margaret. Sir. You said one tide. I stood on the end of the quay till it was the next one, and then I thought that you must have meant the one after. I was nine. I am sixty now.",
    "They knew what I was to you by morning. They'd no bell, and there was a boy off the boat that took it, sat on a bollard. They wrote on a slate, ARE YOU HUNGRY. It's all slates here since. Nobody slams a door.",
    "The harbour's gone, and the lower town. But my street has gone down less than the rest. I've rung a spoon on a cup every dusk for fifty-one years. It's not much of a note. No one has asked me to stop.",
    "I don't write to blame you. I'd like to know what it fetched. And if you never sold it, sir, if you've got it by you still, they would like it home. I'd be on the end of the quay. Wm. Tarry, ship's boy."] },
  letter_6: { title: "Tenant, Third Stair Down", by: "the King's Lamp, at Hallow", pages: [
    "Given in the first month of the peace. To the Tenant. Your offence, namely 'declining to give up a bell, and being short with a sergeant,' is hereby remitted in full.",
    "The war is over. It has been explained to us that there isn't any more bronze. You may come out when convenient. Chains should be left as found.",
    "There will be a supper on Thursday in the great hall for everybody who has been let out, with music, if we can find any. Please say if you're coming, for numbers. A clerk will call in the morning for your answer.",
    "(On the back, the marks of the Post. MISSORTED. MISSORTED. FELL BEHIND A SHELF. And under those, in Miss Vane's hand, quite new: 'By carrier. Be kind.')"] },
  letter_7: { title: "To Myself, When I Come Back", by: "you", pages: [
    "Read this first. Before you put your hand on the door. You're going to put your hand on the door. I did, and I'd been told not to by the only person I'd trust to know.",
    "It takes things. It doesn't mean to. You touch it, and it's warm, and it turns over, and you feel so very looked after. And when you're up in the light again you've lost all the weeks you walked down in, and you're asking Hesper what day it is.",
    "The first time, they told us everything straight out, and I sat on a stool for a week and was no use to anybody. So I've asked them not to. They have all promised. Don't be cross with them. Ansel finds it a dreadful strain.",
    "So that's what it was, when they were kind. The bun, and the slippers, and the dog. They'd met you. I thought you ought to have that written down somewhere, in case it only felt like luck.",
    "Now the other thing. There are levers, and you'll have the tune by now, they all hum it. I think it opens. I've stood here an hour with my hand out. And I thought about Mrs Pell's lamp, and the old man on the rope, and the one who reads it the parish accounts.",
    "They're all saying goodnight to it. Every evening. They don't know that they are. And I thought, no. Let it sleep. But I don't like to settle a thing like that for good, by myself, on one evening's thinking.",
    "So I'm asking you. You've walked it again, and met them all again, and you may know better. If you still think so, put it at the bottom, and seal this up, and give it to Hesper. You'll see there isn't a lot of room left.",
    "(Below that, in your own hand, in three different inks.) Still think so. / Still think so. Raining up there. Get better boots. / Still think so. I'd like to keep the dog, this time."],
    journal: "I read it twice, standing up. Then I read the inks. I've got that same pen." },

  // ---------------------------------------------------------------------------------------------- what came back
  folded_paper: { title: "Brown Paper, Ironed", by: "Little Tolling", pages: [
    "(A hundred and fifty-odd sheets, squared up. On the top one, in large careful capitals, some rubbed out and done again.) DOOR IS LOW. MIND YOUR HEAD. KETTLE IS ON. BRING THE BLUE JUG.",
    "(And smaller, along the edge, where she may have thought that it wouldn't be seen.) i knew the string"] },
  reply_2: { title: "To the Third Desk", by: "Mrs E. Nethercott, below", pages: [
    "Mrs Nethercott presents her compliments to the Assessor and encloses an account of her own. To ground rent on one wheat field, being our roof, 212 years. To one orchard, ditto. To boots, sundry, going over.",
    "(a) The house is underneath. (b) We wouldn't part with it. (c) See (a).",
    "It was stew because Thursday is stew. Friday is underpie. We are six to table and could lay for seven. The knocker is the chimney. Mind the fender as you come down, and bring a cushion if you've a particular one."],
    journal: "I'm to send this on to the Third Desk. I'd give a week's pay to be there when he opens it." },
  reply_3: { title: "To the Keeper of the E", by: "O. Lull", pages: [
    "Madam. I have your letter. I'm told there were eighteen others. I am so sorry about the other eighteen.",
    "There is somebody with it. I have had the watch thirty-eight years, after my father. She is four hundred tons, and quite well. She isn't any trouble. She doesn't care for a draught.",
    "Between two and five I used to read to her. We've had the parish accounts, twice, and a novel with the end torn out. Lately I only sit. I had taken that for a falling-off in myself. I shall think of it now as the other end of your knitting.",
    "When yours goes, I will have my hat off. Would you tell me what colour it is? The knitting. O. Lull."] },
  reply_4: { title: "To T. Quill", by: "on the back of a river", pages: [
    "Tobias. Not dead. Busy. You've got the priory on the wrong side of the lake again. I can see it in the margin.",
    "It doesn't come out. It goes on, and there's more of it, and nobody has drawn any. I've done four miles. I count for both of us. I get to two hundred and I think, he'd be talking by now, and then I have to go back to the start.",
    "Come in at the Swallow. Bring rope, pencils (ink runs), and two cups, I've only the one. Don't bring a map. Follow the wet. I'll tell you what the E stands for when you get here. It isn't much. E."] },
  reply_5: { title: "A Page from the Log", by: "the Patient Margaret", pages: [
    "13th. Off the Silent Coast, night tide. Bell aboard in the cradle in nine blankets. Left the boy on the quay. Told him one tide or he'd not have stopped.",
    "I have seen what the water does when it hums, and I don't mean to be looking at a child when it does it again. They're decent folk there. They will feed him.",
    "Last entry. Nil fathoms. Set down on a hill, among sheep. The men have voted. It isn't to be sold. It's to be put somewhere that it can lie flat and not be asked for anything.",
    "(Beneath that, in pencil. The pencil is fresh.) It never fetched a penny. Tell him so. Tell him that he can stop now, if he likes. He needn't stop."],
    journal: "There's nobody aboard that ship. I've been in every cabin. I went back and checked the cabins." },
  reply_6: { title: "To the Chancery", by: "the Tenant", pages: [
    "Thank you for yours, which came this evening. I am very touched to be let off. Please thank everybody who had the trouble of it.",
    "I'm sorry to have missed the supper. I did hear it. It went on quite late, and someone played a thing on a whistle, and I remember thinking how nice it was that there was a party.",
    "I have kept the bell. I hope that won't start it all up again. I've given the carrier the key. It was on my side. I ought to have said, but the sergeant seemed so pleased with the door.",
    "If the clerk is still waiting for my answer, please tell him he can go home."] },

  // ------------------------------------------------------------------------------------- things people give you
  rent_book: { title: "Rent Book, Upper Attics", by: "E. Nethercott, prop.", pages: [
    "Rents due from premises erected on our roofs without a by-your-leave. SUNK CHIMNEY, Upper Attic. Tenant: Thatcher, B. Behind. Thatcher, J. Behind. Thatcher, M. Behind. Nice curtains.",
    "BAKERY. Tenant: Crumb. Behind, but he warms our back wall, so call it quits in winter. FORGE. Tenant: Stamp. Behind. Noisy till six. Never after.",
    "POST OFFICE. Tenant: (this line has been written, crossed out, written again, and blotted). Not behind. Paid up. Paid up by me. Never mind who asks.",
    "WHEAT FIELD. Tenant: Hobday. Ploughs round. No charge."],
    journal: "Every house in Much Tolling is in here, and somebody has been paying a little off each one, in egg money." },
  tally_book: { title: "Tally Book, Hushwood Camp", by: "R. Aldous, and another", pages: [
    "14th. Eleven present. 38 trunks. Gone for flour, back Saturday. R.A.",
    "(A different hand.) 15th. Eleven present. Tallyman absent, flour awaited. 0 trunks. 16th. Eleven present. Bit dark. Hal has found some stairs.",
    "30th. Eleven present. There's a street. They've been very good about it. ... Hal wed today. Twelve present. Company has not written.",
    "... Thirteen present, a girl. ... Dobbs passed, his heart, in bed. Twelve. ... Fifteen present, it was twins. She won't call either of them Rook, she says it's morbid.",
    "9th of this month. All present. Tallyman still absent. Have kept his place."] },
  toll_ledger: { title: "Ledger of the Toll", by: "Capt. Dainty", pages: [
    "1 tinker, 3d. To mending hole tinker went in, 4d. 1 widow, no charge. 6 geese, assessed as one goose. 1 bishop, 3d, wished us ill, wished him good day. Swans, no charge. NOTE, swans never to be charged.",
    "Page 90. Constable Bratton, in the stream. Carried home. No charge. (There is a large blot here, and beside it, 'rain.')",
    "Three years back, 2nd of the month, 2 in the morning. 1 cart, covered, heavy, eastbound. 4 men, Crown boots. Paid in full. Declined receipt.",
    "Same night, half past. 1 gentleman on foot, a long way behind, crying. No charge. Lent one handkerchief.",
    "1 young man with sword, by moonlight. 1 plaster. ... 1 carrier, satchel, old boots, civil. ... Same carrier. ... Same carrier. NOTE, do not charge this one any more. They thank you as if you'd done something."],
    journal: "There's a carrier in it. Civil, old boots. Several times over. It must be a common sort of boot." },

  // ------------------------------------------------------------------------------------------- left where you find them
  logging_note: { title: "Notice in the Camp Office", by: "Hushwood Timber Co.", pages: [
    "TO ALL HANDS. The Company is aware that no bell can be heard from this site. The Company regards the matter as a superstition. A clock has been provided.",
    "(Beneath, in pencil.) Clock stopped Weds. ... Clock is lower than it was. ... It isn't the clock. ... Rook if you come in, mind the bunkhouse, it's shallow."] },
  mine_log: { title: "Foreman's Log, Old Patience", by: "level three", pages: [
    "Mon. Copper, thin. Tues. Copper, thinner. Weds. Lantern's gang report a warm wall on six. Told them to go round it.",
    "Thurs. They say it doesn't have a round. Fri. Lantern through at half past nine. All up by ten. All but one.",
    "Sat. Company wants 'gas' put. I have put gas. Everyone has signed for gas. There was no gas. Lantern says there was a woman with a tray.",
    "Sun. Forty tags off the board and forty men. Number 41 not returned. Rope went slack at noon as if somebody'd untied it, and coiled it, and hung it up."] },
  sunk_lane_note: { title: "Note under a Jug", by: "the sunk lane", pages: [
    "To whoever has this floor next. The stairs are sound but there's more of them than you'd think. The stove draws if you talk to it.",
    "We've gone down to my sister's, the ceiling having come to meet us. Please don't move the pots. Two of them are only pots.",
    "We lit the front room fire Mondays and Thursdays and the back room other days, so that it'd look lived in from outside. If it's no trouble."] },
  wray_map: { title: "The Under-River, Working Sheet", by: "E. Wray", pages: [
    "(It's drawn from beneath, with the hills hanging down.) In at the SWALLOW. 40 ft, cold. Then south and west, easy going, under WHEAT (can hear a man talking about prices).",
    "UNDERLULL. Dry well overhead, daylight on the water at noon for about nine minutes. Have had my lunch in it.",
    "Then beneath STILLMERE, which leaks. PRIORY steps. Bell somewhere to the right, under the water, in no hurry.",
    "(Bottom corner. White. A small neat border has been ruled round it, and nothing at all put in.)"],
    journal: "The hills hang down, on her map. After a while it's the other sort that look wrong." },
  tavern_slate: { title: "The Slate", by: "The Sunk Chimney", pages: [
    "S. Fenwick, eleven and four. (Somebody has chalked 'a song' beside it, and somebody else has chalked 'no.') Dr Q., breakfast x 2. G. Sluice, one pint, and the glass, and the other glass.",
    "Reeve S., half, not finished. Brother C., 'cold tea', no charge, SAY NOTHING. Below, one best bitter, PAID."] },

  // --------------------------------------------------------------------------------- histories, which do not agree
  hist_quiet_war: { title: "The Quiet War, for Schools", by: "Imperial Press", pages: [
    "The Quiet War was fought between the Lamp Kings of the west and the Lamp Kings of the east over which of them had the lamp. It lasted nine years. It was called Quiet because of the discipline of the troops.",
    "Both sides ran short of coin and, by an oversight, melted their bells. This had no effect. Some buildings were subsequently lost through age.",
    "Questions. 1. Who had the lamp? 2. Why is your school on the second floor? (This question has been struck out by order.)"] },
  hist_quiet_war_2: { title: "What My Gran Told Me About the War", by: "copied by a neighbour", pages: [
    "It wasn't quiet for the soldiers. It was quiet AFTER. They'd got the last bell down off Hallow, and gone, and it got to dusk. She said you never heard anything like it. She said the dogs lay down.",
    "By spring they'd to climb out of the windows. By the next one they were climbing out of the upstairs windows. Nobody won. They'd all got lots of money and nothing to go and buy, because the shops were down there.",
    "Gran said folk have always asked who started it. She said it was a man who wanted new trousers."] },
  hist_carillon_fall: { title: "On the Fall of the Carillon", by: "Prof. Aldhelm Pryce", pages: [
    "That the Carillon fell to invasion is beyond dispute. An empire doesn't simply stop. We must therefore look for the invader. I have looked for thirty years.",
    "The absence of any weapon, burning, or broken wall proves only the invader's extraordinary tidiness.",
    "(In the margin, in green ink.) Or, Aldhelm, they could have FINISHED. I.Q."] },
  hist_carillon_stop: { title: "They Stopped Playing", by: "Dr I. Quarrie, draft four", pages: [
    "Every city has a ringing-floor. In every one of them the ropes are looped up on their hooks. Not cut. Looped, twice, with the end tucked in, the way you do when you mean to be back after lunch.",
    "In the twelfth city I found one rope let down. Beside it there was a stool, and a cup. I believe that one of them stayed on, in case.",
    "I can't publish that. It isn't a finding, it's a cup. But I'm fairly sure I know how somebody felt, fifteen hundred years ago, at about ten to six."] },
  hist_amberlow: { title: "Amberlow: Name and Origins", by: "Rev. T. Harl, a former vicar", pages: [
    "The visitor supposes that we are named for our wheat. The name is a good deal older than the wheat. The oldest form is two words, and the second of them is 'low.'",
    "On a still night in autumn, when the stubble has been cut, stand at the top of Hobday's field and put out your lantern. Wait. It comes up through the ground between the rows. It's exactly the colour you'd expect.",
    "My churchwarden says it's glow-worms. I have never contradicted him. He has to walk home that way."] },
  tolleth_life: { title: "The Life of St Tolleth", by: "for the window", pages: [
    "Tolleth was a poor widow, or a king's daughter, or a goat-girl. When the flood stood at the door she took the rope and rang for forty days, and the water, being ashamed, went round.",
    "Asked by the bishop what reward she wanted, she said, 'Would someone hold this a minute.' No one did. She is ringing still. Her feast is the first dry Sunday."] },
  tolleth_notes: { title: "Vestry Notes, Not for the Bishop", by: "Sr. Wren", pages: [
    "No Tolleth in the baptisms. No Tolleth in the burials. No Tolleth in the pig book, and everyone's in the pig book.",
    "But on that green plate from the crypt it's cut over and over along the rim, TOL LETH, TOL LETH, and always at the same place, just after the ringing starts. Ambrose had a look. He said, 'Oh, that's only how you'd mark a score. Softer. Softer.'",
    "So it isn't a who. We've been praying for four hundred years to a stage direction. I find I don't mind. I've gone on. I just do it more quietly."],
    journal: "Tol leth. Softer. They built a church on it." },

  // ------------------------------------------------------------------------------------------ parish and household
  parish_depths: { title: "Parish Ledger of Depths", by: "Much Tolling", pages: [
    "The church step, below the mark cut by J. Harl. In his 1st year, nil. 5th year, one inch. 10th, two. 15th, three and a bit, wet spring. 20th, four. Bell rung nightly by T. Knell.",
    "Bell-ringer ill of a fever, nine nights. Four inches. Bell-ringer recovered. Bell-ringer given a ham.",
    "The Year of the Two Weddings. Both parishes rang at once in error. Up, one half inch. (Up has been underlined. Someone later has written 'mistake' and someone later than that has written 'was it?')",
    "This year, to harvest. One inch and seven eighths. (The rest of the page has been cut out with something small and nervous, perhaps nail scissors.)"],
    journal: "It went UP once. Somebody has tried to have that not be true." },
  perrin_notes: { title: "Kitchen Notes, Private", by: "P. Oate", pages: [
    "The Pie. Try 1, thyme. No. Try 2, more thyme. No. Try 9, one anchovy, in despair. Try 14, licked the hearth. It isn't IN the hearth. It's coming THROUGH the hearth.",
    "Try 31. Sat with my head in the fireplace from half past five. It's butter and pepper and something that has never been in a hurry.",
    "Things not to put before the public again. Turnip four ways. The jelly. Anything 'in its own reflection.'"] },
  inch_cake: { title: "Inch Cake, for Raising Day", by: "Crumb & Son", pages: [
    "Butter, sugar, flour, eggs, the peel of whatever there is. Bake in a flat tin. It must stand ONE INCH when cold. Too high is boastful. Too low is tempting fate.",
    "Lift the doorstep. Oil the old key, lay the new one on it. Put one slice of cake down with them, wrapped. Set the step back an inch higher than you found it. Eat the rest standing on it.",
    "The slice will be gone next year. Don't tell the little ones it's mice. Don't tell them it isn't."] },
  cellar_log: { title: "Cellar Log, The Sunk Chimney", by: "Thatchers, various", pages: [
    "B. Thatcher. This day moved bar up to attic, the taproom having gone dark. Carried on. J. Thatcher. Rolled out barrel no. 9 and there was a door behind it, so rolled it back.",
    "J. Thatcher. Knock from below. Put on cardigan. Opened. A person asked would we mind not dancing Tuesdays, and gave me a jar of something. Very good. Stopped dancing Tuesdays.",
    "M. Thatcher. Stock right to the pint, except best bitter, down one, up one penny. ... Down one, up one penny. ... Down one, up one penny, and somebody has dusted the bottles."] },
  child_diary: { title: "Annis Downey, Her Book", by: "aged nine, a long time ago", pages: [
    "Monday. The grass is up to my window. There was a hedgehog and we looked at each other. Tuesday. Father put the clock on the upstairs landing. He says it's only for now.",
    "Sunday. A bit of light at the top still. I can see feet. I know Mr Harl by his bootlaces. Mother has said that we can go up with the rest or stop with Gran, and Gran won't be shifted.",
    "Wednesday. It went across the glass at ten to four. It didn't make a noise. I thought that I would cry but there was soup.",
    "Thursday. We've made a new game. You lie on your back and guess who's walking on us. I am the best at it."],
    journal: "Plumb is a Downey. I wonder if she knows there was one who used to lie on her back and guess the feet." },
  pip_facts: { title: "Things I Know", by: "P. Sluice, Secrat", pages: [
    "1. If you dig you get a roof. 2. A crab can live in anything if it is brave. 3. Dad has not seen an eel do it. 4. Mum knows. 5. Mum always knows.",
    "6. The carrier has been here before but it is a SECRAT and if you say it they go white and sit on a stool. 7. The dog told them anyway. 8. You can not tell a dog."] },
  joan_note: { title: "Note in a Teacup", by: "J.", pages: [
    "Bram. Gone up to the stones for the washing, she's got one of our sheets. Back by six. There's a pie. Don't wait up if I'm talking.",
    "I took the kettle off before it could wake you. You looked like something that had been put down carefully. J."] },
  joss_letter: { title: "To S.F., Not Sent", by: "J. Adze", pages: [
    "Dear Sill, The bridge is maple. The last one was maple and all. I don't know that you've noticed they've got better. I've been making them out of a chair of my mother's.",
    "You don't owe me for it. You could sit on it again if you liked. I'd be glad of the work. I'd be glad if you",
    "(It's been planed off. The page has actually been planed.)"] },
  will_oddy: { title: "Last Will of Prudence Oddy", by: "of Much Tolling, Widow", pages: [
    "I leave my house to whoever is living under it, as it'll be theirs before long and I'd sooner it was given. To my son, the ladder. He'll see why.",
    "To Hesper Vane, my second-best scales, as she has looked at them for years. To the vicar, nothing, he knows what he did to that marrow.",
    "I'd like my stone to say 'Well, That Was Very Nice, Thank You, I Must Be Getting On.' I am aware the stones go down. You are to put the WELL at the top."] },
  surveyor_despair: { title: "Survey of the East Bank, Abandoned", by: "L. Penn, late of the Guild", pages: [
    "Day 1. Set datum on doorstep of the Pell house. Day 2. Datum is lower. Moved datum to churchyard wall. Day 5. Wall is lower. Moved datum to me.",
    "Day 8. It has been pointed out that I'm also standing on it.",
    "Day 11. I've measured everything against everything else and it all agrees. We're all perfectly level. We're going down like a tray.",
    "Day 12. Mrs Pell gave me dinner. I asked her how far from the ground she'd say she was. She said, 'About a foot and a half, dear, it's the chair.' I have burned my chain."] },
  stott_draft: { title: "To the Lord Warden of Bells", by: "H. Stott, seventeenth draft", pages: [
    "My Lord. With regard to the bell lawfully collected from Little Tolling on your warrant three years since, I wonder if it might be, that is, if it's no longer wanted.",
    "My Lord. There's a boy here who doesn't sleep. My Lord. There were thirty-one people. My Lord, I'd be glad to pay for the carriage.",
    "(All of these have been folded for posting, stamped, and opened again.)"],
    journal: "He bought the stamps. Seventeen times, he bought the stamp." },
  crown_warrant: { title: "Warrant of Collection", by: "Office of the Lord Warden", pages: [
    "One BELL, Surplus, of the parish of Little Tolling. By order. The Reeve to assist. The Reeve to be compensated. The Reeve not to read this aloud.",
    "Reason for collection. (This has been filled in and then pasted over. Held to a lamp, the paste says: 'The great C is not taking. Try mixing in a country one.')"],
    journal: "They're melting them down to feed the big one. It isn't working, or they'd have stopped." },
  peg_notebook: { title: "Occurrence Book", by: "Constable Bratton", pages: [
    "Mon. Goose. Tues. Same goose. Weds. Mr Sluice reported theft of a stone. Found he was standing on it. Thurs. Wet. No crime.",
    "WEATHER. Carrier came in from the east about dusk, no coat, asked the day. (Second time.) Made tea. Did not mention first time. ... WEATHER. Same again, third time. Had been crying, was quite cheerful, couldn't say about what.",
    "It isn't an offence. I looked."],
    journal: "Under 'Weather' the constable has a carrier who keeps turning up at dusk without a coat. I've felt cold ever since." },
  tib_sketchbook: { title: "Designs, T. Stamp", by: "do not touch, DAD", pages: [
    "Hinge. Hinge. Hinge with a face. A lock that knows if you're being shifty. Spectacles for a horse.",
    "Map of the Ironspine road, copied. 212 miles. At ten miles a day that is three weeks. Has not told Dad. Has not told Dad. Has made Dad new bellows so he won't need two people."] },
  cobbler_book: { title: "Order Book, Lastly & Daughter", by: "Low Street, the wet end", pages: [
    "One pair gent's walking, calf, hand-lasted. Name of customer, he said he'd be back for them. Ready by Raising. ... Not called for. Have made him this year's. He'll have worn those out by now, if he'd had them.",
    "Not called for. Have made him this year's. My daughter asks who he was. He had very nice manners and wet feet."] },
  damp_receipt: { title: "What To Do With Mushrooms", by: "Granny Damp, dictated", pages: [
    "Pick them in the dark, they come up better if they don't see it coming. Wipe, don't wash. You wouldn't want washing.",
    "UNDERPIE. Crust on the bottom. If God had wanted a lid on it He'd not have given us a ceiling. Butter, pepper, caps, and a good spoon of the soaking water. That's the secret. I tell everybody. They never believe that's all it is."] },

  // --------------------------------------------------------------------------------------------- the lower town
  under_paper: { title: "The Nether Tolling Intelligencer", by: "weekly, one sheet", pages: [
    "WEATHER. None. FOOTSTEPS. Heavy over Low Street, with a wedding. Mr Garrick S. in voice again Tuesday. FALLEN. One turnip, one marble, one gentleman's hat. Apply Mrs Nethercott.",
    "LETTERS. Sir, I see they've put up another barn. I don't say that it's not a nice barn. ... SOCIETY. Mr Vosk's dado is much admired.",
    "THOUGHT FOR THE WEEK. They can't help it, they were born up there."] },
  under_manners: { title: "If You Should Meet One", by: "advice for the young", pages: [
    "Upstairs people will shout. They aren't angry. They are used to there being a great deal of room.",
    "Don't say 'you've got mud on your boots.' Say 'what an interesting ceiling you must have come through.' Don't ask to see the sun. They'll think you are being sad at them.",
    "If one cries when you light the lamp, give it a biscuit. It has only just thought about all the other lamps."] },
  chimney_tin: { title: "Notes Kept in a Tin", by: "Tallow, Lights", pages: [
    "What's for supper? ... Pie. Who's asking? ... Me. Up here. It's sunny. ... What is that like? ... Like when you've just been told something nice and you haven't had time to spoil it.",
    "What do you do all day? ... Turnips. You? ... I make it so that people can see each other. ... I'd like that job. ... What's a hedge? ... It's a wall that has changed its mind.",
    "(The next is only a pressed flower. Beneath it he has written, 'I looked at this for so long that Mrs N. asked if I'd had bad news.')"] },
  osric_watch: { title: "The Watch Book", by: "Keepers of the Low Bell", pages: [
    "Lull, J. Told her about the price of tin. Told her about my knee. Told her Osric has walked. She hummed. ... Lull, J. Told her Osric doesn't say much. I said he'll come to it.",
    "Lull, O. Took over the watch today. Couldn't think what to say. Said good evening. ... Lull, O. Good evening. ... Lull, O. Good evening. Read her the drains.",
    "Lull, O. The little bell came down wrong tonight. She started to answer and then she didn't, like someone who thinks they've been waved at."] },
  carillon_manual: { title: "Instructions to the Ringers", by: "trans. I. Quarrie, about half", pages: [
    "To the [hands? wrists?] on the floor. Do not pull. Let it go away and be there when it comes back. [Four lines, all one word: TOL LETH.] Quarrie: a refrain? a warning? the cook's name?",
    "When it stirs, do NOT stop. A sudden quiet is the worst of all. Go slower. Go lower. [Untranslated. The verb is the one used of blankets.]",
    "THE ORDER. The Low One first. Then the eighth, that is always waiting. Down to the sixth. Down to the third. And home to the Low One. Then let it alone. Quarrie: 1, 8, 6, 3, 1. Of what??",
    "[Last line, all twelve cities, the same.] Whoever has the last watch need not wait for thanks. It is enough if it does not wake."],
    journal: "Low, then the eighth, sixth, third, and home. I found I was humming it. I found I'd already been humming it." },

  // --------------------------------------------------------------------------------------------- castle and priory
  guard_orders: { title: "Standing Orders, the Bell-Guard", by: "Hallow Castle", pages: [
    "Stand until the bell. At the bell, kneel, for the King's lamp. Then supper.",
    "(Added.) The bell having been sent away to be melted, stand until further notice.",
    "(Added, a boy's hand.) Sir, is there further notice. (Added.) Sir. (Added.) It is all right sir we don't mind."],
    journal: "Nobody ever gave them further notice." },
  castle_kitchen: { title: "Kitchen Slate, Hallow", by: "head cook", pages: [
    "Supper for those let out, Thursday. 60 loaves, 9 geese, the good plums. Find a fiddler. Find ANY fiddler. A whistle will do.",
    "Third Stair hasn't sent up an answer. Keep one plate back. Keep it warm."] },
  tenant_list: { title: "Books Wanted, Third Stair", by: "sent down with the basket", pages: [
    "Anything with a garden in it. Not the one where the dog dies. I've had the one about the lodger, someone had torn the end out, so I wrote one and put it in. I hope that was all right.",
    "Returned with thanks, On Damp, vols one and two. I have corrected the spelling. Volume two was damp, but I took that for thoroughness."] },
  priory_rule: { title: "The Rule of the Last Hour", by: "painted on a wall, flaking", pages: [
    "Eleven hours are other people's. Ours is the twelfth. One of us will be awake for it.",
    "Light the candle. Count the pins as they drop. If you're sad, be sad quietly. If you are glad, the same. When the last one drops, go down and ring, and let the bell finish.",
    "You will never know who heard it. Do it as if it was one particular person."] },
  aumery_chronicle: { title: "Chronicle, Last Pages", by: "Brother Aumery", pages: [
    "This morning at ten to five the west cloister went into the lake. We've lost nine arches, the herb bed, and a wheelbarrow. No one hurt.",
    "Brother Cinder has gone out for milk. It was his watch. I've been awake for every one of his watches these six years, he drops off about four, and I sit behind the pillar. I dozed off. It was me. I'll tell him when he gets back.",
    "He isn't back. ... He's not back yet. ... I have left the door on the latch."],
    journal: "It wasn't Cinder's fault. Brother Aumery wrote it down, and then waited for him to come home and be told." },

  // --------------------------------------------------------------------------------------------- beasts and stones
  bestiary_thatchback: { title: "Beasts of Amberlow, p. 14", by: "ed. Ilse Thornby", pages: [
    "THATCHBACK. The size of a boar, with the outlook of a cushion. Quills like straw. Sleeps standing in fields among hay, which it admires.",
    "To tell one from a rick: ricks don't snore, ricks don't mind the cold, and there are never more ricks than the farmer built. If you've leaned on one, say sorry and lean off slowly.",
    "Its enemies are the pitchfork and the tidy-minded. (The price for a hide has been cut out of the page with a knife.)"] },
  bestiary_hushling: { title: "Beasts of Amberlow, p. 22", by: "ed. Ilse Thornby", pages: [
    "HUSHLING. Thin, grey, all ear. You'll know one is near because your boots will stop. It isn't stalking you. It's drinking.",
    "Any bell will send it off, and it goes with its hands over its head. They collect things that ring, and lay them in a circle, and sit beside them, and don't touch them. I couldn't tell you why. I wish I hadn't seen it."] },
  lichen_labels: { title: "Labels on Jars", by: "Mother Lichen", pages: [
    "FOR COUGHS. FOR WARTS. FOR HUSBANDS. FOR AFTER HUSBANDS. BUTTONS. NOT BUTTONS. THE GOOD VINEGAR. RAIN (Lampkin's time). RAIN (last Tuesday, for comparison).",
    "SPARE. FOR THE CARRIER, WHEN THEY'VE READ IT. (It's a pot of plum jam.)"],
    journal: "There's a pot of jam up at the stones with my job on it." },
  quarrie_field: { title: "Field Notes, Amberlow, vol. 3", by: "Dr I. Quarrie", pages: [
    "Trench 4. Topsoil. Then roof. Then BEDROOM. Bed made. I took a sample of the blanket and then I put it back, and tucked it in, and I don't know why I did that.",
    "Trench 6. Tile, green, clean. Somebody dusts down there. Hypothesis one, a draught. Hypothesis two, an unusually house-proud draught.",
    "The people here lie to me beautifully. I ask who lives in the chimney and they say 'who's asking?' I asked the carrier's name and three of them told me at once, and then all looked at their feet."] },
  hob_map: { title: "A Way Through", by: "H. Lantern, on a paper bag", pages: [
    "Dry well (south of the road, lid on). Down rungs 40. Bear left at the sound of water. Don't bear left at the lamp that doesn't say good evening.",
    "Straight on is the inn, from the wrong side. Down again is a town. BE POLITE. North from there is a bell the size of a chapel. Don't touch. Do say hello.",
    "North of that is where we came through. There's a patch on the wall. I'd be obliged if you'd put your hand on it, from me."] },

  // ---------------------------------------------------------------------------------------------- from far off
  far_heartland: { title: "The Great Bell: A Souvenir", by: "Imperial Heartland, twopence", pages: [
    "Visitors will wish to admire the great C, rung daily at dusk before the Palace. Its voice can be heard for nine miles. Visitors are asked to admire it from the rope.",
    "Visitors are asked not to tap it. Visitors are asked not to remark that the Palace steps used to be a flight of twenty and are now a flight of twelve. There were always twelve."] },
  far_frozen: { title: "A Letter Not Yet Finished", by: "the Frozen North", pages: [
    "My dear, It's still the morning that you left. I've got as far as the end of the lane to wave. Your cup's warm.",
    "The bell's nearly at the top of its swing now. They say when it comes down we'll all be terribly old, and have a great deal of washing up. I hope that you'll be back by then. I've just heard the gate go. I expect it's you, going."] },
  far_mire: { title: "Rota, Singing", by: "Sump End, the Mire", pages: [
    "Mon. Basses. Tues. Basses and Mrs Quilp. Weds. Everybody, it's been wet. If you must cough, cough in the key.",
    "Night shift: hum. A hum will hold a house and two pigs. DO NOT ALL BREATHE AT ONCE. We lost the chapel to that."] },
  far_golden: { title: "The Singing Well", by: "scratched on a waterskin", pages: [
    "Nine days east of anything there's a ring of bronze in the sand, wide as a house, with a rope and bucket. The water's sweet. When the bucket knocks the side it says one note, and all of the camels sit down.",
    "The old man who sells the water says that it's a well. I asked how deep. He said 'it isn't deep, friend, it's upside down.'"] },
  far_ashen: { title: "Shift Orders, Ashen Frontier", by: "a burnt notice", pages: [
    "RING. Do not stop to eat. RING. Relief at dawn. RING. It was sinking and now it isn't, so RING HARDER. RING. The rope is hot, wet your gloves.",
    "(On the back.) A year today. The ground's come up nine feet and it's smoking. I don't think it wanted waking. Has anyone thought to try doing it gently?"] },
  far_verdant: { title: "Hymn to the Unrung", by: "from the Verdant Depths", pages: [
    "O Great F, we haven't touched you. We have oiled your rope for a thousand years and we haven't pulled it. We bring you mangoes. We walk past on our toes.",
    "O Great F, the temple is up to its knees. We have added a storey. We have added a storey. We're nearly sure you know best."] },
  far_isles: { title: "Pilot's Notes, the Shattered Isles", by: "for this week only", pages: [
    "Port Anvil: gone round to the other side. Little Sorrow: aground on Great Sorrow, they're making the best of it. The Teeth: in.",
    "If you hear half a note from the west, answer it. Any noise will do. It's only that it can't bear to be left on the half."] },

  // --------------------------------------------------------------------------------------------------- hymns
  hymn_nine: { title: "Hymn Nine", by: "sung at the evening bell", pages: [
    "The day's let down upon a rope, / And hand by hand we lower it. / We've done with work, we've done with hope, / And some of us are slower at it.",
    "Lie easy, field. Lie easy, stone. / Lie easy, all that's under. / There's no one here goes down alone. / It's only bells. It's not the thunder."] },
  hymn_other_nine: { title: "The Other Hymn Nine", by: "not sung when the bishop's here", pages: [
    "My granny's in the parlour yet, / The parlour's in the cellar, / And if you find she's in a pet / There's nobody dare tell her.",
    "Oh, mind the chimney, mind the pot, / And mind the weathercock, sir. / We've still got everything we'd got, / You only have to knock, sir."] },
};

// The board by the pump at Much Tolling, and others like it.
export const NOTICES = [
  { t: "LOST. One preserving crock, two gallon, brown. May be moving. N. Sluice." , if: "!flag:jug_settled" },
  { t: "FOUND. That crock. Ask no questions. N.S.", if: "flag:jug_settled" },
  { t: "RAISING DAY. All doorsteps to be up by ten. Bring your own key. Cake at the pump. By order, H. Stott, Reeve, if that's all right with everybody." },
  { t: "The MUSEUM is not yet open. It's nearly open. If you have dug up anything, PLEASE STOP and come and get me. Dr I. Quarrie.", if: "!flag:museum_open" },
  { t: "THE MUSEUM IS OPEN. One tile. One penny. Please don't lick it, I've done that.", if: "flag:museum_open" },
  { t: "EVENING BELL. A spare pair of arms wanted, Tuesdays and when my knees are bad. No experience needed. It is mostly standing. A. Knell." },
  { t: "Would whoever is telling Mr Knell the bell sounds LOVELY please stop. It isn't kind. (Unsigned. It's in the curate's writing.)", if: "!flag:bell_tuned" },
  { t: "The bell has been turned one quarter. Thank you all for coming out to look up. If you cried, so did I. Sr. Wren.", if: "flag:bell_tuned" },
  { t: "CROWN NOTICE. Parishes holding any SURPLUS BELL may apply to the Lord Warden for its collection, free of charge. (Someone has written: YOU'D LIKE THAT WOULDN'T YOU.)" },
  { t: "LADDERS. Up or down. J. Adze." },
  { t: "The Constabulary wishes to recruit. The Constabulary is lonely. P. Bratton." },
  { t: "EELS!! A public talk by G. Sluice. Bring your own chair. Those with other explanations need not attend.", if: "flag:wheel_kept" },
  { t: "To the person who has been leaving the marrows on my step. I've no more room. Thank you. Please stop. Thank you." },
  { t: "MAPS corrected while you wait. Mostly. T. Quill.", if: "!flag:map_given" },
  { t: "MAPS. All my old ones wanted back. Will give a penny each and an apology. T. Quill.", if: "flag:map_given" },
  { t: "BROKEN GLASS on the priory path. It's from a window with a very pretty angel in. If you find the face I'd like it. Sr. Wren." },
  { t: "Fiddle lessons. Ask at the Sunk Chimney after noon. Well after. S. Fenwick." },
  { t: "REPORTED on the west road: one haystack, walking. Leave it be. It has a right to go home. I. Thornby." },
  { t: "Does anybody know a word for the feeling of a stair that isn't there? For a letter. Return to Miss Vane." },
  { t: "SHIPMATES WANTED. No ship. Well, there's one up a hill. E. & F. Smoor.", if: "flag:smoors_told" },
  { t: "All geese are to be kept in. You know who you are." },
  { t: "LITTLE TOLLING HAS A BELL. It's only small. Come and hear it. Bring a chair, the ground's still wet.", if: "flag:little_bell" },
  { t: "The road by the east copse is maintained by private persons at threepence. Complaints to the Parish. Thanks to the Toll.", if: "flag:toll_licensed" },
  { t: "Would the owner of ONE LEFT SHOE stop.", if: "!flag:shoes_paired" },
  { t: "WET PAINT (this board). That was in the spring. It's all right now." },
  { t: "SNOW. The low lane is closed. The low lane is open if you don't mind it being a tunnel.", if: "snow" },
  { t: "FLOODING at the ford. If you can read this from the ford, go back.", if: "rain" },
];

// Milestones, fingerposts and shop fronts. The first dozen ids are the ones Amberlow uses.
export const SIGNS = {
  low_sign: ["UP: Tuesday.\nDOWN: ask."],
  under_post_1: "DEAD LETTER OFFICE. Under Post, 1st Stage of Eleven. Carriers will please wipe their feet BEFORE leaving, as the next stage has just been swept.",
  under_post_2: "2nd STAGE. No toll is payable here. In another hand: they've asked. In the first hand: they can ask.",
  under_post_3: "3rd STAGE. Here ends AMBERLOW. Mind your head beyond this point. It is somebody's floor.",
  second_swallow: "RIVER GOES IN AGAIN. I am beginning to take this personally. E.W.",
  the_queue: "THE KING'S OFFICE OF COMPLAINTS. Back in five minutes. The FIVE has been gone over, faithfully, in fresh paint, every year.",
  much_tolling_green: "MUCH TOLLING. Church, Mill, Inn, Post. Beneath in small letters: and Below.",
  much_tolling_west: "HUSHWOOD, 2 m. Beneath, nailed on later: Go home by dusk. Beneath that, nailed on later still: Please.",
  bridge_stone: "THIS BRIDGE was built on top of the last one, by the grandsons of the men who built that, on top of theirs.",
  mile_one: "LITTLE TOLLING, 1. The 1 has been altered so often that it's a hole.",
  little_tolling: "LITTLE TOLLING. It comes up to about your waist. Someone has scraped the moss off, and planted something at the foot.",
  crossroads: "West, MUCH TOLLING. East, THE CASTLE. South, LITTLE TOLLING. The fourth arm points at the ground. It's the only one that has been painted lately.",
  castle_road: "HALLOW CASTLE. Closed for the War.",
  mine: "OLD PATIENCE. Shut by the Company. GAS. Someone has added, in chalk: there wasn't.",
  swallow: "RIVER ENDS. In a surveyor's neat pencil underneath: No it doesn't. E.W.",
  toll: "STOP. THREEPENCE. Sorry. Swans and widows free. Kindly ring.",
  under_inn: "THE SUNK CHIMNEY. Good Beds. Good Fires. Licensed to B. Thatcher, whose great-great-granddaughter is upstairs.",
  ship_hill: "SHIP. There is nothing else to tell you. It's a ship.",
  priory_gate: "ALL WELCOME, at any hour. AT ANY HOUR has been gone over in fresh paint, not very steadily.",
  watch: "THE OLD WATCH. Nothing to report. Nothing to report. Nothing to report. Hills lower.",
  sheepfold: "DOG WORKING. Beneath, a paw print, in what is probably mud.",
  hobday: "HOBDAY. Eggs. Butter. If it's about the chimney, please don't.",
  pellow: "PELLOW'S APPLES. No better than you'd expect.",
  inn: "THE SUNK CHIMNEY. Under it, a painted chimney. Under that, painted smaller, a table laid for supper.",
  post: "IMPERIAL POST. Letters, Parcels, Dead Letters. We Are Open. We Have Always Been Open.",
  smithy: "STAMP & DAUGHTER. The DAUGHTER is much newer paint and is in his writing.",
  bakery: "CRUMB & SON. The son is the present Mr Crumb. He's never liked to change it.",
  shop: "PELL. If We Haven't Got It You Can Do Without.",
  mill: "SLUICE. Flour ground by day.",
  museum: "THE AMBERLOW MUSEUM OF ANTIQUITIES. Please Knock. Please Knock GENTLY.",
  lockup: "CONSTABULARY. Back In Five Minutes. The paper has yellowed.",
  herbalist: "B. TANSY. Coughs, Cuts, Company.",
  joiner: "ADZE. Doors Hung, Rehung, and Hung Again.",
  ember_inn: "THE UPSTAIRS NEIGHBOUR. Quiet Persons Preferred. On the sign, a pair of large boots seen from beneath.",
  tallow_shop: "TALLOW, LIGHTS. In the window, forty candles, and one card: Please Come In, I Can See You Looking.",
  plumb_door: "DOWNEY, CEILINGS. Inspected Daily. Yours Is Fine.",
  bell_house: "PLEASE. The word is cut very deep in the stone, and there isn't anything else.",
  chimney_end: "CHIMNEY END. Nos. 1 to 4. No Hawkers, No Soot, No Shouting Down.",
  low_street: "LOW STREET. Formerly HIGH STREET.",
  carillon_gate: "Twelve marks, one for each city. Eleven have been worn smooth by thumbs.",
  wild: "Two arms. One says HOME and the other says ON. They've both been climbed on by somebody small.",
  town: "The name's been painted out and painted in again, a foot higher up the post.",
  generic_milestone: "The name has gone under. The number is a 4, or the top of something larger.",

  // Read by index. 0-19 St Tolleth's yard, 20-29 the older row, 30-32 Little Tolling, 33 the castle, 40-49 the priory.
  graves: [
    "WELL.",
    "THOS. KNELL, Ringer. He Let It Finish.",
    "AMOS CRUMB. Up At Three For Fifty Years. Do Not Wake.",
    "HERE LIES HANNAH VOLE and, a little lower, her husband.",
    "SILAS SLUICE. Drowned. Said it was shallow.",
    "BETSY ODD. Aged Nineteen Inches.",
    "In memory of FATHER, who was right about the barn.",
    "PETER HOBDAY. He Ploughed Round.",
    "THE REV. T. HARL. Please Turn Over. (You can't, from here.)",
    "JOAN TANSY. Back By Six.",
    "MARY FENWICK. Paid In Full.",
    "Sacred to the memory of a STRANGER, found in the lane with a letter. We delivered it.",
    "JOB PENN, who held up the vestry beam. And his son JOB, who let him have a rest.",
    "ELIZ. STOTT, Reeve's Wife. She Would Have Known What To Do.",
    "WM. ADZE, Joiner. This one's his own work. It hasn't shifted.",
    "GOODWIFE LARKIN. She had nine children and a sit-down.",
    "Here lies half of NATHAN DRAY. The rest is in the sea and sends its regards.",
    "AGNES. The rest has gone under, but somebody has cut her name again, higher up. And again, higher.",
    "ISAAC PIKE. Said He'd Be Fine.",
    "RUTH AND EDMUND BELL. They had a double bed and they've still got it.",
    "...AITHFUL SERVANT OF THIS PARISH.",
    "...LSO HIS DOG.",
    "...EVER ONCE COMPLAINED, though she'd a list.",
    "...ND IF YOU CAN READ THIS YOU'RE STANDING ON MOTHER.",
    "...T REST. AT LAST. AT SOME LENGTH.",
    "...HO LIFTED THE STEP EACH SPRING AND PUT IT BACK STRAIGHT.",
    "Only the top edge shows. It has been oiled.",
    "...AITING FOR THE BELL.",
    "The angel's in up to the wings. Somebody has given it a scarf.",
    "...AND DOWNSTAIRS.",
    "TOM MARL. Husband And Dad. There was one more step.",
    "SAML. PELL. He Is Dead But He Is Particular.",
    "Small, no name. A wooden boat has been left on it, and it's been dusted.",
    "A SOLDIER OF HALLOW. The helmet has been set upright, and there are daisies in it, and they aren't old.",
    "GEO. RUDGE, Huntsman. It Wasn't A Haystack.",
    "ALICE THIMBLE. I Told You I Was Low.",
    "CAPT. E. MARSH. He went down with his ship, his house, and his street.",
    "MRS OTT, Midwife. She Saw Us All In.",
    "NOAH TREADWELL. Not under this stone. Not under anything. He got up again. Ask at the inn.",
    "KATE DOWNEY, who always looked up.",
    "BROTHER ANSEGAR. Third Watch.",
    "BROTHER ODO. Fourth Watch. Snored, but was present.",
    "BROTHER PELLICAN. He kept bees. They came.",
    "BROTHER WAKE. An apt name, and he bore it.",
    "BROTHER AUMERY. The door is on the latch.",
    "BROTHER TWELVETREES, who counted the pins and never once lost count, and told us so.",
    "BROTHER LUTTERELL. It was only cloister.",
    "BROTHER SEDGE. Gone Down, In His Stockings.",
    "A stone with no name, and the date left blank. It's next to Brother Aumery. There's room.",
    "BROTHER ANONYMOUS. By request.",
    "Dug, and squared, and nobody in it. There's a spade, and a card on the spade: 'No hurry. C.'",
    "JANE. Her Mark. (It's a cup.)",
    "Two stones leaning together. Whatever was between them wasn't written down.",
    "OLD PATIENCE COLLIERY, forty men who came up, and gave thanks, and never said for what.",
    "DR F. MOLE, Antiquary. Found.",
    "PERCY GOOSE. No Relation.",
    "HERE LIES A GOOD LISTENER. Go on.",
    "ELLEN WARE, Surveyor. Five Foot Six. Then Four Foot. Then This.",
    "CATHERINE SPRY, 80. Looked Both Ways.",
    "JNO. DOWNEY. Mind The Chimney.",
    "HE HAD SUCH PLANS.",
  ],
};
