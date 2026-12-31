# Map data and other people's code

The code licence (GPL-3.0) does not cover map data. If you share a built app, keep these credits.

No trail data is AI-generated, and none is taken from onX or other trail apps. The only thing Bushline adds is an estimated difficulty, worked out from OpenStreetMap tags by `grade()` in `assets/www/core.js`. Government trails are left unrated.

| What | Source | Terms |
|---|---|---|
| Trails, roads, places | © OpenStreetMap contributors, via Geofabrik | [ODbL 1.0](https://opendatacommons.org/licenses/odbl/1-0/). The region files (`.blp`) are derived databases, offered under ODbL. `packer/` is the full method that makes them. |
| Trails and places outside a downloaded region | © OpenStreetMap contributors, live from the public Overpass servers | ODbL 1.0 |
| Ontario trails, forest roads, Crown land | Province of Ontario | Contains information licensed under the [Open Government Licence – Ontario](https://www.ontario.ca/page/open-government-licence-ontario) |
| BC trails, forest roads and recreation sites | Province of British Columbia | Contains information licensed under the [Open Government Licence – British Columbia](https://www2.gov.bc.ca/gov/content/data/open-data/open-government-licence-bc) |
| US motor routes, trails, recreation sites, public land | US Forest Service, Bureau of Land Management | US government data |
| Background map | OpenFreeMap, © OpenMapTiles, © OpenStreetMap contributors | At most 3,000 tiles and 50 MB per download, 4 at a time. The app enforces this; keep it. |
| Background map of a whole region (`.pmtiles`) | © OpenMapTiles, © OpenStreetMap contributors via Geofabrik and osmdata.openstreetmap.de, Natural Earth | ODbL 1.0 for the data, CC BY for the OpenMapTiles layout. Made by `packer/build_map.py` with [Planetiler](https://github.com/onthegomap/planetiler) (Apache 2.0). Nothing is taken from OpenFreeMap's server. |
| Terrain | Mapzen terrain tiles on AWS (NRCan, USGS, NOAA and others) | Attribution required |
| Lidar ground detail | Natural Resources Canada, HRDEM Mosaic | Contains information licensed under the [Open Government Licence – Canada](https://open.canada.ca/en/open-government-licence-canada) |
| Satellite | EOxCloudless 2016, EOX IT Services GmbH, modified Copernicus Sentinel data | CC BY 4.0 |
| Weather | Open-Meteo.com | CC BY 4.0. The free service is for non-commercial use. |
| MapLibre GL JS, maplibre-contour | Their authors | BSD 3-Clause, texts in `assets/www/` |

## Dates
The app shows the day each piece was copied from its source. That is not the day it was surveyed, which can be much earlier. If a government server is down during a rebuild, that source is left out and the region's page in the app says so.

## Not used
PAD-US, USGS trail or topo maps, and NOAA forecasts or charts directly. State, county and most provincial trail systems are only there if someone mapped them in OpenStreetMap.
