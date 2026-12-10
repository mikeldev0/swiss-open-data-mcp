import { z } from 'zod';

export const coords = {
  latitude: z.number().min(45.7).max(47.95),
  longitude: z.number().min(5.85).max(10.55),
};
export const term = z.string().trim().min(1).max(100);
export const resultLimit = z.number().int().min(1).max(10).default(5);
export const isoDate = z.iso.date();
export const datasetId = z.string().regex(/^[A-Za-z0-9][A-Za-z0-9_-]{0,89}$/);
