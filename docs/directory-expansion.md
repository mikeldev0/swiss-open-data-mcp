# Directory expansion to 27 reviewed tools (2026-12-16)

Status: implemented locally on `feat/directory-44-expansion`. Not pushed, not
merged, not deployed, not submitted, not published. Production still serves
Claude 17 and OpenAI 5 until this branch is merged and deployed.

## What changes

Both directory profiles expose the same reviewed set, with one exception:

- **Claude (`/mcp/claude`): 27 tools** — the previous 17 plus
  `swiss_basel_dog_areas`, `swiss_health_financing`,
  `swiss_municipality_lookup`, `swiss_parliament_search`,
  `swiss_food_product`, `swiss_alemannic_wikipedia`,
  `swiss_map_layer_at_point` (solar roof and building zone only; radon is
  rejected before any provider request), `swiss_departures` and
  `swiss_transport_connections` (verified public stop IDs only, no names,
  addresses, coordinates, fares or bookings) and
  `swiss_zurich_waste_calendar` (City of Zürich CC0 calendars only; the
  postcode is filtered locally and never sent to the city).
- **OpenAI (`/mcp/openai`): 26 tools** — the same set minus
  `swiss_zurich_toilets`, which timed out again in production on
  2026-12-16. It stays in the existing Claude scope with its labelled
  stale fallback and enters OpenAI only after representative live calls
  succeed consistently.
- The isolated preview profiles keep excluding `swiss_weather_forecast`
  so a separate preview Worker never runs a second MET Norway request
  budget. In production both profiles share one deployment, cache and
  budget, which is why the forecast can serve both.

Every added tool carries a title, read-only annotations and source
attribution/citation in its result. Privacy notices
(`public/claude-privacy.txt`, `public/plugin-privacy.txt`) and plugin
terms describe the exact new data flows, including the Opendata.ch
Transport API retaining request URLs for 30 days and publishing
anonymised query statistics for 35 days.

## What stays out, and why

17 of the 44 Full tools are not in either directory profile:

| Tools                                                                       | Reason                                                                                                                                                                              | What would unlock it                                                           |
| --------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------ |
| `swiss_station_events`, `swiss_transport_locations`, `swiss_transport_fare` | No reviewed public-stop variant (events), free-text/coordinate search sends private locations to a logging intermediary (locations), fare service terms and quota unverified (fare) | Reviewed ID-only variant; redesign or explicit disclosure; verified fare terms |
| `swiss_river_stations`, `swiss_river_latest`                                | Current Existenz intermediary is noncommercial                                                                                                                                      | Bounded direct FOEN adapter proven in production                               |
| `swiss_species_count`                                                       | GBIF aggregate mixes CC0/CC BY/CC BY-NC datasets; licence/credit per constituent not established                                                                                    | Licence-filtered data or per-dataset credit/DOI                                |
| `swiss_seismic_events`                                                      | No exact SED grant for public proxy of the event catalogue                                                                                                                          | Written SED licence for the catalogue API                                      |
| `swiss_electricity_spot_price`                                              | Per-response licence not propagated; SMARD wholesale prices under legal review; SFOE alternative needs commercial permission                                                        | Propagate `license_info` and confirm CH zone terms, or commercial permission   |
| `swiss_crypto_quote`, `swiss_bitcoin_chf`                                   | CoinPaprika Free plan is personal use; redistribution is Enterprise-only. Claude also generally excludes cryptocurrency software. Live calls returned HTTP 402 on 2026-12-16        | Enterprise redistribution licence; still likely out of Claude                  |
| `swiss_exchange_rates`, `swiss_consumer_prices`, `swiss_policy_rate`        | SNB terms are noncommercial with prior consent for commercial use; SARON fixing has special SIX terms                                                                               | SNB consent or licensed direct sources                                         |
| `swiss_catalog_search`, `swiss_open_dataset_records`                        | Generic proxy of unvetted datasets with heterogeneous licences                                                                                                                      | Dataset allowlist with per-result licence/credit                               |
| `swiss_find_actions`                                                        | Suggests Full tools unavailable in directories; native discovery covers it                                                                                                          | Rewrite to profile-only suggestions                                            |
| `swiss_send_feedback`                                                       | A real write to Braintrust, not a read                                                                                                                                              | Separate explicit-confirmation design with disclosed retention                 |

## Release gates before submission

1. Merge and deploy this branch; re-run the 44-tool production matrix and
   confirm Claude 27 / OpenAI 26 in `tools/list`.
2. Test every exposed tool in MCP Inspector and as a real Claude custom
   connector and ChatGPT plugin; verify visible attribution, including
   Sunrise-Sunset.org, MET Norway CC BY 4.0 and OpenStreetMap credit on
   walking transfers.
3. Re-check `swiss_zurich_toilets` live; only then consider adding it to
   OpenAI.
4. Submit through each portal (see the submission checklist prepared with
   this change); publication is each platform's decision, not implied by
   deployment.
