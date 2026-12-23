import { defineCollection } from 'astro:content';
import { z } from 'astro/zod';
import { glob } from 'astro/loaders';

export const categories = ['Accounting basics', 'Business finance', 'Tax awareness', 'Financial planning', 'Compliance', 'Small business guidance'] as const;

export const collections = {
  insights: defineCollection({
    loader: glob({ pattern: '*.md', base: './src/content/insights' }),
    schema: z.object({
      title: z.string(), summary: z.string(), category: z.enum(categories),
      date: z.coerce.date(), updated: z.coerce.date(), author: z.string(),
      figure: z.string(), figureAlt: z.string(), caption: z.string(),
      service: z.string(), related: z.array(z.string()).default([]),
      checked: z.coerce.date().optional(),   // set when the facts were compared with the sources below
      sources: z.array(z.object({ label: z.string(), url: z.url() })).default([]),
      lead: z.boolean().default(false),
    }),
  }),
};
