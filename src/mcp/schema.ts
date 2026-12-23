import { swissCoordinates } from '@/constants/swiss';
import { z } from 'zod';

export const coords = {
  latitude: z.number().min(swissCoordinates.latitude.min).max(swissCoordinates.latitude.max),
  longitude: z.number().min(swissCoordinates.longitude.min).max(swissCoordinates.longitude.max),
};
export const term = z.string().trim().min(1).max(100);
export const resultLimit = z.number().int().min(1).max(10).default(5);
export const isoDate = z.iso.date();
export const datasetId = z.string().regex(/^[A-Za-z0-9][A-Za-z0-9_-]{0,89}$/);
