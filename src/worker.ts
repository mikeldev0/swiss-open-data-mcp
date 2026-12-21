import { DurableObject } from 'cloudflare:workers';
import { ForecastCache } from '@/mcp/forecast-cache';

export { default } from '@astrojs/cloudflare/entrypoints/server';

export class WeatherForecast extends DurableObject {
  private readonly forecasts = new ForecastCache(this.ctx.storage.kv, (url, init) =>
    fetch(url, init),
  );
  async read(lat: number, lon: number) {
    return this.forecasts.read(lat, lon);
  }
}
