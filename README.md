# Prompt JSON Studio

Build image-generation prompts as a **YAML-like tree**. Every key can be switched in or out of the prompt and locked to "preserve original"; every value is a chip you can remove, and new values come in from the tag column. Static page, no build step, no dependencies.

Live: <https://hoangduong314.github.io/prompt-json-studio/>

## Layout — three columns

**Left — Shots**
- One list. A shot *is* a saved configuration: each entry keeps its own data, section toggles, field toggles and locks.
- A shot owns exactly one editable property, its **name**: click **✎** (or double-click the name) to rename in place, **✕** deletes, **Add shot** appends. Everything else about a shot is edited in the middle column.

**Middle — the document**
- The active shot as a YAML-like outline: `section:` headers with their `key: value` children, starting at **general** then **subjects**. Field names are shown in the UI language (Vietnamese labels in VI), with the raw `snake_case` key kept in each row's tooltip. The shot's name is the only root-level key, and it is set in the shots column.
- Every value is a **chip**, including single-value keys. Each chip has an **×** to remove it — there are no input boxes inside the document.
- **Inpaint** tab: a repeatable list of edit operations (`action`, `enabled`, `target`, `location`, `value`, `attribute`, `details`, `infill`, `reference`), then `global_integration` (`lighting`, `perspective_and_depth`, `realism`) and `preservation.keep_unchanged`. Import reads a plain `operations:` / `global_integration:` / `preservation:` YAML; the export writes exactly that shape and drops keys an operation leaves empty.
- Every section is **just a list of fields** (no nested object types). To add a second subject/inpaint/…, duplicate the whole section with the ⧉ button in its header — the copy carries its data and stays editable.
- The sections are stacked as a **tree list** in the middle column; each header has collapse, hide, lock, ⧉ duplicate and × remove.
- Visitors get the same controls (add/duplicate/remove sections, add/edit/remove fields) but nothing is written to storage; only the admin's changes persist.
- ~~The sections are **tabs** above the editor, each with its own show/hide and lock toggle; only the open tab is rendered. Guests see the same toggles but nothing is saved.
- In the field editor (and when creating a tab) the **Layout** select chooses the section shape: *one group of fields* (a plain object) or *many groups (01, 02, …)* — the same repeatable-card shape Subjects uses, or *many operations* — the Inpaint shape (operations + `global_integration` + `preservation`, each row picking which block it belongs to). Switching converts existing data: cards are merged into one object, or the object becomes card 01.
- Each tab (admin) carries **⋯** to edit its fields, **×** to remove the tab, and the trailing **+** adds a new top-level tab (key + name); a new tab starts with one `value` field and every shot gets the matching data slot. that opens a field editor: add, rename or delete the keys of that section, applied to every shot. The layout is stored in `localStorage` (`prompt-json-studio-schema-v1`); deleting the entry restores the built-in schema.
- Every row carries two small buttons on the right:
  - **eye** — include this key in the emitted prompt, or drop it.
  - **lock** — emit this value as `"[Preserve Original]"` and add a matching entry to `preserve[]`; the chips stop being removable.
- Collapse chevrons per section; the collapsed state is remembered.

**Right — Value tags**
- Shows the tags for the key you selected in the tree (`camera.angle` → eye level, low angle looking up, …). Tapping a tag fills that key; for list keys it toggles the item in or out.
- **New value** + **Add** turns whatever you typed into a chip on the selected key, and remembers it as a tag for that key while doing so.
- Every tag is editable: **✎** opens an inline editor where you can rename it and attach an **illustration** (image URL or a picked file, downscaled to 320px before it is stored). A tag that has an illustration renders as a card — picture on top, name underneath.
- Tags live in `localStorage`, per key, seeded from the built-in presets the first time you edit one.

## Shots

The left column holds two decks:

- **Default shots** — the stock set, shipped in `assets/default-shots.json` (with a `rev` number). The site loads that file on every visit, so an edited deck reaches every user once the file is committed. Editing in the browser saves locally first. Three ways to publish it:

- **⇪ Push** — commits `assets/default-shots.json` straight to the repo through the GitHub API. The first push asks for a token with `contents:write` on this repo; it is kept in this browser's localStorage only.
- **A toggle** — auto-push: after a change to the default deck, the same commit fires 8 seconds later. Off by default.
- **⤓ Export** — downloads the file with the revision bumped, for committing by hand.
- **My shots** — anything you add, duplicate or import; it stays on this machine only.

Both decks share the same fields, tags and schema.

## Sections

- The document ships with General (category, building type, design style, art movement, reference style, artist reference, materials, detail treatment, mood and **Special notes**), Subjects, Environment, Camera, Lighting, **Post-processing** (atmosphere, colour & contrast, glow & flare, grain & cleanliness, vignetting), Inpaint and Other / Reference. There is no exclusion list any more.
- **Special notes** is a weighted list: its tags are the six intensity levels of the reference scale (0.1–0.2 rất nhẹ → 1.0 cực đại, with the matching English words). Click a level to attach it, click the chip's text to pin it to a property (e.g. `ánh sáng ấm — 0.8 mạnh`), so the prompt carries how strongly each trait should read.

There is one shape: **a section is a list of fields**. No tabs, no layouts, no object types.

- The middle column is a stacked tree: each section has collapse, hide, lock, ⧉ duplicate and × remove, then its field rows.
- Duplicate the whole section (⧉) when you need a second subject, a second inpaint, etc. The copy carries the data of every shot.
- A palette of **default sections** sits above the tree; clicking a chip puts that stock section (with its stock fields) back, so an accidental delete is one click away from fixed.
- Section fields are edited in the ⋯ dialog: add, rename, retype or remove keys.
- Everyone can edit the structure; only the admin's edits are stored. Guests work in a session sandbox.


## Output

There is no preview panel: the tree *is* the document, and the toolbar exports it.

- **RePrompt** — the opening instruction line, a blank line, then the *skeleton* of the document: section and field names with empty values only, no tags — a fill-in-the-blanks form to hand to a model. The instruction defaults to *“Tạo prompt chi tiết theo cấu trúc yaml sau để render bức ảnh sau:”*; admin edits it with the **✎** next to the button (stored in `localStorage`, reset by saving an empty box).
- **Preview** — click YAML or JSON in the toolbar to open the rendered document, switch format inside the dialog, then copy or save it.
- **Download** — `.yaml` file.
- **JSON** — `.json` file, for tools that want JSON.
- **Import** — `.json` or `.yaml`; understands the exported shape and the older flat shape (retired blocks such as `reference` / `controlnet` are ignored).

```yaml
name: Golden hour portrait
subjects:
  - subject: …
    outfit: …
    expression: …
    pose: …
    action: …
camera:
  camera_type: mirrorless full-frame
  angle: low angle looking up
  lens: 85mm prime
  aspect_ratio: "4:5"
  framing: rule of thirds, layered planes
  focal_point: the doorway
  depth_of_field: shallow
  …
style:
  art_movement: minimalist tropical modernism
  mood: calm, nostalgic
  engine: Octane
  resolution: 8k
lighting:
  light_source: soft daylight
  direction: side light
  color_palette:
    - hex: "#2C6E6B"
      name: teal
negative_prompt:
  - no distorted perspective
  - no crooked vertical lines
preserve:
  - preserve original camera angle
strict_preserve: true
```

`preserve` and `strict_preserve` only appear when at least one lock is engaged.

## Other behaviour

- **Two access levels** — everyone can edit, but only **Admin** can save. A visitor (badge *Session — nothing is saved*) can add shots, add tags, rename, lock and fill fields freely; none of it touches `localStorage`, so closing the tab throws it away. Signing in sets the badge to *Admin — changes are saved*, writes the current session through to `localStorage` and keeps every later edit durable. The unlock is remembered across reloads until you sign out. The password is a SHA‑256 hash in `app.js` (`ADMIN_PASSWORD_HASH`; change it with `python -c "import hashlib;print(hashlib.sha256(b'new').hexdigest())"`), so it is a convenience gate, not real security — anyone who can read the JS can read the page's content anyway.
- **Language** — EN / VI toggle; UI strings, placeholders, tag hints and status messages all switch.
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
