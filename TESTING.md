# V23 verification — private web edition

## Passed in Chromium 158 headless, using WebGL

- Desktop 1280 × 900, 390 × 844 simulated touch/mobile and 360 × 780 forced Canvas 2D fallback.
- Five seasons × day and night = ten actual canvas-rendered states. All day states had distinct hashes, changing time did not change selected season, and returning to the same paused moment produced identical pixels.
- Annual wrap, independent time-of-day autoplay, ambient motion pause/resume, actual Python/shader source tabs, local audio object URL and timed local LRC playback, mobile quick picks and forced fallback passed.
- No page exceptions or horizontal overflow were observed. Desktop and mobile spring captures were visually inspected.
- Browser test used headless Chromium, software GPU and simulated mobile viewport, not a physical mobile device. Fullscreen and hardware GPU FPS were not measured. Audio sync used a temporary synthetic test WAV and LRC, not the film's song.

## Passed in Mesa software OpenGL ES2

Both actual shaders compiled and linked. All five independent seasonal day/night pairs rendered correctly. Deterministic paused output, smooth annual seam and rain motion passed.

The native source SHA-256 matches approved V23. All 24 day + 24 night tiles and 24 matching depth tiles were verified. No couple texture, copyrighted audio, lyrics or third-party video assets are bundled.

Machine-readable test outputs: verification/browser-results.json, shader-results.json, controls-results.json. The browser source can be reproduced with Playwright and Chromium, and shader test uses EGL/OpenGL ES2:
```sh
python3 -m http.server 8691 --bind 127.0.0.1
# In a separate terminal:
node tools/test_web.cjs
python3 tools/test_shader.py
```
Specify FUJI_CHROMIUM if Chromium is not at Playwright's default path. Test captures go to .qa/; no test output is required for the site to run.
