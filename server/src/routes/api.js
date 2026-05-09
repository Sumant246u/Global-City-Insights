import { Router } from 'express';
import { CITIES, cityById } from '../config/cities.js';
import { DataSnapshot } from '../models/DataSnapshot.js';
import { getFxPayload } from '../services/collector.js';
import {
  fetchGeoDbPopulation,
  fetchOpenAq,
  fetchOpenWeather,
} from '../services/externalApis.js';

const router = Router();
const trim = (v) => (typeof v === 'string' ? v.trim() : v);

router.get('/health', (_req, res) => {
  res.json({ ok: true });
});

router.get('/cities', (_req, res) => {
  res.json(
    CITIES.map((c) => ({
      id: c.id,
      name: c.name,
      country: c.country,
      lat: c.lat,
      lon: c.lon,
      currencyCode: c.currencyCode,
    }))
  );
});

router.get('/cities/:cityId/latest', async (req, res) => {
  const city = cityById(req.params.cityId);
  if (!city) return res.status(404).json({ error: 'City not found' });

  const latest = await DataSnapshot.findOne({ cityId: city.id }).sort({ capturedAt: -1 }).lean();
  if (!latest) {
    return res.status(503).json({
      error: 'No data yet. Ensure OPENWEATHER_API_KEY is set and the collector has run.',
      cityId: city.id,
    });
  }

  res.json({
    city: {
      id: city.id,
      name: city.name,
      country: city.country,
      lat: city.lat,
      lon: city.lon,
      currencyCode: city.currencyCode,
    },
    snapshot: latest,
  });
});

router.get('/cities/:cityId/history', async (req, res) => {
  const city = cityById(req.params.cityId);
  if (!city) return res.status(404).json({ error: 'City not found' });

  const days = Math.min(Math.max(parseInt(req.query.days ?? '7', 10) || 7, 1), 15);
  const since = new Date(Date.now() - days * 24 * 60 * 60 * 1000);

  const rows = await DataSnapshot.find({
    cityId: city.id,
    capturedAt: { $gte: since },
  })
    .sort({ capturedAt: 1 })
    .select('capturedAt temperatureC aqi pm25 population humidity')
    .lean();

  res.json({ cityId: city.id, days, points: rows });
});

router.get('/fx/inr', async (_req, res) => {
  try {
    const fx = await getFxPayload();
    res.json(fx);
  } catch (e) {
    res.status(502).json({ error: e.message });
  }
});

router.get('/providers/status', async (_req, res) => {
  const probeCity = CITIES[0];
  const openWeatherKey = trim(process.env.OPENWEATHER_API_KEY);
  const openAqKey = trim(process.env.OPENAQ_API_KEY);
  const geoDbKey = trim(process.env.GEODB_RAPIDAPI_KEY);
  const geoDbHost = trim(process.env.GEODB_HOST) || 'wft-geo-db.p.rapidapi.com';

  const result = {
    probeCityId: probeCity.id,
    openweather: { configured: Boolean(openWeatherKey), ok: false },
    openaq: { configured: Boolean(openAqKey), ok: false },
    geodb: { configured: Boolean(geoDbKey), host: geoDbHost, ok: false },
  };

  try {
    if (!openWeatherKey) throw new Error('OPENWEATHER_API_KEY is not set');
    const w = await fetchOpenWeather(probeCity.lat, probeCity.lon, openWeatherKey);
    result.openweather.ok = Boolean(w && w.temperatureC != null);
  } catch (e) {
    result.openweather.error = e.message;
  }

  try {
    if (!openAqKey) throw new Error('OPENAQ_API_KEY is not set');
    const aq = await fetchOpenAq(probeCity.lat, probeCity.lon, openAqKey);
    result.openaq.ok = aq.aqi != null || aq.pm25 != null || aq.pm10 != null;
    if (!result.openaq.ok) result.openaq.note = 'No nearby PM sensor data right now';
  } catch (e) {
    result.openaq.error = e.message;
  }

  try {
    if (!geoDbKey) throw new Error('GEODB_RAPIDAPI_KEY is not set');
    const g = await fetchGeoDbPopulation(probeCity.id, geoDbKey, geoDbHost);
    result.geodb.ok = Boolean(g.geoDbUpdated);
    if (!result.geodb.ok) result.geodb.note = 'Using fallback population';
  } catch (e) {
    result.geodb.error = e.message;
  }

  const allConfigured =
    result.openweather.configured && result.openaq.configured && result.geodb.configured;
  const allOk = result.openweather.ok && result.openaq.ok && result.geodb.ok;
  res.json({ ok: allOk, allConfigured, providers: result });
});

export default router;
