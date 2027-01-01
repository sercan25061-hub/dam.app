import type { FuelPrice, WeatherDay } from '../types';

export const FALLBACK_FUEL: FuelPrice = {
  city: 'Sakarya / Karasu',
  brand: 'Shell',
  diesel: 84.9,
  date: '01.01.2027',
};

export async function fetchFuelPrice(): Promise<FuelPrice> {
  try {
    const res = await fetch('./fuel-price.json', { cache: 'no-store' });
    if (!res.ok) return FALLBACK_FUEL;
    const json = (await res.json()) as Partial<FuelPrice>;
    if (!json.diesel) return FALLBACK_FUEL;
    return {
      city: json.city || FALLBACK_FUEL.city,
      brand: json.brand || FALLBACK_FUEL.brand,
      diesel: Number(json.diesel) || FALLBACK_FUEL.diesel,
      gasoline: json.gasoline,
      lpg: json.lpg,
      date: json.date || FALLBACK_FUEL.date,
      source: json.source,
    };
  } catch {
    return FALLBACK_FUEL;
  }
}

export async function fetchWeather(placeName: string): Promise<WeatherDay[] | null> {
  const q = (placeName || 'Karasu').trim();
  const cacheKey = `dsm_wx_v2_${q.toLowerCase()}`;
  try {
    const cached = JSON.parse(localStorage.getItem(cacheKey) || 'null');
    if (cached && Date.now() - cached.ts < 1800000 && Array.isArray(cached.days)) {
      return cached.days as WeatherDay[];
    }
  } catch {
    // ignore
  }

  try {
    const geoRes = await fetch(
      `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(q)}&count=3&language=tr&format=json`
    );
    if (!geoRes.ok) return null;
    const geo = await geoRes.json();
    const hit = geo?.results?.find((x: { country_code?: string }) => (x.country_code || '').toUpperCase() === 'TR') || geo?.results?.[0];
    if (!hit) return null;

    const fcRes = await fetch(
      `https://api.open-meteo.com/v1/forecast?latitude=${hit.latitude}&longitude=${hit.longitude}&daily=weathercode,temperature_2m_max,temperature_2m_min,precipitation_probability_max,windspeed_10m_max&timezone=auto&forecast_days=3`
    );
    if (!fcRes.ok) return null;
    const fc = await fcRes.json();
    if (!fc?.daily?.time) return null;

    const days: WeatherDay[] = fc.daily.time.map((dt: string, i: number) => ({
      date: dt,
      code: fc.daily.weathercode?.[i] ?? 0,
      max: Math.round(fc.daily.temperature_2m_max?.[i] ?? 0),
      min: Math.round(fc.daily.temperature_2m_min?.[i] ?? 0),
      rainPct: Math.round(fc.daily.precipitation_probability_max?.[i] ?? 0),
      wind: Math.round(fc.daily.windspeed_10m_max?.[i] ?? 0),
    }));
    try {
      localStorage.setItem(cacheKey, JSON.stringify({ ts: Date.now(), days }));
    } catch {
      // ignore
    }
    return days;
  } catch {
    return null;
  }
}

export function weatherIcon(code: number): string {
  if (code === 0) return '☀️';
  if (code <= 3) return '⛅';
  if (code <= 48) return '🌫️';
  if (code <= 67) return '🌧️';
  if (code <= 77) return '❄️';
  if (code <= 82) return '🌦️';
  return '⛈️';
}
