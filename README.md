# Prompt JSON Studio

Build image-generation prompts as a **YAML-like tree**. Every key can be switched in or out of the prompt and locked to "preserve original"; every value is a chip you can remove, and new values come in from the tag column. Static page, no build step, no dependencies.

Live: <https://hoangduong314.github.io/prompt-json-studio/>

## Layout — three columns

**Left — Shots**
- One list. A shot *is* a saved configuration: each entry keeps its own data, section toggles, field toggles and locks.
- A shot owns exactly one editable property, its **name**: click **✎** (or double-click the name) to rename in place, **✕** deletes, **Add shot** appends. Everything else about a shot is edited in the middle column.

**Middle — the document**
- The active shot as a YAML-like outline: `section:` headers with their `key: value` children, starting at **scene**. The shot's name is the only root-level key, and it is set in the shots column.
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
| **scene** | description, action, mood |
| **subjects** | per subject: subject, outfit, expression, pose |
| **environment** | location, weather, time_of_day, entourage |
| **camera** | camera_type, angle, lens, focal_length, aperture, shutter_speed, height, shot_type, aspect_ratio, framing, focal_point, depth_of_field |
| **lighting** | light_source, direction, color_palette |
| **look** | art_movement, reference_style, artist_reference *(aesthetics)* + engine, resolution, detail_level, global_illumination, dynamic_range *(rendering craft)* |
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
  framing: rule of thirds, layered planes
  focal_point: the doorway
  depth_of_field: shallow
  …
look:
  art_movement: minimalist tropical modernism
  engine: Octane
  resolution: 8k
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
