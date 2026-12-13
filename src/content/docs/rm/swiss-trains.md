---
title: Urari dals trens svizzers cun Claude Code u Codex
description: Chatta ils proxims trens da Zürich HB a Winterthur. Dumonda il binari, ils retards annunziads e la funtauna da l’urari.
section: Exempels
order: 7
---

## Colliar Swiss Open Data MCP

Sche ti has gia collià il server, pos ti sursiglir quest pass. Uschiglio exequescha il cumond per tes client en il terminal e cumenza ina nova sessiun. Ti na dovras nagina clav API.

**Claude Code**

{quickStart}

**Codex**

{codexStart}

## Dumandar las proximas trais colliaziuns

> Tschertga cun Swiss Open Data MCP las proximas trais colliaziuns da Zürich HB a Winterthur. Mussa las uras da partenza e d’arrivada en l’ura locala svizra, il binari ed ils retards annunziads. Agiunta in link a la funtauna.

Per in viadi tranter duas staziuns dovra [`swiss_transport_connections`]({docs}/actions/swiss_transport_connections/). Per la tavla da las partenzas d’ina singula staziun dovra [`swiss_departures`]({docs}/actions/swiss_departures/).

{trainRecording}

In tren che arriva curt suenter mesanotg po arrivar il di suandant. Controllescha era la data. Sche l’indicaziun dal retard manca, n’ha il furnitur tramess nagina infurmaziun davart il retard. Quai na vul betg dir ch’il tren saja punctual.
