# Federal map layers: follow-up checklist

`geo-layers/at_point` is already live and supports `solar_roof`, `building_zone` and `radon`. Keep its inputs, response fields and citations compatible. The existing generic lookup can return nearby features; it does not identify a whole roof or establish the legally applicable zoning for a parcel.

| Priority | Candidate operation                  | Before exposing it                                                                                                                                                                                                           |
| -------- | ------------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1        | Detailed solar potential per rooftop | **TODO:** confirm the provider layer ID and endpoint, exact query parameters and coordinate system, and the identifier or geometry needed to group roof facets. Verify result units and attribution.                         |
| 2        | Zoning categories                    | **TODO:** confirm the provider layer ID and endpoint, exact query parameters and coordinate system, and category codes, coverage and data vintage. Distinguish the harmonised dataset from legally binding cantonal records. |

For each operation: verify a permitted request against a public landmark, record a minimal response fixture with its citation, and test the strict input schema, empty results and provider failures through Lite and Full. Do not register an operation or change advertised counts until it works. See [Contributing](../CONTRIBUTING.md#adding-a-data-source).

The existing fixtures replay [SFOE rooftop suitability](https://opendata.swiss/en/dataset/eignung-von-hausdachern-fur-die-nutzung-von-sonnenenergie) and [ARE building zones](https://opendata.swiss/en/dataset/bauzonen-schweiz-harmonisiert) at the Federal Palace. They do not establish the request contract for either proposed operation.
