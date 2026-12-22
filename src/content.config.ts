import { defineCollection } from 'astro:content';
import { z } from 'astro/zod';
import { locales } from '@/i18n/locales';
import { docsLoader } from '@/lib/docs-loader';

const docs = defineCollection({
  loader: docsLoader(),
  schema: z.object({
    locale: z.enum(locales),
    slug: z.string(),
    title: z.string(),
    description: z.string(),
    section: z.string(),
    searchTerms: z.string().optional(),
    order: z.number(),
  }),
});

export const collections = { docs };
