/**
 * Address matching that does not care how people type.
 *
 * Everything is folded to a plain Latin skeleton, so that "Абая", "абай даңғылы",
 * "Abay avenue" and "пр. Абая" meet: ё = е, Kazakh letters fall on their Russian
 * neighbours, soft signs vanish, Russian case endings are cut, street-type words are
 * taken out and kept apart.
 */
const LETTERS: Record<string, string> = {
  а: 'a', ә: 'a', б: 'b', в: 'v', г: 'g', ғ: 'g', д: 'd', е: 'e', ё: 'e', ж: 'zh', з: 'z', и: 'i', й: 'i', і: 'i', к: 'k', қ: 'k', л: 'l', м: 'm',
  н: 'n', ң: 'n', о: 'o', ө: 'o', п: 'p', р: 'r', с: 's', т: 't', у: 'u', ұ: 'u', ү: 'u', ф: 'f', х: 'h', һ: 'h', ц: 'ts', ч: 'ch', ш: 'sh', щ: 'sh',
  ъ: '', ы: 'i', ь: '', э: 'e', ю: 'iu', я: 'ia',
  ı: 'i', ş: 'sh', ğ: 'g', ñ: 'n', ö: 'o', ü: 'u', ū: 'u', ä: 'a', å: 'a', q: 'k', w: 'u', j: 'zh', y: 'i', x: 'ks', c: 'k',
};

/** Lower case, one alphabet, only letters, digits, spaces and the signs that matter in house numbers. */
export function fold(text: string): string {
  let out = '';
  // digraphs first, so that English spellings meet the Cyrillic ones: Nazarbayev, Zheltoksan, Kharkov.
  // Older Russian spellings live on: Джамбул for Жамбыл, Джангильдин, Кульджинский, Аблай хан, Медео, Чимбулак.
  const lower = text
    .normalize('NFC')
    .toLowerCase()
    .replace(/kh/g, 'h')
    .replace(/ch/g, 'ч')
    .replace(/([aeiou])ye/g, '$1e')
    .replace(/джамбул/g, 'жамбыл')
    .replace(/дж/g, 'ж')
    .replace(/жангильдин/g, 'жангельдин')
    .replace(/аблай/g, 'абылай')
    .replace(/медео/g, 'медеу')
    .replace(/medeo/g, 'medeu')
    .replace(/чимбулак/g, 'шымбулак');
  for (const ch of lower) {
    if ((ch >= 'a' && ch <= 'z' && !LETTERS[ch]) || (ch >= '0' && ch <= '9')) out += ch;
    else if (LETTERS[ch] !== undefined) out += LETTERS[ch];
    else if (ch === '/' || ch === '\\') out += '/';
    else if (ch === '’' || ch === "'" || ch === 'ʼ' || ch === '`') continue;
    else out += ' ';
  }
  return out.replace(/\s+/g, ' ').trim();
}

export type StreetType = 'avenue' | 'street' | 'lane' | 'boulevard' | 'district' | 'other';

const TYPE_WORDS: Record<string, StreetType> = {};
const learn = (type: StreetType, words: string) => {
  for (const w of words.split(' ')) TYPE_WORDS[fold(w)] = type;
};
learn('avenue', 'проспект просп пр прт пркт даңғылы даңғыл даң avenue ave prospekt');
learn('street', 'улица ул уица көшесі көше көш street str ulitsa ул-ца');
learn('lane', 'переулок пер проезд тупик тұйығы бұрылысы lane');
learn('boulevard', 'бульвар бул бр boulevard blvd');
learn('district', 'микрорайон мкр мкрн мкрр мн мкрны шағынауданы ықшамаудан ықшамауданы шаған шағын ықшам ауданы аудан microdistrict district квартал ша');
learn('other', 'шоссе тасжолы площадь пл алаңы square имени им');

/** Case endings: "Абая" → "Абай", "Назарбаева" → "Назарбаев", "Сатпаева" → "Сатпаев". */
function stem(word: string): string {
  if (word.length < 5 || /\d/.test(word)) return word;
  if (word.endsWith('ogo')) return word.slice(0, -3);
  if (word.endsWith('skoi') || word.endsWith('skii')) return word.slice(0, -2);
  if (word.endsWith('ia')) return `${word.slice(0, -2)}i`;
  if (word.endsWith('a')) return word.slice(0, -1);
  return word;
}

export interface StreetName {
  type: StreetType | null;
  /** folded and stemmed words without the type word, ordinals as plain numbers */
  words: string[];
}

export function streetName(text: string): StreetName {
  let type: StreetType | null = null;
  const words: string[] = [];
  // "4-й микрорайон", "Аксай-4", "ш/а", "пр-т", "б-р"
  const spaced = text
    .toLowerCase()
    .replace(/(\d+)\s*-?\s*(й|я|ый|ой|ая|шы|ші|ыншы|інші|st|nd|rd|th)(?=\s|$|\))/g, '$1')
    .replace(/(^|\s)пр-(к?т)(?=\s|\.|$)/g, '$1пр$2')
    .replace(/(^|\s)(б-р|м-н|ш\/а|мкр-н|мкр-он)(?=\s|\.|$)/g, (_, s, w) => s + w.replace(/[-/]/g, ''))
    .replace(/(\p{L})(\d)/gu, '$1 $2');
  for (const word of fold(spaced).split(/[ /]/)) {
    if (!word) continue;
    const t = TYPE_WORDS[word];
    if (t) type ??= t;
    else words.push(stem(word));
  }
  return { type, words };
}

/** "44 А" = "44а" = "44-А"; "44 корпус 1" = "44к1"; "9 блок 3" = "9 бл.3". */
export function houseNumber(text: string): string {
  return fold(text.replace(/(\d)\s*-\s*(\d)/g, '$1/$2').replace(/корпус|корп\.?/gi, 'к').replace(/блок/gi, 'bl').replace(/(^|[\s\d])бл\.?\s*(?=\d)/gi, '$1bl'))
    .replace(/(\d)\/(?=[a-z])/g, '$1')
    .replace(/ /g, '');
}

/** Batyr, bi, khan, ata: titles that people add to a name or leave out. */
const TITLES = new Set(['batir', 'bi', 'han', 'hana', 'ata']);

/** How well the typed words match a street, 0 = not at all. Words may come in any order, the last one may be unfinished. */
export function match(query: string[], street: string[]): number {
  if (!query.length) return 0;
  const joined = query.length === 1 && street.length > 1 && query[0].length > 5 ? street.join('') : '';
  if (joined && joined.startsWith(query[0])) return 3.4; // "абылайхана"
  let score = 0;
  let known = 0;
  const free = [...street];
  for (let i = 0; i < query.length; i++) {
    const q = query[i];
    let best = -1;
    let points = 0;
    for (let k = 0; k < free.length; k++) {
      const s = free[k];
      const p = s === q ? 4 : /^\d+$/.test(q) ? 0 : s.startsWith(q) ? 3 - (s.length - q.length) * 0.05 : q.startsWith(s) && s.length > 3 && q.length - s.length < 3 ? 2.5 : near(q, s) ? 1.5 : 0;
      if (p > points) {
        points = p;
        best = k;
      }
    }
    if (best >= 0) {
      free.splice(best, 1);
      score += points;
      known++;
    } else if (TITLES.has(q)) score += 2;
    else return 0;
  }
  return known ? score / query.length - free.length * 0.25 : 0;
}

/** One typo is forgiven in words of five letters and more, against the beginning of the street name. */
function near(q: string, s: string): boolean {
  if (q.length < 5 || s.length < q.length - 1) return false;
  for (const length of [q.length - 1, q.length, q.length + 1]) if (length <= s.length && oneEdit(q, s.slice(0, length))) return true;
  return false;
}

function oneEdit(a: string, b: string): boolean {
  if (Math.abs(a.length - b.length) > 1) return false;
  let i = 0;
  while (i < a.length && i < b.length && a[i] === b[i]) i++;
  if (a.length === b.length) return a.slice(i + 1) === b.slice(i + 1) || (a[i] === b[i + 1] && a[i + 1] === b[i] && a.slice(i + 2) === b.slice(i + 2));
  return a.length > b.length ? a.slice(i + 1) === b.slice(i) : a.slice(i) === b.slice(i + 1);
}

/** Splits "абая 44а" into the street and the number; the number is null when there is none. */
export function parseQuery(text: string): { street: string; number: string | null } {
  const m = text.trim().match(/^(.*?\p{L}.*?)[\s,]+(?:д(?:ом)?\.?\s*|үй\s*|house\s*)?(\d+\s*(?:[-/\\]\s*\d+)?\s*-?\s*(?:[a-zа-яёәғқңөұүһі](?![a-zа-яёәғқңөұүһі]))?(?:\s*(?:к|корп|корпус|блок|бл)\.?\s*\d+)?(?:\/\d+)?)$/iu);
  return m ? { street: m[1].replace(/[,\s]+$/, ''), number: m[2].trim() } : { street: text.trim(), number: null };
}
