/**
 * What a word met in a line of English is looked up as in the Dictionary:
 * the words a contraction or a hyphen joins, and the Base Forms each may
 * have (GLOSSARY.md). These are guesses by spelling: only the Dictionary
 * tells which are words. Every text here is as pressedText gives it.
 */

/** What kind of word a form is of: a noun, a verb, or an adjective or adverb that compares. */
type FormOf = "n" | "v" | "adj";

/** A word that a form may be of, and as which parts of speech. */
export type BaseForm = { term: string; partsOfSpeech: string[] };

/** The parts of speech of a Word with such forms: "fewer" is of a determiner, "nearest" of a preposition. */
const FORMED: Record<FormOf, string[]> = { n: ["n"], v: ["v"], adj: ["adj", "adv", "det", "prep"] };

/** Irregular forms: each base, then its forms. A verb's -s and -ing are here only when irregular too. */
const IRREGULAR: Record<FormOf, string> = {
  v: `
    be am is are was were been
    have has had
    do does did done
    analyse analyses
    arise arose arisen
    awake awoke awoken
    bear bore borne born
    beat beaten
    become became
    begin began begun
    bend bent
    bind bound
    bite bit bitten
    bleed bled
    blow blew blown
    break broke broken
    breed bred
    bring brought
    build built
    burn burnt
    buy bought
    catch caught
    choose chose chosen
    cling clung
    come came
    creep crept
    deal dealt
    diagnose diagnoses
    dig dug
    draw drew drawn
    dream dreamt
    drink drank drunk
    drive drove driven
    dwell dwelt
    eat ate eaten
    fall fell fallen
    feed fed
    feel felt
    fight fought
    find found
    flee fled
    fling flung
    fly flew flown
    forbid forbade forbidden
    foresee foresaw foreseen
    forget forgot forgotten
    forgive forgave forgiven
    freeze froze frozen
    get got gotten
    give gave given
    go went gone
    grind ground
    grow grew grown
    hang hung
    hear heard
    hide hid hidden
    hold held
    keep kept
    kneel knelt
    know knew known
    lay laid
    lead led
    lean leant
    leap leapt
    learn learnt
    leave left leaves
    lend lent
    lie lay lain
    light lit
    live lives
    lose lost
    make made
    mean meant
    meet met
    mislead misled
    mistake mistook mistaken
    misunderstand misunderstood
    mow mown
    overcome overcame
    overhear overheard
    oversee oversaw overseen
    oversleep overslept
    overtake overtook overtaken
    pay paid
    prove proven
    quiz quizzed quizzes quizzing
    rebuild rebuilt
    repay repaid
    rewrite rewrote rewritten
    ride rode ridden
    ring rang rung
    rise rose risen
    run ran
    say said
    see saw seen
    seek sought
    sell sold
    send sent
    sew sewn
    shake shook shaken
    shine shone
    shoot shot
    show shown
    shrink shrank shrunk
    sing sang sung
    sink sank sunk
    sit sat
    sleep slept
    slide slid
    smell smelt
    sow sown
    speak spoke spoken
    speed sped
    spell spelt
    spend spent
    spill spilt
    spin spun
    spit spat
    spoil spoilt
    spring sprang sprung
    stand stood
    steal stole stolen
    stick stuck
    sting stung
    stink stank stunk
    strike struck stricken
    strive strove striven
    swear swore sworn
    sweep swept
    swell swollen
    swim swam swum
    swing swung
    take took taken
    teach taught
    tear tore torn
    tell told
    think thought
    throw threw thrown
    undergo underwent undergone
    understand understood
    undertake undertook undertaken
    undo undoes undid undone
    uphold upheld
    wake woke woken
    wear wore worn
    weave wove woven
    weep wept
    win won
    wind wound
    withdraw withdrew withdrawn
    withstand withstood
    write wrote written`,
  n: `
    analysis analyses
    bacterium bacteria
    base bases
    basis bases
    cactus cacti
    calf calves
    child children
    crisis crises
    criterion criteria
    curriculum curricula
    diagnosis diagnoses
    elf elves
    foot feet
    fungus fungi
    goose geese
    grandchild grandchildren
    half halves
    hoof hooves
    housewife housewives
    hypothesis hypotheses
    knife knives
    leaf leaves
    life lives
    loaf loaves
    medium media
    mouse mice
    oasis oases
    ox oxen
    person people
    phenomenon phenomena
    quiz quizzes
    scarf scarves
    self selves
    sheaf sheaves
    shelf shelves
    stimulus stimuli
    thesis theses
    thief thieves
    tooth teeth
    wife wives
    wolf wolves
    woman women`,
  adj: `
    good better best
    well better best
    bad worse worst
    badly worse worst
    far farther farthest further furthest
    little less least
    many more most
    much more most
    old elder eldest`,
};

/** Words that only end like a form of another. */
const NOT_FORMS = new Set(
  "bother foreigner inner need offer opener outer outsider owner presenter seed stranger teenager upper willing".split(" "),
);

/** The words each irregular form is of. */
const irregular = new Map<string, BaseForm[]>();
for (const kind of ["n", "adj", "v"] as const) {
  for (const row of IRREGULAR[kind].trim().split("\n")) {
    const [term, ...forms] = row.trim().split(" ");
    for (const form of forms) {
      const bases = irregular.get(form) ?? [];
      irregular.set(form, [...bases, { term, partsOfSpeech: FORMED[kind] }]);
    }
  }
}

/** What `stem` was before -ed, -ing, -er or -est: "stopp" of stop, "mak" of make, "want" of want. */
function beforeEnding(stem: string): string[] {
  if (!/[aeiouy]/.test(stem)) return [];
  // One short vowel then one consonant would have doubled it: "taped" is of tape, not tap.
  if (/^[^aeiouy]*[aeiou][^aeiouwxy]$/.test(stem)) return [`${stem}e`];
  // "stopp" is of stop, "panick" of panic.
  const lengthened = /([^aeiou])\1$|ck$/.test(stem);
  return [stem, ...(lengthened ? [stem.slice(0, -1)] : []), `${stem}e`];
}

/** The words `text` may be a form of, likelier ones first; never `text` itself. */
export function baseForms(text: string): BaseForm[] {
  const known = irregular.get(text);
  if (known) return known;
  if (NOT_FORMS.has(text)) return [];

  const found: BaseForm[] = [];
  const add = (terms: string[], ...kinds: FormOf[]) => {
    const partsOfSpeech = kinds.flatMap((kind) => FORMED[kind]);
    for (const term of terms) if (term.length > 1) found.push({ term, partsOfSpeech });
  };
  const without = (ending: string) => text.slice(0, -ending.length);

  if (/men$/.test(text)) {
    add([text.replace(/men$/, "man")], "n");
  } else if (/[^s]s$/.test(text)) {
    if (text.endsWith("ies")) add([`${without("ies")}y`], "n", "v");
    if (/(s|x|z|ch|sh|o)es$/.test(text)) add([without("es")], "n", "v");
    add([without("s")], "n", "v");
  } else if (text.endsWith("ied")) {
    add([`${without("ied")}y`, without("d")], "v");
  } else if (text.endsWith("ed")) {
    add(beforeEnding(without("ed")), "v");
  } else if (text.endsWith("ing")) {
    if (text.endsWith("ying")) add([`${without("ying")}ie`], "v");
    add(beforeEnding(without("ing")), "v");
  } else if (/i(er|est)$/.test(text)) {
    add([text.replace(/i(er|est)$/, "y")], "adj");
  } else if (/(er|est)$/.test(text)) {
    add(beforeEnding(text.replace(/(er|est)$/, "")), "adj");
  }
  return found;
}

/** The phrases `phrase` may be a form of, by the Base Forms of its first word: "give up" for "gave up". */
export function phraseBaseForms(phrase: string): string[] {
  const [first, ...rest] = phrase.split(" ");
  return [...new Set(baseForms(first).map(({ term }) => [term, ...rest].join(" ")))];
}

/** Whether `text` may only be a form that compares: "singer" is no form of sing. */
export function endsLikeComparison(text: string): boolean {
  return /(er|est)$/.test(text);
}

/** What n't is written after, when it is not the word itself. */
const BEFORE_NOT: Record<string, string> = { ai: "be", ca: "can", sha: "shall", wo: "will" };

/** What an ending with an apostrophe stands for; 's and 'd stand for too many words to tell. */
const ENDINGS: Record<string, string[]> = {
  m: ["am"],
  re: ["are"],
  ve: ["have"],
  ll: ["will"],
  s: [],
  d: [],
};

/** The words `text` is short for: "do" and "not" for "don't", "it" for "it's"; itself when for none. */
export function uncontracted(text: string): string[] {
  if (text === "let's") return ["let", "us"];
  const not = /^(.+)n't$/.exec(text);
  if (not) return [BEFORE_NOT[not[1]] ?? not[1], "not"];
  const short = /^(.+)'(m|re|ve|ll|s|d)$/.exec(text);
  return short ? [...uncontracted(short[1]), ...ENDINGS[short[2]]] : [text];
}

/** The words that hyphens or dashes join in `text`; just itself when none do. */
export function hyphenated(text: string): string[] {
  return text.split(/[-‐‑–—]+/u);
}
