# Prompt JSON Studio

A static web tool for building **image-generation prompts as structured JSON**. It is a browser port of the `Prompt Tools JSON Builder` Chrome extension, rebuilt to run as a plain web page with no install step.

## What it does

- **Shots** — manage multiple prompt shots in one file, each with its own name and angle type.
- **Ten sections** — scene, subjects, environment, lighting, camera, style, composition, rendering, modifications, plus meta.
- **Section toggles** — turn a section off and it is omitted from the output JSON entirely.
- **Preserve locks** — lock a section or a single field and that value is emitted as `"[Preserve Original]"`, with matching entries in `preserve[]` and `strict_preserve: true`. Use this for img2img work where part of the reference image must not change.
- **Live output** — the JSON updates as you type, with syntax highlighting and a key count. A **JSON / YAML** switch in the panel header flips the same data into plain `key: value` YAML for reading; Copy and Download follow whichever view is active (Download saves `.json` or `.yaml` accordingly). The chosen view is remembered.
- **Import** — load one or more existing prompt `.json` files. Both the flat export shape (`scene`, `lighting`, `camera`…) and the nested form (`prompt.scene`…) are understood.
- **Local persistence** — the working state is saved to `localStorage`, so a reload keeps your edits. "Reset shots" restores the three built-in examples.

## Output shape

```json
{
  "shot_id": 1,
  "shot_name": "Shot 1 — Low angle",
  "angle_type": "low_angle",
  "mode": "img2img",
  "strength": 1,
  "industry": "Architecture",
  "scene": "…",
  "subjects": [{ "type": "…", "description": "…", "details": "…", "materials": ["…"], "position": "…" }],
  "environment": { "location": "…", "settingType": "…", "groundElements": [], "vegetation": [], "backgroundElements": [] },
  "lighting": { "timeOfDay": "…", "lightSource": "…", "direction": "…", "quality": "…", "shadowStyle": "…", "colorTemperature": "…" },
  "camera": { "angle": "…", "lens": "…", "f_number": "…", "perspective_control": "…", "focus": "…", "height": "…", "shot_type": "…" },
  "style": "keyword, keyword",
  "mood": "…",
  "color_palette": ["#F8F9FA"],
  "composition": { "viewpoint": "…", "cameraAngle": "…", "framing": "…", "foreground": [], "midground": "…", "background": "…", "depthCues": "…" },
  "rendering": { "visualStyle": "…", "realismLevel": "…", "resolution": "…", "detailLevel": "…", "globalIllumination": "…", "dynamicRange": "…" },
  "preserve": ["preserve original scene description wording"],
  "strict_preserve": true
}
```

## Run locally

No build step, no dependencies. Serve the folder:

```bash
python -m http.server 8000
# then open http://127.0.0.1:8000
```

Opening `index.html` directly from disk also works, except that clipboard access may be blocked by the browser outside a secure context (there is a fallback path that still copies).

## Files

```
index.html        markup, tab panels, subject template
assets/style.css  theme and layout
assets/app.js     state, JSON builder, locks, import/export
```

## Notes on the port

The JSON builder, lock semantics, and import normalisation are carried over unchanged from the extension. Two browser-API substitutions:

| Extension | Web |
|---|---|
| `chrome.storage.local` | `localStorage` |
| `chrome.downloads.download` | `Blob` + `<a download>` |

Fonts (Instrument Serif, Inter Tight, JetBrains Mono) are loaded from Google Fonts, with local serif/sans/mono fallbacks if the network is unavailable.
