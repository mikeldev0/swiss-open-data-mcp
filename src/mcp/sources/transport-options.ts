import { z } from 'zod';
import { externalRetention } from '@/constants/retention';

export const transportBase = 'https://transport.opendata.ch/v1';
/** Stated once in the Lite and Full instructions; directory tools accept public stop IDs only. */
export const transportRetentionNotice = `Opendata.ch logs request URLs for ${externalRetention.transportRequestDays} days and publishes queried boards and routes for ${externalRetention.transportPublicationDays} days without caller IDs; prefer public stops over private addresses.`;
export const transportModes = z
  .array(z.enum(['train', 'tram', 'ship', 'bus', 'cableway']))
  .min(1)
  .max(5)
  .optional();
