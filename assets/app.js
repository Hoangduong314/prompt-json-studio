/* Prompt JSON Studio
 * Schema-driven image-prompt builder.
 * Sections are deliberately non-overlapping: camera angle lives only in Camera,
 * scene layering only in Composition, aesthetic style only in Style, technical
 * output quality only in Rendering. All output keys are snake_case.
 * English + Vietnamese UI, JSON / YAML output, per-field preserve locks.
 */

const STORAGE_KEY = "prompt-json-studio-v3"; // ui state (active shot, tab, language)
const DEFAULTS_KEY = "prompt-json-studio-default-shots"; // the stock shots, written by the admin
const MINE_KEY = "prompt-json-studio-my-shots"; // shots created on this machine
const BAKED_URL = "assets/default-shots.json"; // the default deck as shipped in the repo
const GH_REPO = "Hoangduong314/prompt-json-studio";
const GH_BRANCH = "master";
const GH_TOKEN_KEY = "prompt-json-studio-gh-token";
const AUTOPUSH_KEY = "prompt-json-studio-autopush";
let pushedHash = "";
let bakedDefaults = null;

/* ── colour names ─────────────────────────────────────── */

const COLOR_NAMES = [
  ["white", "#FFFFFF"], ["off-white", "#F5F2ED"], ["ivory", "#F2EDE6"],
  ["light grey", "#D9DDE0"], ["silver", "#C0C6CB"], ["grey", "#8B9399"],
  ["charcoal grey", "#3A4046"], ["near-black", "#1B1E21"], ["black", "#0A0B0C"],
  ["warm sand", "#E4D3B8"], ["beige", "#D8C6A8"], ["tan", "#C4A177"],
  ["terracotta", "#C0693F"], ["rust", "#9C4A2A"], ["brick red", "#A33B32"],
  ["crimson", "#B32D3C"], ["rose", "#D98E9B"], ["blush pink", "#EBC3C0"],
  ["amber", "#E3A44E"], ["golden ochre", "#C99A3F"], ["mustard", "#B48A2A"],
  ["olive", "#6E6B3A"], ["forest green", "#2F5236"], ["sage green", "#93A48B"],
  ["moss green", "#4E6B4A"], ["teal", "#2C6E6B"], ["cyan", "#4FA8B5"],
  ["sky blue", "#A0C4D8"], ["steel blue", "#5F82A0"], ["navy", "#22314D"],
  ["indigo", "#37427A"], ["violet", "#6E5AA0"], ["plum", "#5C3A52"],
  ["mauve", "#A98BA0"], ["warm wood", "#C08B5C"], ["oak", "#A87A4E"],
  ["concrete", "#B5B2AC"], ["stone grey", "#A9A49B"], ["slate", "#54606A"],
  ["copper", "#A9663D"], ["bronze", "#8A6A3F"], ["glass green", "#A8C4BD"]
];

const HEX_RE = /^#?([0-9a-f]{3}|[0-9a-f]{6})$/i;

function normalizeHex(value) {
  const raw = String(value || "").trim();
  if (!HEX_RE.test(raw)) return null;
  let hex = raw.startsWith("#") ? raw.slice(1) : raw;
  if (hex.length === 3) hex = hex.split("").map((c) => c + c).join("");
  return `#${hex.toUpperCase()}`;
}

function hslToHex(h, s, l) {
  const hue = ((h % 360) + 360) % 360 / 360;
  const sat = Math.min(1, Math.max(0, s / 100));
  const lig = Math.min(1, Math.max(0, l / 100));
  const q = lig < 0.5 ? lig * (1 + sat) : lig + sat - lig * sat;
  const p = 2 * lig - q;
  const channel = (t) => {
    let x = t;
    if (x < 0) x += 1;
    if (x > 1) x -= 1;
    if (x < 1 / 6) return p + (q - p) * 6 * x;
    if (x < 1 / 2) return q;
    if (x < 2 / 3) return p + (q - p) * (2 / 3 - x) * 6;
    return p;
  };
  const to180 = (v) => Math.round(v * 255).toString(16).padStart(2, "0");
  return `#${to180(channel(hue + 1 / 3))}${to180(channel(hue))}${to180(channel(hue - 1 / 3))}`.toUpperCase();
}

/* colour temperature: black-body approximation, 2000K amber → 10000K blue */
function kelvinToHex(kelvin) {
  const temp = Math.min(40000, Math.max(1000, Number(kelvin) || 6500)) / 100;
  const clamp = (v) => Math.max(0, Math.min(255, Math.round(v)));
  let r;
  let g;
  let b;
  if (temp <= 66) {
    r = 255;
    g = 99.4708025861 * Math.log(temp) - 161.1195681661;
    b = temp <= 19 ? 0 : 138.5177312231 * Math.log(temp - 10) - 305.0447927307;
  } else {
    r = 329.698727446 * (temp - 60) ** -0.1332047592;
    g = 288.1221695283 * (temp - 60) ** -0.0755148492;
    b = 255;
  }
  return `#${[r, g, b].map((v) => clamp(v).toString(16).padStart(2, "0")).join("")}`.toUpperCase();
}

/* "#fff", "rgb(192, 139, 92)", "hsl(30, 50%, 55%)", "5600K" → "#C08B5C" */
function parseColorValue(value) {
  const raw = String(value || "").trim();
  const hex = normalizeHex(raw);
  if (hex) return hex;

  const kelvin = raw.match(/^(\d{4,5})\s*k$/i);
  if (kelvin) return kelvinToHex(Number(kelvin[1]));

  const rgb = raw.match(/^rgba?\(\s*(\d{1,3})\s*[, ]\s*(\d{1,3})\s*[, ]\s*(\d{1,3})/i);
  if (rgb) {
    const parts = rgb.slice(1, 4).map((n) => Math.min(255, Number(n)));
    return `#${parts.map((n) => n.toString(16).padStart(2, "0")).join("")}`.toUpperCase();
  }

  const hsl = raw.match(/^hsla?\(\s*(-?[\d.]+)\s*(?:deg)?\s*[, ]\s*([\d.]+)%?\s*[, ]\s*([\d.]+)%?/i);
  if (hsl) return hslToHex(Number(hsl[1]), Number(hsl[2]), Number(hsl[3]));
  return null;
}

function hexToRgb(hex) {
  const h = normalizeHex(hex);
  if (!h) return null;
  return [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
}

function nearestColorName(hex) {
  const rgb = hexToRgb(hex);
  if (!rgb) return null;
  let best = null;
  let bestDist = Infinity;
  COLOR_NAMES.forEach(([name, ref]) => {
    const r = hexToRgb(ref);
    const dist = (rgb[0] - r[0]) ** 2 + (rgb[1] - r[1]) ** 2 + (rgb[2] - r[2]) ** 2;
    if (dist < bestDist) {
      bestDist = dist;
      best = name;
    }
  });
  return best;
}

/* ── schema ───────────────────────────────────────────── */

const SCHEMA = [
  {
    id: "general",
    fields: [
      { key: "category", type: "text", label: "general.category", ph: "general.category.ph" },
      { key: "building_type", type: "text", label: "general.buildingType", ph: "general.buildingType.ph" },
      { key: "design_style", type: "text", label: "general.designStyle", ph: "general.designStyle.ph" },
      { key: "materials_and_textures", type: "list", span: true, label: "general.materials", ph: "general.materials.ph" },
      { key: "detail_level", type: "text", span: true, label: "general.detailLevel", ph: "general.detailLevel.ph" },
      { key: "mood", type: "text", label: "general.mood", ph: "general.mood.ph" },
      { key: "special_notes", type: "list", span: true, label: "general.specialNotes", ph: "general.specialNotes.ph" }
    ]
  },
  {
    id: "subjects",
    fields: [
      { key: "subject", type: "text", label: "subjects.subject", ph: "subjects.subject.ph" },
      { key: "outfit", type: "text", label: "subjects.outfit", ph: "subjects.outfit.ph" },
      { key: "expression", type: "text", label: "subjects.expression", ph: "subjects.expression.ph" },
      { key: "pose_and_action", type: "textarea", rows: 2, span: true, label: "subjects.poseAndAction", ph: "subjects.poseAndAction.ph" }
    ]
  },
  {
    id: "environment",
    fields: [
      { key: "location", type: "text", span: true, label: "environment.location", ph: "environment.location.ph" },
      { key: "weather", type: "text", label: "environment.weather", ph: "environment.weather.ph" },
      { key: "time_of_day", type: "text", label: "environment.timeOfDay", ph: "environment.timeOfDay.ph" },
      { key: "entourage", type: "list", span: true, label: "environment.entourage", ph: "environment.entourage.ph" }
    ]
  },
  {
    id: "camera",
    fields: [
      { key: "shot_type", type: "text", label: "camera.shotType", ph: "camera.shotType.ph" },
      { key: "camera_angle", type: "text", label: "camera.angle", ph: "camera.angle.ph" },
      { key: "lens", type: "text", span: true, label: "camera.lens", ph: "camera.lens.ph" },
      { key: "camera_type", type: "text", label: "camera.cameraType", ph: "camera.cameraType.ph" },
      { key: "height", type: "text", label: "camera.height", ph: "camera.height.ph" },
      { key: "aspect_ratio", type: "text", label: "camera.aspectRatio", ph: "16:9", list: "aspectRatios" },
      { key: "framing", type: "text", span: true, label: "camera.framing", ph: "camera.framing.ph" },
      { key: "focal_point", type: "text", label: "camera.focalPoint", ph: "camera.focalPoint.ph" },
      { key: "depth_of_field", type: "text", label: "camera.depthOfField", ph: "camera.depthOfField.ph" }
    ]
  },
  {
    id: "lighting",
    fields: [
      { key: "light_source", type: "text", label: "lighting.lightSource", ph: "lighting.lightSource.ph" },
      { key: "direction", type: "text", label: "lighting.direction", ph: "lighting.direction.ph" },
      { key: "color_palette", type: "colors", span: true, label: "lighting.colorPalette", ph: "lighting.colorPalette.ph" },
      { key: "color_grading", type: "text", span: true, label: "lighting.colorGrading", ph: "lighting.colorGrading.ph" }
    ]
  },
  {
    id: "post_processing",
    fields: [
      { key: "atmosphere", type: "list", span: true, label: "post.atmosphere", ph: "post.atmosphere.ph" },
      { key: "color_contrast", type: "list", span: true, label: "post.color", ph: "post.color.ph" },
      { key: "glow_flare", type: "list", span: true, label: "post.glow", ph: "post.glow.ph" },
      { key: "grain", type: "list", span: true, label: "post.grain", ph: "post.grain.ph" },
      { key: "vignetting", type: "list", span: true, label: "post.vignette", ph: "post.vignette.ph" }
    ]
  },
  {
    id: "inpaint",
    fields: [
      { key: "action", type: "text", label: "inpaint.action", ph: "inpaint.action.ph", list: "inpaintActions" },
      { key: "enabled", type: "text", label: "inpaint.enabled", ph: "true" },
      { key: "target", type: "text", span: true, label: "inpaint.target", ph: "inpaint.target.ph" },
      { key: "location", type: "text", label: "inpaint.location", ph: "inpaint.location.ph" },
      { key: "value", type: "text", span: true, label: "inpaint.value", ph: "inpaint.value.ph" },
      { key: "attribute", type: "text", label: "inpaint.attribute", ph: "inpaint.attribute.ph" },
      { key: "details", type: "textarea", rows: 2, span: true, label: "inpaint.details", ph: "inpaint.details.ph" },
      { key: "infill", type: "textarea", rows: 2, span: true, label: "inpaint.infill", ph: "inpaint.infill.ph" },
      { key: "reference", type: "text", label: "inpaint.reference", ph: "inpaint.reference.ph" },
      { key: "lighting", type: "textarea", rows: 2, span: true, label: "inpaint.lighting", ph: "inpaint.lighting.ph" },
      { key: "perspective_and_depth", type: "textarea", rows: 2, span: true, label: "inpaint.perspective", ph: "inpaint.perspective.ph" },
      { key: "realism", type: "textarea", rows: 2, span: true, label: "inpaint.realism", ph: "inpaint.realism.ph" },
      { key: "keep_unchanged", type: "list", span: true, label: "inpaint.keepUnchanged", ph: "inpaint.keepUnchanged.ph" }
    ]
  },

  {
    id: "other",
    fields: [
      { key: "text_in_image", type: "text", span: true, label: "other.textInImage", ph: "other.textInImage.ph" },
      { key: "references", type: "list", span: true, label: "other.references", ph: "other.references.ph" },
      { key: "notes", type: "textarea", rows: 3, span: true, label: "other.notes", ph: "other.notes.ph" }
    ]
  }
];

const PRESERVE_SECTION = {
  general: ["preserve original project brief"],
  scene: ["preserve original scene"],
  subjects: ["preserve original subject identity"],
  environment: ["preserve original environment"],
  camera: ["preserve original camera setup"],
  lighting: ["preserve original lighting"],
  style: ["preserve original style"],
  exclude: ["preserve original exclusion list"],
  other: ["preserve original extra instructions"]
};

const PRESERVE_FIELD = {
  "general.category": ["preserve original category"],
  "general.building_type": ["preserve original building type"],
  "general.design_style": ["preserve original design style"],
  "general.mood": ["preserve original mood"],
  "environment.location": ["preserve original location"],
  "environment.weather": ["preserve original weather"],
  "environment.time_of_day": ["preserve original time of day"],
  "environment.entourage": ["preserve original entourage"],
  "camera.framing": ["preserve original framing"],
  "camera.focal_point": ["preserve original focal point"],
  "camera.depth_of_field": ["preserve original depth of field"],
  "camera.camera_type": ["preserve original camera type"],
  "camera.angle": ["preserve original camera angle"],
  "camera.lens": ["preserve original lens"],
  "camera.height": ["preserve original camera height"],
  "camera.shot_type": ["preserve original shot type"],
  "lighting.light_source": ["preserve original light source"],
  "lighting.direction": ["preserve original light direction"],
  "lighting.color_palette": ["preserve original colour palette"],
  "lighting.color_grading": ["preserve original colour grading"],
  "general.materials_and_textures": ["preserve original materials and textures"],
  "general.detail_level": ["preserve original detail level"],
  "other.text_in_image": ["preserve original text in image"],
  other: ["preserve original reference notes"]
};

/* ── i18n ─────────────────────────────────────────────── */

const I18N = {
  en: {
    "app.subtitle": "SHOT SHEET → STRUCTURED PROMPT",
    "col.shots": "Shots",
    "col.outline": "Outline",
    "col.tags": "Tags",
    "tags.hint": "Pick a key in the tree. Tap a tag, or type a value and press Add — it becomes a chip on that key.",
    "tags.none": "Select a field first.",
    "tree.always": "always",
    "tree.expand": "Expand or collapse",
    "tree.toggleTip": "Include in prompt",
    "tree.lockTip": "Preserve — lock this value",
    "btn.json": "JSON",
    "btn.json.title": "Export the shot as JSON",
    "tags.noPresets": "No preset tags for this key yet — type a value below.",
    "tags.newPlaceholder": "New value",
    "tags.levelsHint": "Pick a level, then type what it applies to: the tag keeps both.",
    "tags.levelNone": "Level: none",
    "tags.levelTip": "Prefix the tag with an intensity level",
    "tags.colorTip": "Colour temperature (2000-10000K)",
    "tags.wheelTip": "Colour wheel (or type #hex, rgb(...), hsl(...))",
    "tags.temperature": "Colour temperature",
    "msg.tagAdded": "Value tag added.",
    "msg.tagSaved": "Tag updated.",
    "msg.tagDeleted": "Tag removed.",
    "tags.editTip": "Edit this tag — change its text or add an illustration",
    "tags.imageUrl": "Image URL (or pick a file)",
    "tags.pickImage": "Pick image",
    "tags.clearImage": "Clear image",
    "tags.restore": "↺ Defaults",
    "tags.restoreTip": "Restore the built-in tag list for this key",
    "msg.tagsRestored": "Tag list restored to defaults.",
    "role.signIn": "Guest",
    "role.admin": "Admin",
    "role.tip": "Session only — edits vanish when you close the tab. Sign in to save.",
    "role.signOutTip": "Signed in — edits are saved. Click to go back to session only.",
    "role.title": "Admin access",
    "role.note": "Visitors can edit in this session only — close the tab and it is gone. Sign in to save permanently.",
    "role.placeholder": "Password",
    "role.wrong": "Wrong password.",
    "role.unlock": "Unlock",
    "role.cancel": "Cancel",
    "role.signedIn": "Admin mode — editing unlocked.",
    "role.signedOut": "Back to read-only.",
    "role.sessionOnly": "session only, not saved",
    "role.badgeSession": "Guest — your shots and tags stay on this machine",
    "role.badgeSaved": "Admin — changes are saved",
    "role.lockedMsg": "Read-only mode — unlock admin to edit.",
    "btn.save": "Save",
    "btn.cancel": "Cancel",
    "col.output": "Output",
    "btn.reset": "Reset",
    "btn.yaml": "YAML",
    "drop.preview": "Preview",
    "preview.close": "Close",
    "drop.copy": "Copy",
    "drop.save": "Save as file",
    "btn.reset.title": "Discard your edits and restore the built-in shots",
    "btn.import": "Import",
    "btn.prompt": "RePrompt",
    "btn.prompt.title": "Copy the opening instruction followed by the blank field skeleton",
    "tabs.addTitle": "New tab",
    "tabs.addNote": "The tab is a top-level section of the YAML.",
    "tabs.key": "Key",
    "tabs.name": "Tab name",
    "tabs.layout": "Layout",
    "tabs.addTip": "Add section",
    "palette.title": "Default sections",
    "search.ph": "Search fields or tags",
    "chip.edit": "Edit this value",
    "tree.collapseAll": "Collapse all",
    "tree.expandAll": "Expand all",
    "palette.fields": "fields",
    "palette.added": "Section added",
    "tabs.removeTip": "Remove this tab",
    "tabs.confirmRemove": "Remove the tab",
    "tabs.removed": "Tab removed.",
    "tabs.added": "Tab added.",
    "tabs.needKey": "The key is required.",
    "tabs.keyLetter": "The key must start with a letter.",
    "tabs.keyTaken": "The key is already used:",
    "sec.fields": "Fields",
    "obj.needOne": "Keep at least one object of this type.", "btn.addObject": "Add object", "fields.layout": "Layout",
    "fields.layoutSingle": "One group of fields",
    "fields.layoutCards": "Many groups (01, 02, …)",
    "fields.layoutOps": "Many operations (inpaint)",
    "fields.colKey": "Key",
    "fields.colName": "Label",
    "fields.colType": "Type",
    "fields.colGroup": "Object type (blank = loose field)",
    "fields.group": "Nested object (blank = directly in the section)",
    "fields.groupNone": "in the section",
    "fields.title": "Section fields",
    "fields.note": "Add, rename or remove the keys of this section. Applies to every shot.",
    "fields.addRow": "Add field",
    "fields.moveUp": "Move up",
    "fields.moveDown": "Move down",
    "fields.dragTip": "Drag to reorder",
    "fields.reorderHint": "The order of the rows is the order of the fields: use ▲▼ or drag with ⋮⋮.",
    "fields.openTip": "Edit the fields of this section",
    "fields.namePh": "Display name",
    "fields.typeText": "Text",
    "fields.typeTextarea": "Long text",
    "fields.typeList": "List",
    "fields.saved": "Fields saved.",
    "fields.needOne": "A section needs at least one field.",
    "fields.duplicate": "Duplicate key:",
    "prompt.title": "Opening instruction",
    "prompt.note": "This line is written above the YAML whenever you copy or export the prompt. Admin only.",
    "prompt.save": "Save",
    "msg.promptCopied": "Prompt copied with the opening line.",
    "msg.instructionSaved": "Opening instruction saved.",
    "btn.import.title": "Load prompt .json or .yaml files",
    "btn.copy": "Copy",
    "btn.copy.title": "Copy the active shot in the current view",
    "btn.preview.title": "Preview the shot as YAML or JSON",
    "btn.download": "Download",
    "btn.download.title": "Download the active shot in the current view",
    "btn.addShot": "Add shot",
    "btn.addSubject": "Add subject",
    "btn.addGroup": "Add group",
    "btn.add": "Add",
    "btn.remove": "Remove",
    "btn.resetPalette": "Default palette",
    "status.tip": "Ctrl / ⌘ + S downloads",
    "hint.alwaysEmitted": "always emitted",
    "switch.inOutput": "In output",
    "hint.toggleOff": "off = omitted",
    "hint.preserve": "Lock a section or a field to emit it as “Preserve Original”.",
    "hint.noDuplicates": "Each idea lives in one section only — angle in Camera, layering in Composition, aesthetic in Style, output quality in Rendering.",
    "card.sections": "Sections in output",
    "empty.noShots": "No shots yet. Add one to start.",
    "empty.noItems": "No items yet.",
    "empty.noSubjects": "No subjects yet.",
    "sec.general": "General",
    "general.category": "Category",
    "general.category.ph": "architecture, interior, masterplan, landscape…",
    "general.buildingType": "Building type",
    "general.buildingType.ph": "residential, school, factory, office, hotel…",
    "general.designStyle": "Design style",
    "general.specialNotes": "Special notes",
    "post.atmosphere": "Atmosphere",
    "post.atmosphere.ph": "volumetric fog, god rays…",
    "post.color": "Colour & contrast",
    "post.color.ph": "teal and orange, crushed blacks…",
    "post.glow": "Glow & flare",
    "post.glow.ph": "lens flare, bloom…",
    "post.grain": "Grain & cleanliness",
    "post.grain.ph": "35mm film grain, clean render…",
    "post.vignette": "Vignetting",
    "post.vignette.ph": "vignette…",
    "general.designStyle.ph": "classical, modern, minimalist, brutalist…",
    "general.specialNotes.ph": "rules the prompt must respect: branding, do-nots, fixed props…",
    "sec.subjects": "Subjects",
    "sec.environment": "Environment",
    "sec.camera": "Camera",
    "sec.lighting": "Lighting",
    "sec.style": "Style",
    "sec.post_processing": "Post-processing",
    "sec.inpaint": "Inpaint",
    "inpaint.action": "Action",
    "inpaint.action.ph": "replace / add / remove / modify",
    "inpaint.enabled": "Enabled",
    "inpaint.target": "Target",
    "inpaint.target.ph": "the object to change, e.g. the blue denim jacket",
    "inpaint.location": "Location",
    "inpaint.location.ph": "center foreground",
    "inpaint.value": "Value",
    "inpaint.value.ph": "what it becomes",
    "inpaint.attribute": "Attribute",
    "inpaint.attribute.ph": "material and colour",
    "inpaint.details": "Details",
    "inpaint.details.ph": "texture, folds, scale hints",
    "inpaint.infill": "Infill",
    "inpaint.infill.ph": "what fills the hole left by the removal",
    "inpaint.reference": "Reference",
    "inpaint.reference.ph": "image_2",
    "inpaint.lighting": "Lighting",
    "inpaint.lighting.ph": "match original lighting direction and colour temperature",
    "inpaint.perspective": "Perspective & depth",
    "inpaint.perspective.ph": "keep camera angle, focal length, bokeh",
    "inpaint.realism": "Realism",
    "inpaint.realism.ph": "seamless blending, contact shadows, reflections",
    "inpaint.keepUnchanged": "Keep unchanged",
    "inpaint.keepUnchanged.ph": "faces, composition, colour grading",
    "inpaint.globalIntegration": "Global integration",
    "inpaint.preservation": "Preservation",
    "inpaint.addOperation": "Add operation",
    "inpaint.needOne": "Keep at least one operation.",
    "sec.exclude": "Exclude",
    "sec.other": "Other / Ref",
    "shot.renameTip": "Click ✎ or double-click the name to rename",
    "shot.duplicateTip": "Duplicate this shot",
    "shots.defaults": "Default shots",
    "shots.mine": "My shots",
    "shots.defaultsHint": "The admin's stock shots.",
    "shots.addDefault": "Add a default shot",
    "shots.toDefaults": "Move to default shots",
    "shots.toMine": "Move to my shots",
    "shots.moved": "Shot moved",
    "shots.reordered": "Shot order saved",
    "shots.addPreview": "Add a preview image",
    "shots.changePreview": "Change the preview image",
    "shots.removePreview": "Remove the preview image",
    "shots.previewSaved": "Preview saved",
    "shots.previewRemoved": "Preview removed",
    "shots.shipDefaults": "Save the default deck to a file",
    "shots.shipped": "Default deck exported",
    "shots.pushTip": "Commit the default deck to the repo",
    "shots.pushing": "Pushing the default deck…",
    "shots.pushed": "Default deck pushed",
    "shots.pushFailed": "Push failed:",
    "shots.tokenPrompt": "GitHub token with contents:write for this repo (stored on this machine only)",
    "shots.autoOn": "Auto-push is on — click to turn off",
    "shots.autoOff": "Auto-push is off — click to turn on",
    "shots.autoEnabled": "Auto-push on",
    "shots.autoDisabled": "Auto-push off",
    "shots.mineHint": "Shots you add live on this machine only.",
    "msg.duplicatedShot": "Shot duplicated.",
    "meta.name": "Name",
    "meta.name.ph": "Golden hour portrait",
    "camera.aspectRatio": "Aspect ratio",
            "general.materials": "Materials & textures",
    "general.materials.ph": "exposed concrete, warm oak, brushed brass…",
    "general.mood": "Mood / atmosphere",
    "general.mood.ph": "calm, tense, nostalgic…",
    "subjects.subject": "Subject",
    "subjects.subject.ph": "who or what is the focus",
    "subjects.outfit": "Outfit",
    "subjects.outfit.ph": "clothing, materials, colours",
    "subjects.poseAndAction": "Pose & action",
    "subjects.poseAndAction.ph": "standing three-quarter, one hand on the railing…",
    "subjects.expression": "Expression",
    "subjects.expression.ph": "smiling, pensive, neutral…",
    "environment.location": "Location",
    "environment.location.ph": "tropical garden by the street, wet plaza…",
    "environment.weather": "Weather",
    "environment.weather.ph": "clear, overcast, light rain…",
    "environment.timeOfDay": "Time of day",
    "environment.timeOfDay.ph": "golden hour, noon, night…",
    "environment.entourage": "Entourage",
    "environment.entourage.ph": "walking pedestrians, passing cars…",
    "camera.framing": "Framing & layout",
    "camera.framing.ph": "rule of thirds, subject right of centre, layered planes…",
    "camera.focalPoint": "Focal point",
    "camera.focalPoint.ph": "the glass facade, the subject's hands…",
    "camera.depthOfField": "Depth of field",
    "camera.depthOfField.ph": "shallow, deep, foreground bokeh…",
    "camera.cameraType": "Camera type",
    "camera.cameraType.ph": "DSLR, medium format, drone…",
    "camera.angle": "Camera angle",
    "camera.angle.ph": "low angle looking up, eye level…",
    "camera.lens": "Lens",
    "camera.lens.ph": "tilt-shift, macro, anamorphic…",
    "camera.height": "Camera height",
    "camera.height.ph": "1.6 m, 12 m drone…",
    "camera.shotType": "Shot type",
    "camera.shotType.ph": "wide, medium, close-up…",
    "lighting.lightSource": "Light source",
    "lighting.lightSource.ph": "soft daylight, tungsten lamp, neon…",
    "lighting.direction": "Light direction",
    "lighting.direction.ph": "side light, backlit, top-down…",
    "lighting.colorGrading": "Colour grading",
    "lighting.colorGrading.ph": "warm Kodak Portra 400 tones, muted earthy palette, high-contrast desaturated…",
    "lighting.colorPalette": "Colour palette",
    "lighting.colorPalette.ph": "pick a colour",
    "general.detailLevel": "Detail treatment",
    "general.detailLevel.ph": "micro-textures on stone and plaster…",
    "exclude.items": "Excluded elements",
    "exclude.items.ph": "distorted perspective, warped verticals…",
    "other.textInImage": "Text in image",
    "other.textInImage.ph": "exact wording to render",
    "other.references": "Reference links",
    "other.references.ph": "https://…",
    "other.notes": "Notes",
    "other.notes.ph": "anything else the model should know",
    "msg.ready": "Ready.",
    "msg.restored": "Restored your last session from this browser.",
    "msg.addedShot": "Added a shot.",
    "msg.removedShot": "Removed a shot.",
    "msg.onlyOneShot": "At least one shot is required.",
    "msg.addedSubject": "Added a subject.",
    "msg.removedSubject": "Removed a subject.",
    "msg.locked": "Locked — emitted as “Preserve Original”.",
    "msg.unlocked": "Unlocked — no longer preserved.",
    "msg.included": "Included in output.",
    "msg.excluded": "Omitted from output.",
    "msg.copied": "Copied to clipboard.",
    "msg.copiedToast": "Copied",
    "msg.copyBlocked": "Browser blocked clipboard access.",
    "msg.downloaded": "Downloaded",
    "msg.downloadToast": "Downloading",
    "msg.imported": "Imported shot(s) from file.",
    "msg.importFailed": "Could not import",
    "msg.savedFailed": "Could not save locally — storage is full or blocked.",
    "msg.resetConfirm": "Discard your edits and restore the built-in shots?",
    "msg.reset": "Restored the built-in shots.",
    "msg.viewJson": "Output shown as JSON.",
    "msg.viewYaml": "Output shown as YAML.",
    "msg.addedItem": "Added an item.",
    "msg.paletteReset": "Palette restored to defaults.",
    "msg.badColor": "That is not a valid hex colour.",
    "keys": "keys"
  },
  vi: {
    "app.subtitle": "BẢNG SHOT → PROMPT CÓ CẤU TRÚC",
    "col.shots": "Danh sách shot",
    "col.outline": "Cấu trúc",
    "col.tags": "Thẻ gợi ý",
    "tags.hint": "Chọn một khoá ở cột cấu trúc. Bấm thẻ, hoặc nhập giá trị rồi bấm Thêm — giá trị thành thẻ trên khoá đó.",
    "tags.none": "Chọn một trường trước.",
    "tree.always": "luôn có",
    "tree.expand": "Mở hoặc thu gọn",
    "tree.toggleTip": "Đưa vào prompt",
    "tree.lockTip": "Giữ nguyên — khoá giá trị này",
    "btn.json": "JSON",
    "btn.json.title": "Xuất shot ra JSON",
    "tags.noPresets": "Chưa có tag sẵn cho khoá này — nhập giá trị ở dưới.",
    "tags.newPlaceholder": "Giá trị mới",
    "tags.levelsHint": "Chọn mức, rồi nhập tính chất: thẻ tạo ra giữ cả hai.",
    "tags.levelNone": "Mức: không",
    "tags.levelTip": "Gắn mức độ vào trước thẻ",
    "tags.colorTip": "Nhiệt độ màu (2000-10000K)",
    "tags.wheelTip": "Bảng màu (hoặc gõ #hex, rgb(...), hsl(...))",
    "tags.temperature": "Nhiệt độ màu",
    "msg.tagAdded": "Đã thêm tag giá trị.",
    "msg.tagSaved": "Đã cập nhật tag.",
    "msg.tagDeleted": "Đã xoá tag.",
    "tags.editTip": "Sửa tag này — đổi nội dung hoặc thêm ảnh minh hoạ",
    "tags.imageUrl": "URL ảnh (hoặc chọn tệp)",
    "tags.pickImage": "Chọn ảnh",
    "tags.clearImage": "Xoá ảnh",
    "tags.restore": "↺ Mặc định",
    "tags.restoreTip": "Khôi phục danh sách tag gốc cho khoá này",
    "msg.tagsRestored": "Đã khôi phục danh sách tag gốc.",
    "role.signIn": "Khách",
    "role.admin": "Quản trị",
    "role.tip": "Chỉ trong phiên — đóng tab là mất. Đăng nhập để lưu lâu dài.",
    "role.signOutTip": "Đã đăng nhập — thay đổi được lưu. Bấm để về chế độ chỉ trong phiên.",
    "role.title": "Quyền quản trị",
    "role.note": "Khách chỉ sửa được trong phiên này — đóng tab là mất. Đăng nhập để lưu lâu dài.",
    "role.placeholder": "Mật khẩu",
    "role.wrong": "Sai mật khẩu.",
    "role.unlock": "Mở khoá",
    "role.cancel": "Huỷ",
    "role.signedIn": "Đã vào quyền quản trị — được chỉnh sửa.",
    "role.signedOut": "Đã về chế độ chỉ đọc.",
    "role.sessionOnly": "chỉ trong phiên, chưa lưu",
    "role.badgeSession": "Khách — shot và tag của bạn lưu trên máy này",
    "role.badgeSaved": "Quản trị — thay đổi được lưu",
    "role.lockedMsg": "Chế độ chỉ đọc — mở khoá quản trị để sửa.",
    "btn.save": "Lưu",
    "btn.cancel": "Huỷ",
    "col.output": "Kết quả",
    "btn.reset": "Khôi phục",
    "btn.yaml": "YAML",
    "drop.preview": "Xem trước",
    "preview.close": "Đóng",
    "drop.copy": "Sao chép",
    "drop.save": "Lưu thành tệp",
    "btn.reset.title": "Bỏ các thay đổi và khôi phục các shot có sẵn",
    "btn.import": "Nhập tệp",
    "btn.prompt": "RePrompt",
    "btn.prompt.title": "Chép câu lệnh mở đầu kèm bộ khung tên các trường",
    "tabs.addTitle": "Tab mới",
    "tabs.addNote": "Tab là một mục cấp cao trong YAML.",
    "tabs.key": "Khoá",
    "tabs.name": "Tên tab",
    "tabs.layout": "Bố cục",
    "tabs.addTip": "Thêm mục",
    "palette.title": "Mục mặc định",
    "search.ph": "Tìm field hoặc tag",
    "chip.edit": "Sửa giá trị này",
    "tree.collapseAll": "Thu gọn tất cả",
    "tree.expandAll": "Mở tất cả",
    "palette.fields": "trường",
    "palette.added": "Đã thêm mục",
    "tabs.removeTip": "Xoá tab này",
    "tabs.confirmRemove": "Xoá tab",
    "tabs.removed": "Đã xoá tab.",
    "tabs.added": "Đã thêm tab.",
    "tabs.needKey": "Cần nhập khoá.",
    "tabs.keyLetter": "Khoá phải bắt đầu bằng chữ cái.",
    "tabs.keyTaken": "Khoá đã tồn tại:",
    "sec.fields": "Các field lẻ",
    "obj.needOne": "Cần giữ ít nhất một object loại này.", "btn.addObject": "Thêm object", "fields.layout": "Bố cục",
    "fields.layoutSingle": "Một nhóm trường",
    "fields.layoutCards": "Nhiều nhóm (01, 02, …)",
    "fields.layoutOps": "Nhiều thao tác (inpaint)",
    "fields.colKey": "Khoá",
    "fields.colName": "Tên",
    "fields.colType": "Kiểu",
    "fields.colGroup": "Loại object (trống = field lẻ)",
    "fields.group": "Object lồng (trống = nằm ngay trong mục)",
    "fields.groupNone": "trong mục",
    "fields.title": "Các trường của mục",
    "fields.note": "Thêm, đổi tên hoặc bỏ các khoá của mục này. Áp dụng cho mọi shot.",
    "fields.addRow": "Thêm trường",
    "fields.moveUp": "Đưa lên",
    "fields.moveDown": "Đưa xuống",
    "fields.dragTip": "Kéo để đổi vị trí",
    "fields.reorderHint": "Thứ tự các dòng là thứ tự các trường: dùng ▲▼ hoặc kéo bằng ⋮⋮.",
    "fields.openTip": "Sửa các trường của mục này",
    "fields.namePh": "Tên hiển thị",
    "fields.typeText": "Chữ",
    "fields.typeTextarea": "Đoạn văn",
    "fields.typeList": "Danh sách",
    "fields.saved": "Đã lưu các trường.",
    "fields.needOne": "Một mục cần ít nhất một trường.",
    "fields.duplicate": "Khoá bị trùng:",
    "prompt.title": "Câu lệnh mở đầu",
    "prompt.note": "Câu này được chèn lên trên YAML mỗi khi chép hoặc xuất prompt. Chỉ quản trị sửa được.",
    "prompt.save": "Lưu",
    "msg.promptCopied": "Đã chép prompt kèm câu lệnh mở đầu.",
    "msg.instructionSaved": "Đã lưu câu lệnh mở đầu.",
    "btn.import.title": "Nạp tệp prompt .json hoặc .yaml",
    "btn.copy": "Sao chép",
    "btn.copy.title": "Sao chép shot đang chọn theo định dạng đang xem",
    "btn.preview.title": "Xem trước shot ở dạng YAML hoặc JSON",
    "btn.download": "Tải xuống",
    "btn.download.title": "Tải shot đang chọn theo định dạng đang xem",
    "btn.addShot": "Thêm shot",
    "btn.addSubject": "Thêm đối tượng",
    "btn.addGroup": "Thêm nhóm",
    "btn.add": "Thêm",
    "btn.remove": "Xoá",
    "btn.resetPalette": "Bảng màu mặc định",
    "status.tip": "Ctrl / ⌘ + S để tải xuống",
    "hint.alwaysEmitted": "luôn có trong kết quả",
    "switch.inOutput": "Có trong kết quả",
    "hint.toggleOff": "tắt = bỏ khỏi kết quả",
    "hint.preserve": "Khoá một mục hoặc một trường để xuất thành “Preserve Original”.",
    "hint.noDuplicates": "Mỗi ý chỉ nằm ở một mục — góc máy ở Camera, lớp cảnh ở Bố cục, thẩm mỹ ở Phong cách, chất lượng ở Kết xuất.",
    "card.sections": "Các mục trong kết quả",
    "empty.noShots": "Chưa có shot nào. Bấm Thêm shot để bắt đầu.",
    "empty.noItems": "Chưa có mục nào.",
    "empty.noSubjects": "Chưa có đối tượng nào.",
    "sec.general": "Tổng quát",
    "general.category": "Thể loại",
    "general.category.ph": "kiến trúc, nội thất, quy hoạch, cảnh quan…",
    "general.buildingType": "Loại công trình",
    "general.buildingType.ph": "nhà ở, trường học, nhà máy, văn phòng, khách sạn…",
    "general.designStyle": "Phong cách",
    "general.specialNotes": "Lưu ý đặc biệt",
    "post.atmosphere": "Hiệu ứng không khí",
    "post.atmosphere.ph": "sương thể tích, tia sáng…",
    "post.color": "Bảng màu & Tương phản",
    "post.color.ph": "teal and orange, đen đặc…",
    "post.glow": "Hiệu ứng ánh sáng quang học",
    "post.glow.ph": "lens flare, bloom…",
    "post.grain": "Chất hạt bề mặt",
    "post.grain.ph": "hạt phim 35mm, render sạch…",
    "post.vignette": "Tối góc",
    "post.vignette.ph": "tối 4 góc khung hình…",
    "general.designStyle.ph": "cổ điển, hiện đại, tối giản, brutalist…",
    "general.specialNotes.ph": "điều bắt buộc phải theo: nhận diện thương hiệu, điều cấm, đạo cụ cố định…",
    "sec.subjects": "Đối tượng",
    "sec.environment": "Môi trường",
    "sec.camera": "Máy ảnh",
    "sec.lighting": "Ánh sáng",
    "sec.style": "Phong cách",
    "sec.post_processing": "Hậu kỳ",
    "sec.inpaint": "Sửa ảnh (Inpaint)",
    "inpaint.action": "Thao tác",
    "inpaint.action.ph": "replace / add / remove / modify",
    "inpaint.enabled": "Bật",
    "inpaint.target": "Đối tượng",
    "inpaint.target.ph": "vật thể cần đổi, ví dụ áo denim xanh của người giữa",
    "inpaint.location": "Vị trí",
    "inpaint.location.ph": "tiền cảnh giữa",
    "inpaint.value": "Giá trị",
    "inpaint.value.ph": "thứ thay thế vào",
    "inpaint.attribute": "Thuộc tính",
    "inpaint.attribute.ph": "chất liệu và màu",
    "inpaint.details": "Chi tiết",
    "inpaint.details.ph": "vân bề mặt, nếp gấp, tỉ lệ",
    "inpaint.infill": "Lấp chỗ trống",
    "inpaint.infill.ph": "thứ lấp vào chỗ vừa xoá",
    "inpaint.reference": "Ảnh tham chiếu",
    "inpaint.reference.ph": "image_2",
    "inpaint.lighting": "Ánh sáng",
    "inpaint.lighting.ph": "bám hướng sáng, nhiệt màu và cường độ gốc",
    "inpaint.perspective": "Phối cảnh & độ sâu",
    "inpaint.perspective.ph": "giữ góc máy, tiêu cự, bokeh nền",
    "inpaint.realism": "Chân thực",
    "inpaint.realism.ph": "hoà khớp mượt, bóng đổ tiếp xúc, phản xạ bề mặt",
    "inpaint.keepUnchanged": "Giữ nguyên",
    "inpaint.keepUnchanged.ph": "khuôn mặt, bố cục, màu phim",
    "inpaint.globalIntegration": "Hoà hợp toàn cảnh",
    "inpaint.preservation": "Bảo toàn",
    "inpaint.addOperation": "Thêm thao tác",
    "inpaint.needOne": "Cần giữ ít nhất một thao tác.",
    "sec.exclude": "Loại trừ",
    "sec.other": "Khác / Tham chiếu",
    "shot.renameTip": "Bấm ✎ hoặc nhấp đúp vào tên để đổi tên",
    "shot.duplicateTip": "Nhân bản shot này",
    "shots.defaults": "Shot mặc định",
    "shots.mine": "Shot của tôi",
    "shots.defaultsHint": "Bộ shot chuẩn do admin quản lý.",
    "shots.addDefault": "Thêm shot mặc định",
    "shots.toDefaults": "Chuyển sang shot mặc định",
    "shots.toMine": "Chuyển sang shot của tôi",
    "shots.moved": "Đã chuyển shot",
    "shots.reordered": "Đã lưu thứ tự shot",
    "shots.addPreview": "Thêm ảnh preview",
    "shots.changePreview": "Đổi ảnh preview",
    "shots.removePreview": "Bỏ ảnh preview",
    "shots.previewSaved": "Đã lưu ảnh preview",
    "shots.previewRemoved": "Đã bỏ ảnh preview",
    "shots.shipDefaults": "Xuất bộ mặc định ra tệp",
    "shots.shipped": "Đã xuất bộ mặc định",
    "shots.pushTip": "Đẩy bộ mặc định lên kho mã nguồn",
    "shots.pushing": "Đang đẩy bộ mặc định…",
    "shots.pushed": "Đã đẩy bộ mặc định",
    "shots.pushFailed": "Đẩy thất bại:",
    "shots.tokenPrompt": "GitHub token có quyền contents:write cho repo này (chỉ lưu trên máy này)",
    "shots.autoOn": "Tự đẩy đang bật — bấm để tắt",
    "shots.autoOff": "Tự đẩy đang tắt — bấm để bật",
    "shots.autoEnabled": "Đã bật tự đẩy",
    "shots.autoDisabled": "Đã tắt tự đẩy",
    "shots.mineHint": "Shot bạn thêm chỉ nằm trên máy này.",
    "msg.duplicatedShot": "Đã nhân bản shot.",
    "meta.name": "Tên",
    "meta.name.ph": "Chân dung giờ vàng",
    "camera.aspectRatio": "Tỷ lệ khung hình",
            "general.materials": "Chất liệu bề mặt",
    "general.materials.ph": "bê tông trần, gỗ sồi ấm, đồng xước…",
    "general.mood": "Mood / không khí",
    "general.mood.ph": "yên tĩnh, căng thẳng, hoài niệm…",
    "subjects.subject": "Nhân vật / vật thể",
    "subjects.subject.ph": "ai hoặc cái gì là tâm điểm",
    "subjects.outfit": "Trang phục",
    "subjects.outfit.ph": "quần áo, chất liệu, màu sắc",
    "subjects.poseAndAction": "Tư thế & hành động",
    "subjects.poseAndAction.ph": "đứng nghiêng ba phần tư, một tay đặt lên lan can…",
    "subjects.expression": "Biểu cảm",
    "subjects.expression.ph": "mỉm cười, trầm tư, trung tính…",
    "environment.location": "Địa điểm",
    "environment.location.ph": "vườn nhiệt đới ven phố, quảng trường ướt…",
    "environment.weather": "Thời tiết",
    "environment.weather.ph": "trong xanh, âm u, mưa nhẹ…",
    "environment.timeOfDay": "Thời gian trong ngày",
    "environment.timeOfDay.ph": "giờ vàng, giữa trưa, ban đêm…",
    "environment.entourage": "Người / xe",
    "environment.entourage.ph": "người đi bộ mờ chuyển động, xe đỗ ven đường…",
    "camera.framing": "Bố cục khung hình",
    "camera.framing.ph": "một phần ba, chủ thể lệch phải, lớp cảnh rõ…",
    "camera.focalPoint": "Điểm nhấn",
    "camera.focalPoint.ph": "mặt kính công trình, đôi tay nhân vật…",
    "camera.depthOfField": "Độ sâu trường ảnh",
    "camera.depthOfField.ph": "nông, sâu, tiền cảnh xoá…",
    "camera.cameraType": "Loại máy ảnh",
    "camera.cameraType.ph": "DSLR, medium format, drone…",
    "camera.angle": "Góc máy",
    "camera.angle.ph": "góc thấp nhìn lên, ngang tầm mắt…",
    "camera.lens": "Ống kính",
    "camera.lens.ph": "tilt-shift, macro, anamorphic…",
    "camera.height": "Độ cao máy",
    "camera.height.ph": "1,6 m, drone 12 m…",
    "camera.shotType": "Cỡ cảnh",
    "camera.shotType.ph": "toàn cảnh, trung cảnh, cận cảnh…",
    "lighting.lightSource": "Nguồn sáng",
    "lighting.lightSource.ph": "ánh sáng ban ngày dịu, đèn tungsten, neon…",
    "lighting.direction": "Hướng sáng",
    "lighting.direction.ph": "sáng bên, ngược sáng, từ trên xuống…",
    "lighting.colorGrading": "Xử lý màu hậu kỳ",
    "lighting.colorGrading.ph": "tông ấm Kodak Portra 400, đất trầm, tương phản cao nhưng nhạt màu…",
    "lighting.colorPalette": "Tông màu chủ đạo",
    "lighting.colorPalette.ph": "chọn một màu",
    "general.detailLevel": "Xử lý chi tiết",
    "general.detailLevel.ph": "vi bề mặt trên đá và vữa…",
    "exclude.items": "Các yếu tố loại trừ",
    "exclude.items.ph": "méo phối cảnh, đường đứng nghiêng…",
    "other.textInImage": "Chữ trong ảnh",
    "other.textInImage.ph": "nội dung chữ cần hiển thị",
    "other.references": "Link ảnh tham chiếu",
    "other.references.ph": "https://…",
    "other.notes": "Ghi chú thêm",
    "other.notes.ph": "những gì khác model cần biết",
    "msg.ready": "Sẵn sàng.",
    "msg.restored": "Đã khôi phục phiên làm việc trước từ trình duyệt này.",
    "msg.addedShot": "Đã thêm một shot.",
    "msg.removedShot": "Đã xoá một shot.",
    "msg.onlyOneShot": "Phải còn ít nhất một shot.",
    "msg.addedSubject": "Đã thêm một đối tượng.",
    "msg.removedSubject": "Đã xoá một đối tượng.",
    "msg.locked": "Đã khoá — xuất thành “Preserve Original”.",
    "msg.unlocked": "Đã mở khoá — không còn giữ nguyên.",
    "msg.included": "Đã đưa vào kết quả.",
    "msg.excluded": "Đã bỏ khỏi kết quả.",
    "msg.copied": "Đã sao chép vào clipboard.",
    "msg.copiedToast": "Đã sao chép",
    "msg.copyBlocked": "Trình duyệt chặn truy cập clipboard.",
    "msg.downloaded": "Đã tải xuống",
    "msg.downloadToast": "Đang tải",
    "msg.imported": "Đã nhập shot từ tệp.",
    "msg.importFailed": "Không nhập được",
    "msg.savedFailed": "Không lưu được cục bộ — bộ nhớ đầy hoặc bị chặn.",
    "msg.resetConfirm": "Bỏ các thay đổi và khôi phục các shot có sẵn?",
    "msg.reset": "Đã khôi phục các shot có sẵn.",
    "msg.viewJson": "Đang hiển thị dạng JSON.",
    "msg.viewYaml": "Đang hiển thị dạng YAML.",
    "msg.addedItem": "Đã thêm một mục.",
    "msg.paletteReset": "Đã khôi phục bảng màu mặc định.",
    "msg.badColor": "Mã màu hex không hợp lệ.",
    "keys": "khoá"
  }
};

const state = { shots: [], activeId: null, tab: "subjects", secTab: null, field: null, subjectIndex: 0, collapsed: {}, lang: "vi", search: "" };
const el = {};
const LOCK_ON = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><rect x="4" y="10" width="16" height="11" rx="2"/><path d="M8 10V7a4 4 0 0 1 8 0v3"/></svg>';
const LOCK_OFF = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><rect x="4" y="10" width="16" height="11" rx="2"/><path d="M8 10V7a4 4 0 0 1 7.5-2"/></svg>';


function t(key) {
  const dict = I18N.vi || I18N.en;
  return dict[key] ?? I18N.en[key] ?? key;
}

/* ── boot ─────────────────────────────────────────────── */

document.addEventListener("DOMContentLoaded", async () => {
  cacheElements();
  await loadBakedDefaults(); // the shipped default deck wins over an older local copy
  loadRole(); // the role decides whether an upgraded layout may be written back
  applySchemaOverrides(); // the saved layout defines the sections shots are built from
  bindToolbar();
  bindLangSwitch();
  bindTagPanel();
  loadState();
  bindRole();
  bindFieldEditor();
  bindSectionGate();
  applyI18n();
  applyRole();
});

function cacheElements() {
  [
    "shotList", "statusText", "doc", "toast",
    "addShotBtn", "resetBtn", "importInput", "importBtn", "yamlBtn", "yamlCaret", "yamlMenu",
    "jsonBtn", "jsonCaret", "jsonMenu",
    "langSwitch", "roleBtn", "modeBadge", "roleLabel", "roleGate", "roleForm", "rolePassword", "roleError", "roleCancel",
    "tagList", "tagTarget", "tagHint", "tagAdd", "tagLevelSelect", "tagNewInput", "tagSuggest", "tagAddBtn", "tagResetBtn", "tagColorBtn", "tagWheelBtn", "tagColorPicker", "tagTempPick", "tagTempRange", "tagTempLabel", "tagTempDot", "tagTempHex", "tagTempAdd",
    "promptBtn", "promptEditBtn", "promptGate", "promptForm", "promptText", "promptCancel",
    "fieldGate", "fieldForm", "fieldRows", "fieldAddRow", "fieldSave", "fieldCancel", "fieldGateTitle",
    "secGate", "secForm", "secKey", "secName", "secError", "secCancel", "fieldError", "docSearch", "collapseAllBtn",
    "previewGate", "previewTitle", "previewBody", "previewCopy", "previewSave", "previewClose", "previewSwitch"
  ].forEach((id) => (el[id] = document.getElementById(id)));
}

/* ── tag library ──────────────────────────────────────── */

/* intensity ladder offered under every tag panel: 0.1 … 1.0 with their wording */
const WEIGHT_LEVELS = [
  { range: "0.1–0.2", vi: "rất nhẹ", en: "faint, subtle, barely, hint of, trace of" },
  { range: "0.3–0.4", vi: "nhẹ", en: "mild, light, restrained, understated" },
  { range: "0.5", vi: "trung tính", en: "moderate, balanced, neutral, standard" },
  { range: "0.6–0.7", vi: "rõ rệt", en: "noticeable, pronounced, distinct, rich" },
  { range: "0.8–0.9", vi: "mạnh", en: "intense, strong, heavy, deeply, vivid" },
  { range: "1.0", vi: "cực đại", en: "extreme, maximum, utter, absolute" }
];

const TAG_LIBRARY = {
  "inpaint.action": ["replace", "add", "remove", "modify"],
  "inpaint.enabled": ["true", "false"],
  "inpaint.reference": ["image_1", "image_2", "image_3"],
  "general.category": [
    "architecture",
    "interior",
    "urban planning",
    "landscape",
    "industrial",
    "public space"
  ],
  "general.building_type": [
    "residential",
    "school",
    "factory",
    "office building",
    "hotel",
    "hospital",
    "retail",
    "cultural centre"
  ],
  "general.design_style": [
    "classical",
    "modern",
    "minimalist",
    "brutalist",
    "tropical modernism",
    "Indochine",
    "vernacular",
    "futurist"
  ],
  "environment.location": ["Vietnam", "Hanoi", "Ho Chi Minh City", "Da Nang", "tropical highlands", "coastal"],
  "subjects.expression": ["neutral", "subtle smile", "pensive", "laughing", "looking away", "eyes closed"],
  "subjects.pose_and_action": [
    "standing three-quarter",
    "leaning against the wall",
    "mid-stride walking through",
    "seated, hands in lap",
    "turning back, looking over the shoulder",
    "one hand resting on the railing"
  ],
  "subjects.outfit": ["linen shirt", "wool coat", "tailored suit", "flowing dress", "workwear", "knitwear"],
  "environment.weather": ["clear", "overcast", "light rain", "fog", "snow", "hazy"],
  "environment.time_of_day": ["golden hour", "blue hour", "midday", "dusk", "night", "dawn"],
  "environment.entourage": ["motion-blurred pedestrians", "passing cars", "parked bicycles", "birds in flight", "street vendor"],
  "camera.aspect_ratio": ["1:1", "3:2", "2:3", "4:3", "16:9", "9:16", "21:9"],
  "camera.shot_type": ["extreme wide", "wide", "medium", "close-up", "detail"],
  "camera.camera_angle": [
    "eye level",
    "low angle looking up",
    "high angle looking down",
    "bird's-eye view",
    "worm's-eye view",
    "over-the-shoulder",
    "dutch tilt"
  ],
  "camera.lens": [
    "14mm ultra-wide, exaggerating depth",
    "24mm wide, architecture with straight verticals",
    "35mm street documentary",
    "50mm natural perspective",
    "85mm short telephoto, compressed portrait",
    "135mm telephoto, flattened layers",
    "tilt-shift 24mm, keeps verticals true"
  ],
  "camera.camera_type": ["DSLR", "mirrorless", "medium format", "drone", "cinema camera", "phone"],
  "camera.height": ["0.8 m", "1.2 m", "1.5 m", "1.7 m", "3 m", "12 m drone"],
  "camera.framing": ["rule of thirds", "centred", "symmetrical", "layered planes", "tight crop", "wide establishing"],
  "camera.focal_point": ["glass facade", "subject's hands", "doorway", "horizon line", "central stair"],
  "camera.depth_of_field": ["shallow", "deep", "foreground bokeh", "tilt-shift miniature"],
  "lighting.light_source": ["soft daylight", "hard midday sun", "tungsten lamp", "neon sign", "candlelight", "overcast sky"],
  "lighting.direction": ["side light", "backlit", "front fill", "top-down", "rim light", "grazing light"],
  "lighting.color_grading": [
    "warm Kodak Portra 400 film tones",
    "muted earthy tones",
    "high-contrast desaturated",
    "cool cinematic teal and orange",
    "soft pastel haze",
    "rich contrast, deep shadows"
  ],
  "general.materials_and_textures": [
    "exposed board-formed concrete",
    "warm oak grain",
    "brushed brass",
    "rough lime plaster",
    "linen weave",
    "honed stone",
    "matte powder-coated steel",
    "dark timber slats"
  ],
  "general.detail_level": ["micro-textures on stone", "clean minimal surfaces", "fine fabric weave", "highly detailed"],
  "general.mood": ["calm", "tense", "nostalgic", "serene", "dramatic", "melancholic", "airy"],
  "exclude.exclude": [
    "distorted perspective", "crooked vertical lines", "blurry textures", "cartoonish",
    "oversaturated", "watermark", "floating objects", "extra fingers", "text artifacts",
    "low resolution", "jpeg artifacts", "plastic-looking surfaces", "waxy skin"
  ],
  "post_processing.atmosphere": ["volumetric fog", "atmospheric haze", "god rays / light shafts", "dust motes"],
  "post_processing.color_contrast": ["teal and orange", "muted tones / desaturated", "high contrast", "crushed blacks", "faded film look / lifted blacks"],
  "post_processing.glow_flare": ["lens flare", "anamorphic flare", "bloom / glowing highlights"],
  "post_processing.grain": ["35mm film grain", "clean architectural render", "Octane render", "Unreal Engine 5"],
  "post_processing.vignetting": ["vignette / darkened edges"],
  "other.text_in_image": ["no text", "signage only"],
  "other.notes": ["keep geometry true to the 3D model", "do not add or remove openings"]
};

function bindRole() {
  if (!el.roleBtn) return;

  const openGate = () => {
    el.roleGate.classList.remove("is-hidden");
    el.roleError.classList.add("is-hidden");
    el.rolePassword.value = "";
    el.rolePassword.focus();
  };

  const closeGate = () => {
    el.roleGate.classList.add("is-hidden");
    el.rolePassword.value = "";
  };

  el.roleBtn.addEventListener("click", () => {
    if (isAdmin()) {
      role = "user";
      saveRole();
      applyRole();
      renderTags();
      setStatus(t("role.signedOut"));
      return;
    }
    openGate();
  });

  el.roleCancel.addEventListener("click", closeGate);

  el.roleForm.addEventListener("submit", async (event) => {
    event.preventDefault();
    const hash = await sha256(el.rolePassword.value);
    if (hash && hash === ADMIN_PASSWORD_HASH) {
      role = "admin";
      saveRole();
      closeGate();
      applyRole();
      persistQuiet(); // the session work becomes the saved document
      saveCustomTags(loadCustomTags());
      renderTags();
      setStatus(t("role.signedIn"));
    } else {
      el.roleError.classList.remove("is-hidden");
      el.rolePassword.select();
    }
  });

  el.roleGate.addEventListener("click", (event) => {
    if (event.target === el.roleGate) closeGate();
  });
}

/* ── section field editor (admin) ─────────────────────── */

let fieldEditing = null; // section id currently open in the dialog

function openFieldEditor(section) {
  fieldEditing = section.id;
  el.fieldGateTitle.textContent = `${t("fields.title")} · ${secLabel(section)}`;
  el.fieldRows.innerHTML = "";
  fieldsOf(section).forEach((entry) => el.fieldRows.appendChild(fieldEditorRow(entry)));
  el.fieldGate.classList.remove("is-hidden");
  const first = el.fieldRows.querySelector("input");
  if (first) {
    first.focus();
    first.select();
  }
}

function moveWrap(up, down) {
  const wrap = document.createElement("div");
  wrap.className = "field-moves";
  wrap.append(up, down);
  return wrap;
}

function fieldEditorRow(entry = { key: "", name: "", type: "text" }) {
  const row = document.createElement("div");
  row.className = "field-row";

  const keyInput = document.createElement("input");
  keyInput.className = "input field-key";
  keyInput.value = entry.key;
  keyInput.placeholder = "snake_case_key";
  keyInput.spellcheck = false;

  const nameInput = document.createElement("input");
  nameInput.className = "input field-name";
  nameInput.value = entry.name;
  nameInput.placeholder = t("fields.namePh");

  const typeSelect = document.createElement("select");
  typeSelect.className = "input field-type";
  [
    ["text", t("fields.typeText")],
    ["textarea", t("fields.typeTextarea")],
    ["list", t("fields.typeList")]
  ].forEach(([value, label]) => {
    const opt = document.createElement("option");
    opt.value = value;
    opt.textContent = label;
    typeSelect.appendChild(opt);
  });
  typeSelect.value = entry.type || "text";

  /* the order of the rows is the order of the fields: ▲▼ buttons and drag both move a row */
  const move = (delta) => {
    const rows = [...el.fieldRows.querySelectorAll(".field-row")];
    const at = rows.indexOf(row);
    const to = at + delta;
    if (to < 0 || to >= rows.length) return;
    if (delta < 0) el.fieldRows.insertBefore(row, rows[to]);
    else el.fieldRows.insertBefore(row, rows[to].nextSibling);
  };

  const up = document.createElement("button");
  up.type = "button";
  up.className = "btn btn--sm field-move field-move--up";
  up.textContent = "▲";
  up.title = t("fields.moveUp");
  up.setAttribute("aria-label", t("fields.moveUp"));
  up.addEventListener("click", () => move(-1));

  const down = document.createElement("button");
  down.type = "button";
  down.className = "btn btn--sm field-move field-move--down";
  down.textContent = "▼";
  down.title = t("fields.moveDown");
  down.setAttribute("aria-label", t("fields.moveDown"));
  down.addEventListener("click", () => move(1));

  const grip = document.createElement("span");
  grip.className = "field-grip";
  grip.textContent = "⋮⋮";
  grip.title = t("fields.dragTip");
  grip.setAttribute("aria-hidden", "true");
  grip.draggable = true;
  row.addEventListener("dragstart", (event) => {
    if (!event.target.closest || !event.target.closest(".field-grip")) return;
    event.dataTransfer.effectAllowed = "move";
    event.dataTransfer.setData("text/plain", "field");
    row.classList.add("is-dragging");
  });
  row.addEventListener("dragend", () => {
    row.classList.remove("is-dragging");
    el.fieldRows.querySelectorAll(".is-drop-before, .is-drop-after").forEach((n) => n.classList.remove("is-drop-before", "is-drop-after"));
  });
  row.addEventListener("dragover", (event) => {
    if (!el.fieldRows.querySelector(".field-row.is-dragging")) return;
    if (row.classList.contains("is-dragging")) return;
    event.preventDefault();
    const box = row.getBoundingClientRect();
    const after = event.clientY > box.top + box.height / 2;
    row.classList.toggle("is-drop-after", after);
    row.classList.toggle("is-drop-before", !after);
  });
  row.addEventListener("dragleave", () => row.classList.remove("is-drop-before", "is-drop-after"));
  row.addEventListener("drop", (event) => {
    event.preventDefault();
    const dragged = el.fieldRows.querySelector(".field-row.is-dragging");
    if (!dragged || dragged === row) return;
    const box = row.getBoundingClientRect();
    const after = event.clientY > box.top + box.height / 2;
    el.fieldRows.insertBefore(dragged, after ? row.nextSibling : row);
    row.classList.remove("is-drop-before", "is-drop-after");
  });

  const remove = document.createElement("button");
  remove.type = "button";
  remove.className = "btn btn--sm btn--danger field-remove";
  remove.textContent = "✕";
  remove.title = t("btn.remove");
  remove.addEventListener("click", () => {
    if (el.fieldRows.querySelectorAll(".field-row").length === 1) return;
    row.remove();
  });

  row.append(grip, keyInput, nameInput, typeSelect, moveWrap(up, down), remove);
  return row;
}

function readFieldRows() {
  return [...el.fieldRows.querySelectorAll(".field-row")].map((row) => {
    const type = row.querySelector(".field-type").value;
    const entry = {
      key: row.querySelector(".field-key").value.trim().toLowerCase().replace(/[^a-z0-9_]+/g, "_"),
      name: row.querySelector(".field-name").value.trim(),
      type
    };
    if (type === "textarea") entry.rows = 2;
    if (type === "list") entry.span = true;
    return entry;
  }).filter((e) => e.key);
}

/* the "belongs to" column only matters when the tab is an operations tab */

/* switching a tab between one object, many cards (Subject 01, 02 …) and
   many operations (the inpaint shape: operations + integration + preservation) */

/* drop or create the matching data slot on every shot */
function reconcileFieldData(sectionId, fields, prevKeys = []) {
  const keys = new Set(fields.map((f) => f.key));

  /* a field that was renamed keeps its data: oldKey → newKey by position */
  const renames = [];
  const sameCount = prevKeys.length === fields.length;
  if (sameCount) prevKeys.forEach((oldKey, i) => {
    const newKey = fields[i]?.key;
    if (oldKey && newKey && oldKey !== newKey && !keys.has(oldKey)) renames.push([oldKey, newKey]);
  });
  const moveBlock = (block) => {
    if (!block || typeof block !== "object" || Array.isArray(block)) return;
    renames.forEach(([from, to]) => {
      if (block[from] === undefined) return;
      if (block[to] === undefined) block[to] = block[from];
      delete block[from];
    });
  };

  state.shots.forEach((shot) => {
    const target = shot.data[sectionId];
    if (Array.isArray(target)) target.forEach(moveBlock);
    else moveBlock(target);
    if (sectionId === "subjects") {
      shot.data.subjects.forEach((subject) => {
        Object.keys(subject).forEach((k) => {
          if (!keys.has(k)) delete subject[k];
        });
        fields.forEach((f) => {
          if (subject[f.key] === undefined) subject[f.key] = f.type === "list" ? [] : "";
        });
      });
      return;
    }
    const section = SCHEMA.find((s) => s.id === sectionId);
    if (section && section.type === "ops") return; // operations tabs shape their own data
    const block = shot.data[sectionId];

    if (section && section.type === "cards") {
      if (!Array.isArray(block)) shot.data[sectionId] = [{}];
      (shot.data[sectionId] || []).forEach((card) => {
        if (!card || typeof card !== "object") return;
        Object.keys(card).forEach((k) => {
          if (!keys.has(k)) delete card[k];
        });
        fields.forEach((f) => {
          if (card[f.key] === undefined) card[f.key] = f.type === "list" || f.type === "colors" ? [] : "";
        });
      });
      return;
    }

    if (!block || typeof block !== "object" || Array.isArray(block)) return;
    Object.keys(block).forEach((k) => {
      if (keys.has(k)) return;
      delete block[k];
    });
    fields.forEach((f) => {
      if (block[f.key] !== undefined) return;
      block[f.key] = f.type === "list" || f.type === "colors" ? [] : "";
    });
  });
}

/* ── add a new top-level section (admin) ─────────────── */

function openSectionGate() {
  el.secKey.value = "";
  el.secName.value = "";
  el.secError.classList.add("is-hidden");
  el.secGate.classList.remove("is-hidden");
  el.secKey.focus();
}

function bindSectionGate() {
  if (!el.secGate) return;

  el.secCancel.addEventListener("click", () => el.secGate.classList.add("is-hidden"));
  el.secGate.addEventListener("click", (event) => {
    if (event.target === el.secGate) el.secGate.classList.add("is-hidden");
  });

  el.secForm.addEventListener("submit", (event) => {
    event.preventDefault();
    if (!guardEdit()) return;

    const key = el.secKey.value.trim().toLowerCase().replace(/[^a-z0-9_]+/g, "_").replace(/^_+|_+$/g, "");
    const name = el.secName.value.trim() || key;
    const fail = (msg) => {
      el.secError.textContent = msg;
      el.secError.classList.remove("is-hidden");
    };

    if (!key) return fail(t("tabs.needKey"));
    if (!/^[a-z]/.test(key)) return fail(t("tabs.keyLetter"));
    if (SCHEMA.some((sec) => sec.id === key)) return fail(`${t("tabs.keyTaken")} ${key}`);

    const section = { id: key, name, fields: [{ key: "value", type: "text", label: name, ph: name }] };
    SCHEMA.push(section);

    state.shots.forEach((shot) => {
      shot.data[key] = blankSectionData(key);
      shot.enabled[key] = true;
    });

    state.secTab = key;
    persistSchema();
    el.secGate.classList.add("is-hidden");
    renderAll();
    persist(t("tabs.added"));
  });
}

function bindFieldEditor() {
  if (!el.fieldAddRow) return;

  el.fieldAddRow.addEventListener("click", () => {
    el.fieldRows.appendChild(fieldEditorRow());
    const last = el.fieldRows.lastElementChild.querySelector("input");
    if (last) last.focus();
  });

  el.fieldCancel.addEventListener("click", () => {
    el.fieldGate.classList.add("is-hidden");
    if (el.fieldError) el.fieldError.classList.add("is-hidden");
    fieldEditing = null;
  });

  el.fieldGate.addEventListener("click", (event) => {
    if (event.target === el.fieldGate) {
      el.fieldGate.classList.add("is-hidden");
      fieldEditing = null;
    }
  });

  el.fieldForm.addEventListener("submit", (event) => {
    event.preventDefault();
    if (!guardEdit() || !fieldEditing) return;
    const fail = (msg) => {
      if (el.fieldError) {
        el.fieldError.textContent = msg;
        el.fieldError.classList.remove("is-hidden");
      }
      setStatus(msg);
    };
    if (el.fieldError) {
      el.fieldError.textContent = "";
      el.fieldError.classList.add("is-hidden");
    }
    const rows = readFieldRows();
    if (!rows.length) {
      fail(t("fields.needOne"));
      return;
    }
    const seen = new Set();
    for (const r of rows) {
      if (!r.key) {
        fail(t("tabs.needKey"));
        return;
      }
      if (seen.has(r.key)) {
        fail(`${t("fields.duplicate")} ${r.key}`);
        return;
      }
      seen.add(r.key);
    }

    const section = SCHEMA.find((s) => s.id === fieldEditing);
    if (!section) return;

    const prevKeys = section.fields.map((f) => f.key);
    section.fields = rows.map(toSchemaField);

    reconcileFieldData(fieldEditing, rows, prevKeys);

    /* a renamed field keeps its selection and its own tag library */
    if (prevKeys.length === rows.length) prevKeys.forEach((oldKey, i) => {
      const newKey = rows[i]?.key;
      if (!newKey || oldKey === newKey) return;
      if (state.field === `${fieldEditing}.${oldKey}`) state.field = `${fieldEditing}.${newKey}`;
      const tags = loadCustomTags();
      const from = `${fieldEditing}.${oldKey}`;
      const to = `${fieldEditing}.${newKey}`;
      if (tags[from] && !tags[to]) {
        tags[to] = tags[from];
        delete tags[from];
        saveCustomTags(tags);
      }
    });
    persistSchema();

    el.fieldGate.classList.add("is-hidden");
    setStatus(t("fields.saved"));
    fieldEditing = null;
    renderAll();
    persistQuiet();
    saveCustomTags(loadCustomTags());
  });
}

function fillLevelSelect() {
  if (!el.tagLevelSelect || el.tagLevelSelect.dataset.ready) return;
  el.tagLevelSelect.dataset.ready = "1";
  const none = document.createElement("option");
  none.value = "";
  none.textContent = t("tags.levelNone");
  el.tagLevelSelect.appendChild(none);
  WEIGHT_LEVELS.forEach((level, index) => {
    const opt = document.createElement("option");
    opt.value = String(index);
    opt.textContent = `${level.range} ${level.vi}`;
    opt.title = level.en;
    el.tagLevelSelect.appendChild(opt);
  });
}

function bindTagPanel() {
  const commit = () => {
    if (!guardEdit()) return;
    const shot = activeShot();
    if (!shot) return;
    const target = resolveTarget(shot);
    const typed = el.tagNewInput.value.trim();
    if (!target || !typed || target.locked) return;
    const levelRaw = el.tagLevelSelect ? el.tagLevelSelect.value : "";
    const level = levelRaw === "" ? null : WEIGHT_LEVELS[Number(levelRaw)];
    const base = parseColorValue(typed) || typed;
    const value = level ? `${level.range} ${level.vi} · ${level.en} · ${base}` : base;

    /* the typed value becomes a chip on the selected key … */
    if (target.isList) {
      const current = target.get();
      const list = Array.isArray(current) ? [...current] : [];
      const key = target.key === "exclude.exclude";
      const clash = list.some((v) => (key ? bareNo(v).toLowerCase() === bareNo(value).toLowerCase() : v === value));
      if (!clash) list.push(value);
      target.set(list);
    } else {
      target.set(value);
    }

    /* … and is remembered as a reusable tag for that key */
    const tags = tagsFor(target.key);
    if (!tags.some((tg) => tg.text === value)) tags.push({ text: value, image: "" });
    const store = loadCustomTags();
    store[target.key] = tags;
    saveCustomTags(store);

    el.tagNewInput.value = "";
    renderDoc();
    renderTags();
    renderJson();
    persist(t("msg.tagAdded"));
  };

  el.tagAddBtn.addEventListener("click", () => {
    hideSuggest();
    commit();
  });

  /* typing suggests the tags already known for this key (library + values in the shot) */
  function hideSuggest() {
    if (!el.tagSuggest) return;
    el.tagSuggest.classList.add("is-hidden");
    el.tagSuggest.innerHTML = "";
  }

  const showSuggest = () => {
    if (!el.tagSuggest) return;
    const shot = activeShot();
    const target = shot ? resolveTarget(shot) : null;
    const q = el.tagNewInput.value.trim().toLowerCase();
    if (!target || !q) return hideSuggest();

    const pool = new Set(tagsFor(target.key).map((tg) => tg.text));
    const current = target.get();
    (Array.isArray(current) ? current : [current]).forEach((v) => {
      if (typeof v === "string" && v) pool.add(v);
    });

    const hits = [...pool].filter((v) => v.toLowerCase().includes(q) && v.toLowerCase() !== q).slice(0, 8);
    el.tagSuggest.innerHTML = "";
    if (!hits.length) return el.tagSuggest.classList.add("is-hidden");

    hits.forEach((text) => {
      const item = document.createElement("button");
      item.type = "button";
      item.className = "tag-suggest-item";
      item.textContent = text;
      item.addEventListener("mousedown", (event) => {
        event.preventDefault(); // keep the caret in the input
        el.tagNewInput.value = text;
        hideSuggest();
        el.tagNewInput.focus();
      });
      el.tagSuggest.appendChild(item);
    });
    el.tagSuggest.classList.remove("is-hidden");
  };

  el.tagNewInput.addEventListener("input", showSuggest);
  el.tagNewInput.addEventListener("focus", showSuggest);
  el.tagNewInput.addEventListener("blur", () => setTimeout(hideSuggest, 120));

  if (el.tagColorBtn && el.tagColorPicker) {
    /* the slider track wears the temperature scale itself */
    const paintTempTrack = () => {
      const min = Number(el.tagTempRange.min);
      const max = Number(el.tagTempRange.max);
      const stops = [];
      for (let i = 0; i <= 8; i += 1) {
        const k = min + ((max - min) * i) / 8;
        stops.push(`${kelvinToHex(k)} ${(i / 8) * 100}%`);
      }
      el.tagTempRange.style.setProperty("--temp-track", `linear-gradient(90deg, ${stops.join(", ")})`);
    };
    paintTempTrack();

    const syncTemp = () => {
      const k = Number(el.tagTempRange.value);
      const hex = kelvinToHex(k);
      el.tagTempLabel.textContent = `${k}K`;
      el.tagTempDot.style.backgroundColor = hex;
      el.tagTempRange.style.setProperty("--temp-thumb", hex);
      if (el.tagTempHex) el.tagTempHex.textContent = hex;
      return hex;
    };

    el.tagColorBtn.addEventListener("click", () => {
      const target = activeShot() ? resolveTarget(activeShot()) : null;
      if (!target || target.locked) return;
      el.tagTempPick.classList.toggle("is-hidden");
      if (!el.tagTempPick.classList.contains("is-hidden")) syncTemp();
    });

    el.tagTempRange.addEventListener("input", syncTemp);

    el.tagTempAdd.addEventListener("click", () => {
      if (!guardEdit()) return;
      const hex = syncTemp();
      el.tagNewInput.value = hex;
      commit();
      el.tagTempPick.classList.add("is-hidden");
    });

    /* the colour wheel lives in its own button, separate from the temperature box */
    if (el.tagWheelBtn) {
      el.tagWheelBtn.addEventListener("click", () => {
        const target = activeShot() ? resolveTarget(activeShot()) : null;
        if (!target || target.locked) return;
        el.tagTempPick.classList.add("is-hidden");
        el.tagColorPicker.value = normalizeHex(el.tagNewInput.value.trim()) || "#c08b5c";
        el.tagColorPicker.click();
      });
    }
    el.tagColorPicker.addEventListener("input", () => {
      el.tagColorPicker.dataset.touched = "1";
    });
    el.tagColorPicker.addEventListener("change", () => {
      if (!el.tagColorPicker.dataset.touched) return;
      el.tagColorPicker.dataset.touched = "";
      el.tagNewInput.value = el.tagColorPicker.value.toUpperCase();
      commit();
    });
  }
  el.tagNewInput.addEventListener("keydown", (event) => {
    if (event.key === "Enter") {
      hideSuggest();
      commit();
    }
    if (event.key === "Escape") hideSuggest();
  });

  /* admin can drop the edits and fall back to the built-in list for this key */
  el.tagResetBtn.addEventListener("click", () => {
    if (!guardEdit()) return;
    const shot = activeShot();
    const target = shot ? resolveTarget(shot) : null;
    if (!target) return;
    const store = loadCustomTags();
    delete store[target.key];
    saveCustomTags(store);
    renderTags();
    setStatus(isAdmin() ? t("msg.tagsRestored") : `${t("msg.tagsRestored")} · ${t("role.sessionOnly")}`);
  });
}

/* ── custom value tags (per key, kept in localStorage) ── */

const CUSTOM_TAG_KEY = "prompt-json-studio-tags-v1"; // this user's own tags
const DEFAULT_TAG_KEY = "prompt-json-studio-default-tags"; // the admin's tag libraries, published
const ROLE_KEY = "prompt-json-studio-role";
const INSTRUCTION_KEY = "prompt-json-studio-instruction";
/* the stock document: the palette above the tree restores any of these */
const DEFAULT_SECTIONS = JSON.parse(JSON.stringify(SCHEMA));

const SCHEMA_KEY = "prompt-json-studio-schema-v1";
/* bump when a built-in section is added, so existing saved layouts pick it up once */
const SCHEMA_VERSION = 6;
const BUILTIN_ON_UPGRADE = ["inpaint", "post_processing"];
/* fields added to a built-in section after a layout was saved */
const FIELD_ON_UPGRADE = { general: ["special_notes"] };

/* Admin-owned layout: the whole list of sections and their fields. Stored as
   { sections: [ { id, name?, type?, fields:[ {key,name,type,rows?,span?} ] } ] }
   A legacy map { sectionId: [fields] } is still accepted. */
function loadSchemaOverrides() {
  try {
    const raw = JSON.parse(localStorage.getItem(SCHEMA_KEY) || "null");
    return raw && typeof raw === "object" ? raw : {};
  } catch {
    return {};
  }
}

function saveSchemaOverrides(map) {
  try {
    localStorage.setItem(SCHEMA_KEY, JSON.stringify(map));
  } catch {
    /* ignore */
  }
}

/* a label can be an i18n key, or plain text left over from an older saved schema:
   in that case borrow the stock translation for the same section + key */
function fieldLabel(section, field) {
  const raw = String(field?.label ?? "");
  const direct = t(raw);
  if (direct && direct !== raw) return direct;

  const stock = DEFAULT_SECTIONS.find((sec) => sec.id === section?.id)?.fields.find((f) => f.key === field?.key);
  if (stock?.label) {
    const alt = t(stock.label);
    if (alt && alt !== stock.label) return alt;
  }
  return raw || field?.key || "";
}

function fieldsOf(section) {
  return section.fields.map((f) => {
    const entry = { key: f.key, name: fieldLabel(section, f), type: f.type || "text" };
    if (f.rows) entry.rows = f.rows;
    if (f.span) entry.span = true;
    if (f.group) entry.group = f.group;
    return entry;
  });
}

function toSchemaField(entry, keepGroup) {
  const field = { key: entry.key, type: entry.type || "text", label: entry.name, ph: entry.name };
  if (entry.rows) field.rows = entry.rows;
  if (entry.span) field.span = true;
  /* only the Inpaint tab still has fixed sub-objects (integration / preservation) */
  if (keepGroup && entry.group) field.group = entry.group;
  return field;
}

/* the label of a section: a stored custom name, else the built-in i18n key */
function secLabel(section) {
  /* a duplicate follows the language of its stock section */
  if (section.dupOf) return `${t(`sec.${section.dupOf}`)} ${section.dupNo}`;
  return section.name || t(`sec.${section.id}`);
}

function buildSections(saved) {
  const out = [];
  saved.forEach((entry) => {
    if (!entry || typeof entry.id !== "string" || !entry.id.trim()) return;
    if (entry.id === "exclude") return; // the exclusion list was retired
    const base = SCHEMA.find((s) => s.id === entry.id);
    const fields = (entry.fields || [])
      .filter((f) => f && typeof f.key === "string" && f.key.trim())
      .map((f) => toSchemaField(f));
    if (!fields.length) return;
    const section = { id: entry.id, fields };
    /* one shape only: a section is a flat field list, except the exclude list */
    if (entry.id === "exclude" || entry.type === "list") section.type = "list";
    if (base?.alwaysEmitted) section.alwaysEmitted = true;
    if (entry.dupOf) {
      section.dupOf = entry.dupOf;
      section.dupNo = Number(entry.dupNo) || 2;
    } else if (entry.name) {
      section.name = entry.name;
    }
    out.push(section);
  });
  return out;
}

/* apply the saved layout: sections may be added, renamed, reordered or removed */
function applySchemaOverrides() {
  const map = loadSchemaOverrides();
  if (Array.isArray(map.sections) && map.sections.length) {
    const next = buildSections(map.sections);

    /* a layout saved by an older build lacks the newer built-in tabs */
    if ((map.version || 1) < SCHEMA_VERSION) {
      /* the Style section folded into General; its slot becomes Post-processing */
      /* three general fields retired: art movement, reference style, artist reference */
      const retired = ["art_movement", "reference_style", "artist_reference"];
      next.forEach((sec) => {
        if (sec.id === "general") sec.fields = sec.fields.filter((f) => !retired.includes(f.key));
      });

      const styleSec = next.find((s) => s.id === "style");
      if (styleSec) {
        const gen = next.find((s) => s.id === "general");
        const stock = SCHEMA.find((x) => x.id === "general");
        if (gen) {
          styleSec.fields.forEach((f) => {
            if (!gen.fields.some((x) => x.key === f.key)) gen.fields.push(f);
          });
          /* keep the stock order: the moved fields slot in where the default list puts them */
          const order = stock.fields.map((f) => f.key);
          gen.fields.sort((a, b) => {
            const ia = order.indexOf(a.key);
            const ib = order.indexOf(b.key);
            return (ia < 0 ? 999 : ia) - (ib < 0 ? 999 : ib);
          });
        }
        next.splice(next.indexOf(styleSec), 1);
      }

      BUILTIN_ON_UPGRADE.forEach((id) => {
        if (next.some((s) => s.id === id)) return;
        const base = SCHEMA.find((s) => s.id === id);
        if (!base) return;
        /* keep the built-in order: land before the first tab it precedes by default */
        const defaultOrder = SCHEMA.map((s) => s.id);
        const at = next.findIndex((s) => defaultOrder.indexOf(s.id) > defaultOrder.indexOf(id));
        if (at < 0) next.push(base);
        else next.splice(at, 0, base);
      });
    }

    if ((map.version || 1) < SCHEMA_VERSION) {
      Object.entries(FIELD_ON_UPGRADE).forEach(([secId, keys]) => {
        const sec = next.find((s) => s.id === secId);
        const stock = SCHEMA.find((s) => s.id === secId);
        if (!sec || !stock) return;
        keys.forEach((key) => {
          const stockField = stock.fields.find((f) => f.key === key);
          const already = sec.fields.find((f) => f.key === key);
          if (already) {
            /* the stock shape wins for an upgraded field (textarea -> weighted list) */
            if (stockField && already.type !== stockField.type) {
              already.type = stockField.type;
              already.span = stockField.span;
            }
            return;
          }
          if (!stockField) return;
          const order = stock.fields.map((f) => f.key);
          let at = -1;
          for (let i = order.indexOf(key) - 1; i >= 0 && at < 0; i -= 1) {
            at = sec.fields.findIndex((f) => f.key === order[i]);
          }
          sec.fields.splice(at + 1, 0, { ...stockField });
        });
      });
    }

    if (next.length) {
      SCHEMA.length = 0;
      next.forEach((s) => SCHEMA.push(s));
      persistSchema(); // stores the upgraded layout (admin only); the retired exclude section falls away here
      return;
    }
  }
  /* legacy: { sectionId: [fields] } */
  SCHEMA.forEach((section) => {
    const saved = map[section.id];
    if (!Array.isArray(saved) || !saved.length) return;
    const fields = saved
      .filter((f) => f && typeof f.key === "string" && f.key.trim())
      .map(toSchemaField);
    if (fields.length) section.fields = fields;
  });
}

function persistSchema() {
  if (!isAdmin()) return; // visitors keep the reshaped tree only in this session
  const sections = SCHEMA.map((s) => {
    const entry = { id: s.id, fields: fieldsOf(s) };
    if (s.name) entry.name = s.name;
    if (s.type) entry.type = s.type;
    return entry;
  });
  saveSchemaOverrides({ version: SCHEMA_VERSION, sections });
}
const DEFAULT_INSTRUCTION =
  "Tạo prompt chi tiết theo cấu trúc yaml sau để render bức ảnh sau:";

function loadInstruction() {
  try {
    const saved = localStorage.getItem(INSTRUCTION_KEY);
    if (typeof saved === "string" && saved.trim()) return saved;
  } catch {
    /* ignore */
  }
  return DEFAULT_INSTRUCTION;
}

function saveInstruction(text) {
  try {
    localStorage.setItem(INSTRUCTION_KEY, text);
  } catch {
    /* ignore */
  }
}

/* Password → hash:  python -c "import hashlib;print(hashlib.sha256(b'your-password').hexdigest())"
   Replace the constant below, commit, and only that password unlocks editing. */
const ADMIN_PASSWORD_HASH = "f1cf073e25784dcdbe107d795411be83d4fa20704a088d5625bc827296c139c4"; // sha256("0366677840")

let role = "user"; // "admin" | "user"; persisted in localStorage under ROLE_KEY

/* Gemini / ChatGPT read a negative list best as "no <thing>". Applied at render and
   export time so saved shots and imported files stay in their original wording. */
function withNoTag(text) {
  const value = String(text ?? "").trim();
  if (!value) return value;
  return /^no\b/i.test(value) ? value : `no ${value}`;
}

/* "watermark" and "no watermark" mean the same entry in the negative list */
function bareNo(text) {
  return String(text ?? "").trim().replace(/^no\b[\s:,-]*/i, "");
}

function isAdmin() {
  return role === "admin";
}

function saveRole() {
  try {
    localStorage.setItem(ROLE_KEY, role);
  } catch {
    /* ignore */
  }
}

function loadRole() {
  try {
    role = localStorage.getItem(ROLE_KEY) === "admin" ? "admin" : "user";
  } catch {
    role = "user";
  }
}

async function sha256(text) {
  if (window.crypto?.subtle) {
    const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
    return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, "0")).join("");
  }
  /* very old browsers: fall back to a plain compare against nothing (never unlock) */
  return "";
}

function applyRole() {
  document.body.dataset.role = role;
  const label = el.roleLabel;
  if (label) label.textContent = isAdmin() ? t("role.admin") : t("role.signIn");
  const btn = el.roleBtn;
  if (btn) {
    btn.classList.toggle("is-admin", isAdmin());
    btn.title = isAdmin() ? t("role.signOutTip") : t("role.tip");
  }
  if (el.modeBadge) {
    el.modeBadge.textContent = isAdmin() ? t("role.badgeSaved") : t("role.badgeSession");
    el.modeBadge.classList.toggle("is-admin", isAdmin());
  }
  renderAll();
}

/* Editing is always allowed. Persisting is not: a visitor works in a sandbox and
   their shots / tags disappear with the tab; admin writes to localStorage. */
function guardEdit() {
  return true;
}


/* Tags live in memory for the session. Visitors get their own sandbox copy;
   admin writes it through to localStorage. */
let tagCache = null;

function loadCustomTags() {
  if (tagCache) return tagCache;
  try {
    const raw = JSON.parse(localStorage.getItem(CUSTOM_TAG_KEY) || "{}");
    tagCache = raw && typeof raw === "object" ? raw : {};
  } catch {
    tagCache = {};
  }
  return tagCache;
}

function loadDefaultTags() {
  try {
    const raw = JSON.parse(localStorage.getItem(DEFAULT_TAG_KEY) || "null");
    if (raw && typeof raw === "object") return raw;
  } catch {
    /* ignore */
  }
  return null;
}

function saveDefaultTags(store) {
  try {
    localStorage.setItem(DEFAULT_TAG_KEY, JSON.stringify(store));
  } catch {
    /* quota */
  }
}

function saveCustomTags(store) {
  tagCache = store;
  try {
    localStorage.setItem(CUSTOM_TAG_KEY, JSON.stringify(store));
  } catch {
    /* storage full or blocked — tags stay in memory for this session */
  }
}

/* ── right column: value tags for the selected key ────── */

/* Resolve state.field ("section.key" or "subjects.key#index") to a target. */
function resolveTarget(shot) {
  const raw = state.field;
  if (!raw) return null;

  const path = raw.split("#")[0];
  const idx = path.lastIndexOf(".");
  if (idx < 0) return null;

  const sectionId = path.slice(0, idx);
  const fieldName = path.slice(idx + 1);
  const section = SCHEMA.find((s) => s.id === sectionId);
  const field = section?.fields.find((f) => f.key === fieldName);
  if (!section || !field) return null;

  return {
    section,
    field,
    key: `${sectionId}.${fieldName}`,
    isList: field.type === "list" || field.type === "colors",
    get: () => getFieldValue(shot, section, field),
    set: (v) => setFieldValue(shot, section, field, v),
    locked: Boolean(shot.locks.section[sectionId]) || Boolean(shot.locks.field[`${sectionId}.${fieldName}`])
  };
}

/* ── tag model ──────────────────────────────────────────
   A tag is { text, image } where image is a data URL / image URL or "".
   The per-key list is seeded from TAG_LIBRARY the first time it is edited. */

function normalizeTag(entry) {
  if (typeof entry === "string") return { text: entry, image: "" };
  if (!entry || typeof entry !== "object") return null;
  const text = String(entry.text ?? entry.label ?? "").trim();
  if (!text) return null;
  return { text, image: typeof entry.image === "string" ? entry.image : "" };
}

function tagsFor(key) {
  const defaults = loadDefaultTags();
  const base = defaults && Array.isArray(defaults[key]) ? defaults[key] : TAG_LIBRARY[key] || [];
  const personal = (loadCustomTags() || {})[key];

  /* defaults first, then this machine's own tags */
  const merged = [...base.map(normalizeTag).filter(Boolean)];
  (Array.isArray(personal) ? personal.map(normalizeTag).filter(Boolean) : []).forEach((tag) => {
    if (!merged.some((x) => x.text === tag.text)) merged.push(tag);
  });
  const list = merged;

  /* the negative list treats "watermark" and "no watermark" as one tag */
  if (key !== "exclude.exclude") return list;
  const seen = new Set();
  return list.filter((tag) => {
    const canon = bareNo(tag.text).toLowerCase();
    if (seen.has(canon)) return false;
    seen.add(canon);
    return true;
  });
}

function setTagsFor(key, list) {
  if (isAdmin()) {
    const defaults = loadDefaultTags() || {};
    if (Array.isArray(defaults[key])) defaults[key] = list;
    else {
      /* first admin edit of a stock library: publish the stock list plus the change */
      const base = TAG_LIBRARY[key] || [];
      defaults[key] = list;
      void base;
    }
    saveDefaultTags(defaults);
    scheduleAutoPush();
  } else {
    const store = loadCustomTags();
    store[key] = list;
    saveCustomTags(store);
  }
  renderTags();
  renderJson();
  persistQuiet();
}

/* Downscale any picked image so a whole tag library still fits in localStorage. */
function readImageFile(file, done) {
  const reader = new FileReader();
  reader.onload = () => {
    const img = new Image();
    img.onload = () => {
      const max = 320;
      const scale = Math.min(1, max / Math.max(img.width || max, img.height || max));
      const canvas = document.createElement("canvas");
      canvas.width = Math.max(1, Math.round((img.width || max) * scale));
      canvas.height = Math.max(1, Math.round((img.height || max) * scale));
      canvas.getContext("2d").drawImage(img, 0, 0, canvas.width, canvas.height);
      let out;
      try {
        out = canvas.toDataURL("image/webp", 0.82);
      } catch {
        out = canvas.toDataURL("image/png");
      }
      done(out.length < String(reader.result).length ? out : String(reader.result));
    };
    img.onerror = () => done(String(reader.result));
    img.src = String(reader.result);
  };
  reader.onerror = () => done("");
  reader.readAsDataURL(file);
}

function renderTags() {
  const shot = activeShot();
  el.tagList.innerHTML = "";

  const target = shot ? resolveTarget(shot) : null;

  if (!target) {
    el.tagTarget.textContent = "";
    el.tagHint.classList.remove("is-hidden");
    el.tagAdd.classList.add("is-hidden");
    return;
  }

  el.tagTarget.textContent = fieldLabel(target.section, target.field);
  el.tagHint.classList.add("is-hidden");
  el.tagAdd.classList.remove("is-hidden");
  el.tagNewInput.disabled = target.locked;
  el.tagAddBtn.disabled = target.locked;

  const current = target.get();
  const negativeKey = target.key === "exclude.exclude";
  const same = (a, b) => (negativeKey ? bareNo(a).toLowerCase() === bareNo(b).toLowerCase() : a === b);
  const isOn = (text) =>
    target.isList
      ? Array.isArray(current) && current.some((v) => same(v, text))
      : same(current || "", text);

  const apply = (text) => {
    if (target.locked || !guardEdit()) return;
    if (target.isList) {
      const list = Array.isArray(current) ? [...current] : [];
      const at = list.findIndex((v) => same(v, text));
      if (at >= 0) list.splice(at, 1);
      else list.push(text);
      target.set(list);
    } else {
      target.set(isOn(text) ? "" : text);
    }
    renderDoc();
    renderTags();
    renderJson();
    persistQuiet();
  };

  const tags = tagsFor(target.key);

  const group = document.createElement("div");
  group.className = "tag-group" + (tags.some((tg) => tg.image) ? " tag-group--cards" : "");

  tags.forEach((tag, index) => {
    const card = document.createElement("div");
    card.className = "tag-card";
    if (tag.image) card.classList.add("tag-card--img");

    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "tag";
    btn.disabled = target.locked;
    if (isOn(tag.text)) btn.classList.add("is-on");

    if (!tag.image && normalizeHex(tag.text)) {
      const dot = document.createElement("i");
      dot.className = "chip-dot";
      dot.style.backgroundColor = normalizeHex(tag.text);
      btn.appendChild(dot);
    }

    if (tag.image) {
      const thumb = document.createElement("img");
      thumb.className = "tag-thumb";
      thumb.src = tag.image;
      thumb.alt = "";
      thumb.loading = "lazy";
      btn.appendChild(thumb);
    }

    const label = document.createElement("span");
    label.className = "tag-text";
    label.textContent = target.key === "exclude.exclude" ? withNoTag(tag.text) : tag.text;
    btn.appendChild(label);

    btn.addEventListener("click", () => apply(tag.text));
    card.appendChild(btn);

    if (!target.locked) {
      const edit = document.createElement("button");
      edit.type = "button";
      edit.className = "tag-edit";
      edit.innerHTML = "✎";
      edit.title = t("tags.editTip");
      edit.setAttribute("aria-label", t("tags.editTip"));
      edit.addEventListener("click", (event) => {
        event.stopPropagation();
        openTagEditor(card, target, tags, index);
      });
      card.appendChild(edit);
    }

    group.appendChild(card);
  });

  if (tags.length) el.tagList.appendChild(group);

  if (el.tagSuggest) {
    el.tagSuggest.classList.add("is-hidden");
    el.tagSuggest.innerHTML = "";
  }

  /* colour wheel is the default; the temperature box only opens on demand */
  if (el.tagTempPick) el.tagTempPick.classList.add("is-hidden");
  fillLevelSelect();
}


/* Inline editor: change a tag's text and/or attach an illustration. */
function openTagEditor(card, target, tags, index) {
  if (!guardEdit()) return;
  const tag = tags[index];
  const box = document.createElement("div");
  box.className = "tag-editor";

  const textInput = document.createElement("input");
  textInput.className = "input";
  textInput.type = "text";
  textInput.value = target.key === "exclude.exclude" ? withNoTag(tag.text) : tag.text;
  textInput.placeholder = t("tags.newPlaceholder");

  const imageInput = document.createElement("input");
  imageInput.className = "input";
  imageInput.type = "text";
  imageInput.value = /^data:/.test(tag.image) ? "" : tag.image;
  imageInput.placeholder = t("tags.imageUrl");

  const fileInput = document.createElement("input");
  fileInput.type = "file";
  fileInput.accept = "image/*";
  fileInput.className = "tag-file";

  const fileLabel = document.createElement("label");
  fileLabel.className = "btn btn--sm tag-file-btn";
  fileLabel.textContent = t("tags.pickImage");
  fileLabel.appendChild(fileInput);

  const preview = document.createElement("img");
  preview.className = "tag-preview";
  let pendingImage = tag.image;
  const syncPreview = () => {
    if (pendingImage) {
      preview.src = pendingImage;
      preview.classList.remove("is-hidden");
    } else {
      preview.removeAttribute("src");
      preview.classList.add("is-hidden");
    }
  };
  syncPreview();

  fileInput.addEventListener("change", () => {
    const file = fileInput.files && fileInput.files[0];
    if (!file) return;
    readImageFile(file, (data) => {
      pendingImage = data || pendingImage;
      imageInput.value = "";
      syncPreview();
    });
  });

  imageInput.addEventListener("input", () => {
    pendingImage = imageInput.value.trim();
    syncPreview();
  });

  const row = document.createElement("div");
  row.className = "tag-editor-row";

  const save = document.createElement("button");
  save.type = "button";
  save.className = "btn btn--sm btn--primary";
  save.textContent = t("btn.save");
  save.addEventListener("click", () => {
    const nextText = textInput.value.trim();
    if (!nextText) return;
    const next = tags.map((tg, i) => (i === index ? { text: nextText, image: pendingImage || "" } : tg));

    /* keep an applied value in sync when its tag is renamed */
    const sameText = (a, b) =>
      target.key === "exclude.exclude"
        ? bareNo(a).toLowerCase() === bareNo(b).toLowerCase()
        : a === b;
    if (!sameText(nextText, tag.text)) {
      const cur = target.get();
      if (target.isList) {
        const list = Array.isArray(cur) ? [...cur] : [];
        const at = list.findIndex((v) => sameText(v, tag.text));
        if (at >= 0) list[at] = nextText;
        target.set(list);
      } else if (sameText(String(cur || ""), tag.text)) {
        target.set(nextText);
      }
      renderDoc();
      renderJson();
    }
    setTagsFor(target.key, next);
    setStatus(t("msg.tagSaved"));
  });

  const removeImg = document.createElement("button");
  removeImg.type = "button";
  removeImg.className = "btn btn--sm";
  removeImg.textContent = t("tags.clearImage");
  removeImg.addEventListener("click", () => {
    pendingImage = "";
    imageInput.value = "";
    syncPreview();
  });

  const del = document.createElement("button");
  del.type = "button";
  del.className = "btn btn--sm btn--danger";
  del.textContent = t("btn.remove");
  del.addEventListener("click", () => {
    setTagsFor(target.key, tags.filter((_, i) => i !== index));
    setStatus(t("msg.tagDeleted"));
  });

  const cancel = document.createElement("button");
  cancel.type = "button";
  cancel.className = "btn btn--sm";
  cancel.textContent = t("btn.cancel");
  cancel.addEventListener("click", () => renderTags());

  row.append(save, removeImg, del, cancel);
  box.append(textInput, imageInput, fileLabel, preview, row);

  card.replaceWith(box);
  textInput.focus();
  textInput.select();
}


/* ── i18n application ─────────────────────────────────── */

function applyI18n() {
  document.documentElement.lang = state.lang;
  document.querySelectorAll("[data-i18n]").forEach((node) => {
    node.textContent = t(node.dataset.i18n);
  });
  document.querySelectorAll("[data-i18n-title]").forEach((node) => {
    node.title = t(node.dataset.i18nTitle);
  });
  document.querySelectorAll("[data-i18n-ph]").forEach((node) => {
    node.placeholder = t(node.dataset.i18nPh);
  });
  if (el.langSwitch) {
    el.langSwitch.querySelectorAll(".seg-btn").forEach((b) => {
      b.classList.toggle("is-active", b.dataset.lang === state.lang);
      b.setAttribute("aria-pressed", String(b.dataset.lang === state.lang));
    });
  }
}

function bindLangSwitch() {
  if (!el.langSwitch) return;
  el.langSwitch.querySelectorAll(".seg-btn").forEach((button) => {
    button.addEventListener("click", () => {
      state.lang = button.dataset.lang === "vi" ? "vi" : "en";
      applyI18n();
      renderAll();
      persistQuiet();
    });
  });
}

/* ── toolbar ──────────────────────────────────────────── */

function bindToolbar() {
  el.addShotBtn.addEventListener("click", () => {
    if (!guardEdit()) return;
    const shot = withOrigin(blankShot(state.shots.length + 1), "local");
    state.shots.push(shot);
    state.activeId = shot.id;
    state.tab = "subjects";
    renderAll();
    persist(t("msg.addedShot"));
  });

  /* one clipboard helper for every copy path */
  const copyText = async (text, label) => {
    let ok = true;
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      const ta = document.createElement("textarea");
      ta.value = text;
      ta.style.position = "fixed";
      ta.style.opacity = "0";
      document.body.appendChild(ta);
      ta.select();
      ok = document.execCommand("copy");
      document.body.removeChild(ta);
    }
    toast(ok ? `${t("msg.copiedToast")} · ${label}` : t("msg.copyBlocked"));
    setStatus(ok ? `${t("msg.copied")} · ${label}` : t("msg.copyBlocked"));
    return ok;
  };

  /* YAML / JSON: the main button previews, the caret opens copy / save. */
  let previewKind = "yaml";

  const renderPreview = () => {
    const shot = activeShot();
    if (!shot) return;
    el.previewTitle.textContent = previewKind.toUpperCase();
    el.previewBody.textContent = outputText(shot, previewKind);
    [...el.previewSwitch.querySelectorAll(".seg-btn")].forEach((b) => {
      b.classList.toggle("is-active", b.dataset.kind === previewKind);
    });
  };

  const openPreview = (kind) => {
    previewKind = kind;
    renderPreview();
    el.previewGate.classList.remove("is-hidden");
    el.previewBody.scrollTop = 0;
  };

  if (el.previewGate) {
    [...el.previewSwitch.querySelectorAll(".seg-btn")].forEach((b) => {
      b.addEventListener("click", () => {
        previewKind = b.dataset.kind === "json" ? "json" : "yaml";
        renderPreview();
      });
    });

    el.previewCopy.addEventListener("click", () => copyText(el.previewBody.textContent, previewKind.toUpperCase()));
    el.previewSave.addEventListener("click", () => saveFile(previewKind));
    el.previewClose.addEventListener("click", () => el.previewGate.classList.add("is-hidden"));
    el.previewGate.addEventListener("click", (event) => {
      if (event.target === el.previewGate) el.previewGate.classList.add("is-hidden");
    });
  }

  const closeMenus = () => {
    ["yaml", "json"].forEach((k) => {
      const menu = k === "yaml" ? el.yamlMenu : el.jsonMenu;
      const caret = k === "yaml" ? el.yamlCaret : el.jsonCaret;
      menu.classList.add("is-hidden");
      caret.setAttribute("aria-expanded", "false");
    });
  };

  const wireDrop = (kind) => {
    const menu = kind === "yaml" ? el.yamlMenu : el.jsonMenu;
    const caret = kind === "yaml" ? el.yamlCaret : el.jsonCaret;
    const main = kind === "yaml" ? el.yamlBtn : el.jsonBtn;

    const run = async (act) => {
      closeMenus();
      if (act === "save") {
        saveFile(kind);
        return;
      }
      if (act === "preview") {
        openPreview(kind);
        return;
      }
      const shot = activeShot();
      if (!shot) return;
      await copyText(outputText(shot, kind), kind.toUpperCase());
    };

    main.addEventListener("click", () => run("preview"));
    caret.addEventListener("click", (event) => {
      event.stopPropagation();
      const open = menu.classList.contains("is-hidden");
      closeMenus();
      if (open) {
        menu.classList.remove("is-hidden");
        caret.setAttribute("aria-expanded", "true");
      }
    });
    menu.querySelectorAll(".drop-item").forEach((item) => {
      item.addEventListener("click", () => run(item.dataset.act));
    });
  };

  wireDrop("yaml");
  wireDrop("json");

  document.addEventListener("click", (event) => {
    if (!event.target.closest(".drop")) closeMenus();
  });

  document.addEventListener("keydown", (event) => {
    if (event.key !== "Escape") return;
    closeMenus();
    if (el.previewGate) el.previewGate.classList.add("is-hidden");
  });

  /* RePrompt: the opening line plus the bare field skeleton */
  el.promptBtn.addEventListener("click", async () => {
    const shot = activeShot();
    if (!shot) return;
    await copyText(promptText(shot), t("btn.prompt"));
  });

  /* admin edits the opening line */
  const openPromptGate = () => {
    el.promptText.value = loadInstruction();
    el.promptGate.classList.remove("is-hidden");
    el.promptText.focus();
    el.promptText.select();
  };

  el.promptEditBtn.addEventListener("click", () => {
    if (!guardEdit()) return;
    openPromptGate();
  });

  el.promptCancel.addEventListener("click", () => el.promptGate.classList.add("is-hidden"));

  el.promptForm.addEventListener("submit", (event) => {
    event.preventDefault();
    if (!guardEdit()) return;
    saveInstruction(el.promptText.value.trim() || DEFAULT_INSTRUCTION);
    el.promptGate.classList.add("is-hidden");
    setStatus(t("msg.instructionSaved"));
  });

  el.promptGate.addEventListener("click", (event) => {
    if (event.target === el.promptGate) el.promptGate.classList.add("is-hidden");
  });

  if (el.collapseAllBtn) {
    el.collapseAllBtn.addEventListener("click", () => {
      const next = !(SCHEMA.length > 0 && SCHEMA.every((sec) => state.collapsed[sec.id]));
      SCHEMA.forEach((sec) => (state.collapsed[sec.id] = next));
      persistQuiet();
      renderPalette();
      renderDoc();
    });
  }

  if (el.docSearch) {
    el.docSearch.addEventListener("input", () => {
      state.search = el.docSearch.value.trim().toLowerCase();
      renderDoc();
    });
  }

  el.importBtn.addEventListener("click", () => el.importInput.click());

  el.resetBtn.addEventListener("click", () => {
    if (!guardEdit()) return;
    if (!confirm(t("msg.resetConfirm"))) return;
    state.shots = defaultShots();
    state.activeId = state.shots[0].id;
    state.tab = "subjects";
    state.secTab = SCHEMA[0]?.id ?? null;
    state.field = null;
    renderAll();
    persist(t("msg.reset"));
  });

  el.importInput.addEventListener("change", async (event) => {
    if (!guardEdit()) {
      event.target.value = "";
      return;
    }
    const files = Array.from(event.target.files || []);
    if (!files.length) return;
    const imported = [];
    for (const file of files) {
      try {
        const text = await file.text();
        const raw = looksLikeJson(text) ? JSON.parse(text) : parseYaml(text);
        const rows = Array.isArray(raw) ? raw : [raw];
        rows.forEach((row) => imported.push(withOrigin(normalizeShot(row, stripExt(file.name)), "local")));
      } catch (error) {
        setStatus(`${t("msg.importFailed")} ${file.name}: ${error.message}`);
      }
    }
    if (imported.length) {
      state.shots = imported;
      state.activeId = imported[0].id;
      state.tab = "subjects";
      renderAll();
      persist(`${t("msg.imported")} (${imported.length})`);
    }
    event.target.value = "";
  });

  document.addEventListener("keydown", (event) => {
    if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "s") {
      event.preventDefault();
      saveFile("yaml");
    }
  });
}

/* the whole prompt: the opening instruction, then the YAML body */
/* The skeleton of the document: section and field names only, no values,
   so the instruction can be handed to a model as a fill-in-the-blanks form. */
function structureText(shot) {
  const lines = [];
  const title = (shot.data.meta?.name || "").trim();
  if (title) lines.push(`name:`);

  SCHEMA.forEach((section) => {
    if (!secEnabled(shot, section.id)) return;

    if (section.type === "list") {
      const field = section.fields[0];
      if (field && fieldEnabled(shot, section.id, field.key)) lines.push(`${section.id}:`);
      return;
    }

    const keys = section.fields.filter((f) => fieldEnabled(shot, section.id, f.key)).map((f) => f.key);
    if (!keys.length) return;
    lines.push(`${section.id}:`);
    keys.forEach((k) => lines.push(`  ${k}:`));
  });

  return lines.join("\n");
}

function promptText(shot) {
  const instruction = loadInstruction().trim();
  const body = structureText(shot);
  return instruction ? `${instruction}\n\n${body}` : body;
}

/* a .json saved as .txt or pasted YAML must still import correctly */
function looksLikeJson(text) {
  const head = String(text).trimStart()[0];
  return head === "{" || head === "[";
}

function saveFile(format) {
  const shot = activeShot();
  if (!shot) return;
  const base = slugify(shot.data.meta.name || "prompt");
  if (format === "json") {
    download(`${base}.json`, outputText(shot, "json"), "application/json");
    setStatus(t("msg.jsonExported"));
  } else {
    download(`${base}.yaml`, outputText(shot, "yaml"), "text/yaml;charset=utf-8");
    setStatus(`${t("msg.downloaded")} ${base}.yaml`);
  }
}

function outputText(shot, format) {
  const obj = buildJson(shot);
  return format === "json" ? JSON.stringify(obj, null, 2) : toYaml(obj);
}

/* ── state ────────────────────────────────────────────── */

async function loadBakedDefaults() {
  try {
    const res = await fetch(`${BAKED_URL}?t=${Date.now()}`, { cache: "no-store" });
    if (!res.ok) return;
    const raw = await res.json();
    if (!raw || !Array.isArray(raw.shots) || !raw.shots.length) return;
    bakedDefaults = {
      rev: Number(raw.rev) || 1,
      shots: raw.shots,
      schema: raw.schema && Array.isArray(raw.schema.sections) ? raw.schema : null,
      tags: raw.tags && typeof raw.tags === "object" ? raw.tags : null,
      instruction: typeof raw.instruction === "string" ? raw.instruction : ""
    };
    adoptBakedWorkspace();
  } catch {
    /* opened from file:// or the file is absent: fall back to the code default */
  }
}

/* copy the shipped workspace into storage before the app reads its layout */
function adoptBakedWorkspace() {
  if (!bakedDefaults) return false;
  const stored = (() => {
    try {
      const raw = JSON.parse(localStorage.getItem(DEFAULTS_KEY) || "null");
      if (Array.isArray(raw)) return { rev: 0 };
      if (raw && typeof raw === "object") return { rev: Number(raw.rev) || 0 };
    } catch {
      /* ignore */
    }
    return { rev: -1 };
  })();
  if (bakedDefaults.rev <= stored.rev) return false;
  try {
    localStorage.setItem(DEFAULTS_KEY, JSON.stringify({ rev: bakedDefaults.rev, shots: normalizeDeck(bakedDefaults.shots) }));
    if (bakedDefaults.schema) localStorage.setItem(SCHEMA_KEY, JSON.stringify(bakedDefaults.schema));
    if (bakedDefaults.tags) localStorage.setItem(DEFAULT_TAG_KEY, JSON.stringify(bakedDefaults.tags));
    if (bakedDefaults.instruction) localStorage.setItem(INSTRUCTION_KEY, bakedDefaults.instruction);
    return true;
  } catch {
    return false;
  }
}

function normalizeDeck(shots) {
  return shots.map((raw) => {
    const shot = normalizeShot(raw, "");
    return withOrigin(shot, "default");
  });
}

function localDefaults() {
  try {
    const raw = JSON.parse(localStorage.getItem(DEFAULTS_KEY) || "null");
    if (Array.isArray(raw)) return { rev: 0, shots: raw };
    if (raw && Array.isArray(raw.shots)) return { rev: Number(raw.rev) || 0, shots: raw.shots };
  } catch {
    /* ignore */
  }
  return { rev: -1, shots: null };
}

function readShots(key) {
  try {
    const raw = JSON.parse(localStorage.getItem(key) || "null");
    if (Array.isArray(raw)) return raw;
    if (raw && Array.isArray(raw.shots)) return raw.shots;
  } catch {
    /* ignore */
  }
  return null;
}

function loadState() {
  let saved = null;
  try {
    saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || "null");
  } catch {
    saved = null;
  }

  /* the document is two decks: the stock shots and the ones made on this machine */
  const stored = localDefaults();
  const savedDefaults = bakedDefaults && bakedDefaults.rev > stored.rev ? bakedDefaults.shots : stored.shots;
  const savedMine = readShots(MINE_KEY);
  const legacy = !savedDefaults && !savedMine && saved && Array.isArray(saved.shots) && saved.shots.length
    ? saved.shots
    : null;

  if (savedDefaults || savedMine || legacy) {
    const defaults = savedDefaults || legacy || [];

    const mine = savedMine || [];
    state.shots = [
      ...defaults.map((raw) => withOrigin(normalizeShot(raw, ""), "default")),
      ...mine.map((raw) => withOrigin(normalizeShot(raw, ""), "local"))
    ];
    if (!state.shots.length) state.shots = defaultShots().map((x) => withOrigin(x, "default"));
    const wanted = saved?.activeId;
    state.activeId = state.shots.some((s) => s.id === wanted) ? wanted : state.shots[0].id;
  } else if (saved && Array.isArray(saved.shots) && saved.shots.length) {
    state.shots = saved.shots.map((s) => normalizeShot(s, ""));
    state.activeId = saved.activeId ?? state.shots[0].id;
    state.tab = saved.tab || "subjects";
    state.secTab = saved.secTab || null;
    state.field = saved.field || null;
    state.collapsed = saved.collapsed && typeof saved.collapsed === "object" ? saved.collapsed : {};
    state.lang = "vi"; // one language only
    state.restored = true;
  } else {
    try {
      state.shots = defaultShots().map((x) => withOrigin(x, "default"));
    } catch (error) {
      /* a half-deleted schema must not leave the app with no document at all */
      state.shots = [withOrigin(blankShot(1), "default")];
    }
    state.activeId = state.shots[0].id;
  }

  if (saved) {
    state.shots.forEach((shot) => {
      if (typeof saved.activeId === "string" && saved.activeId === shot.id) state.activeId = shot.id;
    });
  }
}

function persist(message) {
  persistQuiet();
  if (message) setStatus(message);
}

function persistQuiet() {
  /* every visitor keeps their own shots and tags; the admin deck is admin-only */
  try {
    const defaults = state.shots.filter((s) => s.origin !== "local");
    const mine = state.shots.filter((s) => s.origin === "local");
    const rev = bakedDefaults ? bakedDefaults.rev : (localDefaults().rev || 0);
    if (isAdmin()) localStorage.setItem(DEFAULTS_KEY, JSON.stringify({ rev, shots: defaults }));
    localStorage.setItem(MINE_KEY, JSON.stringify(mine));
    localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify({
        activeId: state.activeId,
        tab: state.tab,
        secTab: state.secTab,
        field: state.field,
        collapsed: state.collapsed,
        lang: state.lang
      })
    );
  } catch {
    setStatus(t("msg.savedFailed"));
  }
  scheduleAutoPush(); // the pushed workspace carries the layout and tags too
}

function setStatus(message, opts = {}) {
  const note = opts.session && !isAdmin() ? ` · ${t("role.sessionOnly")}` : "";
  el.statusText.textContent = `${message}${note}`;
  el.statusText.classList.add("is-flash");
  clearTimeout(setStatus._t);
  setStatus._t = setTimeout(() => el.statusText.classList.remove("is-flash"), 900);
}

function toast(message) {
  el.toast.textContent = message;
  el.toast.classList.add("is-on");
  clearTimeout(toast._t);
  toast._t = setTimeout(() => el.toast.classList.remove("is-on"), 2200);
}

/* ── render ───────────────────────────────────────────── */

/* a row matches the search box when its key, its label or one of its chips does */
function matchesSearch(shot, section, field, q) {
  if (field.key.toLowerCase().includes(q)) return true;
  if (fieldLabel(section, field).toLowerCase().includes(q)) return true;
  const value = getFieldValue(shot, section, field);
  const values = Array.isArray(value) ? value : [value];
  return values.some((v) => String(v ?? "").toLowerCase().includes(q));
}

/* ── palette: the stock sections, so a deleted one can come back ── */

function renderPalette() {
  const allCollapsed = SCHEMA.length > 0 && SCHEMA.every((sec) => state.collapsed[sec.id]);
  if (el.collapseAllBtn) el.collapseAllBtn.textContent = allCollapsed ? t("tree.expandAll") : t("tree.collapseAll");
}

function addDefaultSection(defId) {
  if (!guardEdit()) return;
  const def = DEFAULT_SECTIONS.find((s) => s.id === defId);
  if (!def) return;

  const base = def.id;
  let id = base;
  let n = 2;
  while (SCHEMA.some((s) => s.id === id)) {
    id = `${base}_${n}`;
    n += 1;
  }

  const clone = JSON.parse(JSON.stringify(def));
  clone.id = id;
  if (id !== base) {
    clone.dupOf = base;
    clone.dupNo = n - 1;
  } else {
    delete clone.name;
  }

  /* put it back where it belongs in the stock order */
  let at = SCHEMA.findIndex((s) => s.id === base);
  if (at < 0) {
    const order = DEFAULT_SECTIONS.findIndex((d) => d.id === base);
    const prev = DEFAULT_SECTIONS.slice(0, order).map((d) => d.id).reverse()
      .map((pid) => SCHEMA.findIndex((s) => s.id === pid || s.id.startsWith(`${pid}_`)))
      .find((i) => i >= 0);
    at = prev === undefined ? SCHEMA.length - 1 : prev;
  }
  SCHEMA.splice(at + 1, 0, clone);

  state.shots.forEach((shot) => {
    shot.data[id] = blankSectionData(id);
    shot.enabled[id] = true;
  });

  persistSchema();
  renderAll();
  persist(t("palette.added"));
}

function renderAll() {
  renderPalette();
  renderShotList();
  renderDoc();
  renderTags();
  renderJson();
  if (state.restored) {
    setStatus(t("msg.restored"));
    state.restored = false;
  } else if (!el.statusText.textContent || el.statusText.textContent === "—") {
    setStatus(t("msg.ready"));
  }
}

/* ── middle column: YAML-like document with inline controls ── */

function renderDoc() {
  const shot = activeShot();
  el.doc.innerHTML = "";
  if (!shot) return;

  SCHEMA.forEach((section) => {
    const block = buildSectionBlock(section, shot);
    if (block) el.doc.appendChild(block);
  });

  const add = document.createElement("button");
  add.type = "button";
  add.className = "doc-addsec";
  add.textContent = `+ ${t("tabs.addTip")}`;
  add.addEventListener("click", () => openSectionGate());
  el.doc.appendChild(add);

  /* the stock sections live at the end of the tree: they are the thing you reach for after a delete */
  el.doc.appendChild(buildPalette());
}

function buildPalette() {
  const wrap = document.createElement("div");
  wrap.className = "sec-palette";

  const cap = document.createElement("span");
  cap.className = "sec-palette__cap";
  cap.textContent = t("palette.title");
  wrap.appendChild(cap);

  DEFAULT_SECTIONS.forEach((def) => {
    const chip = document.createElement("button");
    chip.type = "button";
    chip.className = "sec-palette__chip";
    chip.dataset.default = def.id;
    chip.textContent = t(`sec.${def.id}`);
    chip.title = `${def.id} · ${def.fields.length} ${t("palette.fields")}`;
    chip.addEventListener("click", () => addDefaultSection(def.id));
    wrap.appendChild(chip);
  });

  return wrap;
}

/* one section in the tree: header (collapse, hide, lock, name, ⋯, ×) then body */
function buildSectionBlock(section, shot) {
  const block = document.createElement("div");
  block.className = section.flat ? "doc-sec doc-sec--flat" : "doc-sec";
  block.dataset.section = section.id;

  const secOn = section.alwaysEmitted ? true : secEnabled(shot, section.id);
  const secLocked = section.lockable !== false && Boolean(shot.locks.section[section.id]);
  const collapsed = Boolean(state.collapsed[section.id]) && !state.search;

  if (!secOn) block.classList.add("is-off");
  if (secLocked) block.classList.add("is-locked");

  const head = document.createElement("div");
  head.className = "doc-row doc-row--sec";
  head.dataset.section = section.id;

  const chev = document.createElement("button");
  chev.type = "button";
  chev.className = "doc-chev";
  chev.setAttribute("aria-label", t("tree.expand"));
  chev.textContent = collapsed ? "▸" : "▾";
  chev.addEventListener("click", (event) => {
    event.stopPropagation();
    state.collapsed[section.id] = !collapsed;
    persistQuiet();
    renderDoc();
  });
  head.appendChild(chev);

  const acts = document.createElement("div");
  acts.className = "doc-acts";
  if (!section.alwaysEmitted) {
    acts.appendChild(
      docAction("eye", secOn, t("tree.toggleTip"), () => {
        shot.enabled[section.id] = !secOn;
        renderDoc();
        renderJson();
        persist(secOn ? t("msg.excluded") : t("msg.included"));
      })
    );
  }
  if (section.lockable !== false) {
    acts.appendChild(
      docAction("lock", secLocked, t("tree.lockTip"), () => {
        shot.locks.section[section.id] = !shot.locks.section[section.id];
        renderDoc();
        renderJson();
        persist(shot.locks.section[section.id] ? t("msg.locked") : t("msg.unlocked"));
      })
    );
  }
  head.appendChild(acts);

  const key = document.createElement("span");
  key.className = "doc-key doc-key--sec";
  key.textContent = `${secLabel(section)}:`;
  key.title = `${section.id} — ${secLabel(section)}`;
  key.dataset.rawKey = section.id;
  head.appendChild(key);

  if (section.alwaysEmitted) {
    const badge = document.createElement("span");
    badge.className = "doc-badge";
    badge.textContent = t("tree.always");
    head.appendChild(badge);
  }

  /* clone the whole section — that is how you add a second Subjects, Inpaint, … */
  const dup = document.createElement("button");
  dup.type = "button";
  dup.className = "doc-act doc-act--dupsec";
  dup.textContent = "⧉";
  dup.title = t("sec.duplicateTip");
  dup.setAttribute("aria-label", t("sec.duplicateTip"));
  dup.addEventListener("click", (event) => {
    event.stopPropagation();
    if (!guardEdit()) return;
    duplicateSection(section);
  });
  head.appendChild(dup);

  /* every visitor may reshape a section — only the admin's changes are stored */
  const menu = document.createElement("button");
  menu.type = "button";
  menu.className = "doc-act doc-act--fields";
  menu.innerHTML = "&#8943;";
  menu.title = t("fields.openTip");
  menu.setAttribute("aria-label", t("fields.openTip"));
  menu.addEventListener("click", (event) => {
    event.stopPropagation();
    if (!guardEdit()) return;
    openFieldEditor(section);
  });

  if (SCHEMA.length > 1) {
    const del = document.createElement("button");
    del.type = "button";
    del.className = "doc-act doc-act--dels";
    del.innerHTML = "&times;";
    del.title = t("tabs.removeTip");
    del.setAttribute("aria-label", t("tabs.removeTip"));
    del.addEventListener("click", (event) => {
      event.stopPropagation();
      if (!guardEdit()) return;
      if (!confirm(`${t("tabs.confirmRemove")} "${secLabel(section)}"?`)) return;
      const at = SCHEMA.findIndex((x) => x.id === section.id);
      if (at < 0) return;
      SCHEMA.splice(at, 1);
      state.shots.forEach((sh) => {
        delete sh.data[section.id];
        delete sh.enabled[section.id];
        delete sh.locks.section[section.id];
      });
      persistSchema();
      renderAll();
      persist(t("tabs.removed"));
    });
    head.appendChild(menu);
    head.appendChild(del);
  } else {
    head.appendChild(menu);
  }

  block.appendChild(head);

  if (!collapsed) {
    const body = document.createElement("div");
    body.className = "doc-body";
    const q = state.search;
    const visible = q
      ? section.fields.filter((field) => matchesSearch(shot, section, field, q))
      : section.fields;

    if (q && !visible.length) return null;

    visible.forEach((field) => body.appendChild(buildFieldRow(section, field, shot)));
    block.appendChild(body);
  }

  return block;
}


/* copy a section, with its data, so the document can hold Subjects, Subjects 2, … */
function duplicateSection(section) {
  const base = section.id;
  let n = 2;
  while (SCHEMA.some((s) => s.id === `${base}_${n}`)) n += 1;
  const id = `${base}_${n}`;

  const clone = JSON.parse(JSON.stringify(section));
  clone.id = id;
  delete clone.name;
  clone.dupOf = section.dupOf || base;
  clone.dupNo = section.dupNo ? section.dupNo + 1 : n;
  if (section.type) clone.type = section.type;

  const at = SCHEMA.findIndex((s) => s.id === base);
  SCHEMA.splice(at < 0 ? SCHEMA.length : at + 1, 0, clone);

  state.shots.forEach((shot) => {
    const source = shot.data[base];
    shot.data[id] = source === undefined ? blankSectionData(id) : JSON.parse(JSON.stringify(source));
    shot.enabled[id] = secEnabled(shot, base);
    if (shot.locks.section[base]) shot.locks.section[id] = true;
  });

  persistSchema();
  renderAll();
  persist(t("sec.duplicated"));
}


/* ── generic repeatable section: N groups, each a copy of the field set ── */


/* ── inpaint operations: repeatable cards grouped by field.group ── */


/* a field row with an explicit getter/setter (used by the ops cards) */


function docAction(kind, active, title, onClick) {
  const b = document.createElement("button");
  b.type = "button";
  b.className = `doc-act doc-act--${kind}${active ? " is-on" : ""}`;
  b.title = title;
  b.setAttribute("aria-pressed", String(active));
  b.innerHTML = kind === "eye" ? (active ? EYE_ON : EYE_OFF) : active ? LOCK_ON : LOCK_OFF;
  b.addEventListener("click", (event) => {
    event.stopPropagation();
    if (!guardEdit()) return;
    onClick();
  });
  return b;
}

/* Every value renders as chips. Text entry happens only in the tag column. */
function buildFieldRow(section, field, shot) {
  const fieldKey = `${section.id}.${field.key}`;
  const sectionLocked = section.lockable !== false && Boolean(shot.locks.section[section.id]);
  const fieldLocked = Boolean(shot.locks.field[fieldKey]);
  const locked = sectionLocked || fieldLocked;
  const included = fieldEnabled(shot, section.id, field.key);

  const row = document.createElement("div");
  row.className = "doc-row doc-row--field";
  row.dataset.fieldKey = fieldKey;
  if (!included) row.classList.add("is-off");
  if (locked) row.classList.add("is-locked");
  if (state.field === fieldKey) row.classList.add("is-current");
  if (field.group) row.classList.add("doc-row--nested");

  const key = document.createElement("span");
  key.className = "doc-key";
  key.textContent = `${fieldLabel(section, field)}:`;
  key.title = `${field.key} — ${fieldLabel(section, field)}`;
  key.dataset.rawKey = field.key;
  row.appendChild(key);

  const val = document.createElement("div");
  val.className = "doc-val";
  val.appendChild(
    buildValueChips(shot, section, field, getFieldValue(shot, section, field), locked, {
      emptyLabel: t("empty.noItems"),
      prefixNo: section.id === "exclude"
    })
  );
  row.appendChild(val);

  const acts = document.createElement("div");
  acts.className = "doc-acts";
  acts.appendChild(
    docAction("eye", included, t("tree.toggleTip"), () => {
      setFieldEnabled(shot, section.id, field.key, !included);
      renderDoc();
      renderTags();
      renderJson();
      persist(included ? t("msg.excluded") : t("msg.included"));
    })
  );
  if (section.lockable !== false) {
    acts.appendChild(
      docAction("lock", fieldLocked, t("tree.lockTip"), () => {
        shot.locks.field[fieldKey] = !shot.locks.field[fieldKey];
        renderDoc();
        renderTags();
        renderJson();
        persist(shot.locks.field[fieldKey] ? t("msg.locked") : t("msg.unlocked"));
      })
    );
  }
  row.insertBefore(acts, row.firstChild);

  row.addEventListener("click", () => {
    state.field = fieldKey;
    state.tab = section.id;
    persistQuiet();
    renderDoc();
    renderTags();
  });

  return row;
}

/* Build the chip list for one value. Strings become a single chip. */
function buildValueChips(shot, section, field, rawValue, locked, opts = {}) {
  const shown = (item) => (opts.prefixNo ? withNoTag(item) : item);
  const wrap = document.createElement("div");
  wrap.className = "chips";

  const isMulti = field.type === "list" || field.type === "colors";
  const items = isMulti
    ? (Array.isArray(rawValue) ? rawValue : [])
    : rawValue === "" || rawValue === null || rawValue === undefined
      ? []
      : [String(rawValue)];

  const write = (value) =>
    opts.setValue ? opts.setValue(value) : setFieldValue(shot, section, field, value);

  const removeItem = (index) => {
    if (isMulti) {
      const next = [...items];
      next.splice(index, 1);
      write(next);
    } else {
      write("");
    }
    renderDoc();
    renderTags();
    renderJson();
    persistQuiet();
  };

  items.forEach((item, index) => {
    const chip = document.createElement("span");
    chip.className = "chip";

    if (field.type !== "colors" && normalizeHex(item)) {
      const dot = document.createElement("i");
      dot.className = "chip-dot";
      dot.style.backgroundColor = normalizeHex(item);
      chip.appendChild(dot);
      const txt = document.createElement("em");
      txt.className = "chip-name";
      txt.textContent = item;
      txt.title = item;
      chip.appendChild(txt);
    } else if (field.type === "colors") {
      const dot = document.createElement("i");
      dot.className = "chip-dot";
      dot.style.backgroundColor = normalizeHex(item) || item;
      chip.appendChild(dot);
      const nm = document.createElement("em");
      nm.className = "chip-name";
      nm.textContent = nearestColorName(item) || item;
      chip.appendChild(nm);
    } else {
      const txt = document.createElement("em");
      txt.className = "chip-name";
      txt.textContent = shown(item);
      txt.title = shown(item);
      if (item.length > 42) chip.classList.add("chip--block");
      chip.appendChild(txt);
    }

    /* click the label to rewrite it: that is how a level gets pinned to a property */
    if (!locked && field.type !== "colors") {
      const txt = chip.querySelector(".chip-name");
      if (txt) {
        txt.classList.add("chip-name--editable");
        txt.title = t("chip.edit");
        txt.addEventListener("click", (event) => {
          event.stopPropagation();
          if (!guardEdit()) return;
          const next = window.prompt(t("chip.edit"), item);
          if (next === null) return;
          const value = next.trim();
          if (!value || value === item) return;
          if (isMulti) {
            const list = [...items];
            list[index] = value;
            write(list);
          } else {
            write(value);
          }
          renderDoc();
          renderTags();
          renderJson();
          persistQuiet();
        });
      }
    }

    if (!locked) {
      const x = document.createElement("button");
      x.type = "button";
      x.className = "chip-x";
      x.innerHTML = "&times;";
      x.title = t("btn.remove");
      x.addEventListener("click", (event) => {
        event.stopPropagation();
        if (!guardEdit()) return;
        removeItem(index);
      });
      chip.appendChild(x);
    }

    wrap.appendChild(chip);
  });

  if (!items.length) {
    const none = document.createElement("span");
    none.className = "doc-empty";
    none.textContent = opts.emptyLabel || "—";
    wrap.appendChild(none);
  }

  return wrap;
}


function download(name, text, type) {
  const blob = new Blob([text], { type });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  toast(`${t("msg.downloadToast")} ${name}`);
}

/* Rename a shot in place, in the shots column — the only editable shot property. */
function beginShotRename(shotId) {
  if (!guardEdit()) return;
  const shot = state.shots.find((s) => s.id === shotId);
  const row = el.shotList.querySelector(`.frame[data-shot-id="${shotId}"]`);
  if (!shot || !row || row.querySelector(".frame-rename")) return;
  const name = row.querySelector(".frame-name");
  if (!name) return;

  const input = document.createElement("input");
  input.type = "text";
  input.className = "frame-rename";
  input.value = shot.data.meta.name || "";
  input.placeholder = t("meta.name.ph");
  input.spellcheck = false;

  let settled = false;
  const finish = (save) => {
    if (settled) return;
    settled = true;
    const next = input.value.trim();
    if (save && next) shot.data.meta.name = next;
    renderShotList();
    renderJson();
    persistQuiet();
  };

  input.addEventListener("click", (e) => e.stopPropagation());
  input.addEventListener("dblclick", (e) => e.stopPropagation());
  input.addEventListener("keydown", (e) => {
    e.stopPropagation();
    if (e.key === "Enter") { e.preventDefault(); finish(true); }
    else if (e.key === "Escape") { e.preventDefault(); finish(false); }
  });
  input.addEventListener("blur", () => finish(true));

  name.replaceWith(input);
  input.focus();
  input.select();
}

let dragShotId = null;
let shotImagePicking = null;

function pickShotImage(shotId) {
  shotImagePicking = shotId;
  let input = document.getElementById("shotImageInput");
  if (!input) {
    input = document.createElement("input");
    input.type = "file";
    input.accept = "image/*";
    input.id = "shotImageInput";
    input.className = "visually-hidden";
    input.addEventListener("change", () => {
      const file = input.files && input.files[0];
      const id = shotImagePicking;
      input.value = "";
      if (!file || !id) return;
      readImageFile(file, (dataUrl) => {
        const shot = state.shots.find((x) => x.id === id);
        if (!shot || !dataUrl) return;
        shot.data.meta.image = dataUrl;
        renderAll();
        persist(t("shots.previewSaved"));
      });
    });
    document.body.appendChild(input);
  }
  input.click();
}

/* move the dragged shot to just before / after the target, stays inside its own deck */
function dropShotOn(targetId, after) {
  if (!dragShotId || dragShotId === targetId) return false;
  const from = state.shots.findIndex((s) => s.id === dragShotId);
  const moved = state.shots[from];
  const to = state.shots.findIndex((s) => s.id === targetId);
  if (from < 0 || to < 0) return false;
  if (state.shots[to].origin !== moved.origin) return false;

  state.shots.splice(from, 1);
  const at = state.shots.findIndex((s) => s.id === targetId);
  state.shots.splice(after ? at + 1 : at, 0, moved);
  renderAll();
  persist(t("shots.reordered"));
  return true;
}

function base64Utf8(text) {
  return btoa(unescape(encodeURIComponent(text)));
}

function workspacePayload() {
  const rev = (bakedDefaults ? bakedDefaults.rev : localDefaults().rev || 0) + 1;
  const shots = state.shots.filter((s) => s.origin !== "local").map((shot) => JSON.parse(JSON.stringify(shot)));

  /* the field layout, the tag libraries and the opening line travel with the deck */
  const sections = SCHEMA.map((sec) => {
    const entry = { id: sec.id, fields: fieldsOf(sec) };
    if (sec.name) entry.name = sec.name;
    if (sec.dupOf) {
      entry.dupOf = sec.dupOf;
      entry.dupNo = sec.dupNo;
    }
    if (sec.type) entry.type = sec.type;
    return entry;
  });
  const tags = loadDefaultTags() || {}; // the published libraries, not this machine's extras
  const instruction = localStorage.getItem(INSTRUCTION_KEY) || "";

  return { rev, shots, schema: { version: SCHEMA_VERSION, sections }, tags, instruction };
}

function defaultDeckText() {
  const payload = workspacePayload();
  return { rev: payload.rev, text: `${JSON.stringify(payload, null, 2)}\n`, payload };
}

async function ghToken(force) {
  let token = localStorage.getItem(GH_TOKEN_KEY) || "";
  if (token && !force) return token;
  const answer = window.prompt(t("shots.tokenPrompt"), token ? "" : "");
  if (answer === null) return "";
  token = answer.trim();
  if (token) localStorage.setItem(GH_TOKEN_KEY, token);
  else localStorage.removeItem(GH_TOKEN_KEY);
  return token;
}

/* commit assets/default-shots.json straight to the repo with the admin's token */
async function pushDefaults() {
  if (!isAdmin()) return false;
  const token = await ghToken(false);
  if (!token) return false;

  const { rev, text, payload } = defaultDeckText();
  const payloadOut = { rev, shots: payload.shots, schema: payload.schema, tags: payload.tags, instruction: payload.instruction };
  const api = `https://api.github.com/repos/${GH_REPO}/contents/${BAKED_URL}`;
  const headers = { Authorization: `token ${token}`, Accept: "application/vnd.github+json" };
  try {
    setStatus(t("shots.pushing"));
    const current = await fetch(api, { headers }).then((r) => r.json());
    const res = await fetch(api, {
      method: "PUT",
      headers: { ...headers, "Content-Type": "application/json" },
      body: JSON.stringify({
        message: `chore(defaults): rev ${rev}`,
        content: base64Utf8(text),
        sha: current && current.sha ? current.sha : undefined,
        branch: GH_BRANCH
      })
    });
    const payload = await res.json().catch(() => ({}));
    if (!res.ok) {
      const err = payload;
      const msg = `${t("shots.pushFailed")} ${err.message || res.status}`;
      if (res.status === 401) localStorage.removeItem(GH_TOKEN_KEY); // a dead token is useless, ask again
      setStatus(msg);
      toast(msg);
      return false;
    }
    bakedDefaults = { ...payloadOut };
    pushedHash = hashText(text);
    persistQuiet();
    const grade = payload?.commit?.sha ? ` · ${String(payload.commit.sha).slice(0, 7)}` : "";
    setStatus(`${t("shots.pushed")} · rev ${rev}${grade}`);
    toast(`${t("shots.pushed")} · rev ${rev}${grade}`);
    return true;
  } catch (error) {
    const msg = `${t("shots.pushFailed")} ${error.message}`;
    setStatus(msg);
    toast(msg);
    return false;
  }
}

function hashText(text) {
  let h = 0;
  for (let i = 0; i < text.length; i += 1) h = (h * 31 + text.charCodeAt(i)) | 0;
  return String(h);
}

let autoPushTimer = null;
function scheduleAutoPush() {
  if (!isAdmin() || localStorage.getItem(AUTOPUSH_KEY) !== "1") return;
  if (!localStorage.getItem(GH_TOKEN_KEY)) return;
  const { text } = defaultDeckText();
  if (hashText(text) === pushedHash) return;
  clearTimeout(autoPushTimer);
  autoPushTimer = setTimeout(() => pushDefaults(), 8000);
}

/* hand the current default deck back to the repo: the file is committed as assets/default-shots.json */
function exportDefaults() {
  const { rev, text } = defaultDeckText();
  download("default-shots.json", text, "application/json");
  setStatus(`${t("shots.shipped")} · rev ${rev}`);
  toast(`${t("shots.shipped")} · rev ${rev}`);
}

function renderShotList() {
  el.shotList.innerHTML = "";
  if (!state.shots.length) {
    el.shotList.innerHTML = `<div class="empty-node">${escapeHtml(t("empty.noShots"))}</div>`;
    return;
  }

  let index = -1;
  const draw = (shot) => {
    index += 1;
    const row = document.createElement("div");
    row.className = `frame${shot.id === state.activeId ? " is-active" : ""}`;
    row.dataset.shotId = shot.id;
    row.tabIndex = 0;
    row.setAttribute("role", "button");

    const thumb = document.createElement("div");
    thumb.className = "frame-thumb";
    const preview = shot.data.meta.image;
    if (preview) {
      const img = document.createElement("img");
      img.src = preview;
      img.alt = "";
      img.loading = "lazy";
      thumb.appendChild(img);
      if (isAdmin()) {
        const drop = document.createElement("button");
        drop.type = "button";
        drop.className = "frame-thumb-x";
        drop.innerHTML = "&times;";
        drop.title = t("shots.removePreview");
        drop.addEventListener("click", (event) => {
          event.stopPropagation();
          delete shot.data.meta.image;
          renderAll();
          persist(t("shots.previewRemoved"));
        });
        thumb.appendChild(drop);
      }
      thumb.addEventListener("click", (event) => {
        if (!isAdmin()) return;
        event.stopPropagation();
        pickShotImage(shot.id);
      });
      thumb.title = isAdmin() ? t("shots.changePreview") : "";
    } else if (isAdmin()) {
      const add = document.createElement("button");
      add.type = "button";
      add.className = "frame-thumb-add";
      add.textContent = "+";
      add.title = t("shots.addPreview");
      add.addEventListener("click", (event) => {
        event.stopPropagation();
        pickShotImage(shot.id);
      });
      thumb.appendChild(add);
    } else {
      thumb.classList.add("is-empty");
    }

    const num = document.createElement("div");
    num.className = "frame-num";
    num.textContent = String(index + 1).padStart(2, "0");

    const main = document.createElement("div");
    main.className = "frame-main";

    const name = document.createElement("div");
    name.className = "frame-name";
    name.textContent = shot.data.meta.name || "—";
    name.title = t("shot.renameTip");
    name.addEventListener("dblclick", (event) => {
      event.stopPropagation();
      beginShotRename(shot.id);
    });

    main.append(name);

    const select = () => {
      if (state.activeId === shot.id) return;
      state.activeId = shot.id;
      renderAll();
      persist();
    };

    const edit = document.createElement("button");
    edit.type = "button";
    edit.className = "btn btn--sm frame-edit";
    edit.textContent = "✎";
    edit.title = t("shot.renameTip");
    edit.setAttribute("aria-label", t("shot.renameTip"));
    edit.addEventListener("click", (event) => {
      event.stopPropagation();
      select();
      beginShotRename(shot.id);
    });

    const duplicate = document.createElement("button");
    duplicate.type = "button";
    duplicate.className = "btn btn--sm frame-duplicate";
    duplicate.textContent = "⧉";
    duplicate.title = t("shot.duplicateTip");
    duplicate.setAttribute("aria-label", t("shot.duplicateTip"));
    duplicate.addEventListener("click", (event) => {
      event.stopPropagation();
      duplicateShot(shot.id);
    });

    const remove = document.createElement("button");
    remove.type = "button";
    remove.className = "btn btn--danger btn--sm frame-remove";
    remove.textContent = "✕";
    remove.title = t("btn.remove");
    remove.addEventListener("click", (event) => {
      event.stopPropagation();
      removeShot(shot.id);
    });

    row.draggable = true;
    row.addEventListener("dragstart", (event) => {
      dragShotId = shot.id;
      row.classList.add("is-dragging");
      event.dataTransfer.effectAllowed = "move";
      event.dataTransfer.setData("text/plain", shot.id);
    });
    row.addEventListener("dragend", () => {
      dragShotId = null;
      row.classList.remove("is-dragging");
      el.shotList.querySelectorAll(".is-drop-before, .is-drop-after").forEach((n) => {
        n.classList.remove("is-drop-before", "is-drop-after");
      });
    });
    row.addEventListener("dragover", (event) => {
      const source = state.shots.find((x) => x.id === dragShotId);
      if (!source || source.id === shot.id || source.origin !== shot.origin) return;
      event.preventDefault();
      event.dataTransfer.dropEffect = "move";
      const box = row.getBoundingClientRect();
      const after = event.clientY > box.top + box.height / 2;
      row.classList.toggle("is-drop-after", after);
      row.classList.toggle("is-drop-before", !after);
    });
    row.addEventListener("dragleave", () => {
      row.classList.remove("is-drop-before", "is-drop-after");
    });
    row.addEventListener("drop", (event) => {
      event.preventDefault();
      const box = row.getBoundingClientRect();
      const after = event.clientY > box.top + box.height / 2;
      row.classList.remove("is-drop-before", "is-drop-after");
      dropShotOn(shot.id, after);
    });

    row.addEventListener("click", select);
    row.addEventListener("keydown", (e) => {
      if (e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        select();
      }
    });

    const actions = document.createElement("div");
    actions.className = "frame-actions";
    actions.append(edit, duplicate, remove);

    if (isAdmin()) {
      const local = shot.origin === "local";
      const move = document.createElement("button");
      move.type = "button";
      move.className = "btn btn--sm frame-move";
      move.textContent = local ? "⇧" : "⇩";
      move.title = local ? t("shots.toDefaults") : t("shots.toMine");
      move.setAttribute("aria-label", move.title);
      move.addEventListener("click", (event) => {
        event.stopPropagation();
        shot.origin = local ? "default" : "local";
        renderAll();
        persist(t("shots.moved"));
      });
      actions.append(move);
    }

    thumb.appendChild(num); // the index rides on the thumbnail, leaving the title room
    row.append(thumb, main, actions);
    el.shotList.appendChild(row);
  };

  const decks = [
    { origin: "default", label: t("shots.defaults"), hint: t("shots.defaultsHint") },
    { origin: "local", label: t("shots.mine"), hint: t("shots.mineHint") }
  ];

  decks.forEach((deck) => {
    const list = state.shots.filter((shot) => (deck.origin === "local" ? shot.origin === "local" : shot.origin !== "local"));
    const head = document.createElement("div");
    head.className = "shot-group";
    const headLabel = document.createElement("span");
    headLabel.textContent = deck.label;
    head.appendChild(headLabel);

    if (deck.origin === "default" && isAdmin()) {
      const addDefault = document.createElement("button");
      addDefault.type = "button";
      addDefault.className = "shot-group-add";
      addDefault.textContent = "+";
      addDefault.title = t("shots.addDefault");
      addDefault.setAttribute("aria-label", t("shots.addDefault"));
      addDefault.addEventListener("click", () => {
        const shot = withOrigin(blankShot(state.shots.length + 1), "default");
        const at = state.shots.map((x) => x.origin !== "local").lastIndexOf(true);
        state.shots.splice(at + 1, 0, shot);
        state.activeId = shot.id;
        renderAll();
        persist(t("msg.addedShot"));
      });
      const ship = document.createElement("button");
      ship.type = "button";
      ship.className = "shot-group-add shot-group-ship";
      ship.textContent = "⤓";
      ship.title = t("shots.shipDefaults");
      ship.setAttribute("aria-label", t("shots.shipDefaults"));
      ship.addEventListener("click", () => exportDefaults());
      const push = document.createElement("button");
      push.type = "button";
      push.className = "shot-group-add shot-group-push";
      push.textContent = "⇪";
      push.title = t("shots.pushTip");
      push.setAttribute("aria-label", t("shots.pushTip"));
      push.addEventListener("click", async () => {
        if (push.disabled) return;
        push.disabled = true;
        const label = push.textContent;
        push.textContent = "…";
        try {
          if (!localStorage.getItem(GH_TOKEN_KEY)) await ghToken(false);
          await pushDefaults();
        } finally {
          push.disabled = false;
          push.textContent = label;
        }
      });

      const auto = document.createElement("button");
      auto.type = "button";
      auto.className = "shot-group-add shot-group-auto";
      const autoOn = localStorage.getItem(AUTOPUSH_KEY) === "1";
      auto.textContent = autoOn ? "A" : "a";
      auto.classList.toggle("is-on", autoOn);
      auto.title = t(autoOn ? "shots.autoOn" : "shots.autoOff");
      auto.setAttribute("aria-label", auto.title);
      auto.addEventListener("click", () => {
        const next = localStorage.getItem(AUTOPUSH_KEY) === "1" ? "0" : "1";
        localStorage.setItem(AUTOPUSH_KEY, next);
        renderShotList();
        setStatus(t(next === "1" ? "shots.autoEnabled" : "shots.autoDisabled"));
      });

      head.append(addDefault, ship, push, auto);
    }
    el.shotList.appendChild(head);

    if (!list.length) {
      const empty = document.createElement("div");
      empty.className = "shot-group-empty";
      empty.textContent = deck.hint;
      el.shotList.appendChild(empty);
      return;
    }
    list.forEach(draw);
  });
}

/* ── outline tree ─────────────────────────────────────── */

const EYE_ON = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12Z"/><circle cx="12" cy="12" r="3"/></svg>';
const EYE_OFF = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M3 3l18 18"/><path d="M10.6 6.2A9.8 9.8 0 0 1 12 6c6.4 0 10 6 10 6a17 17 0 0 1-3 3.6"/><path d="M6.2 7.4A17 17 0 0 0 2 12s3.6 7 10 7a9.7 9.7 0 0 0 4.2-.9"/></svg>';

function secEnabled(shot, sectionId) {
  return shot.enabled[sectionId] !== false;
}

function fieldEnabled(shot, sectionId, key) {
  return shot.fields[`${sectionId}.${key}`] !== false;
}

function setFieldEnabled(shot, sectionId, key, on) {
  shot.fields[`${sectionId}.${key}`] = on;
}

/* One row = one YAML key: value pair, editable. */
/* ── data access ──────────────────────────────────────── */

function getFieldValue(shot, section, field) {
  if (section.type === "list") return shot.data[section.id] ?? [];
  return shot.data[section.id]?.[field.key] ?? (field.type === "list" || field.type === "colors" ? [] : "");
}

function setFieldValue(shot, section, field, value) {
  if (section.type === "list") {
    shot.data[section.id] = value;
    return;
  }
  if (!shot.data[section.id]) shot.data[section.id] = {};
  shot.data[section.id][field.key] = value;
}

function activeShot() {
  return state.shots.find((s) => s.id === state.activeId) ?? null;
}

/* Copy a shot, its toggles and its locks, right after the original. */
function duplicateShot(id) {
  const index = state.shots.findIndex((s) => s.id === id);
  if (index === -1) return;
  const source = state.shots[index];
  const copy = normalizeShot(JSON.parse(JSON.stringify(source)), source.data.meta.name || "Shot");
  copy.id = `s${Date.now()}${Math.floor(Math.random() * 100000)}`;
  copy.origin = "local"; // a copy is the user's own shot, editable on this machine
  const base = (source.data.meta.name || "Shot").replace(/\s*\(\d+\)$/, "");
  let n = 2;
  while (state.shots.some((s) => s.data.meta.name === `${base} (${n})`)) n += 1;
  copy.data.meta.name = `${base} (${n})`;

  state.shots.splice(index + 1, 0, copy);
  state.activeId = copy.id;
  renderAll();
  persist(t("msg.duplicatedShot"));
}

function removeShot(id) {
  if (!guardEdit()) return;
  if (state.shots.length === 1) {
    setStatus(t("msg.onlyOneShot"));
    return;
  }
  const index = state.shots.findIndex((s) => s.id === id);
  if (index === -1) return;
  state.shots.splice(index, 1);
  state.activeId = state.shots[Math.max(0, index - 1)].id;
  renderAll();
  persist(t("msg.removedShot"));
}

/* ── JSON builder ─────────────────────────────────────── */

function buildJson(shot) {
  const d = shot.data;
  const preserve = [];

  const guard = (value, sectionId, fieldKey) => {
    const secLocked = Boolean(shot.locks.section[sectionId]);
    const fldLocked = fieldKey ? Boolean(shot.locks.field[`${sectionId}.${fieldKey}`]) : false;
    if (!secLocked && !fldLocked) return value;
    if (fldLocked) preserve.push(...(PRESERVE_FIELD[`${sectionId}.${fieldKey}`] || []));
    return Array.isArray(value) ? ["[Preserve Original]"] : "[Preserve Original]";
  };

  const num = (raw) => {
    if (raw === "" || raw === null || raw === undefined) return null;
    const v = Number(raw);
    return Number.isNaN(v) ? null : v;
  };

  const isOn = (sectionId, fieldKey) => fieldEnabled(shot, sectionId, fieldKey);

  /* Build one section object, dropping keys the user switched off. */
  const buildSection = (section) => {
    const out = {};
    section.fields.forEach((field) => {
      if (!isOn(section.id, field.key)) return;
      let value = getFieldValue(shot, section, field);
      if (field.type === "number") {
        value = num(value);
      } else if (field.key === "enabled" && (value === "true" || value === "false")) {
        value = value === "true";
      } else if (field.type === "colors") {
        value = shot.locks.section[section.id]
          ? value
          : (value || []).map((hex) => ({ hex: normalizeHex(hex) || hex, name: nearestColorName(hex) || "" }));
      }
      out[field.key] = guard(value, section.id, field.key);
    });
    return out;
  };

  const sectionGuard = (sectionId) => {
    if (!shot.locks.section[sectionId]) return false;
    preserve.push(...(PRESERVE_SECTION[sectionId] || []));
    return true;
  };

  /* the shot title is the only root-level key; everything else is a section */
  const out = {};
  const title = (d.meta?.name || "").trim();
  if (title) out.name = title;

  SCHEMA.forEach((section) => {
    if (!secEnabled(shot, section.id)) return;
    const id = section.id;

    if (section.type === "list") {
      const field = section.fields[0];
      if (!field || !isOn(id, field.key)) return;
      out[id] = sectionGuard(id) ? ["[Preserve Original]"] : [...(d[id] || [])].map(withNoTag);
      return;
    }

    const built = buildSection(section);
    if (!Object.keys(built).length) return;
    out[id] = sectionGuard(id) ? "[Preserve Original]" : built;
  });

  if (preserve.length) {
    out.preserve = uniqueStrings(preserve);
    out.strict_preserve = true;
  }

  return out;
}

const INPAINT_ACTION_PRESETS = ["replace", "add", "remove", "modify"];

/* ── language warning ─────────────────────────────────── */

/* ── factories ────────────────────────────────────────── */



function blankSectionData(id) {
  const section = SCHEMA.find((s) => s.id === id);
  if (section?.type === "list") return []; // only "exclude" keeps a bare list
  return blankFieldsOf(section);
}

/* a fresh data object: loose fields at the top, grouped fields inside nested objects */
/* a section owns loose fields plus any number of object *types*; every field
   carrying the same `group` belongs to one object type (advanced, operation…) */

function blankFieldValue(field) {
  return field.type === "list" || field.type === "colors" ? [] : "";
}


function blankFieldsOf(section) {
  const obj = {};
  (section?.fields || []).forEach((field) => (obj[field.key] = blankFieldValue(field)));
  return obj;
}





function withOrigin(shot, origin) {
  shot.origin = origin === "local" ? "local" : "default";
  return shot;
}

function blankShot(index) {
  const data = {};
  SCHEMA.forEach((section) => (data[section.id] = blankSectionData(section.id)));
  data.meta = { name: `Shot ${index}` };

  const enabled = {};
  SCHEMA.filter((s) => !s.alwaysEmitted).forEach((s) => (enabled[s.id] = true));

  return {
    id: `s${Date.now()}${Math.floor(Math.random() * 100000)}`,
    data,
    enabled,
    fields: {},
    locks: { section: {}, field: {} }
  };
}

function defaultShots() {
  /* an empty template, so a session can start from nothing */
  const s0 = blankShot(1);
  s0.data.meta.name = "Shot trống";

  /* the demo shots describe the stock document; if the admin deleted a section,
     writing into it must not throw — a detached block absorbs the value */
  const soft = (shot) =>
    new Proxy(shot.data, {
      get(target, key) {
        if (typeof key === "string" && !(key in target)) target[key] = {};
        return target[key];
      }
    });

  const s1 = blankShot(2);
  const d1 = soft(s1);
  d1.meta.name = "Chân dung giờ vàng";
  d1.general.category = "architecture";
  d1.general.building_type = "residential";
  d1.general.design_style = "tropical modernism";
  d1.camera.aspect_ratio = "4:5";
  d1.general.mood = "yên tĩnh, hoài niệm, ấm áp";
  d1.subjects.subject = "nữ, 25 tuổi, tóc dài đen";
  d1.subjects.outfit = "sơ mi linen trắng, quần ống rộng màu be";
  d1.subjects.expression = "mắt nhìn xa, môi hơi mỉm";
  d1.subjects.pose_and_action = "đứng nghiêng ba phần tư, vai thả lỏng, một tay chạm nhẹ lên lá.";
  d1.environment.location = "khu vườn nhiệt đới ven phố";
  d1.environment.weather = "trời quang, gió nhẹ";
  d1.environment.time_of_day = "giờ vàng, khoảng 17h30";
  d1.environment.entourage = ["vài tia nắng xuyên lá", "bóng đổ dài trên lối đá"];
  d1.camera.framing = "chủ thể lệch phải theo một phần ba, tiền cảnh lá mờ";
  d1.camera.focal_point = "khuôn mặt và bàn tay chạm lá";
  d1.camera.depth_of_field = "nông, hậu cảnh xoá mềm";
  d1.camera.camera_type = "mirrorless full-frame";
  d1.camera.camera_angle = "ngang tầm mắt, hơi thấp";
  d1.camera.lens = "85mm short telephoto, compressed portrait";
  d1.camera.height = "1,5 m";
  d1.camera.shot_type = "trung cảnh";
  d1.camera.camera_angle = "eye level";
  d1.lighting.light_source = "nắng chiều tự nhiên";
  d1.lighting.direction = "sáng xiên từ phải, ngược nhẹ";
  d1.lighting.color_palette = ["#F4E3C8", "#C08B5C", "#3D5A40", "#E8DDD0", "#2B2B2B"];
  d1.general.materials_and_textures = ["linen weave", "warm oak grain", "rough lime plaster"];
  d1.lighting.color_grading = "warm Kodak Portra 400 film tones";
  d1.general.detail_level = "chi tiết cao, da và vải rõ thớ";
  d1.post_processing.atmosphere = ["volumetric fog", "god rays / light shafts"];
  d1.post_processing.color_contrast = ["teal and orange"];
  d1.post_processing.grain = ["35mm film grain"];

  const s2 = blankShot(2);
  const d2 = soft(s2);
  d2.meta.name = "Kiến trúc góc thấp";
  d2.general.category = "architecture";
  d2.general.building_type = "office building";
  d2.general.design_style = "minimalist, brutalist";
  d2.camera.aspect_ratio = "4:5";
  d2.general.mood = "hiện đại, sạch, sang trọng";
  d2.subjects.subject = "biệt thự 3 tầng khối hộp";
  d2.subjects.outfit = "tường trắng, khung kim loại đen, vách kính lớn";
  d2.subjects.pose_and_action = "công trình chiếm trung tâm khung hình, đứng yên, không có chuyển động.";
  d2.environment.location = "khu phố nhiệt đới";
  d2.environment.weather = "trời quang, sáng dịu";
  d2.environment.time_of_day = "giữa trưa";
  d2.environment.entourage = ["người đi bộ mờ chuyển động ở tiền cảnh", "xe hơi đỗ ven đường"];
  d2.camera.framing = "công trình neo giữa, cây viền hai bên, lớp cảnh rõ";
  d2.camera.focal_point = "mảng kính lớn của tầng hai";
  d2.camera.depth_of_field = "sâu, toàn khung nét";
  d2.camera.camera_type = "DSLR full-frame";
  d2.camera.camera_angle = "góc thấp nhìn lên";
  d2.camera.lens = "tilt-shift 24mm, keeps verticals true";
  d2.camera.height = "1,2 m";
  d2.camera.shot_type = "toàn cảnh";
  d2.camera.camera_angle = "low angle looking up";
  d2.lighting.light_source = "ánh sáng ban ngày tự nhiên";
  d2.lighting.direction = "sáng bên, khối kiến trúc nổi rõ";
  d2.lighting.color_palette = ["#F8F9FA", "#E9ECEF", "#1F2124", "#3D6B4F", "#A0C4D8"];
  d2.general.materials_and_textures = ["exposed board-formed concrete", "matte powder-coated steel", "honed stone"];
  d2.lighting.color_grading = "muted earthy tones, high-contrast desaturated";
  d2.general.detail_level = "vi bề mặt đá và vữa";
  d2.post_processing.atmosphere = ["atmospheric haze"];
  d2.post_processing.grain = ["clean architectural render", "Octane render"];
  d2.other.notes = "bật toàn bộ đèn hắt mái và đèn nội thất ấm nhìn qua kính";

  return [s0, s1, s2];
}

/* ── normalisation ────────────────────────────────────── */

function normalizeShot(raw, fallbackName) {
  const shot = blankShot(1);
  shot.id = raw.id || `s${Date.now()}${Math.floor(Math.random() * 100000)}`;

  const src = raw.data && typeof raw.data === "object" ? raw.data : raw;

  /* a saved layout may not contain every section the legacy mapping mentions:
     a detached block absorbs such a write instead of throwing */
  const data = new Proxy(shot.data, {
    get(target, key) {
      if (typeof key === "string" && !(key in target)) target[key] = {};
      return target[key];
    }
  });

  if (raw.ui && typeof raw.ui === "object") {
  }

  const meta = src.meta || {};
  data.meta = { name: meta.name || raw.name || raw.ui?.name || fallbackName || "Shot" };
  if (typeof meta.image === "string" && meta.image) data.meta.image = meta.image;

  const readSection = (id, keys) => {
    const block = src[id];
    if (!block || typeof block !== "object" || Array.isArray(block)) return null;
    /* only keys the file actually carries, so a later legacy block cannot blank an earlier one */
    const out = {};
    keys.forEach((k) => {
      if (block[k] !== undefined) out[k] = block[k];
    });
    return out;
  };

  /* scene is gone: its mood joins style, its action joins each subject */
  const scene = readSection("scene", ["mood", "action"]);
  if (scene?.mood) data.style.mood = scene.mood;
  var legacyAction = scene?.action || "";

  /* every section is one flat block; an old repeatable block keeps its first entry */
  SCHEMA.forEach((section) => {
    if (section.type === "list") return;
    const block = src[section.id];
    if (!block || typeof block !== "object") return;
    const first = Array.isArray(block) ? block[0] : block;
    if (!first || typeof first !== "object") return;

    const clean = {};
    section.fields.forEach((f) => {
      let raw = first[f.key];
      if (raw === undefined && f.group) raw = first[f.group]?.[f.key];
      if (raw === undefined) return;
      clean[f.key] = f.type === "list" || f.type === "colors" ? toStringArray(raw) : String(raw ?? "");
    });
    if (Object.keys(clean).length) shot.data[section.id] = { ...(shot.data[section.id] || {}), ...clean };
  });

  /* legacy Inpaint files: first operation at the root, plus the shared blocks */
  const inpaintOn = Array.isArray(src.operations) || src.inpaint || src.global_integration;
  if (inpaintOn) {
    const section = SCHEMA.find((x) => x.id === "inpaint");
    const clean = {};
    const op = Array.isArray(src.operations) ? src.operations.find((o) => o && Object.keys(o).some((k) => k !== "enabled")) : null;
    if (op) section.fields.forEach((f) => {
      if (op[f.key] === undefined) return;
      clean[f.key] = f.type === "list" ? toStringArray(op[f.key]) : String(op[f.key] ?? "");
    });
    const gi = src.global_integration || src.inpaint?.global_integration;
    if (gi && typeof gi === "object") Object.keys(gi).forEach((k) => {
      if (section.fields.some((f) => f.key === k)) clean[k] = String(gi[k] ?? "");
    });
    const pres = src.preservation || src.inpaint?.preservation;
    if (pres && pres.keep_unchanged !== undefined) clean.keep_unchanged = toStringArray(pres.keep_unchanged);
    Object.assign(data.inpaint, clean);
  }

  const general = readSection("general", ["category", "building_type", "design_style"]);
  if (general) data.general = { ...data.general, ...general };

  const environment = readSection("environment", ["location", "weather", "time_of_day"]);
  if (environment) {
    data.environment = { ...data.environment, ...environment };
    data.environment.entourage = toStringArray(src.environment?.entourage);
  }

  const legacyAspect = meta.aspect_ratio || raw.aspect_ratio || src.camera?.aspect_ratio || "";
  data.camera.aspect_ratio = String(legacyAspect || "");

  const camera = readSection("camera", [
    "camera_type",
    "camera_angle",
    "lens",
    "height",
    "shot_type",
    "framing",
    "focal_point",
    "depth_of_field"
  ]);
  if (camera) data.camera = { ...data.camera, ...camera };

  /* older files: angle / focal_length / aperture / shutter_speed */
  const legacyAngle = src.camera?.angle ?? src.camera?.camera_angle;
  if (legacyAngle && !data.camera.camera_angle) data.camera.camera_angle = legacyAngle;
  if (!data.camera.lens) {
    const lens = [src.camera?.lens, src.camera?.focal_length].filter(Boolean).join(", ");
    if (lens) data.camera.lens = lens;
  }

  /* older files kept framing / focal point / depth of field in their own block */
  if (src.composition && typeof src.composition === "object") {
    ["framing", "focal_point", "depth_of_field"].forEach((k) => {
      if (!data.camera[k] && src.composition[k]) data.camera[k] = src.composition[k];
    });
  }

  const lighting = readSection("lighting", ["light_source", "direction"]);
  if (lighting) data.lighting = { ...data.lighting, ...lighting };
  if (src.lighting && typeof src.lighting.color_grading === "string") {
    data.lighting.color_grading = src.lighting.color_grading;
  }
  if (src.lighting && Array.isArray(src.lighting.color_palette)) {
    data.lighting.color_palette = src.lighting.color_palette
      .map((entry) => (typeof entry === "string" ? entry : entry && entry.hex ? entry.hex : ""))
      .filter(Boolean);
  }

  /* older files kept these keys in style / rendering / look blocks */
  /* the old style block now lives in General; older files spread it over style / rendering / look */
  const STYLE_KEYS = ["materials_and_textures", "detail_level", "mood"];
  ["style", "rendering", "look"].forEach((blockId) => {
    const block = readSection(blockId, STYLE_KEYS);
    if (!block) return;
    Object.keys(block).forEach((k) => {
      if (k === "materials_and_textures") return; // list, normalised below
      if (!data.general[k]) data.general[k] = block[k];
    });
  });
  if (src.style && Array.isArray(src.style.materials_and_textures)) {
    data.general.materials_and_textures = toStringArray(src.style.materials_and_textures);
  }

  const other = readSection("other", ["text_in_image", "notes"]);
  if (other) {
    data.other = { ...data.other, ...other };
    if (src.other && Array.isArray(src.other.references)) {
      data.other.references = toStringArray(src.other.references);
    }
  }

  if (Array.isArray(src.subjects) && src.subjects.length) {
    const first = src.subjects[0];
    const pick = typeof first === "string"
      ? { subject: first, pose_and_action: legacyAction }
      : {
          subject: first.subject ?? first.type ?? first.description ?? "",
          outfit: first.outfit ?? "",
          expression: first.expression ?? "",
          pose_and_action:
            first.pose_and_action ?? [first.pose ?? first.position ?? "", first.action ?? legacyAction].filter(Boolean).join(". ")
        };
    data.subjects = { ...blankSectionData("subjects"), ...pick };
  }


  if (raw.enabled && typeof raw.enabled === "object") {
    Object.keys(shot.enabled).forEach((k) => {
      if (typeof raw.enabled[k] === "boolean") shot.enabled[k] = raw.enabled[k];
    });
  } else {
    SCHEMA.filter((s) => !s.alwaysEmitted).forEach((s) => {
      const block = src[s.id];
      const present =
        s.id === "style"
          ? [src.style, src.style, src.rendering].some((b) => b !== undefined && b !== null)
          : s.id === "inpaint"
            ? block !== undefined || Array.isArray(src.operations)
            : block !== undefined && block !== null;
      shot.enabled[s.id] = present;
    });
  }

  if (raw.locks && raw.locks.section) shot.locks.section = { ...raw.locks.section };
  if (raw.locks && raw.locks.field) shot.locks.field = { ...raw.locks.field };
  if (raw.fields && typeof raw.fields === "object") shot.fields = { ...raw.fields };

  return shot;
}

/* ── YAML ─────────────────────────────────────────────── */

const YAML_PLAIN = /^[A-Za-z0-9_][A-Za-z0-9 _\-.,/%()+#]*$/;
const YAML_RESERVED = /^(true|false|null|yes|no|on|off|~|\d+(\.\d+)?)$/i;

function yamlScalar(value) {
  if (value === null || value === undefined) return "null";
  if (typeof value === "number") return String(value);
  if (typeof value === "boolean") return value ? "true" : "false";
  const text = String(value);
  if (text === "") return '""';
  if (YAML_PLAIN.test(text) && !YAML_RESERVED.test(text)) return text;
  return JSON.stringify(text);
}

function toYaml(value, indent = 0) {
  const pad = "  ".repeat(indent);
  const lines = [];

  if (Array.isArray(value)) {
    if (!value.length) return `${pad}[]`;
    value.forEach((item) => {
      if (item && typeof item === "object" && !Array.isArray(item)) {
        const nested = toYaml(item, indent + 1).split("\n");
        lines.push(`${pad}- ${nested[0].trimStart()}`);
        lines.push(...nested.slice(1));
      } else if (Array.isArray(item)) {
        lines.push(`${pad}-`);
        lines.push(toYaml(item, indent + 1));
      } else {
        lines.push(`${pad}- ${yamlScalar(item)}`);
      }
    });
    return lines.join("\n");
  }

  if (value && typeof value === "object") {
    const entries = Object.entries(value);
    if (!entries.length) return `${pad}{}`;
    entries.forEach(([key, val]) => {
      const isBlock = val && typeof val === "object";
      if (!isBlock) {
        lines.push(`${pad}${key}: ${yamlScalar(val)}`);
        return;
      }
      if (Array.isArray(val) && !val.length) {
        lines.push(`${pad}${key}: []`);
        return;
      }
      if (!Array.isArray(val) && !Object.keys(val).length) {
        lines.push(`${pad}${key}: {}`);
        return;
      }
      lines.push(`${pad}${key}:`);
      lines.push(toYaml(val, indent + 1));
    });
    return lines.join("\n");
  }

  return `${pad}${yamlScalar(value)}`;
}

/* ── output ───────────────────────────────────────────── */

/* No preview panel any more: the form itself is the document view. */
function renderJson() {
}

/* ── utilities ────────────────────────────────────────── */

function toStringArray(list) {
  /* a single string is the shape older builds wrote into list fields */
  if (typeof list === "string") return list.trim() ? [list.trim()] : [];
  if (typeof list === "number") return [String(list)];
  if (!Array.isArray(list)) return [];
  return list
    .map((item) => {
      if (typeof item === "string") return item;
      if (typeof item === "number") return String(item);
      if (item && typeof item.value === "string") return item.value;
      return "";
    })
    .filter((item) => item.length > 0);
}

function uniqueStrings(values) {
  const seen = new Set();
  const out = [];
  values.forEach((value) => {
    const normalized = String(value ?? "").trim();
    if (!normalized) return;
    const token = normalized.toLowerCase();
    if (seen.has(token)) return;
    seen.add(token);
    out.push(normalized);
  });
  return out;
}

function slugify(value) {
  return (
    String(value)
      .toLowerCase()
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .replace(/đ/g, "d")
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 80) || "prompt"
  );
}

function stripExt(fileName) {
  return fileName.replace(/\.(json|ya?ml)$/i, "");
}

function escapeHtml(value) {
  return String(value).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}

/* Minimal YAML reader for re-importing this tool's own YAML exports. */
function parseYaml(text) {
  const lines = text
    .replace(/\r\n?/g, "\n")
    .split("\n")
    .filter((l) => !/^\s*(#|$)/.test(l));

  let index = 0;
  const indentOf = (line) => line.match(/^ */)[0].length;

  const parseScalar = (raw) => {
    /* drop a trailing " # comment" on unquoted scalars */
    const v = raw
      .replace(/\s+#.*$/, "")
      .trim();
    if (v === "" || v === '""') return "";
    if (v === "[]") return [];
    if (v === "{}") return {};
    if (v === "null" || v === "~") return null;
    if (v === "true") return true;
    if (v === "false") return false;
    if (/^".*"$/.test(v)) {
      try {
        return JSON.parse(v);
      } catch {
        return v.slice(1, -1);
      }
    }
    if (/^-?\d+(\.\d+)?$/.test(v)) return Number(v);
    return v;
  };

  const parseMap = (indent) => {
    const obj = {};
    while (index < lines.length) {
      const line = lines[index];
      if (indentOf(line) !== indent) break;
      const m = line.trim().match(/^([^:]+):\s*(.*)$/);
      if (!m) break;
      const key = m[1].trim();
      const rest = m[2].trim();
      index += 1;
      if (rest === "") {
        obj[key] =
          index < lines.length && indentOf(lines[index]) > indent ? parseBlock(indentOf(lines[index])) : null;
      } else {
        obj[key] = parseScalar(rest);
      }
    }
    return obj;
  };

  const parseList = (indent) => {
    const arr = [];
    while (index < lines.length) {
      const line = lines[index];
      if (indentOf(line) !== indent || !/^\s*-/.test(line)) break;
      const body = line.trim().replace(/^-\s*/, "");
      index += 1;
      if (body === "") {
        arr.push(index < lines.length ? parseBlock(indentOf(lines[index])) : null);
      } else if (/^[^:]+:\s*/.test(body)) {
        const m = body.match(/^([^:]+):\s*(.*)$/);
        const obj = { [m[1].trim()]: m[2].trim() === "" ? null : parseScalar(m[2].trim()) };
        if (index < lines.length && indentOf(lines[index]) > indent) {
          Object.assign(obj, parseMap(indentOf(lines[index])) || {});
        }
        arr.push(obj);
      } else {
        arr.push(parseScalar(body));
      }
    }
    return arr;
  };

  const parseBlock = (indent) => {
    if (index >= lines.length) return null;
    return /^\s*-/.test(lines[index]) ? parseList(indentOf(lines[index])) : parseMap(indentOf(lines[index]));
  };

  if (!lines.length) return null;
  return parseBlock(indentOf(lines[0]));
}
