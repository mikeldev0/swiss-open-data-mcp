import { z } from 'zod';

export const transportBase = 'https://transport.opendata.ch/v1';
/** Stated once in the Lite and Full instructions; directory tools accept public stop IDs only. */
export const transportRetentionNotice =
  'Opendata.ch logs request URLs for 30 days and publishes queried boards and routes for 35 days without caller IDs; prefer public stops over private addresses.';
export const transportModes = z
  .array(z.enum(['train', 'tram', 'ship', 'bus', 'cableway']))
  .min(1)
  .max(5)
  .optional();
