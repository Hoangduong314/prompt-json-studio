# Prompt JSON Studio

Build image-generation prompts as a **YAML-like tree**. Every key can be switched in or out of the prompt and locked to "preserve original"; values can be filled from preset tags. Static page, no build step, no dependencies.

Live: <https://hoangduong314.github.io/prompt-json-studio/>

## Layout — three columns

**Left — Shots + Patterns**
- Multiple shots, each with its own settings.
- **Save** snapshots the current shot (data, section toggles, field toggles, locks) as a named pattern; click a pattern to apply its whole configuration to the current shot. Patterns live in `localStorage`, up to 40.

**Middle — the document**
- The whole shot as a YAML-like outline: `section:` headers with their `key: value` children.
- Every row carries two small buttons on the right:
  - **eye** — include this key in the emitted prompt, or drop it.
  - **lock** — emit this value as `"[Preserve Original]"` and add a matching entry to `preserve[]`.
- Values are edited inline. List values (palette, entourage, negative, references) render as chips with per-item remove.
- Collapse chevrons per section; the collapsed state is remembered.

**Right — Value tags**
- Shows preset values for the key you selected in the tree (`camera.angle` → eye level, low angle looking up, …).
- Clicking a tag fills the field; for list keys it adds or removes that item.
- **New value tag** appends your own value to that key's library, saved in `localStorage` per key and shown alongside the presets next time.

## Sections

| Section | Keys |
|---|---|
| **meta** | name, description, target_model, aspect_ratio, mode, strength, seed, guidance_scale |
| **scene** | description, action, mood |
| **subjects** | per subject: subject, outfit, expression, pose |
| **environment** | location, weather, time_of_day, entourage |
| **composition** | framing, focal_point, depth_of_field — *no camera angle* |
| **camera** | camera_type, angle, lens, focal_length, aperture, shutter_speed, height, shot_type |
| **lighting** | light_source, direction, color_palette |
| **style** | art_movement, reference_style, artist_reference — *aesthetics only* |
| **rendering** | engine, resolution, detail_level, global_illumination, dynamic_range — *output quality only* |
| **controlnet** | input_image, control_type, control_weight → emitted as `reference` |
| **negative** | negative_prompt |
| **other** | text_in_image, references, notes |

Each idea lives in exactly one section, so the exported prompt doesn't repeat itself. All output keys are `snake_case`.

## Output

There is no preview panel: the tree *is* the document, and the toolbar exports it.

- **Copy** — YAML to the clipboard.
- **Download** — `.yaml` file.
- **JSON** — `.json` file, for tools that want JSON.
- **Import** — `.json` or `.yaml`; understands the exported shape, the older flat shape, and `reference` as an alias for the ControlNet block.

```yaml
name: Golden hour portrait
description: …
target_model: Midjourney v6
aspect_ratio: "4:5"
mode: img2img
strength: 1
seed: -1
guidance_scale: 7
scene:
  description: …
  action: …
  mood: …
subjects:
  - subject: …
    outfit: …
    expression: …
    pose: …
camera:
  camera_type: mirrorless full-frame
  angle: low angle looking up
  lens: 85mm prime
  …
lighting:
  light_source: soft daylight
  direction: side light
  color_palette:
    - hex: "#2C6E6B"
      name: teal
negative_prompt:
  - distorted perspective
  - crooked vertical lines
preserve:
  - preserve original camera angle
strict_preserve: true
```

`preserve` and `strict_preserve` only appear when at least one lock is engaged.

## Other behaviour

- **Language** — EN / VI toggle; UI strings, placeholders and status messages all switch.
- **Vietnamese warning** — a banner lists fields still written in Vietnamese, since Flux / Midjourney / SDXL read English most reliably.
- **Persistence** — shots, section/field toggles, locks, collapsed sections, language, patterns and custom tags all survive a reload.

## Run locally

```bash
python -m http.server 8000
# open http://127.0.0.1:8000
```

## Files

```
index.html        shell, toolbar, three columns
assets/style.css  theme and layout
assets/app.js     schema, i18n, tree renderer, JSON/YAML builder, tags, patterns
```

The UI is schema-driven: add a field to `SCHEMA` in `app.js` and it gets a tree row, toggle and lock buttons, export key, and an empty slot in the tag library.
