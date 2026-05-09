import { CITIES } from '../config/cities.js';
import { DataSnapshot } from '../models/DataSnapshot.js';
import {
  fetchOpenWeather,
  fetchOpenAq,
  fetchGeoDbPopulation,
  fetchInrRates,
} from './externalApis.js';

const RETENTION_MS = 15 * 24 * 60 * 60 * 1000;
const CITY_DELAY_MS = 500;
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

async function pruneOldSnapshots() {
  const cutoff = new Date(Date.now() - RETENTION_MS);
  await DataSnapshot.deleteMany({ capturedAt: { $lt: cutoff } });
}

export async function collectCitySnapshot(cityId, env) {
  const city = CITIES.find((c) => c.id === cityId);
  if (!city) throw new Error('Unknown city');

  // Weather is required. Air quality and GeoDB are best-effort so
  // provider throttling (429) does not fail a whole city snapshot.
  const weather = await fetchOpenWeather(city.lat, city.lon, env.OPENWEATHER_API_KEY);

  let air = { aqi: null, pm25: null, pm10: null };
  try {
    air = await fetchOpenAq(city.lat, city.lon, env.OPENAQ_API_KEY);
  } catch (e) {
    console.warn(`[collector] ${city.id}: OpenAQ skipped (${e.message})`);
  }

  let geo = { population: city.populationFallback, geoDbUpdated: false };
  try {
    geo = await fetchGeoDbPopulation(city.id, env.GEODB_RAPIDAPI_KEY, env.GEODB_HOST);
  } catch (e) {
    console.warn(`[collector] ${city.id}: GeoDB skipped (${e.message})`);
  }

  const population = geo.population ?? city.populationFallback;

  const doc = await DataSnapshot.create({
    cityId: city.id,
    capturedAt: new Date(),
    ...weather,
    aqi: air.aqi,
    pm25: air.pm25,
    pm10: air.pm10,
    population,
    geoDbUpdated: geo.geoDbUpdated,
  });

  return doc;
}

export async function collectAllCities(env) {
  await pruneOldSnapshots();
  const errors = [];
  for (const [idx, city] of CITIES.entries()) {
    if (idx > 0) await sleep(CITY_DELAY_MS);
    try {
      await collectCitySnapshot(city.id, env);
    } catch (e) {
      errors.push({ cityId: city.id, message: e.message });
    }
  }
  return { ok: errors.length === 0, errors };
}

export async function getFxPayload() {
  const codes = CITIES.map((c) => c.currencyCode);
  return fetchInrRates(codes);
}
