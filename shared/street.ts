/**
 * What the street tiles know, by number. The builder writes these numbers, the page reads
 * them: only ever add to the end of a list.
 */
export const STREET_TILE = 2000;

export const WAYS = ['motorway', 'trunk', 'primary', 'secondary', 'tertiary', 'street', 'service', 'aisle', 'track', 'pedestrian', 'footway', 'sidewalk', 'crossing', 'path', 'steps', 'cycleway', 'rail', 'river', 'stream', 'canal', 'ditch', 'fence', 'wall', 'hedge', 'guard', 'retaining', 'trees', 'piste'] as const;
export type Way = (typeof WAYS)[number];
export const FIELDS = ['park', 'lawn', 'wood', 'scrub', 'flowers', 'playground', 'soccer', 'basketball', 'tennis', 'pitch', 'running', 'parking', 'plaza', 'pool', 'water', 'fountain', 'sand', 'site', 'rock', 'cemetery', 'apron'] as const;
export type Field = (typeof FIELDS)[number];
export const SPOTS = ['tree', 'conifer', 'bench', 'bin', 'lamp', 'stop', 'signals', 'crossing', 'stair', 'door', 'entry', 'shopdoor', 'gate', 'barrier', 'bollard', 'fountain', 'statue', 'memorial', 'plaque', 'sculpture', 'mural', 'billboard', 'flag', 'kiosk', 'atm', 'post', 'hydrant', 'toilets', 'metro', 'pylon', 'tower', 'pole', 'swing', 'slide', 'play', 'fitness', 'table', 'drink', 'bikes', 'recycling', 'dump', 'charger', 'chimney', 'parcel', 'board', 'view', 'picnic', 'shelter', 'hump', 'poi'] as const;
export type Spot = (typeof SPOTS)[number];
/** What a shop sign is about; decides its colours. */
export const TRADES = ['shop', 'food', 'pharmacy', 'bank', 'beauty', 'clothes', 'tech', 'car', 'health', 'hotel', 'culture', 'school', 'office', 'post', 'flowers', 'books', 'fuel', 'other'] as const;
export type Trade = (typeof TRADES)[number];

const numbers = <T extends string>(list: readonly T[]) => Object.fromEntries(list.map((name, i) => [name, i])) as Record<T, number>;
export const WAY = numbers(WAYS);
export const FIELD = numbers(FIELDS);
export const SPOT = numbers(SPOTS);

/** bits of `flags` */
export const ONEWAY = 1;
export const BRIDGE = 2;
export const LIT = 4;
export const MARKED = 8;
export const SIGNALS = 16;
export const COVERED = 32;
export const ROUND = 64;
export const BACKWARDS = 128;

/** `surface` of a road: */
export const SURFACES = ['unknown', 'asphalt', 'paving', 'earth', 'concrete', 'cobbles', 'planks'] as const;
/** `surface` of a fence: */
export const FENCES = ['unknown', 'bars', 'sheet', 'concrete', 'wood', 'wire', 'stone'] as const;
