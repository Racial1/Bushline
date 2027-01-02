# Bushline

Free, open source, offline trail maps for Android. No account, no ads, no subscription.

![3D satellite view, trail details, spoken route directions, free camping and rain radar, each in a different theme](docs/screens.jpg)

**[Download the app](https://github.com/Racial1/Bushline/releases/latest)** (Android 8 or newer)

**[Open the website](https://racial1.github.io/Bushline/)** on a phone or computer. It can also be [put on your home screen like an app](#use-the-website-like-an-app).

![Light pollution, trails near you, steepness, the trail list and the theme picker, in five more themes](docs/themes.jpg)

18 themes to pick from, most with a light and a dark version. Simple mode cuts the screen down to three big buttons: Trails, Camping and My Places.

## Features
- 4x4, ATV, dirt bike, hiking, cycling and snowmobile trails
- Trails near me, filtered by vehicle, type, difficulty and distance
- One plain line on every trail: difficulty, length, whether it is open to your vehicle, and about how long it takes
- Your location from GPS, or set by hand from a place name, coordinates or a spot on the map
- A facts page for every trail: length, climb, steepest part, surface, water crossings, season, and the closest camping and fuel
- Free camping: campsites with their price where it is known, public land you can drive to, and how dark the sky is
- Crown land and parks across Canada, and public land across the US, offline, with the camping rules where they are published
- Campsites, fuel, water, viewpoints and other stops
- Stops near you: trailer parking, rest areas, tire and car repair, air, propane, showers and dump stations
- About 17,700 gas stations with ethanol-free gas in the US and Canada, with no signal
- Search for street addresses and businesses when online, with nothing sent to Google
- Offline topo, satellite, 3D terrain, steepness, slope direction and light pollution shading
- Official avalanche forecasts for Canada, the US, Norway, Switzerland and parts of the Alps
- The standard OpenStreetMap look as an extra map style, online only
- The US government topo map as an extra map style, online or saved
- Contour lines down to every 5 m or 20 ft up close, with no signal
- Driving directions to an address or any place a road reaches, with spoken turns, arrival time and a new route after a missed turn. Worked out on the phone, with no signal and no server told where you are going
- Snap-to-trail routes, spoken directions and Backtrack
- Listed closures, mapped water crossings and steep parts ahead, called out before you get there
- Measure distance, area, climb and the steepest part of a line, with no signal, then save it or send it to someone
- Rain and snow radar for Canada and the US, with its age on the map and the last hour at a tap, and the moon's phase, rise and set worked out with no signal
- Wildfires, smoke and air quality for the US and Canada, saved for use with no signal, and a warning when a route passes near a fire
- One tap saves the map, hills and trails along a planned route, up to 25 km to each side
- Android Auto: the map, the next turn, search, My Places and trails near you on the car's screen. It takes [a few extra steps](docs/ANDROID-AUTO.md) to show up
- Track recording with photos pinned along the way, moving time, top speed and height. It pauses by itself while you are parked. The notification shows the distance and time as you go
- Hold the app icon to record, save a spot or see trails near you
- Opens GPX files and map links from email, messages and other apps
- Downloads that go on while you use other apps or turn the screen off
- **My Places**: save any trail, campsite, park, address or spot, with one of 167 icons, a colour, notes and a photo, next to your routes and tracks, in folders by trip. GPX import and export
- Automatic backup to a folder on the phone, locked with a password, that loads on another phone
- Metric, imperial or mixed units, five coordinate formats (UTM and MGRS included), larger text and left-handed buttons

**Coverage:** Canada, the US, Mexico, Australia and New Zealand, downloaded by region.

## Setup
1. Install `Bushline.apk` on Android. For an iPhone, see [Bushline on an iPhone](docs/IPHONE.md).
2. Choose your vehicle, units and trail region when Bushline asks. **Settings > Guided setup** opens this again, and more regions are under **Offline > Download trails**.
3. Before a trip, open **Offline**, move the map until the orange box covers the area, and tap **Save**. It says **Ready for no signal** once trails, map and hills are on the phone. Photos and lidar are under **More**.

## Use the website like an app
Nothing to download from GitHub: add [racial1.github.io/Bushline](https://racial1.github.io/Bushline/) to your phone's home screen. It gets its own icon, fills the screen, opens with no signal and updates by itself.

**Android**
1. Open the website in Chrome.
2. Tap **Install** on the card that appears after a few seconds on the map, or open **Settings > Install Bushline**.
3. Confirm when Chrome asks. Holding the new icon offers Record, Save spot and Near me.

**iPhone and iPad**
1. Open the website in Safari.
2. Tap the **Share** button. It can be behind the button with three dots.
3. Choose **Add to Home Screen**. If it isn't there, scroll down or tap **View More**.
4. If there is a switch called **Open as Web App**, leave it on. Then tap **Add**.

**Good to know**
- Save the trails and map you need under **Offline** before you lose signal.
- On an iPhone the home screen copy starts empty. Save your offline areas there, and bring places you already saved along with a file from **Settings > Backup and phone**.
- GPS stops when the screen is off or another app is open, so the website keeps the screen on while it records or guides you. The Android app also records with the screen off.

> **Not for use as the only map.** Trails can be wrong, closed or on private land, and difficulty is only an estimate. Signs and gates on the ground always win.

## Data
| Region | Trails and places | Hills and contours |
|---|---|---|
| Ontario | OpenStreetMap, Province of Ontario | Natural Resources Canada |
| British Columbia | OpenStreetMap, Province of BC | Natural Resources Canada |
| Rest of Canada | OpenStreetMap, federal and provincial public land data | Natural Resources Canada |
| United States | OpenStreetMap, US Forest Service, Bureau of Land Management, US Geological Survey (public land) | US Geological Survey |
| Mexico | OpenStreetMap | INEGI |
| Australia | OpenStreetMap | Geoscience Australia |
| New Zealand | OpenStreetMap | Land Information New Zealand |

All regions also use OpenFreeMap (background map online) or map pictures made from OpenStreetMap (offline), Sentinel-2 satellite images by EOX, and Open-Meteo (weather and air quality). The US also has the government's own topo map as a style. Wildfires come from US, BC, Alberta and Ontario agencies and NASA satellites, smoke from NOAA, and the rain radar from Environment and Climate Change Canada. Ontario, southern Quebec, New Brunswick, Saskatchewan, Yukon, most of the US, New South Wales, Queensland, Tasmania, parts of Western Australia, South Australia and the Northern Territory (app only), France, Spain, the Netherlands, Austria, Switzerland, Czechia, mainland Portugal and Estonia also get sharper government aerial photos when zoomed in. Recent NASA satellite images can be shown on top. Every trail shows its source and date. [Full list and licences](DATA.md)

The code was written with AI help. The trail data was not.

## More
[Common questions](docs/FAQ.md) · [Report a problem](https://github.com/Racial1/Bushline/issues) · [Build from source](docs/DEVELOPERS.md) · [GPL-3.0 licence](LICENSE)

The code licence does not cover the map data. The list of ethanol-free gas stations is for non-commercial use only ([details](assets/www/e0-LICENSE.txt)).
