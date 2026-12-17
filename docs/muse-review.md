# Muse connector review

**Offline candidate, not an installation URL or a directory submission.** The
[personal Custom Connector](https://www.meta.com/en-gb/help/superintelligence/1687253048996149/)
uses Lite. Its successful setup does not verify this profile. Neither Lite nor
Full is a substitute: they can expose feedback.

## Isolated test route

`/mcp/muse` returns 404 unless all three gates hold: the separate HTTPS
[preview Worker](directory-preview.md), `MCP_DIRECTORY_PREVIEW=muse` and a
rate limiter binding. The production domain stays closed. Unset the flag to
disable the route. Neither the host check nor the flag authenticates anyone.
Do not enable it without access protection on every ingress, separate test
bindings and an approved reviewer path. Do not copy production secrets.

The [allowlist](../src/mcp/directory.ts) selects 25 read operations, not a
passthrough to Full or another client. The SDK supplies native MCP schemas.
Use Streamable HTTP POST, initialize, then inspect `tools/list` for the
actual inputs and titles. Every operation is a Read. There are no account
scopes, sensitive writes, feedback, telemetry, generic gateways or payments.
The [directory exclusions](directory-expansion.md) apply; omit the intermittent
Zürich toilet feed and avoid a second MET forecast budget. No other preview
operation is enabled.

## Data flow to review before use

Use only public examples. Searches, travel times and coordinates may still
identify people. The Worker processes arguments in memory, returns results
to the client and uses the connecting IP for rate limiting (configure 24
requests per minute per IP per location, including handshakes). This is
not a log retention period. No account or query history is stored by this
profile. Host, client and provider processing must be reviewed separately.

| Reads (omit `swiss_`)                        | Recipient and fields                                                                                                                                                                |
| -------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| postal_codes                                 | OpenPLZ: postcode, locality, page and size.                                                                                                                                         |
| geo_search, place_names, elevation           | Federal geoportal: terms, search type, count, optional bounds and language, or exact LV95 coordinates.                                                                              |
| trail_closures, map_layer_at_point           | Federal geoportal: area and limit (language selected locally), or point, derived bounds and layer (solar roof or building zone).                                                    |
| departures, transport_connections            | Geoportal: passenger stop IDs. Opendata.ch: verified IDs, time options and limit, not free text. See retention below.                                                               |
| shared_mobility_nearby                       | Shared Mobility: point, radius, offset, provider and vehicle filters.                                                                                                               |
| basel_toilets, basel_dog_areas               | Basel-Stadt: point, radius, filters and limit.                                                                                                                                      |
| weather_stations_nearby, weather_now         | MeteoSwiss datasets fetched in full; station, variable and location filters stay local.                                                                                             |
| avalanche_bulletin                           | SLF: language only. Public feed can be cached for 60 seconds; location matched locally.                                                                                             |
| sun_times                                    | Sunrise-Sunset.org: point, date and time zone.                                                                                                                                      |
| zurich_waste_calendar                        | City of Zürich via Datopian and Cloudflare R2: year and waste type. Postcode and exact dates filtered locally.                                                                      |
| municipality_lookup, health_financing        | FSO: register snapshot date (local name, code and canton filters); financing series and year for aggregate figures.                                                                 |
| company_lookup, household_electricity_tariff | LINDAS: company name or UID and result limit; municipality ID, tariff year and household category.                                                                                  |
| federal_act_lookup, federal_act_versions     | Fedlex: SR or ELI, language, date or result limit as applicable.                                                                                                                    |
| parliament_search                            | Parliament: search text, identifiers, language, filters and pagination.                                                                                                             |
| food_product, alemannic_wikipedia            | Open Food Facts: barcode and requested fields, including optional allergen and trace tags. Wikimedia: article query and pagination. Both receive the public project contact header. |

[Opendata.ch](https://transport.opendata.ch/privacy.html) retains request
URLs and operational metadata for 30 days. Submitted station board and
connection queries may appear in public statistics without caller identity
for 35 days. Do not use a personal itinerary.

## Before requesting review

- Exercise each schema in a clean, authorised Muse client. For example, use
  `swiss_departures` with `{"station_id":"8503000","limit":3}`, not a station
  name. Compare text JSON with structured data, coverage, freshness, time and
  source attribution. Do not treat a stale measurement as a forecast or an
  upstream error as a valid empty result. Stop on HTTP 429; respect Retry-After.
- Check denial, fresh-chat availability, duplicate prevention, disconnection
  and scope restrictions. Test malformed inputs and failures offline only.
- Follow the [Muse guidelines](https://platform.muse.ai/docs). Verify source
  rights, approved identity and brand, support/security and private deletion
  contacts, retention and deletion, public privacy and service terms. This
  engineering note is not a privacy policy. Confirm how the platform accepts
  ongoing reviewer access for a service without its own user accounts.
- A production endpoint requires a separate release decision. Verify the
  receipt, per-tool approval and actual discoverability independently.
