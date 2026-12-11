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

<!-- impeccable:design-map -->

Name: Swiss Open Data MCP
Colors: primary: signal-red-dark #e5484d; neutral: ground-dark #08090a; neutral: ground-light #ffffff
Fonts: Hanken Grotesk (display, section, lead, body, ui, control, meta, caption); JetBrains Mono (compact, data, tag)
Type sizes: display clamp(2.4rem, 4.6vw, 3.6rem), section clamp(1.6rem, 2.6vw, 2.1rem), lead 1.125rem, body 16px, ui 15px, control 14px, meta 13px, caption 12px, compact 12.5px, data 13px, tag 11px
Spacing: xs 4px, sm 8px, md 16px, lg 22px, section 120px
Radius: tail 4px, tag 6px, control 8px, bubble 12px, card 14px, pill 999px
Rules:

- The Freshness Rule. Green, indigo and amber mean only `live`, `published` and `estimated`.
- The Ink Button Rule. The primary action is an ink-filled button (inverted ground); red is never used for a button.
  Don't:
- Don't add eyebrow labels, gradient text or a hero metric band; counts read inline in a sentence.
- Don't use red for anything except the mark, delays and selection.
- Don't use brand logos for agents; use their names.
  Do:
- Do show only data recorded from real calls, with its source and date.
- Do keep motion to entrances and icon micro-motions, and switch it all off under reduced motion.
- Do derive every counter from the tested catalogue.
  Components (8): Installer panel, Recorded chat card, Action row, Footer, Copy Install Prompt, Agent Chip, Freshness Tag, Recorded Chat Card
  Full: .impeccable/design-full.md (read a section when you need its detail)
