/** Everything the page says, in three languages. */
import type { Season, Weather } from '../city/light.ts';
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
  // ---- in the streets
  goOut: string;
  /** a house, a park has been chosen */
  goThere: string;
  goInto: string;
  toMap: string;
  where: string;
  fly: string;
  land: string;
  drive: string;
  leaveCar: string;
  otherCar: string;
  noRoad: string;
  kmh: string;
  weather: string;
  hour: string;
  asNow: string;
  seasons: Record<Season, string>;
  weathers: Record<Weather, string>;
  photo: string;
  soundOn: string;
  soundOff: string;
  /** for those who hear the page: how many apples have been eaten */
  apples: (n: number, all: number) => string;
  /** on the way to the next one */
  apple: (metres: string) => string;
  allEaten: string;
  kinds: Record<'story' | 'fact' | 'joke', string>;
  source: string;
  metres: (m: string) => string;
  above: (metres: string) => string;
  tour: string;
  tourAbout: (stops: number) => string;
  next: string;
  leaveTour: string;
  rides: string;
  places: string;
  board: string;
  leaveRide: string;
  skisOn: string;
  skisOff: string;
  /** in the list of rides */
  slope: string;
  metro: string;
  metroAsk: string;
  /** said in the train, always in Kazakh first */
  station: (name: string) => string;
  hints: { keys: string; touch: string; flyKeys: string; flyTouch: string; driveKeys: string; driveTouch: string; rideKeys: string; rideTouch: string; skiKeys: string; skiTouch: string; skate: string; apples: (n: number) => string };
  streetCanvas: string;
  noWebgl: string;
  offline: string;
  /** the streets: still on their way, not coming */
  slow: string;
  lost: string;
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
      'Горы, дороги, переходы, светофоры, остановки, вывески магазинов и входы в метро настоящие. Окна, балконы, деревья вдоль улиц, арыки у дорог, машины, прохожие и смог придуманы.',
      'Записки в апортах проверены: у каждого факта и каждой истории есть ссылка, откуда это. Байки так и подписаны.',
    ],
    controls: 'Нажми на дом, чтобы узнать адрес. Два пальца вверх или вниз наклоняют камеру, правая кнопка мыши поворачивает.',
    sources: 'Рельеф',
    code: 'Код и данные на GitHub',
    canvas: 'Трёхмерная карта Алматы. Стрелки двигают, Q и E поворачивают, R и F наклоняют, плюс и минус приближают.',
    goOut: 'Выйти на улицу',
    goThere: 'Выйти к дому',
    goInto: 'Выйти сюда',
    toMap: 'На карту',
    where: 'Куда?',
    fly: 'Взлететь',
    land: 'Сесть',
    drive: 'За руль',
    leaveCar: 'Выйти из машины',
    otherCar: 'Другая машина',
    noRoad: 'Рядом нет дороги. Выйди к улице.',
    kmh: 'км/ч',
    weather: 'Погода',
    hour: 'Который час',
    asNow: 'Как сейчас',
    seasons: { winter: 'Зима', spring: 'Весна', summer: 'Лето', autumn: 'Осень' },
    weathers: { clear: 'Ясно', cloudy: 'Облачно', rain: 'Дождь', snow: 'Снег', storm: 'Гроза', fog: 'Туман' },
    photo: 'Фото',
    soundOn: 'Звук',
    soundOff: 'Тишина',
    apples: (n, all) => `Апорты с записками: съедено ${n} из ${all}`,
    apple: (m) => `до апорта ${m} м`,
    allEaten: 'Все апорты съедены. Город твой.',
    kinds: { story: 'История', fact: 'Факт', joke: 'Байка' },
    source: 'Откуда это',
    metres: (m) => `${m} м`,
    above: (m) => `${m} м над уровнем моря`,
    tour: 'Экскурсия',
    tourAbout: (n) => `${n} мест от Дворца Республики до ледников. Ничего нажимать не надо.`,
    next: 'Дальше',
    leaveTour: 'Гулять самому',
    rides: 'Прокатиться',
    places: 'Места',
    board: 'Сесть в кабинку',
    leaveRide: 'Выйти',
    skisOn: 'Встать на лыжи',
    skisOff: 'Снять лыжи',
    slope: 'Шымбулак на лыжах',
    metro: 'Спуститься в метро',
    metroAsk: 'До какой станции?',
    station: (n) => `Следующая станция «${n}»`,
    hints: {
      keys: 'WASD: идти. Мышь: смотреть. Shift: бегом. Пробел: прыжок. Колесо: бинокль.',
      touch: 'Левый палец ведёт, правый смотрит',
      flyKeys: 'Веди мышью туда, куда лететь. W: махать крыльями. S: тормозить.',
      flyTouch: 'Левый палец рулит, правый смотрит по сторонам',
      driveKeys: 'W: газ. S: тормоз. A и D: руль.',
      driveTouch: 'Вверх: газ. Вниз: тормоз. Вбок: руль.',
      rideKeys: 'Мышь: смотреть по сторонам. W: быстрее.',
      rideTouch: 'Веди пальцем и смотри по сторонам. Левый палец вверх: быстрее.',
      skiKeys: 'W: оттолкнуться, на скорости присесть. A и D: поворот. S: плуг. Пробел: прыжок.',
      skiTouch: 'Вверх: оттолкнуться. Вбок: поворот. Вниз: плуг.',
      skate: 'Это лёд Медеу, и на тебе коньки. Разгонись и катись.',
      apples: (n) => `По городу висят ${n} апортов с записками. Подойди к любому.`,
    },
    streetCanvas: 'Улицы Алматы глазами прохожего. W, A, S, D ведут, стрелки поворачивают, пробел прыгает.',
    noWebgl: 'Этому браузеру карта не по силам, нужен WebGL 2. Открой страницу в свежем Chrome или Safari.',
    offline: 'Не получилось загрузить город. Проверь связь и обнови страницу.',
    slow: 'Улицы ещё грузятся: связь слабая.',
    lost: 'Улицы не загрузились. Проверь связь и обнови страницу.',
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
      'Таулар, жолдар, өткелдер, бағдаршамдар, аялдамалар, дүкендердің маңдайшалары мен метроға кіреберістер шынайы. Терезелер, балкондар, көше бойындағы ағаштар, жол жиегіндегі арықтар, көліктер, жүргіншілер мен смог ойдан шығарылған.',
      'Апорттардың ішіндегі жазулар тексерілген: әр дерек пен әр әңгіменің қайдан алынғанына сілтеме бар. Әзілдерге «Әзіл» деп жазылған.',
    ],
    controls: 'Мекенжайын білу үшін үйді бас. Екі саусақпен жоғары не төмен сырғытсаң, камера еңкейеді, ал тінтуірдің оң жақ батырмасын басып тұрып бұруға болады.',
    sources: 'Жер бедері',
    code: 'Код пен деректер GitHub-та',
    canvas: 'Алматының үш өлшемді картасы. Көрсеткі пернелер жылжытады, Q мен E бұрады, R мен F еңкейтеді, плюс пен минус жақындатады.',
    goOut: 'Көшеге шығу',
    goThere: 'Үйдің қасына бару',
    goInto: 'Осында түсу',
    toMap: 'Картаға қайту',
    where: 'Қайда барамыз?',
    fly: 'Ұшу',
    land: 'Қону',
    drive: 'Рөлге отыру',
    leaveCar: 'Көліктен түсу',
    otherCar: 'Басқа көлік',
    noRoad: 'Жақын жерде жол жоқ. Көшеге шық.',
    kmh: 'км/сағ',
    weather: 'Ауа райы',
    hour: 'Сағат неше',
    asNow: 'Қазіргідей',
    seasons: { winter: 'Қыс', spring: 'Көктем', summer: 'Жаз', autumn: 'Күз' },
    weathers: { clear: 'Ашық', cloudy: 'Бұлтты', rain: 'Жаңбыр', snow: 'Қар', storm: 'Найзағай', fog: 'Тұман' },
    photo: 'Фото',
    soundOn: 'Дыбыс',
    soundOff: 'Үнсіз',
    apples: (n, all) => `Ішінде жазуы бар апорттар: ${all} алманың ${n} желінді`,
    apple: (m) => `апортқа дейін ${m} м`,
    allEaten: 'Барлық апорт желінді. Қала сенікі.',
    kinds: { story: 'Әңгіме', fact: 'Дерек', joke: 'Әзіл' },
    source: 'Дереккөзі',
    metres: (m) => `${m} м`,
    above: (m) => `теңіз деңгейінен ${m} м биікте`,
    tour: 'Экскурсия',
    tourAbout: (n) => `Республика сарайынан мұздықтарға дейін ${n} орын. Ештеңе басудың қажеті жоқ.`,
    next: 'Әрі қарай',
    leaveTour: 'Өзім жүремін',
    rides: 'Серуен',
    places: 'Орындар',
    board: 'Кабинаға отыру',
    leaveRide: 'Түсу',
    skisOn: 'Шаңғы киу',
    skisOff: 'Шаңғыны шешу',
    slope: 'Шымбұлақтан шаңғымен түсу',
    metro: 'Метроға түсу',
    metroAsk: 'Қай станцияға дейін?',
    station: (n) => `Келесі станция: «${n}»`,
    hints: {
      keys: 'WASD: жүру. Тінтуір: қарау. Shift: жүгіру. Бос орын: секіру. Дөңгелек: дүрбі.',
      touch: 'Сол саусақ жүргізеді, оң саусақ қаратады',
      flyKeys: 'Тінтуірді ұшатын жаққа қарай жүргіз. W: қанат қағу. S: баяулау.',
      flyTouch: 'Сол саусақ бағыттайды, оң саусақ жан-жаққа қаратады',
      driveKeys: 'W: газ. S: тежегіш. A мен D: рөл.',
      driveTouch: 'Жоғары: газ. Төмен: тежегіш. Жанға: рөл.',
      rideKeys: 'Тінтуір: жан-жаққа қарау. W: жылдамырақ.',
      rideTouch: 'Саусақпен жүргізіп, жан-жағыңа қара. Сол саусақ жоғары: жылдамырақ.',
      skiKeys: 'W: итерілу, жылдамдықта еңкею. A мен D: бұрылу. S: тежеу. Бос орын: секіру.',
      skiTouch: 'Жоғары: итерілу. Жанға: бұрылу. Төмен: тежеу.',
      skate: 'Бұл Медеудің мұзы, аяғыңда коньки. Екпін ал да, сырғана.',
      apples: (n) => `Қалада ішінде жазуы бар ${n} апорт ілулі тұр. Кез келгеніне жақында.`,
    },
    streetCanvas: 'Алматы көшелері жүргіншінің көзімен. W, A, S, D жүргізеді, көрсеткілер бұрады, бос орын секіртеді.',
    noWebgl: 'Бұл браузер картаны көрсете алмайды, оған WebGL 2 керек. Бетті жаңа Chrome немесе Safari арқылы аш.',
    offline: 'Қала жүктелмеді. Байланысты тексеріп, бетті жаңарт.',
    slow: 'Көшелер әлі жүктеліп жатыр: байланыс баяу.',
    lost: 'Көшелер жүктелмеді. Байланысты тексеріп, бетті жаңарт.',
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
      'The mountains, the roads, the crossings, the traffic lights, the bus stops, the shop signs and the metro entrances are real. The windows, the balconies, the trees along the streets, the aryks beside the roads, the cars, the people and the smog are made up.',
      'The notes inside the apples are checked: every fact and every story has a link to where it comes from. Tall tales are marked as such.',
    ],
    controls: 'Tap a house to see its address. Two fingers up or down tilt the camera, the right mouse button turns it.',
    sources: 'Terrain',
    code: 'Code and data on GitHub',
    canvas: 'A three-dimensional map of Almaty. Arrows move, Q and E turn, R and F tilt, plus and minus zoom.',
    goOut: 'Step outside',
    goThere: 'Go to the house',
    goInto: 'Step down here',
    toMap: 'Back to the map',
    where: 'Where to?',
    fly: 'Take off',
    land: 'Land',
    drive: 'Drive',
    leaveCar: 'Get out',
    otherCar: 'Another car',
    noRoad: 'No road nearby. Walk to a street.',
    kmh: 'km/h',
    weather: 'Weather',
    hour: 'What time is it',
    asNow: 'As it is now',
    seasons: { winter: 'Winter', spring: 'Spring', summer: 'Summer', autumn: 'Autumn' },
    weathers: { clear: 'Clear', cloudy: 'Cloudy', rain: 'Rain', snow: 'Snow', storm: 'Storm', fog: 'Fog' },
    photo: 'Photo',
    soundOn: 'Sound',
    soundOff: 'Silence',
    apples: (n, all) => `Apples with a note inside: ${n} of ${all} eaten`,
    apple: (m) => `${m} m to an apple`,
    allEaten: 'Every apple is eaten. The city is yours.',
    kinds: { story: 'Story', fact: 'Fact', joke: 'Tall tale' },
    source: 'Where this comes from',
    metres: (m) => `${m} m`,
    above: (m) => `${m} m above sea level`,
    tour: 'The tour',
    tourAbout: (n) => `${n} places, from the Palace of the Republic to the glaciers. Nothing to press.`,
    next: 'Next',
    leaveTour: 'Walk on my own',
    rides: 'Rides',
    places: 'Places',
    board: 'Get into a cabin',
    leaveRide: 'Get off',
    skisOn: 'Put on skis',
    skisOff: 'Take off the skis',
    slope: 'Ski down Shymbulak',
    metro: 'Go down to the metro',
    metroAsk: 'To which station?',
    station: (n) => `Next station: ${n}`,
    hints: {
      keys: 'WASD: walk. Mouse: look. Shift: run. Space: jump. Wheel: binoculars.',
      touch: 'The left thumb walks, the right one looks',
      flyKeys: 'Drag the mouse to where you want to fly. W: beat the wings. S: slow down.',
      flyTouch: 'The left thumb steers, the right one looks around',
      driveKeys: 'W: go. S: brake. A and D: steer.',
      driveTouch: 'Up: go. Down: brake. Sideways: steer.',
      rideKeys: 'Mouse: look around. W: faster.',
      rideTouch: 'Drag to look around. Left thumb up: faster.',
      skiKeys: 'W: push off, crouch at speed. A and D: turn. S: snowplough. Space: jump.',
      skiTouch: 'Up: push off. Sideways: turn. Down: snowplough.',
      skate: 'This is the ice of Medeu, and you have skates on. Push off and glide.',
      apples: (n) => `${n} aport apples with notes hang around the city. Walk up to any of them.`,
    },
    streetCanvas: 'The streets of Almaty as a passer-by sees them. W, A, S, D walk, the arrows turn, space jumps.',
    noWebgl: 'This browser has no WebGL 2. Open the page in a recent Chrome or Safari.',
    offline: 'The city did not load. Check the connection and reload the page.',
    slow: 'The streets are still loading: the connection is slow.',
    lost: 'The streets did not load. Check the connection and reload the page.',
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
