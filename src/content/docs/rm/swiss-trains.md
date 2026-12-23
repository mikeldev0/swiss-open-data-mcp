---
title: Urari dals trens svizzers cun Claude Code u Codex
description: Chatta ils proxims trens da {trainOrigin} a {trainDestination}. Dumonda il binari, ils retards annunziads e la funtauna da l’urari.
section: Exempels
order: 7
---

## Colliar {siteName}

Sche ti has gia collià il server, pos ti sursiglir quest pass. Uschiglio exequescha il cumond per tes client en il terminal e cumenza ina nova sessiun. Ti na dovras nagina clav API.

**Claude Code**

{quickStart}

**Codex**

{codexStart}

## Dumandar las proximas {trainLimit} colliaziuns

<!-- agent-prompt -->

> Tschertga cun {siteName} las proximas {trainLimit} colliaziuns da {trainOrigin} a {trainDestination}. Mussa las uras da partenza e d’arrivada en l’ura locala svizra, il binari ed ils retards annunziads. Agiunta in link a la funtauna.

<!-- /agent-prompt -->

Per in viadi tranter duas staziuns dovra [`{commuteTool}`]({docs}/actions/{commuteTool}/). Per la tavla da las partenzas d’ina singula staziun dovra [`{departuresTool}`]({docs}/actions/{departuresTool}/).

Dovra nums u IDs da fermadas publicas enstagl d’adressas privatas u coordinatas. [Opendata.ch]({transportPrivacyUrl}) conserva {transportRequestDays} dis ils URLs cumplets da las dumondas, inclus ils parameters. Il servetsch publitgescha durant {transportPublicationDays} dis las glistas da las tavlas d’urari e da las colliaziuns dumandadas, senza las colliar cun las persunas che han fatg la dumonda. La demo dals trens dovra adina las medemas fermadas publicas: {trainOrigin} e {trainDestination}.

{trainRecording}

In tren che arriva curt suenter mesanotg po arrivar il di suandant. Controllescha era la data. Sche l’indicaziun dal retard manca, n’ha il furnitur tramess nagina infurmaziun davart il retard. Quai na vul betg dir ch’il tren saja punctual.
