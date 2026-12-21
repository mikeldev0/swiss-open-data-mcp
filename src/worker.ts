import { DurableObject } from 'cloudflare:workers';
import site from '@astrojs/cloudflare/entrypoints/server';
import { translatedNotFound } from '@/lib/not-found';
import { ForecastCache } from '@/mcp/forecast-cache';

export default {
  async fetch(request, env, ctx) {
    const response = await site.fetch(request, env, ctx);
    return translatedNotFound(request, response, (url) => env.ASSETS.fetch(url));
  },
} satisfies ExportedHandler<Env>;

export class WeatherForecast extends DurableObject {
  private readonly forecasts = new ForecastCache(this.ctx.storage.kv, (url, init) =>
    fetch(url, init),
  );
  async read(lat: number, lon: number) {
    return this.forecasts.read(lat, lon);
  }
}
