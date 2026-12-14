---
title: Install in your agent
description: Paste the install prompt from the home page, or add the endpoint yourself with your agent's own MCP command.
section: Get started
order: 2
---

## The quick way

Open the [home page](/), pick your agent and copy the prompt. Your agent checks its version, adds the server with its own command and tells you how to reload it. You never edit JSON yourself.

## By hand

Use `{liteUrl}` over Streamable HTTP without custom headers or credentials. Choose [Full](/docs/endpoints/) (`{fullUrl}`) instead only if your client loads tools on demand.

If you already have a JSON or YAML file, merge only the `swiss-open-data` entry.

{agents}

## Check it works

Try [Zürich HB to Winterthur]({docs}/swiss-trains/) and check that your agent cites the timetable source.
