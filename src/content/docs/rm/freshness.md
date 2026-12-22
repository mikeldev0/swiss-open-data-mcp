---
title: 'Actualitad e citaziuns'
description: 'Co eruir il mument d’ina observaziun e citar la funtauna che l’ha publitgada.'
section: Noziuns da basa
order: 5
---

Las acziuns che consultan ina funtauna returnan las datas ensemen cun lur derivanza, sco en quest exempel. Ils instruments da tschertga descrivan il catalog e na returnan betg exnum ils medems champs.

{envelope}

## Actualitad

| Indicaziun  | Significaziun                                                                                                                      |
| ----------- | ---------------------------------------------------------------------------------------------------------------------------------- |
| `live`      | Flux da datas per descriver la situaziun actuala; singulas observaziuns pon esser pli veglias.                                     |
| `published` | Valur publitgada u ultima observaziun disponibla, sch’ina funtauna en temp real inditgescha che sias datas n’èn betg pli actualas. |
| `estimated` | Calculaziun u stimaziun, per exempel l’ura da la levada dal sulegl u in pretsch indicativ.                                         |

Guarda cura che l’observaziun è vegnida fatga, betg cura che ti has fatg la dumonda. En il cache inditgescha `fetched_at` cura ch’il server ha retratg las datas. Sche l’ura da l’observaziun manca, na san ins betg quant veglias che las datas èn. Resguarda `stale_reason`, sch’il champ è avant maun; la limita dependa da la funtauna.

{observationGuide}

### Parcadis a Turitg: exempel fictiv, betg datas en temp real

Imagina ina dumonda a las 10:00 UTC. La chasa da parcar A ha annunzià 8 plazzas libras a las 09:55 (`published_utc`, `stale: false`); l’ultima annunzia da B inditgava 2 plazzas a las 05:00 (`stale: true`). Ti pos dir: «A ha annunzià 8 plazzas a las 09:55; per B n’enconuschain nus betg il dumber actual.» Era sch’il resultat inditgescha `live`, po la pagina mussar mo annunzias veglias: l’annunzia recenta po esser en in’autra part dal flux.

## Territori

Las funtaunas localas valan mo per lur territori, per exempel Basilea-Citad u la citad da Turitg. Na preschenta betg questas datas sco datas naziunalas.

Il portal uffizial da datas avertas da Basilea-Citad [preschenta Swiss Open Data MCP](https://data.bs.ch/explore/assets/swiss-open-data-mcp/) sco exempel da reutilisaziun da sias datas davart las tualettas publicas. Il project è independent dal chantun.

Open Data Zürich enumerescha Swiss Open Data MCP sin sia [pagina davart ils servers MCP per il catalog da datas avertas da la citad](https://www.stadt-zuerich.ch/de/politik-und-verwaltung/statistik-und-daten/open-government-data/anwendungen/anwendungen-2026/ckan-mcp-server.html). Il project è independent da la citad.

## Citar las funtaunas

Inditgescha `source` e l’actualitad da las datas en mintga resposta. Las licenzas e las cundiziuns dals purschiders restan valaivlas. Controlla las partenzas directamain a la funtauna avant il viadi.

Sche `attribution` è avant maun, inditgescha la valur senza midar ella.
