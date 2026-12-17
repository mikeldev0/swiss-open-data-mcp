# EMSC seismic events (directory preview only)

Use `swiss_emsc_seismic_events` for questions about the EMSC catalogue, not the
Swiss Seismological Service (SED) catalogue or emergency alerts. It is an
independent preview candidate: no change to Lite, Full, the public directories
or their manifests. It does not claim that EMSC lists every SED event.
The [SED catalogue](https://www.seismo.ethz.ch/en/knowledge/earthquake-data-and-analysis-tools/earthquake-catalogues/)
permits scripted queries, but a redistribution grant specific to its
event records was not established. Do not infer this from EMSC's licence.

Example: “Which two events of magnitude 1.5 or greater did EMSC report last
in or near Switzerland in November 2026?”

```json
{ "from_date": "2026-11-01", "to_date": "2026-11-30", "min_magnitude": 1.5, "limit": 2 }
```

[EMSC-CSEM SeismicPortal, FDSN Earthquake Parameters](https://www.seismicportal.eu/fdsn-wsevent.html)
licenses the event data under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/).
Preserve this credit and source, including for the reduced fixture in
`test/mcp/directory-emsc.test.ts`. The data are filtered and reformatted,
not a copy of the portal. See [terms of use](https://www.seismicportal.eu/terms.html).

Only inclusive UTC dates (at most 31 days), a minimum magnitude and a result
limit (1–10) vary in the upstream query. The fixed WGS84 box (45.8–47.9°N,
5.9–10.6°E) includes neighbouring areas. No address, user location or free
text is sent. Magnitude scales and event types use the provider's codes;
depth in km is signed. A no-data HTTP 204 is not an upstream failure.

The candidate requires the existing isolated preview hostname and per-platform
opt-in. There is no bulk export, pagination or retry. Keep the Worker rate
limiter bound in preview. The licence does not cover mirroring the website,
the API itself or substantial parts of the underlying database.

Before any public promotion, check the deployed preview from each client,
the privacy notice, attribution in outputs and the matching manifests.
