---
title: 'Installaziun en tes agent'
description: 'Tscherna in connector per Claude, ChatGPT u Meta Muse u configurescha Lite u Full en tes agent da programmar.'
searchTerms: installar configurar colliar
section: Emprims pass
order: 2
---

## La via svelta

Per [Claude](#claude) e [ChatGPT](#chatgpt) suonda las instrucziuns qua sut, betg ils prompts per Claude Code u Codex. Sche tes agent è en la tscherna sin la [pagina iniziala]({home}), copiescha il prompt correspundent en tes agent. El emprova la configuraziun ed inditgescha tge ch’el ha pudì verifitgar.

## Apps da chat

Dovra mo ina connexiun per app. Sche {siteName} è gia collià, controllescha ils utensils avant che agiuntar in’autra connexiun. [Cumpareglia ils profils]({docs}/endpoints/).

### Claude

Avra il [connector da la communitad {siteName}]({claudeListing}) en Claude. Controllescha ils utensils e tscherna **Connect** u **Install**. Eventualmain sto tes team l’emprim activar il connector. Ti na stos betg inserir in prompt u ina URL.

Sche l’endata n’è betg disponibla e tes spazi da lavur permetta connectors persunalisads, agiunta empè da quai `{claudeUrl}` a maun. Per il terminal guarda [Claude Code](#claude-code).

**Register ({directoryCheck}):** l’endata publica mussava {claudeListed} utensils. Il server `{claudeUrl}` annunzia {claudeTools} utensils da lectura, ma en tes chat pon cumparair damain.

### ChatGPT

Avra [Swiss Open Data en il register da ChatGPT]({chatgptListing}) per colliar il plugin cun tes chat. La versiun publitgada dal plugin è {chatgptListedVersion}.

**Configuraziun manuala (alternativa)**

Sche tes spazi da lavur [permetta servers MCP persunalisads]({chatgptSetup}), avra **Plugins → + → Add custom MCP server** en ChatGPT sin il web. Dovra il num **{siteName}** ed endatescha questa URL senza autentificaziun:

```text
{chatgptUrl}
```

1. Legia l’avertiment. Sche ti es d’accord, tscherna **Create as a plugin** e controllescha ils utensils chattads. Quest punct d’access annunzia {chatgptTools} utensils da lectura.
2. Tscherna **Install**. L’installaziun da tes plugin persunalisà na publitgescha betg quel en il register public.
3. Avra in nov chat, scriva `@`, tscherna **{siteName}** e [controllescha la connexiun cun tschertgar Berna](#controllar-la-connexiun).

{chatApps}

## Agents da programmar

Dovra `{liteUrl}` via Streamable HTTP senza clav API e senza champs HTTP supplementars en il chau da la dumonda. Tscherna enstagl [Full]({docs}/endpoints/) (`{fullUrl}`) mo sch’il client chargia ils utensils sin dumonda.

Sche ti has gia ina datoteca JSON u YAML, agiunta mo l’endata `swiss-open-data`.

{agents}

## Controllar la connexiun

Dumonda en in nov chat:

<!-- agent-prompt -->

> Tschertga la localitad Bern cun {siteName} ed inditgescha la funtauna. Na tschertga betg sin il web.

<!-- /agent-prompt -->

Controllescha sche l’app ha clamà `{geoSearchTool}`. En cas d’ina errur dal purschider na dovras ti betg in segund connector.
