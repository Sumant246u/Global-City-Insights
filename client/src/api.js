const BASE = 'import.meta.env.VITE_API_BASE || '/api';

async function parseJson(res) {
  const text = await res.text();
  try {
    return JSON.parse(text);
  } catch {
    throw new Error(text || res.statusText);
  }
}

export async function fetchCities() {
  const res = await fetch(`${BASE}/cities`);
  if (!res.ok) throw new Error((await parseJson(res)).error || res.statusText);
  return parseJson(res);
}

export async function fetchLatest(cityId) {
  const res = await fetch(`${BASE}/cities/${encodeURIComponent(cityId)}/latest`);
  const data = await parseJson(res);
  if (!res.ok) throw new Error(data.error || res.statusText);
  return data;
}

export async function fetchHistory(cityId, days = 7) {
  const res = await fetch(
    `${BASE}/cities/${encodeURIComponent(cityId)}/history?days=${days}`
  );
  const data = await parseJson(res);
  if (!res.ok) throw new Error(data.error || res.statusText);
  return data;
}

export async function fetchFxInr() {
  const res = await fetch(`${BASE}/fx/inr`);
  const data = await parseJson(res);
  if (!res.ok) throw new Error(data.error || res.statusText);
  return data;
}
