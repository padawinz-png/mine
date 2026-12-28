// Everything in the game that is a list or a number: crops, goods, tools, shops, people and their lines.
export const SEASONS = ['Spring', 'Summer', 'Autumn', 'Winter'], DAYS = 30, WEEK = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
export const FRUITS = { cherry: { name: 'Cherry', season: 0, price: 70, sapling: 1800 }, peach: { name: 'Peach', season: 1, price: 95, sapling: 2600 }, apple: { name: 'Apple', season: 2, price: 85, sapling: 2200 }, orange: { name: 'Orange', season: 3, price: 110, sapling: 3200 } }, TREEDAYS = 18;      // fruit trees: how long they take, and in which season they bear
export const WEATHER = { sun: 'Sunny', rain: 'Rain', storm: 'Storm', snow: 'Snow', cloud: 'Cloudy' };

// A bag of seeds sows a square of 3 by 3 tiles. grow: watered days until ripe. again: days until it is ripe again after picking.
export const CROPS = {
  turnip: { name: 'Turnip', season: 0, seed: 110, price: 55, grow: 4, look: 'root' },
  potato: { name: 'Potato', season: 0, seed: 150, price: 80, grow: 7, look: 'bush' },
  cucumber: { name: 'Cucumber', season: 0, seed: 210, price: 60, grow: 9, again: 4, look: 'vine' },
  cabbage: { name: 'Cabbage', season: 0, seed: 480, price: 240, grow: 14, look: 'head' },
  strawberry: { name: 'Strawberry', season: 0, seed: 180, price: 40, grow: 8, again: 2, look: 'low', needs: ['turnip', 'potato', 'cucumber'] },
  onion: { name: 'Onion', season: 1, seed: 140, price: 75, grow: 7, look: 'root' },
  tomato: { name: 'Tomato', season: 1, seed: 200, price: 60, grow: 9, again: 3, look: 'vine' },
  corn: { name: 'Corn', season: 1, seed: 290, price: 100, grow: 13, again: 3, look: 'corn' },
  melon: { name: 'Watermelon', season: 1, seed: 650, price: 330, grow: 16, look: 'gourd' },
  sunflower: { name: 'Sunflower', season: 1, seed: 220, price: 95, grow: 8, look: 'flower', needs: ['onion', 'tomato', 'corn'] },
  carrot: { name: 'Carrot', season: 2, seed: 280, price: 115, grow: 7, look: 'root' },
  eggplant: { name: 'Eggplant', season: 2, seed: 140, price: 75, grow: 9, again: 3, look: 'bush' },
  sweetpotato: { name: 'Sweet potato', season: 2, seed: 300, price: 110, grow: 6, again: 4, look: 'low' },
  pepper: { name: 'Bell pepper', season: 2, seed: 160, price: 45, grow: 7, again: 2, look: 'bush' },
  pumpkin: { name: 'Pumpkin', season: 2, seed: 520, price: 260, grow: 13, look: 'gourd', needs: ['carrot', 'eggplant', 'pepper'] },
  grass: { name: 'Pasture grass', season: -1, seed: 400, price: 0, grow: 9, again: 6, look: 'grass' },      // grows in every season but winter, without watering
};
export const UNLOCK = 45;           // how many of each earlier crop must be sold before the special seeds are for sale

// Goods. eat: stamina. type: crop, seed, animal, wild, fish, food
export const ITEMS = {
  egg: { name: 'Egg', price: 55, eat: 6, type: 'animal' },
  milk1: { name: 'Small milk', price: 100, eat: 8, type: 'animal' }, milk2: { name: 'Milk', price: 150, eat: 12, type: 'animal' }, milk3: { name: 'Large milk', price: 210, eat: 16, type: 'animal' },
  wool1: { name: 'Small wool', price: 120, type: 'animal' }, wool2: { name: 'Wool', price: 380, type: 'animal' }, wool3: { name: 'Fluffy wool', price: 500, type: 'animal' },
  shoot: { name: 'Bamboo shoot', price: 50, eat: 4, type: 'wild', season: 0 }, bluebell: { name: 'Bluebell', price: 90, type: 'wild', season: 0 },
  berry: { name: 'Wild berries', price: 60, eat: 8, type: 'wild', season: 1 }, poppy: { name: 'Poppy', price: 90, type: 'wild', season: 1 },
  mushroom: { name: 'Mushroom', price: 75, eat: 5, type: 'wild', season: 2 }, truffle: { name: 'Truffle', price: 380, eat: 3, type: 'wild', season: 2 },
  snowdrop: { name: 'Snowdrop', price: 100, type: 'wild', season: 3 }, pinecone: { name: 'Pine cone', price: 40, type: 'wild', season: 3 },
  fish1: { name: 'Small fish', price: 50, eat: 3, type: 'fish' }, fish2: { name: 'Fish', price: 120, eat: 5, type: 'fish' }, fish3: { name: 'Big fish', price: 220, eat: 8, type: 'fish' },
  carp: { name: 'Pond carp', price: 110, eat: 4, type: 'fish' }, trout: { name: 'Trout', price: 160, eat: 6, type: 'fish' }, perch: { name: 'Perch', price: 95, eat: 4, type: 'fish' }, pike: { name: 'Pike', price: 280, eat: 8, type: 'fish' }, salmon: { name: 'Salmon', price: 330, eat: 10, type: 'fish' }, eel: { name: 'Eel', price: 230, eat: 6, type: 'fish' }, oldsilver: { name: 'Old Silver', price: 3000, eat: 1, type: 'fish' },
  copper: { name: 'Copper ore', price: 45, type: 'ore' }, iron: { name: 'Iron ore', price: 75, type: 'ore' }, silver: { name: 'Silver ore', price: 150, type: 'ore' }, gold: { name: 'Gold ore', price: 260, type: 'ore' }, quartz: { name: 'Quartz', price: 110, type: 'ore' }, amethyst: { name: 'Amethyst', price: 230, type: 'ore' }, emerald: { name: 'Emerald', price: 380, type: 'ore' }, ruby: { name: 'Ruby', price: 520, type: 'ore' }, diamond: { name: 'Diamond', price: 1100, type: 'ore' }, starstone: { name: 'Starstone', price: 2400, type: 'ore' },
  coin: { name: 'Old coin', price: 120, type: 'relic' }, pendant: { name: 'Lost pendant', price: 160, type: 'relic' }, tablet: { name: 'Carved tablet', price: 200, type: 'relic' }, fossil: { name: 'Snail fossil', price: 180, type: 'relic' }, horn: { name: 'Shepherd\'s horn', price: 150, type: 'relic' }, mask: { name: 'Clay mask', price: 220, type: 'relic' }, compass: { name: 'Brass compass', price: 240, type: 'relic' }, crown: { name: 'Bent crown', price: 400, type: 'relic' },
  cheese: { name: 'Cheese', price: 340, eat: 30, tired: 3, type: 'made' }, mayo: { name: 'Mayonnaise', price: 130, eat: 8, type: 'made' }, yarn: { name: 'Ball of yarn', price: 620, type: 'made' }, flour: { name: 'Flour', price: 0, cost: 80, type: 'made' }, cloth: { name: 'Sail cloth', price: 0, cost: 900, type: 'made' }, ring: { name: 'Silver ring', price: 0, cost: 5000, type: 'made' }, bouquet: { name: 'Bouquet', price: 0, cost: 350, type: 'made' }, lure: { name: 'Fishing lure', price: 0, cost: 120, type: 'made' }, rope: { name: 'Climbing rope', price: 0, cost: 300, type: 'made' },
  sprinkler: { name: 'Sprinkler', price: 0, cost: 900, type: 'gear' },
  pancake: { name: 'Pancakes', price: 260, eat: 50, tired: 6, type: 'food' }, applepie: { name: 'Fruit pie', price: 420, eat: 65, tired: 10, type: 'food' }, cornsoup: { name: 'Corn soup', price: 330, eat: 55, tired: 10, type: 'food' }, toast: { name: 'Cheese toast', price: 430, cost: 520, eat: 60, tired: 8, type: 'food' }, fishpie: { name: 'Fish pie', price: 400, cost: 560, eat: 75, tired: 14, type: 'food' }, fruitbowl: { name: 'Fruit bowl', price: 300, eat: 50, tired: 12, type: 'food' }, cake: { name: 'Honey cake', price: 520, cost: 680, eat: 85, tired: 18, type: 'food' }, cider: { name: 'Warm cider', price: 260, cost: 300, eat: 25, tired: 30, type: 'food' },
  bread: { name: 'Bread', price: 0, cost: 90, eat: 22, tired: 2, type: 'food' }, jam: { name: 'Strawberry jam', price: 150, eat: 28, tired: 3, type: 'food' },
  soup: { name: 'Vegetable soup', price: 170, cost: 280, eat: 45, tired: 8, type: 'food' }, salad: { name: 'Garden salad', price: 190, cost: 260, eat: 40, tired: 5, type: 'food' },
  omelet: { name: 'Omelette', price: 190, eat: 45, tired: 6, type: 'food' }, pie: { name: 'Pumpkin pie', price: 420, eat: 70, tired: 12, type: 'food' },
  grilled: { name: 'Grilled fish', price: 200, eat: 45, tired: 8, type: 'food' }, stew: { name: 'Mushroom stew', price: 260, cost: 420, eat: 65, tired: 15, type: 'food' },
  tonic: { name: 'Herbal tonic', price: 0, cost: 600, eat: 30, tired: 45, type: 'food' },
};
for (const [k, f] of Object.entries(FRUITS)) { ITEMS[k] = { name: f.name, price: f.price, eat: 10, type: 'fruit' }; ITEMS['tree_' + k] = { name: f.name + ' sapling', price: 0, cost: f.sapling, type: 'tree', fruit: k }; }
const EAT = { grass: 0, sunflower: 0, pumpkin: 10, melon: 14, strawberry: 6, corn: 8 };
for (const [k, c] of Object.entries(CROPS)) { if (k !== 'grass') ITEMS[k] = { name: c.name, price: c.price, eat: EAT[k] ?? 5, type: 'crop' }; ITEMS['seed_' + k] = { name: c.name + ' seeds', price: 0, cost: c.seed, type: 'seed', crop: k }; }

// Cooking on the stove at home. '|' separates things that will all do.
export const RECIPES = [
  { makes: 'omelet', of: ['egg', 'milk1|milk2|milk3'] }, { makes: 'salad', of: ['cucumber', 'tomato|cabbage|carrot'] }, { makes: 'soup', of: ['potato|onion|turnip', 'cabbage|carrot|tomato'] },
  { makes: 'jam', of: ['strawberry|berry', 'strawberry|berry'] }, { makes: 'grilled', of: ['fish1|fish2|fish3'] }, { makes: 'stew', of: ['mushroom', 'potato|onion'] }, { makes: 'pie', of: ['pumpkin', 'egg'] },
  // these are in the books that Nell lends out. book: which one
  { makes: 'pancake', of: ['flour', 'egg', 'milk1|milk2|milk3'], book: 1 }, { makes: 'cornsoup', of: ['corn', 'milk1|milk2|milk3'], book: 1 }, { makes: 'toast', of: ['cheese', 'bread'], book: 1 }, { makes: 'fruitbowl', of: ['apple|peach|cherry|orange|strawberry|melon', 'apple|peach|cherry|orange|strawberry|melon', 'berry|strawberry|cherry'], book: 1 },
  { makes: 'applepie', of: ['flour', 'apple|peach|cherry'], book: 2 }, { makes: 'fishpie', of: ['flour', 'trout|pike|salmon|perch|fish3'], book: 2 }, { makes: 'cider', of: ['apple', 'apple'], book: 2 }, { makes: 'cake', of: ['flour', 'egg', 'milk1|milk2|milk3', 'berry|strawberry|cherry'], book: 2 },
];

// Tools. A better tool can be charged by holding the button and then reaches more tiles.
export const TOOLS = {
  hoe: { name: 'Hoe', verb: 'TILL' }, can: { name: 'Watering can', verb: 'WATER' }, sickle: { name: 'Sickle', verb: 'CUT' }, hammer: { name: 'Hammer', verb: 'SMASH' }, axe: { name: 'Axe', verb: 'CHOP' },
  rod: { name: 'Fishing rod', verb: 'CAST', cost: 900 }, brush: { name: 'Brush', verb: 'BRUSH', cost: 700 }, milker: { name: 'Milking pail', verb: 'MILK', cost: 1800 }, shears: { name: 'Shears', verb: 'SHEAR', cost: 1600 },
};
export const LEVELS = [{ name: 'Iron' }, { name: 'Copper', cost: 1000 }, { name: 'Silver', cost: 2000 }, { name: 'Gold', cost: 3500 }, { name: 'Starsteel', cost: 6000 }];
export const CAN = [40, 55, 70, 85, 100];                      // how many tiles one filling waters
export const USES = 90;                                        // useful strokes before a tool is worn in enough for the next level

export const ANIMALS = {
  chicken: { name: 'Chicken', cost: 1400, home: 'coop', baby: 9 }, cow: { name: 'Cow', cost: 5500, home: 'barn', baby: 14 }, sheep: { name: 'Sheep', cost: 3800, home: 'barn', baby: 14 },
};
export const NAMES = ['Biscuit', 'Clover', 'Daisy', 'Pepper', 'Maple', 'Pudding', 'Hazel', 'Button', 'Poppy', 'Waffle', 'Nutmeg', 'Olive', 'Peaches', 'Bramble', 'Mocha', 'Dumpling', 'Fern', 'Marble', 'Toffee', 'Willow'];
export const ROOM = { coop: [4, 8], barn: [4, 8] };
export const BUILDS = {
  coop: { name: 'Bigger coop', text: 'Room for 8 chickens instead of 4', cost: 4500, wood: 120 },
  barn: { name: 'Bigger barn', text: 'Room for 8 cows and sheep instead of 4', cost: 6500, wood: 180 },
};
export const EXTRAS = { glass: { name: 'Greenhouse', text: 'South of the field. Every plant grows in it in every season', cost: 15000, wood: 200 } };
export const BAGS = [{ size: 10 }, { size: 16, name: 'Larger bag', cost: 2500 }, { size: 24, name: 'Big bag', cost: 5000 }, { size: 36, name: 'Largest bag', cost: 12000 }], STACK = 30;

// The village. Shops are open from the first to the second hour, except on the closed weekday.
export const SHOPS = {
  store: { name: 'General store', keeper: 'bram', open: [9, 17], closed: 6, hello: 'Welcome in! Fresh seeds, straight off the cart.' },
  smith: { name: 'Smithy', keeper: 'torva', open: [10, 16], closed: 3, hello: 'Mind the sparks. What needs mending?' },
  ranch: { name: 'Ranch supply', keeper: 'odette', open: [9, 16], closed: 0, hello: 'They all have good homes waiting. Is one of them yours?' },
  cafe: { name: 'Café', keeper: 'pia', open: [10, 20], closed: -1, hello: 'Sit, sit! You look hungry.' },
  wood: { name: 'Carpenter', keeper: 'juno', open: [10, 17], closed: 5, hello: 'Measure twice, cut once. What are we building?' },
  clinic: { name: 'Clinic', keeper: 'wren', open: [9, 16], closed: 6, hello: 'Sit down and say aah.' }, inn: { name: 'The Copper Kettle', keeper: 'ivo', open: [11, 21], closed: -1, hello: 'Come in out of the wind!' }, books: { name: 'Library', keeper: 'nell', open: [9, 18], closed: 0, hello: 'Quiet, please. Or at least try.' },
  mill: { name: 'Windmill', keeper: 'maud', open: [8, 17], closed: 2, hello: 'Mind the sacks.' }, fish: { name: 'Fishing hut', keeper: 'fenn', open: [7, 18], closed: 4, hello: 'They are biting. They are always biting somewhere.' }, mine: { name: 'Prospector', keeper: 'silas', open: [8, 19], closed: -1, hello: 'Got a light?' },
  cart: { name: 'Zuri\'s wagon', keeper: 'zuri', open: [9, 19], days: [2, 5], closed: -1, hello: 'Things from far away, for people who stay at home.' },
};
export const ROMANCE = ['tilda', 'pia', 'torva', 'odette', 'juno', 'wren', 'nell', 'fenn'], RING = 8;      // who might marry the farmer, and how many hearts it takes

// likes: gifts that make someone happy. loves: their favourite. born: [season, day]
export const PEOPLE = {
  bram: { name: 'Bram', role: 'runs the general store', born: [1, 14], loves: ['corn'], likes: ['tomato', 'potato', 'bread', 'soup'], hates: ['snowdrop', 'poppy'],
    lines: ['My back says rain is coming. My back is wrong half the time.', 'A bag of seeds covers nine tiles. Leave a path, or you will never reach the middle.', 'Sell plenty of the ordinary vegetables and I can order the rarer seeds for you.', 'Closed on Sundays. A man needs one day for his crossword.'],
    warm: ['I set the good seeds aside for you. Do not tell the others.', 'Your vegetables sell out before noon. People ask for them by name.'] },
  torva: { name: 'Torva', role: 'the blacksmith', born: [3, 6], loves: ['stew'], likes: ['fish3', 'fish2', 'grilled', 'potato'], hates: ['bluebell', 'jam'],
    lines: ['A tool has to know your hands before I can improve it. Use it first.', 'Hold a good tool back a moment before you swing. It reaches further.', 'Big boulders need a copper hammer. Stumps need a copper axe.', 'It is hot in here. I like it that way.'],
    warm: ['I sharpened a few of my own tools the way you do it. Works better.', 'You are one of the few who bring tools back clean.'] },
  odette: { name: 'Odette', role: 'raises animals', born: [2, 20], loves: ['milk3'], likes: ['milk1', 'milk2', 'egg', 'omelet', 'carrot'], hates: ['mushroom', 'truffle'],
    lines: ['Talk to your animals every day. They know who bothers and who does not.', 'Let them out when the sun shines. Never leave them out in the rain.', 'A hungry hen lays nothing. Fill the trough before you do anything else.', 'Grass is cheaper than fodder. Plant some, cut it, and it grows back.'],
    warm: ['Your animals look better than mine. I am only a little jealous.', 'I can tell a kind farm from the road. Yours is one.'] },
  pia: { name: 'Pia', role: 'cooks at the café', born: [0, 25], loves: ['strawberry'], likes: ['egg', 'berry', 'tomato', 'pumpkin', 'jam'], hates: ['pinecone', 'fish1'],
    lines: ['You can cook too, you know. That stove in your house is a good one.', 'Out of breath? Eat something before you fall over in the turnips.', 'Mushrooms in autumn, berries in summer. The woods feed anyone who looks.', 'I burned the first batch. We do not speak of the first batch.'],
    warm: ['I named a soup after you. It is mostly turnip.', 'Come by when it is quiet, I will show you how the pie is made.'] },
  juno: { name: 'Juno', role: 'the carpenter', born: [1, 3], loves: ['pie'], likes: ['bread', 'mushroom', 'soup', 'pumpkin'], hates: ['sunflower'],
    lines: ['Branches and stumps are building wood. Do not leave them lying about.', 'If the coop feels crowded, bring me wood and we will fix that.', 'Every house here has a door I made. Except the crooked one. That was Bram.', 'Stumps in the forest are fair game. Copper axe or better.'],
    warm: ['When I am old I want a farm like yours. Smaller. Much smaller.', 'I kept the best oak for you, for whenever you need it.'] },
  tilda: { name: 'Tilda', role: 'grows flowers', born: [0, 9], loves: ['sunflower'], likes: ['bluebell', 'poppy', 'snowdrop', 'berry', 'strawberry'], hates: ['fish1', 'fish2', 'fish3'],
    lines: ['Oh, you are the new one at the old farm! I walk past it every morning.', 'Wild flowers come back every day if you leave the roots alone.', 'The lake is quiet in the evening. The big fish come out when it rains.', 'I talk to my flowers. They are very good listeners.'],
    warm: ['I saved the best spot by the lake. There is room for two.', 'The valley was a bit grey before you came. I mean it.', 'If you ever have too many sunflowers... no such thing, actually.'] },
  alder: { name: 'Alder', role: 'the mayor', born: [2, 5], loves: ['truffle'], likes: ['turnip', 'cabbage', 'bread', 'salad', 'egg'], hates: ['pinecone'],
    lines: ['Put anything you want to sell in the box by your house. The cart comes at five.', 'That farm stood empty for eleven years. It is good to see smoke from the chimney.', 'Lost? The road runs from your farm to the square, and that is all the road we have.', 'Go to bed in good time. People who work past midnight wake up late and sore.'],
    warm: ['I will be honest, I gave you one season. I was wrong and I am glad of it.', 'When people ask me about the valley, I send them past your farm.'] },
  wren: { name: 'Wren', role: 'the doctor', born: [0, 18], loves: ['cider'], likes: ['apple', 'orange', 'salad', 'mushroom', 'quartz', 'fruitbowl'], hates: ['pie', 'cake'],
    lines: ['You look tired. Everyone looks tired. It is a farming valley.', 'Stamina is like money. Spend it, but keep some for the evening.', 'Working in the rain costs you more than you think.', 'I came for one winter. That was six winters ago.'],
    warm: ['I keep a kettle on for you. That is a medical decision.', 'You are my healthiest patient. Mostly because you never come in ill, only muddy.'] },
  ivo: { name: 'Ivo', role: 'keeps the inn', born: [3, 17], loves: ['cheese'], likes: ['fishpie', 'corn', 'apple', 'stew', 'bread', 'cider'], hates: ['snowdrop'],
    lines: ['Rooms upstairs, soup downstairs, gossip everywhere.', 'Every road in the valley ends at my bar. I measured.', 'Come on a festival day and you will not find a chair.', 'Zuri parks her wagon by the green on Wednesdays and Saturdays.'],
    warm: ['Your table is the one by the fire. I tell people it is broken.', 'I hung your name on a mug. Nobody else gets to use it.'] },
  nell: { name: 'Nell', role: 'looks after the library', born: [2, 12], loves: ['tablet'], likes: ['coin', 'fossil', 'mask', 'bluebell', 'applepie', 'amethyst'], hates: ['eel', 'fish1'],
    lines: ['Everything that ever happened here is on these shelves. Some of it is even true.', 'If you dig something odd out of the ground, bring it to me first.', 'The ruins in the west wood are older than the village.', 'I lend cookbooks too. People return them with sauce on.'],
    warm: ['I started a new page in the valley book. It has your name at the top.', 'I read you the good chapter first. The sad one can wait.'] },
  maud: { name: 'Maud', role: 'the miller', born: [1, 24], loves: ['cake'], likes: ['corn', 'bread', 'pancake', 'jam', 'poppy', 'milk2'], hates: ['copper', 'iron'],
    lines: ['Wind is free. Everything the wind turns is not.', 'Bring milk, eggs or wool, and I turn them into something that sells for more.', 'You can see your chimney from the top of the mill.', 'My knees say storm. My knees are never wrong.'],
    warm: ['I ground the last sack extra fine for you.', 'I had a daughter who farmed. You hold the hoe the way she did.'] },
  fenn: { name: 'Fenn', role: 'fishes on the big lake', born: [1, 9], loves: ['salmon'], likes: ['bread', 'trout', 'pike', 'potato', 'grilled', 'compass'], hates: ['mayo', 'poppy'],
    lines: ['Trout like the river. Pike like the lake by your farm. Eels like nobody.', 'Fish on the bay side do not care about winter. It never freezes there.', 'Old Silver? I hooked it once. It looked at me and I let go.', 'The lighthouse went dark the year your farm did.'],
    warm: ['You are quiet company. From me that is the highest praise.', 'I named the new boat. I am not telling you what I named it.'] },
  silas: { name: 'Silas', role: 'digs for ore', born: [2, 27], loves: ['ruby'], likes: ['stew', 'gold', 'soup', 'cheese', 'tonic', 'emerald'], hates: ['bluebell', 'salad'],
    lines: ['Every rock is a question. A hammer is how you ask.', 'The ladder is always under one of them. Usually the last.', 'The lift stops on every fifth floor, once you have been there.', 'Copper near the top, gold near the bottom, and worse jokes in between.'],
    warm: ['I left the good vein on floor twelve alone. It is yours.', 'When I stop, somebody should have my hammer. I am looking at somebody.'] },
  pip: { name: 'Pip', role: 'nine and three quarters', born: [0, 5], loves: ['jam'], likes: ['strawberry', 'pancake', 'fossil', 'cherry', 'egg', 'cake'], hates: ['onion', 'tonic', 'cabbage'],
    lines: ['I can run from the bridge to the beach without stopping! Almost!', 'Is it true your dog can count?', 'Grandpa Alder says there were lights on the hill when he was small.', 'I have a secret base. It is behind the inn. Do not tell anyone.'],
    warm: ['When I am big I will be a farmer. Or a horse.', 'You can come into the secret base. Nobody else can.'] },
  zuri: { name: 'Zuri', role: 'travels with a wagon', born: [3, 11], loves: ['diamond'], likes: ['yarn', 'pendant', 'truffle', 'orange', 'horn', 'emerald'], hates: ['turnip'],
    lines: ['I have sold umbrellas in the desert. Turnips are harder.', 'Two days a week here, two in the hills, and the rest is road.', 'What I have today I may not have on Saturday.', 'This is the only valley where people wave at my horse first.'],
    warm: ['I take the long way round so that I pass your gate.', 'I have seen forty valleys. I keep coming back to this one.'] },
};
export const SEASON_LINES = [['Spring at last. Everything smells of soil.', 'Turnips are quick. A good way to start.'], ['Too hot to argue. Drink something.', 'Corn likes this weather. I do not.'], ['The leaves turned overnight, did you see?', 'Autumn pays best, if you plant on the first day.'], ['Nothing grows now. Look after your animals and rest.', 'The lake is so still in winter.']];

// First steps for a new farmer. have(st) tells when it is done.
export const GOALS = [
  { id: 'clear', text: 'Clear 10 weeds, stones or branches from the field', count: s => s.count.clear, of: 10, money: 100 },
  { id: 'sow', text: 'Till a square of 3 by 3 tiles and sow a bag of seeds', count: s => s.count.sow, of: 1, give: ['seed_potato', 1] },
  { id: 'water', text: 'Water 20 tiles', count: s => s.count.water, of: 20, money: 100 },
  { id: 'meet', text: 'Meet seven people in the valley', count: s => Object.values(s.people).filter(p => p.met).length, of: 7, give: ['bread', 3] },
  { id: 'sell', text: 'Sell 9 vegetables in the shipping box', count: s => Object.entries(s.sold).reduce((n, [k, v]) => n + (CROPS[k] ? v : 0), 0), of: 9, money: 300 },
  { id: 'hen', text: 'Buy a chicken at the ranch supply', count: s => s.animals.length, of: 1, feed: 20 },
  { id: 'egg', text: 'Sell 5 eggs', count: s => s.sold.egg || 0, of: 5, money: 300 },
  { id: 'tool', text: 'Have a tool improved at the smithy', count: s => Math.max(...Object.values(s.tools).map(t => t.l)), of: 1, money: 500 },
  { id: 'friend', text: 'Reach 3 hearts with someone', count: s => Math.max(...Object.values(s.people).map(p => Math.floor(p.love / 25))), of: 3, give: ['pie', 1] },
  { id: 'cow', text: 'Buy a cow or a sheep', count: s => s.animals.filter(a => a.kind !== 'chicken').length, of: 1, feed: 30 },
  { id: 'mine', text: 'Reach floor 5 of the mine in the north', count: s => s.mine.deep, of: 5, give: ['stew', 2] },
  { id: 'fish', text: 'Catch five different kinds of fish', count: s => Object.keys(s.caught).length, of: 5, give: ['lure', 5] },
  { id: 'help', text: 'Do five requests from the notice board', count: s => s.count.asked, of: 5, money: 2000 },
  { id: 'relics', text: 'Bring Nell all eight old things from the mine', count: s => s.relics.length, of: 8, money: 8000 },
  { id: 'orchard', text: 'Pick 20 fruits from your own trees', count: s => s.count.fruit, of: 20, money: 3000 },
  { id: 'deep', text: 'Reach the bottom of the mine, floor 25', count: s => s.mine.deep, of: 25, give: ['diamond', 1] },
  { id: 'rich', text: 'Earn 50,000 in total', count: s => s.earned, of: 50000, money: 5000 },
];
