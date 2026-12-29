import { parseJson, type JsonObject } from '@/lib/json';
import { onTestFinished } from 'vitest';
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { InMemoryTransport } from '@modelcontextprotocol/sdk/inMemory.js';
import { z } from 'zod';
import type { Profile } from '@/mcp/names';
import { makeServer } from '@/mcp/server';

/** Open an in-memory client against the real server; discovery makes no upstream calls. */
export async function connect(profile: Profile = 'lite'): Promise<Client> {
  const [clientSide, serverSide] = InMemoryTransport.createLinkedPair();
  const client = new Client({ name: 'test', version: '1' });
  await makeServer(fetch, profile).connect(serverSide);
  onTestFinished(() => client.close());
  await client.connect(clientSide);
  return client;
}

/** The shape every tool of this server returns: text plus { source, data }. */
const toolOutput = z.object({
  isError: z.boolean().optional(),
  content: z.array(z.object({ type: z.literal('text'), text: z.string() })),
  structuredContent: z
    .object({
      source: z.string(),
      data: z.json(),
      attribution: z.string().optional(),
      coverage: z.string().optional(),
      freshness: z.enum(['live', 'published', 'estimated']).optional(),
    })
    .optional(),
});

export async function call(client: Client, name: string, args: JsonObject) {
  const response = await client.callTool({ name, arguments: args });
  // In-memory transport retains undefined optional fields; test the same JSON as HTTP clients.
  return toolOutput.parse(parseJson(JSON.stringify(response)));
}
