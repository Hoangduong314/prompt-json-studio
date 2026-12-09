# Prompt JSON Studio

Build image-generation prompts as structured **JSON or YAML**. Twelve sections, per-field preserve locks, live output, English and Vietnamese UI. Static page, no build step, no dependencies.

Live: <https://hoangduong314.github.io/prompt-json-studio/>

## Sections

Each idea lives in exactly one section, so the exported prompt doesn't repeat itself (repetition eats CLIP/T5 token budget and skews model attention):

| Section | Holds |
|---|---|
| **Meta** | Name, description, target model, aspect ratio, mode, denoise strength, seed, guidance scale (CFG) |
| **Scene** | Overall scene, main action, mood |
| **Subjects** | Per-subject: subject, outfit, expression, pose |
| **Environment** | Location, weather, time of day, entourage / scale elements |
| **Composition** | Framing & layout, focal point, depth of field — *no angle, no camera* |
| **Camera** | Camera type, angle, lens, focal length, aperture, shutter speed, height, shot type |
| **Lighting** | Light source, direction, colour palette |
| **Style** | Art movement, reference style, artist reference — *aesthetics only* |
| **Rendering** | Engine, resolution, detail treatment, global illumination, dynamic range — *technical output quality only* |
| **ControlNet** | Structure input image, control type (canny / depth / mlsd / lineart / normal / seg), control weight |
| **Negative** | Excluded elements |
| **Other / Ref** | Text in image, reference links, notes |

Every key in the output is `snake_case`.

## Features

- **Section toggles** — turn a section off and it disappears from the output.
- **Preserve locks** — lock a section or a single field; that value is emitted as `"[Preserve Original]"` with matching `preserve[]` entries and `strict_preserve: true`. Made for img2img work on a reference image.
- **Live output** — **YAML is the default view**; JSON sits one click away for when a tool needs it. Syntax highlighted, with a key count. Copy and Download follow the active view (`.yaml` by default, `.json` when the JSON tab is open). `Ctrl/⌘ + S` downloads. The output panel is read-only — every change goes through the form.
- **Colour palette with picker** — a native colour picker plus a hex field; the nearest colour name is shown live (`#2C6E6B` → teal) and emitted next to the hex, because most models read colour words better than hex codes.
- **Vietnamese warning** — a banner lists which fields still contain Vietnamese text, since Flux / Midjourney / SDXL read English most reliably.
- **Import** — `.json` and `.yaml`. Understands the exported shape, the older flat shape, and `reference` as an alias for the ControlNet block.
- **Local persistence** — state saved to `localStorage`; the language and JSON/YAML choice are remembered.

## Output shape

```json
{
  "name": "Golden hour portrait",
  "description": "…",
  "target_model": "Midjourney v6",
  "aspect_ratio": "4:5",
  "mode": "img2img",
  "strength": 1,
  "seed": -1,
  "guidance_scale": 7,
  "scene": { "description": "…", "action": "…", "mood": "…" },
  "subjects": [{ "subject": "…", "outfit": "…", "expression": "…", "pose": "…" }],
  "environment": { "location": "…", "weather": "…", "time_of_day": "…", "entourage": ["…"] },
  "composition": { "framing": "…", "focal_point": "…", "depth_of_field": "…" },
  "camera": {
    "camera_type": "…", "angle": "…", "lens": "…", "focal_length": "…",
    "aperture": "…", "shutter_speed": "…", "height": "…", "shot_type": "…"
  },
  "lighting": {
    "light_source": "…",
    "direction": "…",
    "color_palette": [{ "hex": "#2C6E6B", "name": "teal" }]
  },
  "style": { "art_movement": "…", "reference_style": "…", "artist_reference": "…" },
  "rendering": {
    "engine": "…", "resolution": "…", "detail_level": "…",
    "global_illumination": "…", "dynamic_range": "…"
  },
  "reference": { "input_image": "…", "control_type": "mlsd", "control_weight": 0.85 },
  "negative_prompt": ["distorted perspective", "crooked vertical lines"],
  "other": { "text_in_image": "…", "references": ["…"], "notes": "…" },
  "preserve": ["preserve original camera angle"],
  "strict_preserve": true
}
```

`preserve` and `strict_preserve` only appear when at least one lock is engaged.

## Run locally

```bash
python -m http.server 8000
# open http://127.0.0.1:8000
```

## Files

```
index.html        shell, toolbar, three-column workbench
assets/style.css  theme and layout
assets/app.js     schema, i18n, JSON/YAML builder, locks, colour naming
```

The UI is schema-driven: adding a field to `SCHEMA` in `app.js` renders it, wires it to state, and includes it in the output automatically. UI strings live in `I18N` under `en` and `vi`.
