# Map data and other people's code

The code licence (GPL-3.0) does not cover map data. Shared copies of the app must keep these credits.

No trail data is AI-generated, and none is taken from onX or other trail apps. Bushline adds an estimated difficulty, worked out from OpenStreetMap tags by `grade()` in `assets/www/core.js`. Government trails are left unrated. Trail lines in region files are slightly simplified to save space.

| What | Source | Terms |
|---|---|---|
| Trails, roads, places | © OpenStreetMap contributors, via Geofabrik | [ODbL 1.0](https://opendatacommons.org/licenses/odbl/1-0/). The region files (`.blp`) are derived databases, offered under ODbL. `packer/` is the full method that makes them. |
| Trails and places outside a downloaded region | © OpenStreetMap contributors, live from the public Overpass servers | ODbL 1.0 |
| Ontario trails, forest roads, Crown land (shading includes private lots that are not marked) | Province of Ontario | Contains information licensed under the [Open Government Licence – Ontario](https://www.ontario.ca/page/open-government-licence-ontario) |
| Crown land in BC, Alberta, Saskatchewan, Manitoba, Newfoundland and Labrador, Prince Edward Island and the territories | Canadian Council of Forest Ministers and Natural Resources Canada, [Map of Forest Management in Canada](https://ca.nfis.org/maps_eng.html), 2020 version. Changed by `packer/crown.py`: turned from 250 m squares into outlines, simplified, private and First Nations land cut out. | Contains information licensed under the [Open Government Licence – Canada](https://open.canada.ca/en/open-government-licence-canada) |
| Parks and protected land in Canada, except Ontario | Environment and Climate Change Canada, [Canadian Protected and Conserved Areas Database](https://www.canada.ca/en/environment-climate-change/services/national-wildlife-areas/protected-conserved-areas-database.html). Private reserves and animal habitat zones left out. | Contains information licensed under the [Open Government Licence – Canada](https://open.canada.ca/en/open-government-licence-canada) |
| First Nations and Inuit land, used only to cut it out of the shading | Natural Resources Canada, Canada Lands Survey System | Contains information licensed under the [Open Government Licence – Canada](https://open.canada.ca/en/open-government-licence-canada) |
| Crown land, New Brunswick | Province of New Brunswick, Crown Lands | Contains information licensed under the [Open Government Licence – New Brunswick](https://gnb.socrata.com/stories/s/Open-Government-Licence/fd4s-qhx7) |
| Crown land, Nova Scotia | Province of Nova Scotia, [Crown Land](https://data.novascotia.ca/d/3nka-59nz) | Contains information licensed under the [Open Government Licence – Nova Scotia](https://novascotia.ca/opendata/licence.asp) |
| Crown land, wildlife reserves, zecs and outfitters, Quebec | © Gouvernement du Québec, Subdivisions territoriales forestières and Territoires récréatifs du Québec. Combined, cut and simplified. | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) |
| Private lots in BC, used only to cut them out of the shading | Province of BC and the Land Title and Survey Authority, ParcelMap BC | Contains information licensed under the [Open Government Licence – British Columbia](https://www2.gov.bc.ca/gov/content/data/open-data/open-government-licence-bc) |
| Provincial outlines for cutting Crown land | Adapted from Statistics Canada, 2021 Census boundary files. This does not constitute an endorsement by Statistics Canada of this product. | [Statistics Canada Open Licence](https://www.statcan.gc.ca/en/terms-conditions/open-licence) |
| BC trails, forest roads and recreation sites | Province of British Columbia | Contains information licensed under the [Open Government Licence – British Columbia](https://www2.gov.bc.ca/gov/content/data/open-data/open-government-licence-bc) |
| US motor routes and trails | US Forest Service, Bureau of Land Management | US government data |
| US recreation sites | US Forest Service | US government data |
| US public land in downloaded regions | U.S. Geological Survey (USGS) Gap Analysis Project, 2025, [Protected Areas Database of the United States (PAD-US) 4.1](https://doi.org/10.5066/P96WBCHS). Changed by `packer/land.py`: private, non-profit and tribal land left out, easements, land with no known owner that a city or county looks after, and land Alaska has disposed of left out, city and county land under 40 acres left out, older duplicates of an area removed, outlines simplified to about 5 m (20 m in Alaska). | Public domain |
| Camping links on US public land (`packer/camping.json`) | Links to each agency's own pages, collected in December 2026. Some state sites block automated checks, so not every link could be tested. | |
| US public land outside downloaded regions, lower 48 states | Bureau of Land Management national map, which also covers other agencies' land | US government data |
| Background map | OpenFreeMap, © OpenMapTiles, © OpenStreetMap contributors | At most 3,000 tiles and 50 MB per download, 4 at a time. The app enforces this, and modified versions should too. |
| Background map of a whole region (`.pmtiles`) | © OpenMapTiles, © OpenStreetMap contributors via Geofabrik and osmdata.openstreetmap.de, Natural Earth | ODbL 1.0 for the data, CC BY for the OpenMapTiles layout. Made by `packer/build_map.py` with [Planetiler](https://github.com/onthegomap/planetiler) (Apache 2.0). Nothing is taken from OpenFreeMap's server. |
| OpenStreetMap map style | Map pictures from OpenStreetMap's own servers, © OpenStreetMap contributors | [Tile usage policy](https://operations.osmfoundation.org/policies/tiles/). Online viewing only: the app never downloads these in bulk or saves them for offline use, and modified versions must not either. |
| Small pictures of the map styles (`assets/www/looks/`) | Screenshots of Bushline at Lake Tahoe: © OpenStreetMap contributors, OpenFreeMap © OpenMapTiles, USGS The National Map, USDA aerial photos, Mapzen terrain | As for each source in this table |
| Terrain | Mapzen terrain tiles on AWS, made from the national sources below | Attribution required |
| Lidar ground detail | Natural Resources Canada, HRDEM Mosaic | Contains information licensed under the [Open Government Licence – Canada](https://open.canada.ca/en/open-government-licence-canada) |
| Sharp steepness, Canada | Natural Resources Canada, HRDEM Mosaic, 1 m lidar heights | Open Government Licence – Canada, as above. Steepness and direction are worked out on the phone. |
| Sharp steepness, US | USGS 3D Elevation Program (3DEP) | Public domain |
| Satellite | [EOxCloudless](https://cloudless.eox.at) 2025 by EOX IT Services GmbH, contains modified Copernicus Sentinel data 2025. Changed by `assets/www/tidy.js` when shown, like all aerial photos below: colours matched, edges faded, smoothed, sharpened. | [CC BY-NC-SA 4.0](https://creativecommons.org/licenses/by-nc-sa/4.0/): non-commercial use only. The 2016 edition, used before version 3.18, is CC BY 4.0. |
| Stand-in for Satellite, shown when its server doesn't answer | NASA and USGS Web-enabled Landsat Data (WELD), yearly true colour for 2000, about 30 m, from [GIBS](https://nasa-gibs.github.io/gibs-api-docs/) | No restrictions on use. Same GIBS acknowledgement as the recent satellite images below. |
| Ontario aerial photos | [Ontario Imagery Web Map Service](https://geohub.lio.gov.on.ca/maps/lio::ontario-imagery-web-map-service-oiwms/about), Ontario Ministry of Natural Resources, © King's Printer for Ontario | Used with permission. Listed under the [Open Government Licence – Ontario](https://www.ontario.ca/page/open-government-licence-ontario). At most 3,000 tiles per download. |
| Quebec aerial photos | Inventaire écoforestier, Ministère des Ressources naturelles et des Forêts, Gouvernement du Québec, [Imagerie orthorectifiée du Québec](https://www.donneesquebec.ca/recherche/dataset/imagerie-orthorectifiee-du-quebec) | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Saved offline with permission. Cropped to the province. At most 3,000 tiles per download. |
| US aerial photos, lower 48 states | USDA, USGS The National Map: Orthoimagery | US government data. Alaska is left out because its images are licensed. |
| Sharper US aerial photos: lower 48, Hawaii, Puerto Rico | National Agriculture Imagery Program (NAIP), USDA Farm Production and Conservation. [Served](https://imagery.geoplatform.gov/iipp/rest/services/NAIP/NAIP_plus/ImageServer) by the US Forest Service (GTAC) with GeoPlatform | US government data, public domain. The service lists a disclaimer of warranty and no limit on use. At most 3,000 tiles per download. |
| Connecticut aerial photos | CT ECO, University of Connecticut and State of Connecticut, [source](https://cteco.uconn.edu) | CC0, on its catalogue entry. Cropped to the state. At most 3,000 tiles per download. |
| Delaware aerial photos | State of Delaware FirstMap, Sanborn Map Company, [source](https://firstmap.delaware.gov) | Use limits: none, with a disclaimer of warranty. Cropped to the state. At most 3,000 tiles per download. |
| Indiana aerial photos | Indiana Geographic Information Office, [source](https://www.indianamap.org) | CC0. Cropped to the state. At most 3,000 tiles per download. |
| Kentucky aerial photos | KyFromAbove, Commonwealth of Kentucky, [source](https://registry.opendata.aws/kyfromabove/) | Public domain with attribution. Cropped to the state. At most 3,000 tiles per download. |
| Massachusetts aerial photos | MassGIS, Commonwealth of Massachusetts, [source](https://www.mass.gov/orgs/massgis-bureau-of-geographic-information) | No restrictions. Credit appreciated. Cropped to the state. At most 3,000 tiles per download. |
| Maryland aerial photos | MD iMAP, State of Maryland, [source](https://imap.maryland.gov) | May be freely distributed, with credit to the State of Maryland. Cropped to the state. At most 3,000 tiles per download. |
| North Carolina aerial photos | NC OneMap, NC Center for Geographic Information and Analysis, NC 911 Board, [source](https://www.nconemap.gov/pages/terms) | Free and unrestricted use, with a citation. Cropped to the state. At most 3,000 tiles per download. |
| New Jersey aerial photos | NJ Office of Information Technology, Office of GIS, 2020, [source](https://njgin.nj.gov) | Credit appreciated. No restriction listed. Cropped to the state. At most 3,000 tiles per download. |
| Ohio aerial photos | Ohio Geographically Referenced Information Program (OGRIP), [source](https://ogrip.ohio.gov) | Available for public use at the user's own risk. Cropped to the state. At most 3,000 tiles per download. |
| Oregon aerial photos | Oregon Statewide Imagery Program, [source](https://geohub.oregon.gov) | Use limits: none. Cropped to the state. At most 3,000 tiles per download. |
| Vermont aerial photos | Vermont Center for Geographic Information (VCGI), [source](https://geodata.vermont.gov) | Use limits: none. Cropped to the state. At most 3,000 tiles per download. |
| New York aerial photos | NYS ITS Geospatial Services, [source](https://gis.ny.gov/orthoimagery) | Used with permission, offline too. Cropped to the state. At most 3,000 tiles per download. |
| Pennsylvania aerial photos | Pennsylvania Emergency Management Agency (PEMA), via PASDA, Penn State, [source](https://www.pasda.psu.edu) | Used with permission, offline too. Cropped to the state. At most 3,000 tiles per download. |
| Tennessee aerial photos | Tennessee Department of Transportation (TDOT) Aerial Surveys, [source](https://www.tn.gov/tdot.html) | Used with permission, offline too. Cropped to the state. At most 3,000 tiles per download. |
| Virginia aerial photos | Virginia Geographic Information Network (VGIN), [source](https://vgin.vdem.virginia.gov) | Used with permission, offline too. Cropped to the state. At most 3,000 tiles per download. |
| West Virginia aerial photos | West Virginia GIS Technical Center, WVU, [source](https://wvgis.wvu.edu) | Used with permission, offline too. Cropped to the state. At most 3,000 tiles per download. |
| US topo map style | USGS The National Map: [USGS Topo](https://basemap.nationalmap.gov/arcgis/rest/services/USGSTopo/MapServer) | US government data. Up close it covers the US only. At most 3,000 tiles per download. |
| New Brunswick aerial photos | [GeoNB](https://geonb.snb.ca) imagery basemap, Government of New Brunswick | Contains information licenced under the [GeoNB Open Data Licence](https://geonb.snb.ca/documents/license/geonb-odl_en.pdf). Cropped to the province. At most 3,000 tiles per download. |
| New South Wales aerial photos | [NSW Imagery](https://data.nsw.gov.au/data/dataset/nsw-imagery), © State of New South Wales (Spatial Services, a business unit of the Department of Customer Service) | Listed as Creative Commons Attribution. The service also holds some images from AAM, Jacobs and Landsat. Cropped to the state. At most 3,000 tiles per download. |
| France aerial photos | BD ORTHO, © [IGN](https://cartes.gouv.fr), Géoplateforme | [Licence Ouverte 2.0](https://www.etalab.gouv.fr/licence-ouverte-open-licence/). Cropped to mainland France and Corsica. At most 3,000 tiles per download. |
| Spain aerial photos | PNOA máxima actualidad, Instituto Geográfico Nacional | CC BY 4.0 scne.es. Cropped to the country. At most 3,000 tiles per download. |
| Netherlands aerial photos | [Beeldmateriaal.nl](https://www.beeldmateriaal.nl), via PDOK | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Cropped to the country. At most 3,000 tiles per download. |
| Austria aerial photos | [basemap.at](https://basemap.at) Orthofoto | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Cropped to the country. At most 3,000 tiles per download. |
| Switzerland aerial photos | SWISSIMAGE, © [swisstopo](https://www.swisstopo.admin.ch/en/terms-of-use-free-geodata-and-geoservices) | Free with source credit. Not offered for offline saving: the [service terms](https://www.geo.admin.ch/en/general-terms-of-use-fsdi) point offline use to the download files. Cropped to the country. |
| Czechia aerial photos | [ČÚZK – on-line](https://www.cuzk.gov.cz/Predpisy/Podminky-poskytovani-prostor-dat-a-sitovych-sluzeb/Podminky-poskytovani-sitovych-sluzeb-CUZK.aspx), [Ortofoto](https://ags.cuzk.gov.cz/arcgis1/rest/services/ORTOFOTO_WM/MapServer), Czech Office for Surveying, Mapping and Cadastre | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). The service is free to use unless it is overloaded, so at most four pictures are asked for at a time. Cropped to the country. At most 1,500 tiles per download. |
| Portugal aerial photos | Fonte: [Direção-Geral do Território](https://www.dgterritorio.gov.pt/dados-abertos) (DGT), [Ortofotos 2025](https://geo.dgterritorio.gov.pt/wms/ortos2025?service=wms&version=1.3.0&request=GetCapabilities) | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/), and used with permission, with credit. Cropped to the mainland, because there are none of Madeira and the Azores. At most 3,000 tiles per download. |
| Estonia aerial photos | Orthophoto, as of the day it is loaded, Republic of Estonia [Land and Spatial Development Board](https://geoportaal.maaruum.ee) | [Open data licence](https://geoportaal.maaruum.ee/opendata-licence). Cropped to the country. At most 3,000 tiles per download. |
| Yukon satellite and aerial photos | [Yukon Composite](https://mapservices.gov.yk.ca/imagery/rest/services/Satellites/Yukon_Composite_150cm_WebMercator/ImageServer) (SPOT 6 and 7) and [Aerial Imagery](https://mapservices.gov.yk.ca/imagery/rest/services/Aerial/Aerial_Imagery/ImageServer), Government of Yukon | Used and saved offline with permission, with credit. Only the aerial photos of 1 m or finer are shown. Cropped to the territory. At most 3,000 tiles per download. |
| Saskatchewan aerial photos | [SGIC Orthophotography](https://gis.saskatchewan.ca/imagery/rest/services/SGIC_Public_Orthophotos/ImageServer), Saskatchewan Geospatial Imagery Collaborative | Used and saved offline with permission, with credit. Cropped to the province. At most 3,000 tiles per download. |
| Queensland aerial photos | [Latest State Program basemap](https://spatial-img.information.qld.gov.au/arcgis/rest/services/Basemaps/LatestStateProgram_AllUsers/ImageServer). Includes material © State of Queensland (Department of Natural Resources and Mines, Manufacturing and Regional and Rural Development); © Planet Labs Netherlands B.V. reproduced under licence from Planet and Geoplex, all rights reserved, 2026. | Used and saved offline with permission, with credit. Cropped to the state. At most 3,000 tiles per download. |
| Tasmania aerial photos | [Orthophoto basemap](https://services.thelist.tas.gov.au/arcgis/rest/services/Basemaps/Orthophoto/MapServer), the LIST, © State of Tasmania | Published as CC BY-NC-ND 3.0 AU. Used and saved offline with permission, with credit. Cropped to the state. At most 3,000 tiles per download. |
| Western Australia aerial and satellite photos | [Locate](https://services.slip.wa.gov.au/public/rest/services/SLIP_Public_Services/Locate/MapServer), © Western Australian Land Information Authority (Landgate) | Free for personal and non-commercial use. Used and saved offline with permission, with credit. Cropped to where the photos are 2 m or sharper. At most 3,000 tiles per download. |
| South Australia aerial photos | [SA Public Mosaic](https://imagemap.geohub.sa.gov.au/arcgis/rest/services/BaseMaps/SAPublicMosaic_wmas/ImageServer). IP owned and shared between SA Government and imagery suppliers | Used and saved offline with permission, with credit. Cropped to where the photos are 2 m or sharper. At most 3,000 tiles per download. |
| Northern Territory aerial and satellite photos | [NTLIS imagery](https://land.visualiser.nt.gov.au), Northern Territory Government | Used and saved offline with permission, with credit. Cropped to where the photos are sharp, found by looking at sample places. Not on the website, because the server doesn't answer web pages. At most 3,000 tiles per download. |
| Recent satellite images | NASA [Harmonized Landsat and Sentinel-2](https://www.earthdata.nasa.gov/data/projects/hls) (HLSL30, HLSS30), from [GIBS](https://nasa-gibs.github.io/gibs-api-docs/). Contains modified Copernicus Sentinel data. | No restrictions on use. We acknowledge the use of imagery provided by services from NASA's Global Imagery Browse Services (GIBS), part of NASA's Earth Science Data and Information System (ESDIS). |
| Light pollution | Made by `packer/sky.py` from VIIRS Day/Night Band monthly composites (NOAA, Earth Observation Group), in the World Bank's [Light Every Night](https://registry.opendata.aws/wb-light-every-night/) archive. Changed: combined, cleaned and turned into sky glow with the method of [Duriscoe et al. 2018](https://doi.org/10.1016/j.jqsrt.2018.04.028). | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) |
| Dark sky places (`assets/www/dark.json`) | Names and designations from Wikipedia, [Dark-sky preserve](https://en.wikipedia.org/wiki/Dark-sky_preserve) and [DarkSky International](https://en.wikipedia.org/wiki/DarkSky_International), checked in Canada against the [RASC list](https://rasc.ca/lpa/dark-sky-sites). Positions from Wikidata (CC0) and © OpenStreetMap contributors (ODbL). Changed: merged, revoked places removed, some positions set by hand. | This file is offered under [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/), and its OpenStreetMap positions under ODbL 1.0. Copied December 2026. |
| Towns list (`assets/www/towns.json`) | Made by `packer/towns.py` from [GeoNames](https://www.geonames.org). Changed: filtered, shortened, sorted by province or state. | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Copied December 2026. |
| Names of provinces, states, counties and districts (`assets/www/areas.json`) | Made by `packer/areas.py`. Provinces, states and the boxes they lie in: [Natural Earth](https://www.naturalearthdata.com). Counties and districts: [GeoNames](https://www.geonames.org). Changed: filtered, some names shortened or put in English. | Public domain and [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Copied December 2026. |
| Outlines of towns, counties, provinces and countries (`assets/www/bounds/`) | Made by `packer/bounds.py`. Canada: Statistics Canada, 2021 Census digital boundary files (census subdivisions and census divisions). US: U.S. Census Bureau, cartographic boundary files, 2023. Mexico, Australia, New Zealand: [geoBoundaries](https://www.geoboundaries.org), from the World Bank, the Australian Bureau of Statistics and Stats NZ. Provinces, states and countries: [Natural Earth](https://www.naturalearthdata.com). Places without an outline: [GeoNames](https://www.geonames.org). Changed: simplified, some names shortened, some areas left out. | Canada: [Statistics Canada Open Licence](https://www.statcan.gc.ca/en/reference/licence). Adapted from Statistics Canada, 2021 Census boundary files, 2021. This does not constitute an endorsement by Statistics Canada of this product. US and Natural Earth: public domain. geoBoundaries and GeoNames: [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Copied January 2027. |
| Parks list (`assets/www/parks.json`) | Made by `packer/parks.py` from [Wikidata](https://www.wikidata.org). State and province outlines used to sort it: Natural Earth. | CC0 and public domain. Copied December 2026. |
| Addresses and businesses | © OpenStreetMap contributors, live from [Photon](https://photon.komoot.io), run by komoot | ODbL 1.0. Free for fair use, with no promise of being available: asked after a pause in typing of at least 0.6 seconds or a press of Search, one question at a time, and only when nothing on the phone fits closely or an address was typed, answers kept on the phone, and a pause after each refusal. `"off": ["photon"]` in `docs/search.json` turns it off in every installed app within a day (`"ca"` and `"us"` do the same for the two below). |
| Street addresses, Canada | [Geolocation service](https://natural-resources.canada.ca/maps-tools-publications/satellite-elevation-air-photos/geolocation-service) of Natural Resources Canada, `locate` results only | [Open Government Licence – Canada](https://open.canada.ca/en/open-government-licence-canada) |
| Street addresses, US | [Census Geocoder](https://geocoding.geo.census.gov) of the US Census Bureau. This product uses the Census Bureau Data API but is not endorsed or certified by the Census Bureau. | Public domain |
| Online search | © OpenStreetMap contributors, live from [Nominatim](https://nominatim.org) on OpenStreetMap's own server | ODbL 1.0 and the [usage policy](https://operations.osmfoundation.org/policies/nominatim/): when the person presses Search and Photon has no answer, or only the town in the words typed is unknown. Never while typing, at most one request a second from each phone, answers kept on the phone, and no requests for at least 10 minutes after a refusal. Setting `on` to `false` in `docs/search.json` turns it off in every installed app within a day. Modified versions should follow the same rules. |
| Weather | Open-Meteo.com | CC BY 4.0. The free service is for non-commercial use. |
| Avalanche forecasts, Canada | [Avalanche Canada](https://avalanche.ca), with Parks Canada, Kananaskis Country and Avalanche Québec | Used with permission, with credit and a link to the full forecast |
| Avalanche forecasts, US | [avalanche.org](https://avalanche.org) and the avalanche center named on each zone | Open to other apps if ratings are shown as published and removed when they run out |
| Avalanche forecasts, Norway | [Varsom](https://www.varsom.no/en/), NVE | Norwegian Licence for Open Government Data |
| Avalanche bulletin, Switzerland | [WSL Institute for Snow and Avalanche Research SLF](https://www.slf.ch) | CC BY 4.0 |
| Avalanche bulletins, Tyrol, South Tyrol, Trentino and Carinthia | [avalanche.report](https://avalanche.report) and the regional avalanche warning services | CC BY 4.0, shortened. Outlines CC0 |
| Air quality | Open-Meteo.com, from CAMS (Copernicus Atmosphere Monitoring Service) | CC BY 4.0. The free service is for non-commercial use. A computer forecast on a grid of about 45 km, shown as the US index. |
| Wildfires, US | [National Interagency Fire Center](https://data-nifc.opendata.arcgis.com), WFIGS current locations and outlines | US government data |
| Wildfires, BC | BC Wildfire Service, active fires and outlines | Contains information licensed under the [Open Government Licence – British Columbia](https://www2.gov.bc.ca/gov/content/data/open-data/open-government-licence-bc) |
| Wildfires, Alberta | Alberta Wildfire, fire status | Contains information licensed under the [Open Government Licence – Alberta](https://open.alberta.ca/licence) |
| Wildfires, Ontario | Ontario Ministry of Natural Resources, active fires map and in-year outlines | Outlines: contains information licensed under the [Open Government Licence – Ontario](https://www.ontario.ca/page/open-government-licence-ontario). The active fires map service states no licence of its own. |
| Satellite heat | NASA [FIRMS](https://firms.modaps.eosdis.nasa.gov), VIIRS on NOAA-21, or NOAA-20 if that stops | We acknowledge the use of data from NASA's Fire Information for Resource Management System (FIRMS), part of NASA's Earth Science Data and Information System (ESDIS). [Disclaimer](https://www.earthdata.nasa.gov/data/tools/firms/faq) |
| Smoke | NOAA [Hazard Mapping System](https://www.ospo.noaa.gov/products/land/hms.html) | US government data |
| MapLibre GL JS, maplibre-contour | Their authors | BSD 3-Clause, texts in `assets/www/` |

## Terrain credits
From the [terrain tiles' own source list](https://github.com/tilezen/joerd/blob/master/docs/attribution.md):
- Australia: © Commonwealth of Australia (Geoscience Australia) 2017
- Canada: contains information licensed under the Open Government Licence – Canada
- Mexico: INEGI, Continental relief, 2016
- New Zealand: Copyright 2011 Crown copyright (c) Land Information New Zealand and the New Zealand Government (All rights reserved)
- United States 3DEP, and global GMTED2010 and SRTM: courtesy of the U.S. Geological Survey
- Arctic: ArcticDEM, created from DigitalGlobe, Inc., imagery and funded under National Science Foundation awards 1043681, 1559691 and 1542736
- Global ETOPO1: U.S. National Oceanic and Atmospheric Administration

The outlines used for cropping photos come from Natural Earth (public domain). `packer/outlines.py` makes them, except the older one for Quebec.

## Dates
The app shows the day each piece was copied from its source. That is not the day it was surveyed, which can be much earlier. If a government server is down during a rebuild, that source is left out and the region's page in the app says so.

## Open and closed
- US Forest Service: opening dates per vehicle from the motor vehicle use maps. A route the map does not list for a vehicle counts as not open to it.
- Bureau of Land Management: seasons are free text. Only plain sentences such as "Closed December 1 - May 1" are read, the rest is shown as not known.
- Ontario: roads listed as closed, private or not passable. No season dates.
- BC: no season dates, and no word on who may use a road.
- OpenStreetMap: private and no-access tags. No season dates.

Government lines and OpenStreetMap trails that run within 25 m of each other in the same direction are treated as the same trail, so a closure in one applies to both.

## Crown land in Canada
- Ontario, Quebec, New Brunswick and Nova Scotia publish their own outlines. Everywhere else the shading comes from a 2020 national map with squares 250 m wide, so edges can be off by a few hundred metres, and small private lots don't show. The app says so.
- Haida Gwaii has no Crown land shading, because BC recognised Haida title to it in 2024. Nor has a wide box around the title land of the Tsilhqot'in west of Williams Lake, because no open outline of it was found.
- Ontario's atlas doesn't cover most of the far north, so that part has no shading.
- BC's shading has private, federal and First Nations lots over 2 hectares cut out.
- Where kinds of land overlap, the app shows only the stricter one: protected land, then parks, then land someone else runs, then Crown land.
- Leases, mines, cottages and posted land inside Crown land are mostly not shown.
- The app quotes camping rules only where an official page was found: BC, Alberta, Quebec, New Brunswick, Yukon and Ontario. Nowhere else does it call the land free to camp on.
- Some provinces have better maps whose terms don't allow reuse, or don't say. Those are not used.

## US public land
- Acres are the source's own figure for the whole named area inside one state. For city and county land they are for that one piece.
- Whether an area is open to the public is mostly the source's default for that agency, not a check of the place. The app says so.
- Military and Department of Energy sites are shown as closed unless the source says they are open.
- Each outline shows its year. Some state land dates from 2005 to 2013, and land may have been sold or swapped since.
- Agencies' records overlap in places. The app then lists both and says it isn't certain.

## Wildfires
- Loaded for the whole US and Canada at once, about every 3 hours while the app is open. The last copy stays on the phone, and each source shows its own age.
- Fire outlines are simplified to about 100 m. Fires under an acre, or with no size, are left out after a week.
- Satellite heat leaves out weak readings and keeps one spot for every 500 m or so. It also sees planned burns, farm fires and factories.
- Canada's national fire service (CWFIS) was offline when this was built, so the provinces are read directly. Outside BC, Alberta and Ontario, Canadian fires show only as satellite heat.
- None of these agencies made, checked or endorse Bushline.

## Letters in the themes

The themes ship with their own fonts, in assets/www/fonts: Archivo (Rally book), Barlow (Trail board), Bitter and Commissioner (Spruce and fireweed), Figtree and Paytone One (Seventies truck), Hanken Grotesk (Park map, From above), M PLUS Rounded 1c (Camp mug), Onest (Night sky) and Overpass (Road signs). All are under the SIL Open Font License 1.1. The copyright lines and the licence are in assets/www/fonts/LICENSES.txt, which goes out with the app and the website. They come from Google Fonts, cut to Latin and Latin Extended letters, and nothing is loaded from Google while Bushline runs.

## Not used
USGS trail or topo maps, and NOAA forecasts or charts.

State, county and most provincial trail systems are only there if someone mapped them in OpenStreetMap. Mexico, Australia, New Zealand, and Canada outside Ontario and BC have trails from OpenStreetMap only.
