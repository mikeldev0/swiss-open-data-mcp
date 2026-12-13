import { defineCollection } from 'astro:content';
import { z } from 'astro/zod';
import { docsLoader } from '@/lib/docs-loader';

const docs = defineCollection({
  loader: docsLoader(),
  schema: z.object({
    title: z.string(),
    description: z.string(),
    section: z.string(),
    order: z.number(),
  }),
});

export const collections = { docs };
