import { writeFileSync } from "fs";

const fetchJson = async (url) => {
  const r = await fetch(url);
  if (!r.ok) throw new Error(`${url}: ${r.status}`);
  return r.json();
};

const isWord = (w, min = 3, max = 12) =>
  new RegExp(`^[a-z]{${min},${max}}$`).test(w);

const addWords = (set, words, min = 3, max = 12) => {
  if (!words) return;
  const list = Array.isArray(words) ? words : Object.values(words);
  for (const raw of list) {
    const w = String(raw).toLowerCase().replace(/[^a-z]/g, "");
    if (isWord(w, min, max)) set.add(w);
  }
};

const block = (w) => /nigg|fagg|retard|rape|slut|whore/.test(w);

const adjExtra = `able active agile alert alive ample angry apt arid avid awake aware bald bold brisk broad calm clear clever crisp curly damp dark deep dense dizzy dull eager early easy faint fair fast firm flat fleet fond free fresh full glad grand great grim gross half hardy hasty heavy hoarse hollow honest hot huge idle inner joint just keen kind large late lazy lean light limp little live lone loud low loyal lucky mad mere mild misty modern moist muddy mute narrow nasty neat new nice noble noisy odd old open pale plain plump proud pure quick quiet rapid rare raw ready real rich ripe rough round rude rusty salty sandy scarce sharp short shy sick silent silky silly simple slender slight slim slow small smart soft solid sour spare sparse steep stiff still stout straight strange strict strong subtle sunny super sweet swift tall tame tense thick thin tight tiny tired tough trim true vast vexed vivid vocal warm weak weary wet wide wild wise witty young zesty amber azure coral dusky ebony golden ivory jade lilac olive pearl ruby scarlet silver smoky snowy sunny teal violet woody abrupt absurd acute adept adverse aerial affable affluent afraid airy aloof amiable amused antique anxious aquatic arctic artistic ashamed asleep astute atomic august austere awful awkward bashful basic better bitter blithe blurry bossy bouncy breezy bright bubbly bulky bumpy busy buttery candid careful casual caustic cautious cheerful chilly chivalrous chunky civil classy clean cloudy clumsy coastal cocky colorful comely comfy comic compact cozy crafty cranky creamy creepy crooked cuddly cultured curious cute cynical dainty dapper daring dashing dazzling decent delicate delightful dense dependable devious devoted dewy digital diligent dim dire dirty discreet distant divine doughty dowdy downy dreamy dreary droll droopy drowsy dry dual dulcet durable dusty dutiful dynamic edgy effusive elated elegant elfin elite emerald eminent empty enchanted endless energetic enigmatic epic ethereal exotic exuberant fabulous faithful famous fantastic fierce fiery filmy filthy fine finite flashy flawless flimsy floral flowery fluent fluffy fluttering foamy foggy formal frail frank frantic frigid frosty fruity frugal furry fussy futile gallant gaudy gauzy gawky gentle ghostly giddy gigantic glacial glamorous gleaming glib glistening glittering gloomy glossy glowing goodly gorgeous graceful gracious grandiose granular grassy grave greasy green grey grizzled groovy grubby gruff grumpy gusty guttural halcyon hallowed handsome haphazard hapless happy hard harrowing harsh hateful haughty haunted hearty hefty helpful helpless heroic hesitant hidden high hilarious hospitable hostile humble hushed husky icy ideal idyllic ignorant illustrious immaculate immense impish impartial impetuous incandescent indigo industrious infamous infinite innocent inky innate inquisitive insane instant intact intense intent intimate intricate intrinsic invincible invisible ironic itchy jaded jagged jaunty jealous jittery jocular jolly jovial joyful joyous jubilant judicious juicy jumpy kaput kinetic kindly kingly knightly knobby knotty knowledgeable lacy lagging lame languid lasting latent lateral lavish lawful leading leafy leaky learned leery legal leggy lemon lengthy lenient lesser lethal level liberal lighted lighthearted likable limber linear lined liquid lithe lively loathsome local lofty logical lonely long loose lopsided lost lousy lovable lovely loving lucid lumbering luminous lumpy lustrous lush luxuriant lyrical macho magic magnetic magnificent main majestic major mammoth manly manual many marked martial massive mature meager mean meaty melodic melting memorable menacing merry messy mighty milky mindless miniature minor minty miraculous mixed mobile modest moldy momentous monumental moody moral mossy motherly motionless muffled mundane murky muscular mushy musty muted mutual mysterious mystic mythical naive naked nameless natural naughty nautical nearby needy negative negligent neighborly nervous nifty nutty obedient obese oblong obscure obscene offensive official oily ominous opaque optimal optimistic opulent orange orderly ordinary organic original ornate ornery other outgoing outrageous outstanding oval overjoyed paltry panicky parallel parental partial particular passionate patient patriotic peaceful peachy peculiar peppy perfect periodic perky personal pertinent pesky petite petty phony physical piercing pink pious pitiful placid plastic playful pleasant pleased pleasing plush poetic pointed poised polished polite political pompous popular portly posh positive potent powerful practical precious premium present pretty prime pristine private probable productive profuse proper prudish puffy punctual puny purple pushy puzzled quaint quarrelsome queasy queenly queer quickest quirky quivering quixotic quizzical rabid radiant ragged rash raspy ratty recent reckless refined regal regular reliable relieved remarkable remorseful resentful reserved resolute resonant resounding restless retired reverent reverse revolting ritzy robed robust rocky roguish romantic roomy rotten rowdy rubbery ruddy runny rural ruthless sacred sad safe same sane sarcastic sassy satin satiny satisfied scant scared scary scattered scented scientific scrappy scratchy scrawny secretive sedate seemly selective selfish serene serious shadowy shaggy shaky shallow shameful shattering sheepish sheer shifty shimmering shivering shocked shocking shoddy showy shrill sickly silky sincere singular sinister sinewy sizzling skeletal skinny slack slanted sleepy slender slick slight slimy slippery slushy smelly smiling smoky smooth smug snappy snarling sneaky sniveling snoopy snug soggy somber sonic sore sorrowful sorry soulful soupy southern spacious sparkling spicy spiffy spiky splendid spotless spry square squeaky squiggly stable staid stale standard standing stark starry static statuesque steadfast steady sterile sticky stimulating stingy stinky stoic stolid strait strident stunning sturdy stylish subdued submissive subsequent substantial successful succinct sudden sulky superb superior supple supportive sure surly swanky svelte sweaty symmetrical sympathetic tacky tactful talented talkative tangy tart tasteful tasteless tasty taut tawdry tearful tedious teeming telling temporary testy thankful thinkable third thirsty thoughtful thoughtless threatening thrifty thunderous tiresome torn total touchy towering tranquil trashy tremendous tricky trimmed triumphant trivial troubled truculent trusting trusty truthful tubby turbulent tumultuous tuneful turgid ugly ultimate ultra unable unafraid unanimous unarmed unashamed unbelievable unbiased unbroken uncanny uncomfortable uncommon uncontrolled unconventional uncovered undamaged undaunted understandable understated undisturbed uneasy uneven unfit unflagging unflappable unforgettable unforgiving ungainly unhealthy unhinged uniform unimportant uninformed uninhibited unique united unkind unknown unlikely unlimited unlucky unnatural unnecessary unobtrusive unoccupied unofficial unpleasant unpopular unprecedented unpredictable unprepared unpretentious unproductive unprotected unqualified unruly unsafe unsatisfied unscrupulous unselfish unsightly unskilled unstable unstoppable unsuitable unsure untamed untidy untiring untouchable untried untrue unused unusual unwelcome unwilling unwise unwitting unworthy upbeat upright upset uptight urban usable useful useless usual utter vacant vague vain valiant valid valuable vapid various vengeful viable vibrant vicious victorious vigorous villainous violent virtual virtuous visible vital vivacious volatile voluminous voracious vulgar vulnerable wacky wan warlike wary wasteful watchful watery wavy waxen wealthy webbed wee weekly weighty weird welcome well whimsical whiny white whole wicked wily windy winsome wired wiry wistful wobbly woeful wonderful wooden woozy wordy worldly worn worried worse worthless wounded wry xenial yielding youthful yummy zany zealous zigzag zippy zonal`;

const animalExtra = `aardvark addax agouti alligator alpaca angelfish anglerfish anteater antelope ape armadillo baboon badger bandicoot barracuda bass bat bear beaver bee beetle bison boar bobcat buffalo butterfly camel capybara caracal caribou cat caterpillar chameleon cheetah chicken chimp chinchilla chipmunk clam cobra cockatoo coyote crab crocodile crow deer dog dolphin donkey dove duck eagle eel elephant elk emu falcon ferret finch flamingo fox frog gazelle gecko gerbil giraffe goat goose gorilla grasshopper grouse hamster hare hawk hedgehog heron herring hippo horse hummingbird hyena ibex ibis iguana impala jackal jaguar jellyfish kangaroo kestrel kingfisher kiwi koala komodo krill ladybug lamb lemming lemur leopard lion lizard llama lobster locust lynx macaw magpie mallard manatee mantis marlin marmot meerkat mink mole mongoose monkey moose moth mouse mule narwhal newt nightingale octopus orca oryx otter owl ox oyster panda panther parrot partridge peacock pelican penguin perch pigeon pike platypus pony porcupine possum prawn puffin puma python quail quokka rabbit raccoon rat raven ray reindeer rhino robin salmon sardine scorpion seal shark sheep shrimp skunk sloth snail snake spider squid squirrel starfish stork stingray sturgeon swan swordfish tapir tern tiger toad tortoise toucan trout turkey turtle unicorn urchin viper vole vulture walrus wasp weasel whale wolf wolverine wombat woodpecker worm yak zebra zebu akita albacore albatross angler ant antbear aoudad aphid axolotl babirusa barnacle bighorn bonobo bobolink boa bullfrog bustard buzzard capelin caracara cardinal carp catfish chaffinch chough cockroach condor cougar cow cuckoo curlew dogfish dragonfly egret gibbon gopher gull halibut hornet jackrabbit jay kingbird lamprey lark leech lionfish loon mackerel manakin moorhen mudskipper murre muskrat nautilus nighthawk nuthatch ocelot okapi opossum oriole osprey ostrich paddlefish pangolin parakeet peafowl peewee pheasant pig pollock porpoise ptarmigan quetzal rail rattlesnake redfish roach rooster ruff runner sandpiper sculpin shad shrike silverside smelt sole sparrow sprat sunfish swallower swordtail tanager tarpon tenrec thrush titmouse toadfish treefrog triggerfish trogon tuna turbot twite vireo wallaby warbler waterbuck weevil whiting wigeon wildebeest wolfhound woodcock woodlark wren wrasse yellowtail zander zorilla anchovy anemone beluga bonito bream budgie burro capuchin cassowary catamount cavie chamois chevrotain cicada civet cockatiel collie conch coypu crayfish cricket cuttlefish dachshund darter dugong echidna eland ermine fennec firefly flounder gadwall gerenuk gnat gnu goldfinch gosling grackle grebe grouper guanaco harrier hoatzin hornbill husky jackdaw jaybird jerboa killdeer kinglet kinkajou lapwing leafhopper lingcod lorikeet macaque maggot manx margay marmoset mastiff mayfly meadowlark merganser millipede minnow mockingbird moray mosquito mullet muskox nightjar onager paca padda polecat`;

// Bird-name tokens that aren't useful as animal words.
const nonAnimal = new Set([
  "american", "european", "northern", "southern", "eastern", "western",
  "greater", "lesser", "common", "rare", "white", "black", "red", "blue",
  "green", "yellow", "brown", "gray", "grey", "rock", "tree", "water", "sea",
  "land", "mountain", "river", "forest", "island", "sand", "snow", "storm",
  "sun", "moon", "star", "king", "queen", "lord", "lady", "old", "young",
  "little", "long", "short", "swift", "wild", "domestic", "feral", "giant",
  "dwarf", "miniature", "standard", "royal", "golden", "silver", "copper",
  "iron", "steel", "wood", "stone", "glass", "crystal", "pearl", "ruby",
  "diamond", "amber", "coral", "ivory", "ebony", "ash", "oak", "pine",
  "cedar", "maple", "birch", "willow", "rose", "lily", "daisy", "fern",
  "moss", "reed", "rush", "sage", "mint", "basil", "thyme", "clover",
  "berry", "apple", "cherry", "plum", "peach", "pear", "grape", "melon",
  "citrus", "lemon", "lime", "orange", "mango", "papaya", "banana",
  "coconut", "almond", "walnut", "pecan", "hazel", "chestnut", "acorn",
  "bean", "pea", "corn", "wheat", "barley", "oats", "rice", "millet",
  "spotted", "striped", "barred", "crested", "hooded", "masked", "horned",
  "bearded", "tufted", "rufous", "fulvous", "ferruginous", "glaucous",
  "leucistic", "melanistic", "albinistic", "parti", "solid", "dappled",
  "roan", "piebald", "skewbald", "brindled", "tabby", "tortoiseshell",
  "calico", "merle", "sable", "fawn", "brindle", "harlequin", "tricolor",
  "bicolor", "monochrome", "polychrome", "multicolor", "variegated",
  "iridescent", "metallic", "lustrous", "matte", "glossy", "shiny",
  "sparkling", "glistening", "gleaming", "glittering", "shimmering",
  "radiant", "luminous", "fluorescent", "phosphorescent", "bioluminescent",
  "incandescent", "day", "night", "dawn", "dusk", "twilight", "morning",
  "evening", "midnight", "noon", "spring", "summer", "autumn", "winter",
  "north", "south", "east", "west", "central", "upper", "lower", "inner",
  "outer", "middle", "front", "rear", "left", "right", "top", "bottom",
  "above", "below", "under", "over", "near", "far", "close", "distant",
  "local", "global", "urban", "rural", "coastal", "marine", "aquatic",
  "terrestrial", "arboreal", "subterranean", "alpine", "tropical",
  "subtropical", "temperate", "polar", "arctic", "antarctic",
  "mediterranean", "continental", "oceanic", "pelagic", "benthic",
  "intertidal", "estuarine", "freshwater", "saltwater", "brackish",
]);

const adjSet = new Set();
addWords(adjSet, adjExtra.split(/\s+/), 3, 10);

const adjsData = await fetchJson(
  "https://raw.githubusercontent.com/dariusk/corpora/master/data/words/adjs.json",
);
addWords(adjSet, adjsData.adjs ?? adjsData, 3, 10);

const collateral = await fetchJson(
  "https://raw.githubusercontent.com/dariusk/corpora/master/data/animals/collateral_adjectives.json",
);
addWords(adjSet, Object.values(collateral), 3, 10);

try {
  const archetypes = await fetchJson(
    "https://raw.githubusercontent.com/dariusk/corpora/master/data/archetypes/character.json",
  );
  const items = Array.isArray(archetypes)
    ? archetypes
    : archetypes.characters ?? Object.values(archetypes);
  for (const item of items) {
    if (item?.adjective) addWords(adjSet, [item.adjective], 3, 10);
  }
} catch {
  // Optional source; hand-curated + adjs.json are enough.
}

let ADJ = [...adjSet].filter((w) => !block(w)).sort();
console.log("ADJ count:", ADJ.length);

const animalSet = new Set();
addWords(animalSet, animalExtra.split(/\s+/), 3, 12);

const common = await fetchJson(
  "https://raw.githubusercontent.com/dariusk/corpora/master/data/animals/common.json",
);
addWords(animalSet, common.animals ?? common, 3, 12);

const birds = await fetchJson(
  "https://raw.githubusercontent.com/dariusk/corpora/master/data/animals/birds_north_america.json",
);
for (const name of birds.birds ?? birds) {
  for (const part of String(name).toLowerCase().split(/[^a-z]+/)) {
    addWords(animalSet, [part], 3, 12);
  }
}

const dinosaurs = await fetchJson(
  "https://raw.githubusercontent.com/dariusk/corpora/master/data/animals/dinosaurs.json",
);
for (const d of dinosaurs.dinosaurs ?? dinosaurs) {
  const name = typeof d === "string" ? d : d?.name;
  if (name) addWords(animalSet, [name], 3, 12);
}

const dogs = await fetchJson(
  "https://raw.githubusercontent.com/dariusk/corpora/master/data/animals/dogs.json",
);
addWords(animalSet, dogs.dogs ?? dogs, 3, 12);

const cats = await fetchJson(
  "https://raw.githubusercontent.com/dariusk/corpora/master/data/animals/cats.json",
);
addWords(animalSet, cats.cats ?? cats, 3, 12);

const horses = await fetchJson(
  "https://raw.githubusercontent.com/dariusk/corpora/master/data/animals/horses.json",
);
addWords(animalSet, horses.horses ?? horses, 3, 12);

const rabbits = await fetchJson(
  "https://raw.githubusercontent.com/dariusk/corpora/master/data/animals/rabbits.json",
);
addWords(animalSet, rabbits.rabbits ?? rabbits, 3, 12);

const ducks = await fetchJson(
  "https://raw.githubusercontent.com/dariusk/corpora/master/data/animals/mainly-ducks.json",
);
addWords(animalSet, ducks.ducks ?? ducks, 3, 12);

const ponies = await fetchJson(
  "https://raw.githubusercontent.com/dariusk/corpora/master/data/animals/ponies.json",
);
addWords(animalSet, ponies.ponies ?? ponies, 3, 12);

const donkeys = await fetchJson(
  "https://raw.githubusercontent.com/dariusk/corpora/master/data/animals/donkeys.json",
);
addWords(animalSet, donkeys.donkeys ?? donkeys, 3, 12);

for (const w of nonAnimal) animalSet.delete(w);

let ANIMALS = [...animalSet].filter((w) => !block(w)).sort();
console.log("ANIMALS count:", ANIMALS.length);

if (ADJ.length < 1000) {
  console.error("ADJ too short:", ADJ.length);
  process.exit(1);
}
if (ANIMALS.length < 1000) {
  console.error("ANIMALS too short:", ANIMALS.length);
  process.exit(1);
}

const formatArray = (name, words) => {
  const lines = words.map((w) => `  "${w}",`);
  return `export const ${name} = [\n${lines.join("\n")}\n] as const;\n`;
};

writeFileSync(
  "src/worker/wordlists.ts",
  `// Friendly slip code word lists (${ADJ.length} adjectives, ${ANIMALS.length} animals).\n` +
    formatArray("ADJ", ADJ) +
    "\n" +
    formatArray("ANIMALS", ANIMALS),
);
console.log("Written src/worker/wordlists.ts");
