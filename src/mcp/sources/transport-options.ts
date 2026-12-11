import { z } from 'zod';

export const transportBase = 'https://transport.opendata.ch/v1';
export const transportModes = z
  .array(z.enum(['train', 'tram', 'ship', 'bus', 'cableway']))
  .min(1)
  .max(5)
  .optional();
