# Swiss Open Data for Claude

This independent, read-only connector looks up published Swiss places, postcodes and elevation. It also finds nearby MeteoSwiss stations, checks available station observations, fetches MET Norway forecasts for Swiss municipalities, looks up active entities in the Zefix public extract, and finds published toilets in Zürich and Basel-Stadt and reported shared vehicles or stations. It also looks up sunrise and sunset, Fedlex legislative metadata, published ElCom household tariffs, official WSL SLF regional bulletins, reported trail closures, departures and trips between published public stop IDs, City of Zürich waste collections, Basel dog areas, the municipality register, Parliament business, health financing totals, food products, Alemannic Wikipedia and solar-roof or building-zone map layers. No account or API key is required. It is not a Swiss government service.

- **Endpoint:** `https://swissdatamcp.ch/mcp/claude`
- **Privacy:** [Claude connector privacy policy](https://swissdatamcp.ch/claude-privacy.txt)
- **Support:** [GitHub issues](https://github.com/mikeldev0/swiss-open-data-mcp/issues) (public: don't include private details)

## Try it

- Find Bern in the federal geoportal and show its coordinates and source.
- What is the ground elevation at LV95 easting 2600000 and northing 1200000?
- List up to two place names containing Rigi in the federal gazetteer.
- Which two MeteoSwiss stations are closest to Zürich HB (47.3782 N, 8.5402 E)?
- What temperature did MeteoSwiss station SMA last report, and when?
- What's the forecast for Zürich tomorrow at 15:00 local time? Use MET Norway, not station observations.
- Which Swiss localities use postal code 8001?
- Look up the active legal entity CHE-102.753.938 in Zefix.
- Find wheelchair-accessible public toilets near Zürich HB (47.3782 N, 8.5402 E).
- Find up to two reported available shared vehicles within 300 m of Zürich HB (47.3782 N, 8.5402 E).

- Find wheelchair-accessible public toilets near Basel SBB (47.5474 N, 7.5896 E).
- What time is sunset in Bern (46.9480 N, 7.4474 E) on 20 December 2026 in local time?
- Find federal act SR 101 in Fedlex in German, then list up to two dated versions for its exact ELI.
- Look up the published ElCom standard H4 tariff for BFS municipality 261 for 2025.
- Show the current official SLF bulletin for the region around Davos (46.802 N, 9.835 E).
- Find published trail closures or detours within longitude 9.80–9.88 and latitude 46.77–46.84 near Davos.
- Show the next departures from Swiss public stop ID 8503000 (Zürich HB).
- When is household waste collected for Zürich postcode 8004 this month?
- Find Swiss Parliament business 19.050 in German.

Show the linked sources. Nearby results are limited to published facilities or participating data providers. Measurements can be delayed or missing; forecasts are estimates. Zefix results are not official certificates, and no match is not proof of nonexistence. Fedlex links are not legal advice or a determination of current law. An SLF bulletin is regional, not a route recommendation or an all-clear; follow the current official bulletin. Verify times, conditions and authoritative decisions at the original source.

## Source rights and scope

The project owns the MCP adapter, not the datasets. Runtime results include provenance. Use the linked upstream data under each provider's terms; the repository's MIT license covers the software only.

- **Federal geography:** [swisstopo free geodata and geoservices](https://www.swisstopo.admin.ch/en/terms-of-use-free-geodata-and-geoservices); the [federal gazetteer](https://docs.geo.admin.ch/access-data/search.html) can include [Federal Office of Transport stops](https://opendata.swiss/en/dataset/haltestellen-des-offentlichen-verkehrs).
- **MeteoSwiss observations and stations:** [Terms for open data](https://opendatadocs.meteoswiss.ch/general/terms-of-use), including Source: MeteoSwiss.
- **MET Norway forecasts:** [API terms](https://api.met.no/doc/TermsOfService) and [Locationforecast](https://api.met.no/weatherapi/locationforecast/2.0/documentation); requests use the shared cache and provider limits.
- **Postal codes:** [OpenPLZ API and ODbL](https://www.openplzapi.org/en/faq/) and [Swiss input sources](https://www.openplzapi.org/en/sources/).
- **Active legal entities:** [Zefix catalogue](https://opendata.swiss/en/dataset/zefix-zentraler-firmenindex), public Zefix Linked Data Query resource only, not the credentialed API.
- **Local toilets:** [ZüriWC](https://data.stadt-zuerich.ch/dataset/geo_zueri_wc), City of Zürich CC0 (validated layers reused for five minutes, coordinates filtered locally; on a refresh timeout only, preserve the `stale_reason` warning and age of any fallback under one hour old. Never infer live opening status); [Sanitäre Anlagen](https://data.bs.ch/explore/dataset/100031/), Geodaten Kanton Basel-Stadt, Tiefbauamt, CC BY 4.0.
- **Vehicle availability:** [SFOE shared mobility dataset](https://opendata.swiss/en/dataset/standorte-und-verfugbarkeit-von-shared-mobility-angeboten).
- **Sun times:** Sun data by [Sunrise-Sunset.org](https://sunrise-sunset.org/); [v1 terms](https://sunrise-sunset.org/api/v1).
- **Federal acts and dated versions:** [Swiss Federal Chancellery, Fedlex open linked data](https://fedlex.data.admin.ch/assets/home/en-CH/01.html) and its third-party reuse terms.
- **Household electricity tariffs:** [Federal Electricity Commission ElCom, Electricity tariff per provider](https://energy.ld.admin.ch/elcom/electricityprice), provide-the-source terms.
- **Regional bulletins:** [WSL Institute for Snow and Avalanche Research SLF, Data Service](https://www.slf.ch/en/services-and-products/slf-data-service/), CC BY 4.0. Reports a regional extract, not route safety.
- **Transport by stop ID:** [opentransportdata.swiss](https://opentransportdata.swiss/en/terms-of-use/) via the [Opendata.ch Transport API](https://transport.opendata.ch/docs.html#source); stop identification from the Federal Office of Transport public stop dataset; walking transfers may use OpenStreetMap (ODbL).
- **Zürich waste:** City of Zürich, Entsorgung + Recycling Zürich (ERZ) collection calendars, CC0; postcode filtered locally.
- **Dog areas:** Kanton Basel-Stadt, Kantonales Veterinäramt (CC BY 4.0). **Municipality register and health financing:** Swiss Federal Statistical Office. **Parliament business:** Swiss Parliament open data web service, independent extract. **Food products:** Open Food Facts and contributors (ODbL/DbCL); check packaging for allergens. **Alemannic Wikipedia:** contributors, titles and links only. **Map layers:** SFOE solar-roof suitability and ARE harmonised building zones; modelled/published data, not parcel-law advice.
- **Trail notices:** [Federal Roads Office and cantons, Hiking trail closures and diversions](https://opendata.swiss/de/dataset/sperrungen-umleitungen-wanderwege-und-wanderland), provide-the-source terms. No notice does not prove a trail is open or safe.

## What this connector does not do

- Feedback, telemetry, catalogue browsing and generic gateway calls are not part of this profile. It only runs reviewed, bounded data lookups.
- Departures and connections accept verified public stop IDs only. Location search, station events and fares remain on the main MCP while their privacy and fare service terms are verified.
- Financial series and cryptocurrency quotes are not included without confirmed rights to proxy the specific data. Electricity spot prices are separate from the included ElCom household tariffs and need per-response provider credit.
- River observations currently use a noncommercial intermediary. Earthquakes and species counts still need source-specific rights checks.
- The Zürich waste calendar uses only the City of Zürich CC0 calendars; the wider OpenERZ operation stays on the main MCP. Map layers are limited to solar roofs and building zones; radon is excluded.

The [Anthropic checklist](https://claude.com/docs/connectors/building/review-criteria) requires testing every exposed tool in MCP Inspector and as a Claude custom connector before submission. Check that visible attribution is preserved, including the sunrise provider link. New Full tools do not enter this profile automatically.
