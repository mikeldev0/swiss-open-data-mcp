# FOEN station search (directory preview only)

`swiss_river_stations` searches a dated extract from the Federal Office for the Environment FOEN,
[Hydrological observations](https://api.data-platform.cloud.bafu.admin.ch/en/dataproduct-water-observations).
The [FOEN platform terms](https://api.data-platform.cloud.bafu.admin.ch/en/lizenz-und-quelle)
permit commercial and non-commercial use with the author, dataset title and link.
Preserve the attribution and source in each response, including empty results.
This extract is subject to those [data terms](https://opendata.swiss/en/terms-of-use#terms_by),
not the repository's software licence.

The opt-in preview Worker searches station names and water bodies locally and does not
forward input to a provider. The snapshot is not a measurement, a real-time station
list or a guarantee of current operation. No feedback or telemetry is registered.
Full and Lite retain the [Existenz](https://api.existenz.ch/) intermediary; its
non-commercial condition is not used as permission to redistribute that feed.
`swiss_river_latest` is excluded: live data needs a separate freshness and latency review.

## Refresh before promotion or whenever FOEN changes its network

1. Recheck FOEN's terms and run this anonymous query against
   [the official API](https://api.data-platform.cloud.bafu.admin.ch/en/):

   ```graphql
   {
     water {
       observations {
         stations(where: { status: { _eq: "Aufgebaut" } }, limit: 500) {
           no
           name
           riverName
         }
       }
     }
   }
   ```

2. Reject a response with errors, incomplete fields, duplicate IDs, or a full page.
   Review the row count and changes against the prior snapshot. Sort by four-digit
   `no` as a string, map `no/name/riverName` to `id/name/water`, and update
   `stations` and the Swiss retrieval date in [the snapshot](../src/mcp/foen-stations.json).
   The 2026-12-17 query returned 253 distinct records.
3. Run `npm run verify`. Check both previews with a name (Schönau), river (Aare),
   and no match. Verify visible credit, retrieval date and absence of outbound requests.
   Before any public rollout, update notices and manifests and repeat native client review.
