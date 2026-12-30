// Words that bring a small picture with them in the Paper and Signboard styles.
// English, Tagalog and Bisaya.
const LIST = `
🚗 car cars kotse sakyanan auto|🚙 jeep jeepney dyip|🚌 bus|🚲 bike bisikleta|✈️ plane fly flying eroplano lipad lupad|🚀 rocket space
👟 shoes shoe sapatos sneakers|👗 dress|👑 crown king queen hari reyna|💍 ring singsing marry wedding kasal|💎 diamond diamonds
⭐ star stars bituin bitoon|🌙 moon bulan buwan|☀️ sun sunshine araw adlaw|🌧️ rain raining ulan|⚡ lightning thunder kidlat kilat|🌈 rainbow bahaghari|❄️ snow cold tugnaw lamig|🔥 fire burn burning apoy kalayo|🌊 ocean sea wave waves dagat|☁️ cloud clouds ulap panganod|🌅 morning sunrise umaga buntag
🌹 rose roses|🌸 flower flowers bulaklak bulak|🌴 beach island isla|🌳 tree trees puno kahoy
❤️ love heart hearts puso kasingkasing mahal gugma pag-ibig|💔 heartbreak broken|💋 kiss kisses halik halok|😢 cry crying tears iyak hilak luha|👀 eyes eye mata|👋 goodbye bye paalam|🙏 pray prayer dasal ampo
🎵 song songs music kanta awit tugtog|📻 radio|🎸 guitar gitara|🥁 drum drums|💃 dance dancing sayaw sayawan|🎤 sing singing
📞 phone call tawag|📷 picture photo camera litrato|💌 letter letters sulat|🚪 door pinto pultahan|🏠 home house bahay balay|🪟 window bintana|🌃 city lights siyudad ciudad|🛣️ road street dalan daan|⏰ time clock oras|💵 money cash pera kwarta
☕ coffee kape|🍷 wine|🍺 beer|🍓 strawberry strawberries|🍒 cherry cherries|🍯 honey sugar sweet tamis|🎂 birthday cake
🐶 dog dogs iro aso|🐱 cat cats iring pusa|🦋 butterfly butterflies|🐦 bird birds ibon langgam|🎈 balloon balloons|👻 ghost ghosts|😈 devil|😇 angel angels anghel|🎬 movie movies|🎮 game games|🌍 world mundo kalibutan`;
const MAP = new Map();
for (const item of LIST.split(/[|\n]/)) {
  const [pic, ...words] = item.trim().split(/\s+/);
  for (const w of words) MAP.set(w, pic);
}
export function picture(word) {
  const w = word.toLowerCase().replace(/[^\p{L}-]/gu, '');
  return MAP.get(w) || null;
}
