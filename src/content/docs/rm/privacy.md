---
title: Protecziun da datas e cundiziuns d’utilisaziun
description: 'Tge datas che il servetsch elavura, tge che las metricas privatas cuntegnan e co utilisar las datas publicas.'
searchTerms: cookies telemetria statisticas fastizs
section: Noziuns da basa
order: 6.5
---

Swiss Open Data MCP è in servetsch independent per consultar datas publicas svizras, administrà da Mikel Echeverria. I n’è betg in servetsch uffizial e na basegna nagin conto. Tschertga lieus ed organisaziuns publicas, betg adressas privatas, datas persunalas u secrets.

## Dumondas e purschiders

Las consultaziuns servan mo a leger datas. Per exempel survegn il purschider da datas dal traffic il num da la fermada dumandada per tschertgar in urari; l’urari na vegn betg midà.

Il servetsch na conserva nagina cronologia da dumondas e na registrescha betg lur cuntegn. Cloudflare elavura metadatas da la connexiun, inclusiv l’adressa IP da la connexiun per evitar abus. Mintga purschider survegn mo las datas necessarias per sia acziun. Tes client MCP, Cloudflare ed ils purschiders pon elavurar u conservar infurmaziuns separadamain tenor lur atgnas reglas; las restricziuns da nossas metricas tecnicas na midan betg quai.

Per exempel conserva [Opendata.ch](https://transport.opendata.ch/privacy.html) 30 dis ils URLs cumplets da las dumondas cun ils parameters e publitgescha durant 35 dis las tavlas d’urari e colliaziuns dumandadas, senza las colliar cun las persunas che han fatg la dumonda. Dovra fermadas publicas ed evitescha viadis sensitivs.

## Metricas tecnicas privatas

Ils quatter puncts d’access MCP publics Lite, Full, Claude ed OpenAI registreschan mo ils eveniments tecnics necessaris per diagnostitgar disturbis, mesirar la latenza e calcular las ratas d’errur. Els na registreschan betg las visitas da la pagina web ni las dumondas al Worker isolà per la revisiun da Muse. In exempel live sin la pagina web u ina connexiun persunala da Muse quinta tuttina sco dumonda sch’i vegn utilisà in punct d’access MCP public.

Ina metrica po cuntegnair sulettamain:

- Il num da l’utensil registrà e, sch’ina acziun registrada vegn identifitgada, l’identificatur da la funtauna en il catalog definì dal server.
- Il profil MCP, il tip d’eveniment (utensil u refusa HTTP), il resultat ed ina categoria d’errur predefinida.
- La durada en millisecundas, il status HTTP dal punct d’access e, sche pertinent, il status HTTP dal purschider.

Cloudflare agiunta ina marca temporala. Questas metricas na cuntegnan **betg** arguments da dumondas, texts da tschertga, coordinatas, URLs, cuntegn dals resultats, adressas IP, headers, identificaturs da persunas u dumondas, indicaziuns d’intenziun, texts d’errur ni stack traces.

Mo persunas cun access autorisà a l’analitica dal conto Cloudflare pon vesair questa collecziun da datas betg publica. [Cloudflare Workers Analytics Engine](https://developers.cloudflare.com/analytics/analytics-engine/) conserva ils eveniments trais mais e po duvrar provas da sondagi. Las datas servan a diagnostitgar disturbis ed a meglierar la fidaivladad dal servetsch, betg a reconstruir las activitads individualas dals utilisaders.

## Feedback facultativ

Sch’el è disponibel sin Lite u Full, creescha `swiss_send_feedback` in rapport en Braintrust. Tes client sto dumandar tes consentiment explicit avant da trametter il rapport e na dastga betg empruvar anc ina giada automaticamain: in segund appel po crear in segund rapport. Claude ed OpenAI na porschan betg quest utensil. Las consultaziuns ordinarias dal servetsch na tramettan naginas traces a Braintrust.

Il rapport inditgescha l’utensil e la categoria dal problem. El po cuntegnair in sintom u ina finamira d’utilisaziun or d’ina glista predefinida, ma nagin text liber, naginas conversaziuns e betg tia adressa dad e-mail. Il server generescha in identificatur dal rapport. Sche las notificaziuns èn activadas, po l’administratur survegnir las categorias, l’ura e l’identificatur per e-mail.

## Preferenzas da la pagina web

Tes navigatur memorisescha sin quest apparat il tema, la lingua ed ils utensils novs che ti has gia vis. Questas preferenzas na servan betg ad identifitgar las persunas che visitan la pagina.

Las statisticas da rait e da zona da Cloudflare èn separadas da questas metricas da l’applicaziun. La pagina web n’installescha nagin script d’analitica e na dovra nagins cookies per dumbrar visitas. Tut tenor l’abunament po Cloudflare mussar a l’administratur statisticas aggregadas dal traffic; quai n’è betg in dumber da persunas unicas.

## Cundiziuns d’utilisaziun

Resguarda las reglas d’attribuziun e reutilisaziun da las funtaunas originalas. La [licenza da software MIT](https://github.com/mikeldev0/swiss-open-data-mcp/blob/main/LICENSE) na dat nagina licenza per datas da terzs. Il dumber da dumondas è limità; resultats pon esser retardads, incumplets u betg disponibels. Controllescha las marcas temporalas e consulta ils purschiders originals per infurmaziuns autoritativas ed avertiments uffizials. Vesair [actualitad e citaziuns](/rm/docs/freshness/) e [limits ed errurs](/rm/docs/limits/).

Ils documents existents dals connecturs descrivan lur champ d’applicaziun:

- [Decleraziun da protecziun da datas per Claude](/claude-privacy.txt)
- [Decleraziun da protecziun da datas per OpenAI](/plugin-privacy.txt) e [cundiziuns d’utilisaziun](/plugin-terms.txt)
- [Decleraziun da protecziun da datas per la revisiun isolada da Muse](/muse-privacy.txt) e [cundiziuns d’utilisaziun](/muse-terms.txt)

Per dumondas generalas dovra il [register public da problems](https://github.com/mikeldev0/swiss-open-data-mcp/issues) senza publitgar datas privatas. Per annunziar in problem da segirezza en privat, tscherna **Report a vulnerability** sut [Security → Advisories](https://github.com/mikeldev0/swiss-open-data-mcp/security/advisories).
