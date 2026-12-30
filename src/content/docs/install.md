---
title: Install in your agent
description: 'Choose a connector for Claude, ChatGPT or Meta Muse, or add Lite or Full to a coding agent.'
searchTerms: install setup connect
section: Get started
order: 2
---

## The quick way

For [Claude](#claude) and [ChatGPT](#chatgpt), follow the steps below, not the Claude Code or Codex prompts. For clients in the [home page]({home}) picker, copy the prompt into your agent. It will try the documented setup and report what it could verify.

## Chat apps

Use one connection per app. If {siteName} is already connected, check its tools before adding anything. [Compare the profiles]({docs}/endpoints/).

### Claude

Open the [{siteName} community connector]({claudeListing}) in Claude. Review the tools and choose **Connect** or **Install**. Your team may need to enable it first. No prompt or URL is needed.

If the listing is unavailable and your workspace allows custom connectors, add `{claudeUrl}` manually instead. For the CLI, see [Claude Code](#claude-code).

**Directory check ({directoryCheck}):** the public listing showed {claudeListed} tools. The server at `{claudeUrl}` advertises {claudeTools} read-only tools, but your chat may see fewer.

### ChatGPT

Open [Swiss Open Data in the ChatGPT directory]({chatgptListing}) to connect it to your chat. The published plugin is version {chatgptListedVersion}.

**Manual setup (alternative)**

If your workspace [allows custom MCP servers]({chatgptSetup}), open **Plugins → + → Add custom MCP server** in ChatGPT on the web. Name it **{siteName}** and enter this URL without authentication:

```text
{chatgptUrl}
```

1. Read the warning. If you agree, choose **Create as a plugin** and review the discovered tools. This endpoint advertises {chatgptTools} read-only tools.
2. Select **Install**. Installing this custom plugin does not publish it in the public directory.
3. Start a new chat, type `@`, select **{siteName}** and run the [Bern connection check](#check-it-works).

{chatApps}

## Coding agents

Use `{liteUrl}` over Streamable HTTP without an API key or custom HTTP headers. Choose [Full]({docs}/endpoints/) (`{fullUrl}`) instead only if your client loads tools on demand.

If you already have a JSON or YAML file, merge only the `swiss-open-data` entry.

{agents}

## Check it works

In a new chat, ask:

<!-- agent-prompt -->

> Use {siteName} to find the locality Bern and cite the source. Do not search the web.

<!-- /agent-prompt -->

Check that the app called `{geoSearchTool}`. A provider error is not a reason to install a second connector.
