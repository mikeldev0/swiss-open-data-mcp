import { env } from 'cloudflare:workers';

export const readForecast = (lat: number, lon: number) =>
  env.WEATHER_FORECAST.getByName('met-norway').read(lat, lon);
