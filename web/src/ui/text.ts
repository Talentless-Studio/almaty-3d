/** Everything the page says, in three languages. */
import type { Names } from '../search.ts';

export type Tongue = 'kk' | 'ru' | 'en';
export const TONGUES: Tongue[] = ['kk', 'ru', 'en'];

export interface Text {
  own: string;
  ask: string;
  hint: string;
  search: string;
  clear: string;
  city: string;
  buildings: (n: number) => string;
  nothing: string;
  waiting: string;
  streetHouses: (n: number) => string;
  /** the size of a park */
  hectares: (n: string) => string;
  smogOn: string;
  smogOff: string;
  day: string;
  night: string;
  up: string;
  down: string;
  compass: string;
  share: string;
  copied: string;
  shareTitle: string;
  shareText: (address: string) => string;
  heightTag: (metres: string) => string;
  heightFloors: (floors: number, metres: string) => string;
  heightGuess: (metres: string) => string;
  /** a landmark with a model of its own */
  heightModel: (metres: string) => string;
  /** the same for those that need other words: a skating rink is not tall, it is high up; the cathedral is lower than people read */
  marks: Record<string, (metres: string) => string>;
  former: (name: string) => string;
  also: (name: string) => string;
  instead: (asked: string) => string;
  noNumber: string;
  fix: string;
  yurt: [string, string];
  about: string;
  close: string;
  aboutText: (a: { city: string; around: string; known: string; date: string }) => string[];
  controls: string;
  sources: string;
  code: string;
  canvas: string;
  noWebgl: string;
  offline: string;
}

const KAZAKH_MONTHS = 'қаңтар ақпан наурыз сәуір мамыр маусым шілде тамыз қыркүйек қазан қараша желтоқсан'.split(' ');
/** 183 814 with thin spaces in every language: the Kazakh locale is missing in some browsers. */
export const number = (n: number) => String(Math.round(n)).replace(/\B(?=(\d{3})+$)/g, '\u202f');
/** 33,5 in Russian and Kazakh, 33.5 in English. */
export const decimal = (n: number, tongue: Tongue) => String(Math.round(n * 10) / 10).replace('.', tongue === 'en' ? '.' : ',');
/** Chrome has no Kazakh dates and would write "2026 M12 25". */
export const date = (iso: string, tongue: Tongue) => {
  const d = new Date(iso);
  if (tongue === 'kk') return `${d.getUTCFullYear()} жылғы ${d.getUTCDate()} ${KAZAKH_MONTHS[d.getUTCMonth()]}`;
  // Russian dates end in "г.", which looks odd before a full stop
  return d.toLocaleDateString(tongue === 'ru' ? 'ru-RU' : 'en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' }).replace(/\s*г\.$/, ' года');
};

/** 1 здание, 2 здания, 5 зданий */
const forms = (n: number, one: string, few: string, many: string) => (n % 10 === 1 && n % 100 !== 11 ? one : n % 10 >= 2 && n % 10 <= 4 && (n % 100 < 10 || n % 100 >= 20) ? few : many);

export const TEXT: Record<Tongue, Text> = {
  ru: {
    own: 'Рус',
    ask: 'Найди свой дом',
    hint: 'Улица и номер дома',
    search: 'Поиск дома',
    clear: 'Искать другой дом',
    city: 'Алматы',
    buildings: (n) => forms(n, 'здание', 'здания', 'зданий'),
    nothing: 'Такого адреса на карте нет. Проверь улицу или нажми на сам дом.',
    waiting: 'Адреса ещё загружаются',
    streetHouses: (n) => `${number(n)} ${forms(n, 'дом', 'дома', 'домов')}, добавь номер`,
    hectares: (n) => `${n} га`,
    smogOn: 'Напустить смог',
    smogOff: 'Убрать смог',
    day: 'День',
    night: 'Ночь',
    up: 'верх',
    down: 'низ',
    compass: 'Повернуться к горам',
    share: 'Отправить',
    copied: 'Ссылка скопирована',
    shareTitle: 'Алматы в 3D',
    shareText: (a) => `${a} в 3D`,
    heightTag: (m) => `Высота ${m} м, так записано в OpenStreetMap`,
    heightFloors: (f, m) => `${f} ${forms(f, 'этаж', 'этажа', 'этажей')} по OpenStreetMap, это около ${m} м`,
    heightGuess: (m) => `Около ${m} м. Высоты в OpenStreetMap нет, взята по похожим домам`,
    heightModel: (m) => `Высота ${m} м. Это отдельная модель, сделана по фотографиям`,
    marks: {
      medeu: () => '1691 м над уровнем моря. Это отдельная модель, сделана по фотографиям',
      ascension_cathedral: (m) => `Высота ${m} м, измерена по фотографиям. В Википедии 54 и 56 м`,
    },
    former: (n) => `Раньше ${n}`,
    also: (n) => `Другое название: ${n}`,
    instead: (n) => `Дома ${n} на карте нет, это ближайший`,
    noNumber: 'Дом без номера',
    fix: 'Исправить в OpenStreetMap',
    yurt: ['Юрта Түн', 'На карте её нет. Она просто здесь живёт.'],
    about: 'О карте',
    close: 'Закрыть',
    aboutText: (a) => [
      `${a.city} в границах Алматы и ещё ${a.around} вокруг. Контуры домов, улицы и адреса взяты из OpenStreetMap, данные на ${a.date}.`,
      `Этажность или высота записаны только у ${a.known}. Остальные высоты прикинуты по похожим домам рядом, поэтому твой дом может ошибаться на этаж.`,
      'Горы настоящие, по открытым данным о рельефе. Окна, скатные крыши, деревья во дворах, машины и смог придуманы.',
    ],
    controls: 'Нажми на дом, чтобы узнать адрес. Два пальца вверх или вниз наклоняют камеру, правая кнопка мыши поворачивает.',
    sources: 'Рельеф',
    code: 'Код и данные на GitHub',
    canvas: 'Трёхмерная карта Алматы. Стрелки двигают, Q и E поворачивают, R и F наклоняют, плюс и минус приближают.',
    noWebgl: 'Этому браузеру карта не по силам, нужен WebGL 2. Открой страницу в свежем Chrome или Safari.',
    offline: 'Не получилось загрузить город. Проверь связь и обнови страницу.',
  },
  kk: {
    own: 'Қаз',
    ask: 'Үйіңді тап',
    hint: 'Көше мен үй нөмірі',
    search: 'Үйді іздеу',
    clear: 'Басқа үйді іздеу',
    city: 'Алматы',
    buildings: () => 'ғимарат',
    nothing: 'Картада мұндай мекенжай жоқ. Көше атын тексер немесе үйдің өзін бас.',
    waiting: 'Мекенжайлар жүктеліп жатыр',
    streetHouses: (n) => `${number(n)} үй, нөмірін қос`,
    hectares: (n) => `${n} га`,
    smogOn: 'Смогты қосу',
    smogOff: 'Смогты сейілту',
    day: 'Күндіз',
    night: 'Түнде',
    up: 'жоғары',
    down: 'төмен',
    compass: 'Тауға қарай бұрылу',
    share: 'Жіберу',
    copied: 'Сілтеме көшірілді',
    shareTitle: 'Алматы 3D-де',
    shareText: (a) => `${a} 3D-де`,
    heightTag: (m) => `Биіктігі ${m} м, OpenStreetMap дерегі`,
    heightFloors: (f, m) => `OpenStreetMap бойынша ${f} қабат, шамамен ${m} м`,
    heightGuess: (m) => `Шамамен ${m} м. OpenStreetMap-та биіктігі жоқ, ұқсас үйлерге қарап шамаланды`,
    heightModel: (m) => `Биіктігі ${m} м. Бұл фотосуреттер бойынша жасалған бөлек модель`,
    marks: {
      medeu: () => 'Теңіз деңгейінен 1691 м биіктікте. Бұл фотосуреттер бойынша жасалған бөлек модель',
      ascension_cathedral: (m) => `Биіктігі ${m} м, фотосуреттен өлшенді. Уикипедияда 54 және 56 м`,
    },
    former: (n) => `Бұрынғы атауы: ${n}`,
    also: (n) => `Басқа атауы: ${n}`,
    instead: (n) => `Картада №${n} үй жоқ, бұл ең жақыны`,
    noNumber: 'Нөмірі жоқ үй',
    fix: 'OpenStreetMap-та түзету',
    yurt: ['Түннің киіз үйі', 'Ол картада жоқ. Ол жай ғана осында тұрады.'],
    about: 'Карта туралы',
    close: 'Жабу',
    aboutText: (a) => [
      `Алматы қаласының аумағында ${a.city}, айналасында тағы ${a.around}. Үйлердің сұлбасы, көшелер мен мекенжайлар OpenStreetMap-тан ${a.date} күні алынды.`,
      `Тек ${a.known} ғимараттың қабат саны немесе биіктігі жазылған. Қалғаны жақын маңдағы ұқсас үйлерге қарап шамаланды, сондықтан сенің үйіңнің биіктігі бір қабатқа қате болуы мүмкін.`,
      'Таулар шынайы, жер бедері туралы ашық деректерден алынған. Терезелер, көлбеу шатырлар, ауладағы ағаштар, көліктер мен смог ойдан шығарылған.',
    ],
    controls: 'Мекенжайын білу үшін үйді бас. Екі саусақпен жоғары не төмен сырғытсаң, камера еңкейеді, ал тінтуірдің оң жақ батырмасын басып тұрып бұруға болады.',
    sources: 'Жер бедері',
    code: 'Код пен деректер GitHub-та',
    canvas: 'Алматының үш өлшемді картасы. Көрсеткі пернелер жылжытады, Q мен E бұрады, R мен F еңкейтеді, плюс пен минус жақындатады.',
    noWebgl: 'Бұл браузер картаны көрсете алмайды, оған WebGL 2 керек. Бетті жаңа Chrome немесе Safari арқылы аш.',
    offline: 'Қала жүктелмеді. Байланысты тексеріп, бетті жаңарт.',
  },
  en: {
    own: 'Eng',
    ask: 'Find your house',
    hint: 'Street and house number',
    search: 'Search for a house',
    clear: 'Look for another house',
    city: 'Almaty',
    buildings: (n) => (n === 1 ? 'building' : 'buildings'),
    nothing: 'No such address on the map. Check the street or tap the house itself.',
    waiting: 'The addresses are still loading',
    streetHouses: (n) => `${number(n)} ${n === 1 ? 'house' : 'houses'}, add a number`,
    hectares: (n) => `${n} ha`,
    smogOn: 'Bring the smog',
    smogOff: 'Clear the smog',
    day: 'Day',
    night: 'Night',
    up: 'up',
    down: 'down',
    compass: 'Turn to the mountains',
    share: 'Share',
    copied: 'Link copied',
    shareTitle: 'Almaty in 3D',
    shareText: (a) => `${a} in 3D`,
    heightTag: (m) => `${m} m tall, as written in OpenStreetMap`,
    heightFloors: (f, m) => `${f} ${f === 1 ? 'floor' : 'floors'} in OpenStreetMap, about ${m} m`,
    heightGuess: (m) => `About ${m} m. OpenStreetMap has no height here, this one comes from similar houses`,
    heightModel: (m) => `${m} m tall. This is a separate model, made from photos`,
    marks: {
      medeu: () => '1,691 m above sea level. This is a separate model, made from photos',
      ascension_cathedral: (m) => `${m} m tall, measured on photos. Wikipedia says 54 and 56 m`,
    },
    former: (n) => `Formerly ${n}`,
    also: (n) => `Also called ${n}`,
    instead: (n) => `There is no number ${n} on the map, this is the nearest`,
    noNumber: 'House without a number',
    fix: 'Fix it in OpenStreetMap',
    yurt: ['Tün’s yurt', 'It is not on the map. She just lives here.'],
    about: 'About',
    close: 'Close',
    aboutText: (a) => [
      `${a.city} inside the city limits of Almaty and ${a.around} more around it. Outlines, streets and addresses come from OpenStreetMap as of ${a.date}.`,
      `Only ${a.known} have a height or a number of floors there. The rest are estimated from similar buildings nearby, so your house may be a floor off.`,
      'The mountains are real, from open elevation data. The windows, the pitched roofs, the trees in the yards, the cars and the smog are made up.',
    ],
    controls: 'Tap a house to see its address. Two fingers up or down tilt the camera, the right mouse button turns it.',
    sources: 'Terrain',
    code: 'Code and data on GitHub',
    canvas: 'A three-dimensional map of Almaty. Arrows move, Q and E turn, R and F tilt, plus and minus zoom.',
    noWebgl: 'This browser has no WebGL 2. Open the page in a recent Chrome or Safari.',
    offline: 'The city did not load. Check the connection and reload the page.',
  },
};

/** The name on top of the plate and the one under it, like on the houses of Almaty: Kazakh first. */
export function plateNames(names: Names, tongue: Tongue): [string, string] {
  if (tongue === 'en') return [names.kk, names.en];
  return tongue === 'kk' ? [names.ru === names.kk ? '' : names.ru, names.kk] : [names.kk === names.ru ? '' : names.kk, names.ru];
}

export const nameIn = (names: Names, tongue: Tongue) => names[tongue] || names.ru;

export function browserTongue(languages: readonly string[]): Tongue {
  for (const l of languages) {
    const two = l.slice(0, 2).toLowerCase() as Tongue;
    if (TONGUES.includes(two)) return two;
  }
  return 'en';
}
