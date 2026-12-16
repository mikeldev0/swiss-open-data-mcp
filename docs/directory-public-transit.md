# Public-stop transport for the directories

Only departures and connections. Both accept exact, published seven-digit Swiss passenger-stop
IDs; for example, Zürich HB is `8503000` and Winterthur is `8506000`. Resolve IDs from the
[official public stop list](https://opendata.swiss/en/dataset/haltestellen-des-offentlichen-verkehrs)
and do not guess. There is deliberately no directory name, address, coordinate or waypoint search,
nor a fare or booking. Lite and Full keep their existing transport inputs.

## Sources and freshness

- The [Federal Office of Transport public stop dataset](https://geo.ld.admin.ch/data/publicTransportStops)
  is open with attribution. A single
  [documented geo.admin.ch feature lookup](https://docs.geo.admin.ch/access-data/get-features.html)
  checks all distinct requested IDs against the current published stop layer, without requesting
  geometry. Only passenger classes VP and VPG in the
  [official data model](https://www.bav.admin.ch/de/haltestellen-des-oeffentlichen-verkehrs-geoiv-id-982)
  qualify; operating points and out-of-service stops do not. Unknown IDs, unavailable data or a
  partial match do not reach the timetable provider. This validation is against a published
  snapshot, not a guarantee of current service.
- Timetable and reported real-time data:
  [opentransportdata.swiss](https://opentransportdata.swiss/en/terms-of-use/), via the
  [Opendata.ch Transport API](https://transport.opendata.ch/docs.html#source). Scheduled journeys
  can be shown without a real-time update. Walking transfers may use
  [OpenStreetMap (ODbL)](https://www.openstreetmap.org/copyright).
- This adds one bounded validation request without API keys, a new retry loop, a bundled stock
  list or a refresh job. If the official lookup is down, the directory tools fail closed;
  independently checking both dependencies from Cloudflare is a rollout requirement.

## Privacy

The [Claude](../public/claude-privacy.txt) and [OpenAI](../public/plugin-privacy.txt) notices
cover the two directory tools. Only stop IDs go to geo.admin.ch for verification. Only
verified public stop IDs and timetable parameters go to the Opendata.ch Transport API.

The [provider's privacy notice](https://transport.opendata.ch/privacy.html) distinguishes
two uses of the request:

- Operational logs include the full request URL and parameters and are kept for 30 days.
- Public statistics list station board and connection queries as submitted, without linking
  them to callers. The lists are deleted after 35 days. Stop IDs and times can still reveal
  a planned journey.
