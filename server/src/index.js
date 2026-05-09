import dotenv from 'dotenv';
import express from 'express';
import cors from 'cors';
import mongoose from 'mongoose';
import cron from 'node-cron';
import apiRouter from './routes/api.js';
import { collectAllCities } from './services/collector.js';

dotenv.config({ override: true });

const PORT = Number(process.env.PORT) || 4000;
const MONGODB_URI = process.env.MONGODB_URI;
const CLIENT_ORIGIN = process.env.CLIENT_ORIGIN || '*';

const trim = (v) => (typeof v === 'string' ? v.trim() : v);

const env = {
  OPENWEATHER_API_KEY: trim(process.env.OPENWEATHER_API_KEY),
  GEODB_RAPIDAPI_KEY: trim(process.env.GEODB_RAPIDAPI_KEY),
  GEODB_HOST: trim(process.env.GEODB_HOST) || 'wft-geo-db.p.rapidapi.com',
  OPENAQ_API_KEY: trim(process.env.OPENAQ_API_KEY),
};

async function main() {
  if (!MONGODB_URI) {
    console.error('Missing MONGODB_URI');
    process.exit(1);
  }

  await mongoose.connect(MONGODB_URI);
  console.log('MongoDB connected');

  if (!env.OPENAQ_API_KEY) {
    console.warn(
      'OPENAQ_API_KEY is not set — air quality will be null. Free key: https://explore.openaq.org/register'
    );
  }

  const app = express();
  app.use(
    cors({
      origin: CLIENT_ORIGIN === '*' ? true : CLIENT_ORIGIN.split(',').map((s) => s.trim()),
    })
  );
  app.use(express.json());
  app.use('/api', apiRouter);

  app.listen(PORT, () => {
    console.log(`API http://localhost:${PORT}`);
  });

  const runCollect = async () => {
    const r = await collectAllCities(env);
    if (!r.ok) console.warn('Collector partial failure:', r.errors);
    else console.log('Collector run OK');
  };

  await runCollect();
  cron.schedule('*/10 * * * *', runCollect);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
