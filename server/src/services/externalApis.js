import axios from 'axios';
import { cityById } from '../config/cities.js';

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

function usAqiFromPm25(pm25) {
  if (pm25 == null || Number.isNaN(pm25)) return null;
  const c = Math.max(0, pm25);
  if (c <= 12) return Math.round((50 / 12) * c);
  if (c <= 35.4) return Math.round(51 + (49 / (35.4 - 12.1)) * (c - 12.1));
  if (c <= 55.4) return Math.round(101 + (49 / (55.4 - 35.5)) * (c - 35.5));
  if (c <= 150.4) return Math.round(151 + (99 / (150.4 - 55.5)) * (c - 55.5));
  if (c <= 250.4) return Math.round(201 + (99 / (250.4 - 150.5)) * (c - 150.5));
  return Math.round(301 + (99 / (350.4 - 250.5)) * Math.min(c - 250.5, 100));
}

export async function fetchOpenWeather(lat, lon, apiKey) {
  if (!apiKey) throw new Error('OPENWEATHER_API_KEY is not set');
  const url = 'https://api.openweathermap.org/data/2.5/weather';
  const { data } = await axios.get(url, {
    params: { lat, lon, appid: apiKey, units: 'metric' },
    timeout: 15000,
  });
  return {
    temperatureC: data.main?.temp,
    feelsLikeC: data.main?.feels_like,
    humidity: data.main?.humidity,
    pressure: data.main?.pressure,
    windSpeedMps: data.wind?.speed,
    weatherMain: data.weather?.[0]?.main,
    weatherDescription: data.weather?.[0]?.description,
  };
}

/**
 * OpenAQ v3 — requires X-API-Key (register at https://explore.openaq.org/register).
 * Without a key we skip HTTP calls and return null air fields so weather/GeoDB still work.
 * @see https://docs.openaq.org/using-the-api/geospatial
 */
export async function fetchOpenAq(lat, lon, apiKey) {
  if (!apiKey) return { aqi: null, pm25: null, pm10: null };

  const headers = { 'X-API-Key': apiKey };
  const coords = `${Number(lat).toFixed(4)},${Number(lon).toFixed(4)}`;
  let locData;
  try {
    const res = await axios.get('https://api.openaq.org/v3/locations', {
      headers,
      params: { coordinates: coords, radius: 25000, limit: 25 },
      timeout: 15000,
    });
    locData = res.data;
  } catch (e) {
    if (axios.isAxiosError(e) && e.response?.status === 401) {
      throw new Error(
        'OpenAQ returned 401 — check OPENAQ_API_KEY at https://explore.openaq.org/account'
      );
    }
    throw e;
  }
  const locations = [...(locData?.results ?? [])].sort(
    (a, b) => (a.distance ?? Infinity) - (b.distance ?? Infinity)
  );

  let pm25 = null;
  let pm10 = null;
  const maxLatestCalls = 8;

  for (let i = 0; i < locations.length && i < maxLatestCalls && (pm25 == null || pm10 == null); i++) {
    const loc = locations[i];
    const sensorParam = new Map();
    for (const s of loc.sensors ?? []) {
      const name = s.parameter?.name?.toLowerCase();
      if (name === 'pm25' || name === 'pm2.5') sensorParam.set(s.id, 'pm25');
      else if (name === 'pm10') sensorParam.set(s.id, 'pm10');
    }
    if (sensorParam.size === 0) continue;

    const { data: latestData } = await axios.get(
      `https://api.openaq.org/v3/locations/${loc.id}/latest`,
      { headers, timeout: 15000 }
    );
    for (const row of latestData?.results ?? []) {
      const kind = sensorParam.get(row.sensorsId);
      if (!kind || row.value == null) continue;
      if (kind === 'pm25' && pm25 == null) pm25 = row.value;
      if (kind === 'pm10' && pm10 == null) pm10 = row.value;
    }
  }

  const aqi = pm25 != null ? usAqiFromPm25(pm25) : null;
  return { aqi, pm25, pm10 };
}

/** GeoDB via RapidAPI — population lookup by city name + country */
export async function fetchGeoDbPopulation(cityId, rapidKey, host) {
  const city = cityById(cityId);
  if (!city) return { population: null, geoDbUpdated: false };
  if (!rapidKey) return { population: city.populationFallback, geoDbUpdated: false };

  const url = `https://${host}/v1/geo/cities`;
  const config = {
    headers: {
      'X-RapidAPI-Key': rapidKey,
      'X-RapidAPI-Host': host,
    },
    params: {
      namePrefix: city.name,
      countryIds: city.countryCode,
      limit: 5,
      offset: 0,
      sort: '-population',
    },
    timeout: 15000,
  };

  let data;
  try {
    ({ data } = await axios.get(url, config));
  } catch (err) {
    const status = err?.response?.status;
    if (status !== 429) throw err;

    const retryAfterHeader = Number(err?.response?.headers?.['retry-after']);
    const waitMs = Number.isFinite(retryAfterHeader)
      ? Math.max(500, retryAfterHeader * 1000)
      : 1200;
    await sleep(waitMs);
    ({ data } = await axios.get(url, config));
  }
  const rows = data?.data ?? [];
  const match =
    rows.find((r) => r.city?.toLowerCase() === city.name.toLowerCase()) ?? rows[0];
  const pop = match?.population;
  return {
    population: typeof pop === 'number' ? pop : city.populationFallback,
    geoDbUpdated: typeof pop === 'number',
  };
}

/** Exchange rates vs INR — frankfurter.app is free, no key */
export async function fetchInrRates(currencyCodes) {
  const uniq = [...new Set(currencyCodes.filter(Boolean))];
  const needs = uniq.filter((c) => c !== 'INR');
  if (needs.length === 0) return { base: 'INR', rates: { INR: 1 } };

  const url = 'https://api.frankfurter.app/latest';
  const { data } = await axios.get(url, {
    params: { from: 'INR', to: needs.join(',') },
    timeout: 15000,
  });
  const rates = { INR: 1, ...(data.rates ?? {}) };
  return { base: 'INR', rates, fetchedAt: new Date().toISOString() };
}
