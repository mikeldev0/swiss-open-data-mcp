import { z } from 'zod';

export const transportBase = 'https://transport.opendata.ch/v1';
export const transportLogNotice = 'Opendata.ch keeps full request URLs for 30 days.';
export const transportJourneyNotice = `${transportLogNotice} It lists requested boards and routes without caller identity for 35 days. Use public stops, not private addresses or coordinates.`;
export const transportModes = z
  .array(z.enum(['train', 'tram', 'ship', 'bus', 'cableway']))
  .min(1)
  .max(5)
  .optional();
