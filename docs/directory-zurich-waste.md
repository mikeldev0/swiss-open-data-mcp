# Zürich waste collections for the directories (candidate)

The candidate preserves the tool name `swiss_zurich_waste_calendar` and the date/type rows.
It is not registered. Lite and Full keep the wider OpenERZ operation unchanged.

This candidate uses only the City of Zürich's published household collection calendars
from Entsorgung + Recycling Zürich (ERZ), each marked CC0 at its source:

| Tool type   | City dataset                                                                            |
| ----------- | --------------------------------------------------------------------------------------- |
| `waste`     | [Household rubbish](https://data.stadt-zuerich.ch/dataset/entsorgungskalender_kehricht) |
| `paper`     | [Paper](https://data.stadt-zuerich.ch/dataset/entsorgungskalender_papier)               |
| `cardboard` | [Cardboard](https://data.stadt-zuerich.ch/dataset/entsorgungskalender_karton)           |
| `organic`   | [Organic waste](https://data.stadt-zuerich.ch/dataset/entsorgungskalender_bioabfall)    |

Choose one type and a Zürich postcode. Select an ordered range in one Swiss calendar year.
Provide `start` for a historical or future lookup; without it the lookup starts on today's
date in Zürich. The result is a published schedule, not a live check for a cancelled or
completed pickup. It does not cover other municipalities, mobile recycling centres, or
special collections.

The worker makes one request for the public annual calendar file by type and year. It does
not send the caller's postcode, address, coordinates, or exact dates to the data provider.
The postcode and date range are applied locally. A missing edition, unexpected CSV, or a
postcode absent from the file is reported, not presented as an empty collection schedule.
A covered postcode can legitimately have no dates inside the requested range.

The 2026 files for the four listed calendars returned 200 and 11.8–26.6 kB on
16 December 2026. For example, the published city dates for postcode `8004` include
household rubbish on 18 December and paper on 23 December. A newer edition is not assumed
to exist until the requested file responds and validates.

Before registering this tool, check the candidate in a Cloudflare preview with the normal
provider budget, update the directory notices and review documents, and add the narrowed
coverage and examples in every supported documentation locale.
