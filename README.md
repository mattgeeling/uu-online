# 360 Training Prototype

This scaffold is a browser-based prototype for interactive training built around equirectangular 360 panoramas.

## What it does

- displays a 360 panorama scene
- overlays hotspots positioned by `yaw` and `pitch`
- opens training content in a side panel
- supports a simple quiz interaction
- tracks completion across learning points

## Files

- `index.html`: app shell
- `styles.css`: layout and interaction styling
- `app.js`: panorama viewer, hotspots, progress, and quiz logic
- `content/module.json`: editable module definition
- `media/`: panorama assets

## How to use it

1. Export an Insta360 frame or other equirectangular 360 panorama as `.jpg`.
2. Put the file in `./media/`, or change `content/module.json`.
3. Serve this folder locally with a simple web server.

Examples:

```bash
python3 -m http.server 8080
```

Then open `http://localhost:8080`.

## Editing the content

Each hotspot supports `yaw`, `pitch`, and `content.type` of `panel` or `quiz`.

## Notes

- The current viewer is panorama-first rather than video-first because hotspot-led training is easier to test on a fixed scene.
- This is the right level for validating the training interaction model before building authoring tools, analytics, or LMS integration.
