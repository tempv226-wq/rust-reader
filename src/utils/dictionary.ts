export interface DictionaryEntry {
  word: string;
  phonetic: string;
  partOfSpeech: string;
  definition: string;
  example?: string;
}

const OFFLINE_ENTRIES: Record<string, DictionaryEntry> = {
  stoic: {
    word: 'stoic',
    phonetic: '/ˈstō-ik/',
    partOfSpeech: 'noun · adjective',
    definition: 'A person who endures hardship or calm restraint without showing distress or complaint; rooted in the philosophy of Zeno and Marcus Aurelius.',
    example: 'He maintained a stoic stillness through the long winter storm.',
  },
  equanimity: {
    word: 'equanimity',
    phonetic: '/ˌē-kwə-ˈni-mə-tē/',
    partOfSpeech: 'noun',
    definition: 'Mental calmness, composure, and evenness of temper, especially in a difficult situation.',
    example: 'She met the sudden change of plans with quiet equanimity.',
  },
  ephemeral: {
    word: 'ephemeral',
    phonetic: '/i-ˈfem-ə-rəl/',
    partOfSpeech: 'adjective',
    definition: 'Lasting for a very short time; transitory like morning frost or fleeting light.',
    example: 'The ephemeral glow across the concrete lasted barely ten minutes.',
  },
  ownership: {
    word: 'ownership',
    phonetic: '/ˈō-nər-ˌship/',
    partOfSpeech: 'noun',
    definition: 'In systems programming and Rust, the set of compile-time rules assigning every heap value to a single variable owner so memory is freed deterministically.',
    example: 'Ownership eliminates whole classes of data races without garbage collection.',
  },
  borrow: {
    word: 'borrow',
    phonetic: '/ˈbär-ō/',
    partOfSpeech: 'verb',
    definition: 'To reference a value temporarily in Rust without taking ownership, checked strictly at compile time for exclusivity and lifetime.',
    example: 'The parser borrows the input slice rather than allocating a copy.',
  },
  reflow: {
    word: 'reflow',
    phonetic: '/rē-ˈflō/',
    partOfSpeech: 'verb',
    definition: 'To dynamically re-wrap and paginate text and prose blocks so they fit comfortably on any screen size, orientation, or font scale.',
    example: 'Reflowable EPUB chapters adapt seamlessly when you enlarge the typeface.',
  },
  ecliptic: {
    word: 'ecliptic',
    phonetic: '/i-ˈklip-tik/',
    partOfSpeech: 'noun',
    definition: 'The great circle on the celestial sphere representing the apparent yearly path of the Sun across the background stars.',
    example: 'The planets stay close to the plane of the ecliptic.',
  },
  perihelion: {
    word: 'perihelion',
    phonetic: '/ˌper-ə-ˈhē-lē-ən/',
    partOfSpeech: 'noun',
    definition: 'The point in the orbit of a planet, asteroid, or comet where it passes closest to the Sun.',
    example: 'Earth reaches perihelion in early January each year.',
  },
  aphelion: {
    word: 'aphelion',
    phonetic: '/ə-ˈfē-lē-ən/',
    partOfSpeech: 'noun',
    definition: 'The point in a celestial body’s elliptical orbit farthest from the Sun.',
  },
  patina: {
    word: 'patina',
    phonetic: '/ˈpa-tə-nə/',
    partOfSpeech: 'noun',
    definition: 'A subtle surface film produced by oxidation or age on bronze, timber, stone, or leather, often prized for its quiet warmth.',
  },
  timber: {
    word: 'timber',
    phonetic: '/ˈtim-bər/',
    partOfSpeech: 'noun',
    definition: 'Wood prepared for architectural framing, joinery, or building construction.',
  },
  aperture: {
    word: 'aperture',
    phonetic: '/ˈa-pər-chər/',
    partOfSpeech: 'noun',
    definition: 'An opening or architectural slot through which daylight passes to shape interior shadow and depth.',
  },
  clerestory: {
    word: 'clerestory',
    phonetic: '/ˈklir-ˌstȯr-ē/',
    partOfSpeech: 'noun',
    definition: 'A high section of wall lined with windows above eye level to draw soft daylight deep into a room.',
  },
  mycelium: {
    word: 'mycelium',
    phonetic: '/mī-ˈsē-lē-əm/',
    partOfSpeech: 'noun',
    definition: 'The branching subterranean network of fungal threads that exchanges water and nutrients among forest roots.',
  },
  frond: {
    word: 'frond',
    phonetic: '/ˈfränd/',
    partOfSpeech: 'noun',
    definition: 'The leaf or leaflike blade of a fern, palm, or cycad, often finely divided into delicate leaflets.',
  },
  herbarium: {
    word: 'herbarium',
    phonetic: '/hər-ˈber-ē-əm/',
    partOfSpeech: 'noun',
    definition: 'A systematically catalogued collection of dried and pressed plant specimens preserved on archival rag paper.',
  },
  amortized: {
    word: 'amortized',
    phonetic: '/ˈa-mər-ˌtīzd/',
    partOfSpeech: 'adjective',
    definition: 'Spread evenly across a sequence of operations so occasional expensive work averages out to constant cost.',
  },
  determinism: {
    word: 'determinism',
    phonetic: '/di-ˈtər-mə-ˌni-zəm/',
    partOfSpeech: 'noun',
    definition: 'The property that identical inputs and state transitions always produce the exact same result and timing order.',
  },
  concurrency: {
    word: 'concurrency',
    phonetic: '/kən-ˈkər-ən-sē/',
    partOfSpeech: 'noun',
    definition: 'Structuring a program so multiple independent tasks make progress overlapping in time without corrupting shared state.',
  },
  tranquility: {
    word: 'tranquility',
    phonetic: '/tran-ˈkwi-lə-tē/',
    partOfSpeech: 'noun',
    definition: 'The quality or state of being peaceful, untroubled, and free from needless agitation.',
  },
  reason: {
    word: 'reason',
    phonetic: '/ˈrē-zən/',
    partOfSpeech: 'noun',
    definition: 'The capacity to think clearly, examine impressions calmly, and form judgments grounded in evidence.',
  },
  nature: {
    word: 'nature',
    phonetic: '/ˈnā-chər/',
    partOfSpeech: 'noun',
    definition: 'The underlying order of the physical world, including the innate structure and rhythm of living things.',
  },
  architecture: {
    word: 'architecture',
    phonetic: '/ˈär-kə-ˌtek-chər/',
    partOfSpeech: 'noun',
    definition: 'The deliberate organization of space, light, structure, and materials into coherent shelter or software systems.',
  },
  light: {
    word: 'light',
    phonetic: '/ˈlīt/',
    partOfSpeech: 'noun',
    definition: 'Visible electromagnetic radiation that illuminates surfaces, defines shadow, and guides visual perception.',
  },
  shadow: {
    word: 'shadow',
    phonetic: '/ˈsha-dō/',
    partOfSpeech: 'noun',
    definition: 'A dark region cast where an object intercepts directional light, revealing mass and geometry.',
  },
  annotation: {
    word: 'annotation',
    phonetic: '/ˌa-nə-ˈtā-shən/',
    partOfSpeech: 'noun',
    definition: 'A personal note, highlight, underline, or commentary attached directly to a specific passage of text.',
  },
};

export function lookupOfflineWord(rawWord: string): DictionaryEntry | null {
  const cleaned = rawWord.toLowerCase().replace(/[^a-z]/g, '');
  if (!cleaned) return null;
  if (OFFLINE_ENTRIES[cleaned]) return OFFLINE_ENTRIES[cleaned];

  // Try basic morphological stems
  const candidates = [
    cleaned.replace(/ies$/, 'y'),
    cleaned.replace(/ing$/, ''),
    cleaned.replace(/ed$/, ''),
    cleaned.replace(/es$/, ''),
    cleaned.replace(/s$/, ''),
    cleaned.replace(/ly$/, ''),
  ];
  for (const c of candidates) {
    if (c && OFFLINE_ENTRIES[c]) return OFFLINE_ENTRIES[c];
  }
  return null;
}

export function getAllOfflineWords(): DictionaryEntry[] {
  return Object.values(OFFLINE_ENTRIES).sort((a, b) => a.word.localeCompare(b.word));
}

export function speakText(text: string, rate = 1.0, onEnd?: () => void): boolean {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return false;
  window.speechSynthesis.cancel();
  const utterance = new SpeechSynthesisUtterance(text);
  utterance.rate = Math.max(0.5, Math.min(2.0, rate));
  utterance.lang = 'en-US';
  if (onEnd) {
    utterance.onend = onEnd;
    utterance.onerror = onEnd;
  }
  window.speechSynthesis.speak(utterance);
  return true;
}

export function stopSpeaking(): void {
  if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
    window.speechSynthesis.cancel();
  }
}
