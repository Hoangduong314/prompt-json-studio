# Prompt JSON Studio

Build image-generation prompts as a **YAML-like tree**. Every key can be switched in or out of the prompt and locked to "preserve original"; every value is a chip you can remove, and new values come in from the tag column. Static page, no build step, no dependencies.

Live: <https://hoangduong314.github.io/prompt-json-studio/>

## Layout — three columns

**Left — Shots**
- One list. A shot *is* a saved configuration: each entry keeps its own data, section toggles, field toggles and locks.
- Click a shot to edit it; **Add shot** appends a fresh one.

**Middle — the document**
- The active shot as a YAML-like outline: the shot's own keys (`name`, `description`, `target_model`, `mode`, `strength`, `seed`, `guidance_scale`) sit at the top with no header, since they are top-level in the export; real sections then follow as `section:` headers with their `key: value` children.
- Every value is a **chip**, including single-value keys. Each chip has an **×** to remove it — there are no input boxes inside the document.
- Every row carries two small buttons on the right:
  - **eye** — include this key in the emitted prompt, or drop it.
  - **lock** — emit this value as `"[Preserve Original]"` and add a matching entry to `preserve[]`; the chips stop being removable.
- Collapse chevrons per section; the collapsed state is remembered.

**Right — Value tags**
- Shows preset tags for the key you selected in the tree (`camera.angle` → eye level, low angle looking up, …). Tapping a tag fills that key; for list keys it toggles the item in or out.
- **New value** + **Add** turns whatever you typed into a chip on the selected key, and remembers it as a tag for that key while doing so.
- Custom tags live in `localStorage`, per key, and appear alongside the presets next time.

## Sections

| Section | Keys |
|---|---|
| *(top level, no header)* | name, description, target_model, mode, strength, seed, guidance_scale |
| **scene** | description, action, mood |
| **subjects** | per subject: subject, outfit, expression, pose |
| **environment** | location, weather, time_of_day, entourage |
| **composition** | framing, focal_point, depth_of_field — *no camera angle* |
| **camera** | camera_type, angle, lens, focal_length, aperture, shutter_speed, height, shot_type, aspect_ratio |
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
  aspect_ratio: "4:5"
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

- **Language** — EN / VI toggle; UI strings, placeholders, tag hints and status messages all switch.
- **Vietnamese warning** — a banner lists fields still written in Vietnamese, since Flux / Midjourney / SDXL read English most reliably.
- **Persistence** — shots, section/field toggles, locks, collapsed sections, language and custom tags all survive a reload.

## Run locally

```bash
python -m http.server 8000
# open http://127.0.0.1:8000
```

## Files

```
index.html        shell, toolbar, three columns
assets/style.css  theme and layout
assets/app.js     schema, i18n, tree renderer, JSON/YAML builder, tags
```

The UI is schema-driven: add a field to `SCHEMA` in `app.js` and it gets a tree row, toggle and lock buttons, an export key, and a chip slot fed by the tag column.
