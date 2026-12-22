import { exampleManifest } from '@/lib/docs-examples';

/** Fixed, shared, prerendered registry of vetted read-only docs requests. */
export const GET = () => Response.json(exampleManifest());
