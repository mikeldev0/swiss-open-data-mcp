---
name: Swiss Open Data MCP
description: Swiss public data for your agent. Paste one prompt. No API key.
colors:
  ground-light: '#ffffff'
  ground-dark: '#08090a'
  panel-dark: '#0f1011'
  raised-light: '#f3f4f6'
  raised-dark: '#16171a'
  ink-light: '#111827'
  ink-dark: '#f7f8f8'
  muted-light: '#4b5563'
  muted-dark: '#a1a6ae'
  faint-light: '#6b7280'
  faint-dark: '#8a8f98'
  signal-red-light: '#c8281c'
  signal-red-dark: '#e5484d'
  live-light: '#15803d'
  live-dark: '#4cc38a'
  published-light: '#3346c7'
  published-dark: '#8b97f7'
  estimated-light: '#9a5300'
  estimated-dark: '#f5a524'
typography:
  display:
    fontFamily: 'Hanken Grotesk, system-ui, sans-serif'
    fontSize: 'clamp(2.4rem, 4.6vw, 3.6rem)'
    fontWeight: 600
    lineHeight: 1.05
    letterSpacing: '-0.035em'
  section:
    fontFamily: 'Hanken Grotesk, system-ui, sans-serif'
    fontSize: 'clamp(1.6rem, 2.6vw, 2.1rem)'
    fontWeight: 600
    letterSpacing: '-0.02em'
  lead:
    fontFamily: 'Hanken Grotesk, system-ui, sans-serif'
    fontSize: '1.125rem'
  body:
    fontFamily: 'Hanken Grotesk, system-ui, sans-serif'
    fontSize: '16px'
    lineHeight: 1.6
  ui:
    fontFamily: 'Hanken Grotesk, system-ui, sans-serif'
    fontSize: '15px'
  control:
    fontFamily: 'Hanken Grotesk, system-ui, sans-serif'
    fontSize: '14px'
  meta:
    fontFamily: 'Hanken Grotesk, system-ui, sans-serif'
    fontSize: '13px'
  caption:
    fontFamily: 'Hanken Grotesk, system-ui, sans-serif'
    fontSize: '12px'
  compact:
    fontFamily: 'JetBrains Mono, ui-monospace, monospace'
    fontSize: '12.5px'
  data:
    fontFamily: 'JetBrains Mono, ui-monospace, monospace'
    fontSize: '13px'
  tag:
    fontFamily: 'JetBrains Mono, ui-monospace, monospace'
    fontSize: '11px'
    fontWeight: 500
rounded:
  tail: '4px'
  tag: '6px'
  control: '8px'
  bubble: '12px'
  card: '14px'
  pill: '999px'
spacing:
  xs: '4px'
  sm: '8px'
  md: '16px'
  lg: '22px'
  section: '120px'
components:
  button-primary:
    backgroundColor: '{colors.ink-dark}'
    textColor: '{colors.ground-dark}'
    rounded: '{rounded.control}'
    padding: '10px 14px'
  agent-chip:
    textColor: '{colors.muted-dark}'
    rounded: '{rounded.pill}'
  agent-chip-selected:
    backgroundColor: '{colors.ink-dark}'
    textColor: '{colors.ground-dark}'
  card:
    backgroundColor: '{colors.panel-dark}'
    rounded: '{rounded.card}'
    padding: '{spacing.lg}'
  tag-live:
    textColor: '{colors.live-dark}'
    typography: '{typography.tag}'
    rounded: '{rounded.tag}'
---

# Design System: Swiss Open Data MCP

## Overview

The category standard for developer tools, executed at the craft level of Linear and Raycast. The page sells one action, copying an install prompt, and proves the product with real recorded calls. Hierarchy comes from luminance and weight, not from colour or decoration. The page follows the device's light or dark scheme; the header toggle pins one.

Key characteristics:

- One near-black and one white ground; every surface steps by luminance.
- Hairline borders, translucent in dark mode.
- One red signal accent, reserved for the brand mark and delays.
- Mono for anything an agent reads: tool names, prompts, table data, freshness tags.

## Colors

Every token has a light and a dark value, served through CSS `light-dark()`.

### Primary

- **Signal red** (`#c8281c` / `#e5484d`): the brand mark, the departure delay, selection. Never a button fill.

### Neutral

- **Ground** (`#ffffff` / `#08090a`), **panel** (`#ffffff` / `#0f1011`), **raised** (`#f3f4f6` / `#16171a`).
- **Ink** (`#111827` / `#f7f8f8`), **muted** (`#4b5563` / `#a1a6ae`), **faint** (`#6b7280` / `#8a8f98`).

### Named Rules

**The Freshness Rule.** Green, indigo and amber mean only `live`, `published` and `estimated`. They appear only as tinted mono tags, never as decoration.

**The Ink Button Rule.** The primary action is an ink-filled button (inverted ground); red is never used for a button.

## Typography

Hanken Grotesk for the voice, JetBrains Mono for the data.

### Hierarchy

- **Display:** 600 weight, tight tracking (-0.035em), two-tone headline (second line in faint ink, weight 500).
- **Section:** 600 weight, -0.02em.
- **Lead and body:** 1.125rem and 16px, 1.6 line height.
- **UI text:** 15px chat and answers, 14px controls, 13px meta, 12px captions.
- **Data and tags:** mono 11–13px.

## Layout

A centred wrap with a two-column hero (pitch beside the installer) that collapses to one column at 900px. On mobile the installer follows the pitch directly and the counters come after it. Sections are separated by generous space, not by rules or bands.

## Elevation & Depth

Flat surfaces. Elevation is declared once, by a hairline border and a step in luminance; nothing carries a shadow.

## Shapes

Radii: 6px tags, 8px controls, 14px cards and panels, full pill for agent chips and freshness tags. Chat bubbles are 12px with one 4px corner.

## Components

- **Installer panel:** agent chips (a radio group), the prompt with an ink copy button, and a collapsed manual block.
- **Recorded chat card:** the question bubble, a "called `tool`" line, a data table, then the freshness tag, source link and coverage.
- **Action row:** mono tool name, a one-sentence purpose, the freshness tag and the coverage; 8 rows, then a disclosure.
- **Footer:** brand and licence, then Project, Use and Resources columns.

## Do's and Don'ts

Do's:

- Do show only data recorded from real calls, with its source and date.
- Do keep motion to entrances and icon micro-motions, and switch it all off under reduced motion.
- Do derive every counter from the tested catalogue.

Don'ts:

- Don't add eyebrow labels, gradient text or a hero metric band; counts read inline in a sentence.
- Don't use red for anything except the mark, delays and selection.
- Don't use brand logos for agents; use their names.
