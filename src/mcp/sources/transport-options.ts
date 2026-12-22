import { z } from 'zod';

export const transportBase = 'https://transport.opendata.ch/v1';
export const transportLogNotice = 'Opendata.ch logs URLs for 30 days';
export const transportBoardNotice = `${transportLogNotice} and lists boards without caller IDs for 35 days`;
export const transportRouteNotice = `${transportLogNotice} and lists routes without caller IDs for 35 days`;
export const transportModes = z
  .array(z.enum(['train', 'tram', 'ship', 'bus', 'cableway']))
  .min(1)
  .max(5)
  .optional();
