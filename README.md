# A Year Beneath Fuji · 富士山の四季

An original creative-motion study by **Shuvra Sengupta**, set beside Lake Kawaguchi. A single view of Mount Fuji changes from snowy stillness to sakura, the rainy season, lush summer and autumn. The quiet bench and café are a recurring place. Wildlife, falling petals, rain, moonlight and soft sunlight make the landscape feel lived-in.

This is the V23 browser edition of A Year Beneath 富士山. No backend, account, CDN, analytics or API key.

**[Experience the site](https://byshuvra.github.io/a-year-beneath-fujisan/) · [Download the complete editable source](https://github.com/byshuvra/a-year-beneath-fujisan/raw/refs/heads/main/A-Year-Beneath-Fujisan-V23-Source.zip)**

## Experience
- Drag **Season** anywhere in the repeating calendar year or choose the five seasonal quick picks. The weather card tracks the moment.
- Drag **Time of day** independently for dawn, day, dusk and moonlight. Both sliders work in any order, including rainy night.
- **Play year** runs a 60-second annual cycle; **Cycle daylight** runs its own 48-second day. **Pause breeze** freezes ambient motion independently.
- WebGL combines actual native V23 landscape anchors with live water glints, subtle local leaf motion, wildlife, weather and particles. White ducks and ducklings glide together, koi swim, lake fish leap in smooth arcs, and butterflies and fireflies appear in suitable seasons. Native wood, foliage, bench, cabin and shoreline masks control occlusion. Earlier human characters are completely removed from the scene.
- **View code** displays actual native scene Python and web shader. The default soundtrack suggestion is [“Apocalypse” — Cigarettes After Sex](https://cigarettesaftersex.bandcamp.com/track/apocalypse-2), 4:50. The artist's Bandcamp player loads only when requested; playback controls are provided by Bandcamp. Optional visitor-supplied audio and LRC text stay on the visitor's device. No audio or lyric text is bundled.

## Run locally
Unzip, then in the folder run:
```sh
python3 -m http.server 8000 --bind 127.0.0.1
```
Open http://127.0.0.1:8000/. Direct file:// is not supported.

## GitHub Pages deployment
This repository carries the complete source ZIP, together with browser entry files for convenient reading. The official GitHub Pages Actions workflow extracts the source ZIP to an artifact without changing source files and deploys that exact folder hierarchy. Relative asset paths work on the repository subpath. No third-party runtime is required.

## Technical implementation
The browser does not run the native Python renderer per frame. Exact V23 source is included under source/dotscape/. Native procedural color-cell backgrounds are sampled at calendar anchors with corresponding independent day and night states (rainy night is adapted from the film). WebGL two-pass interpolation draws the actual 180×320 dot grid at viewport resolution. Web wildlife and ambient motion approximate the native choreography, rather than replaying the film. Canvas 2D fallback preserves calendar and light interpolation and basic precipitation but simplifies wildlife. Reduced-motion preferences are respected. The manifest tracks source and generator hashes.

Rebuild with Python 3.12+, NumPy, pygame-ce and Pillow:
```sh
python3 -m venv .venv
source .venv/bin/activate
pip install numpy pygame-ce pillow
SDL_VIDEODRIVER=dummy python tools/generate_atlas.py --anchors 24
```
Original scene sources are unchanged.

## Credits and licensing
Original Fuji landscape and interaction design: Shuvra Sengupta. Derived dot renderer: [wolfomania / ascii-graphics](https://github.com/wolfomania/ascii-graphics), MIT (lineage commit d8fc372d1c3074b5424283465068f0905b22298e). Original notice retained in LICENSE and upstream MIT status verified. No reference video assets, soundtrack or lyrics are included.
