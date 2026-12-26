/** What the map covers. Change these and run `npm run data` to build another city. */

/** Buildings, roads, water and parks: everything inside this box or inside the city boundary. */
export const BBOX = { south: 43.12, west: 76.72, north: 43.42, east: 77.13 };

/** Local metres, see shared/projection.ts. Reaches the main ridge in the south and Talgar peak in the east. */
export const TERRAIN = { west: -27000, south: -29000, east: 40200, north: 25000, step: 30 };

/** OSM relation with the administrative boundary of Almaty (admin_level=4). */
export const CITY = { name: 'Алматы', adminLevel: '4' };

export const OSM_URL = 'https://download.geofabrik.de/asia/kazakhstan/kazakhstan-latest.osm.pbf';
export const TERRARIUM_URL = 'https://s3.amazonaws.com/elevation-tiles-prod/terrarium';
export const TERRARIUM_ZOOM = 12;
export const USER_AGENT = 'almaty-3d-build/0.1';
