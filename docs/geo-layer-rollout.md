# Federal map layers

`geo-layers` already exposes `trail_closures` and `at_point`. The latter returns nearby matches for `radon`, `solar_roof` and `building_zone`, not whole roofs or legally binding parcel information.

Before adding dedicated operations, verify the publisher’s exact layer ID, endpoint, parameters, coordinate system, axis order, units and attribution for each one. Do not infer them from the generic lookup.

1. **TODO: rooftop solar.** Confirm how to identify a roof and group its facets.
2. **TODO: zoning.** Confirm category codes, coverage and data vintage. Distinguish harmonised data from cantonal records.

Follow the [contributor guide](../CONTRIBUTING.md#adding-a-data-source). The existing fixtures replay [SFOE rooftop suitability](https://opendata.swiss/en/dataset/eignung-von-hausdachern-fur-die-nutzung-von-sonnenenergie) and [ARE building zones](https://opendata.swiss/en/dataset/bauzonen-schweiz-harmonisiert) at the Federal Palace. They do not establish the request contract for either proposed operation.
