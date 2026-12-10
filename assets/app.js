/* Prompt JSON Studio
 * Schema-driven image-prompt builder.
 * Sections are deliberately non-overlapping: camera angle lives only in Camera,
 * scene layering only in Composition, aesthetic style only in Style, technical
 * output quality only in Rendering. All output keys are snake_case.
 * English + Vietnamese UI, JSON / YAML output, per-field preserve locks.
 */

const STORAGE_KEY = "prompt-json-studio-v3";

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
      { key: "design_style", type: "text", label: "general.designStyle", ph: "general.designStyle.ph" }
    ]
  },
  {
    id: "subjects",
    type: "subjects",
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
    id: "style",
    fields: [
      { key: "art_movement", type: "text", label: "style.artMovement", ph: "style.artMovement.ph" },
      { key: "reference_style", type: "text", label: "style.referenceStyle", ph: "style.referenceStyle.ph" },
      { key: "artist_reference", type: "text", span: true, label: "style.artistReference", ph: "style.artistReference.ph" },
      { key: "materials_and_textures", type: "list", span: true, label: "style.materials", ph: "style.materials.ph" },
      { key: "detail_level", type: "text", span: true, label: "style.detailLevel", ph: "style.detailLevel.ph" },
      { key: "mood", type: "text", label: "style.mood", ph: "style.mood.ph" }
    ]
  },
  {
    id: "inpaint",
    type: "ops",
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
      { key: "lighting", type: "textarea", rows: 2, span: true, group: "integration", label: "inpaint.lighting", ph: "inpaint.lighting.ph" },
      { key: "perspective_and_depth", type: "textarea", rows: 2, span: true, group: "integration", label: "inpaint.perspective", ph: "inpaint.perspective.ph" },
      { key: "realism", type: "textarea", rows: 2, span: true, group: "integration", label: "inpaint.realism", ph: "inpaint.realism.ph" },
      { key: "keep_unchanged", type: "list", span: true, group: "preservation", label: "inpaint.keepUnchanged", ph: "inpaint.keepUnchanged.ph" }
    ]
  },
  {
    id: "exclude",
    type: "list",
    fields: [
      { key: "exclude", type: "list", span: true, label: "exclude.items", ph: "exclude.items.ph" }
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
  "style.mood": ["preserve original mood"],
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
  "style.materials_and_textures": ["preserve original materials and textures"],
  "style.art_movement": ["preserve original art movement"],
  "style.reference_style": ["preserve original reference style"],
  "style.artist_reference": ["preserve original artist reference"],
  "style.detail_level": ["preserve original detail level"],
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
    "role.badgeSession": "Session — nothing is saved",
    "role.badgeSaved": "Admin — changes are saved",
    "role.lockedMsg": "Read-only mode — unlock admin to edit.",
    "btn.save": "Save",
    "btn.cancel": "Cancel",
    "col.output": "Output",
    "btn.reset": "Reset",
    "btn.yaml": "YAML",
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
    "tabs.addTip": "Add a tab",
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
    "general.designStyle.ph": "classical, modern, minimalist, brutalist…",
    "sec.subjects": "Subjects",
    "sec.environment": "Environment",
    "sec.camera": "Camera",
    "sec.lighting": "Lighting",
    "sec.style": "Style",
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
    "msg.duplicatedShot": "Shot duplicated.",
    "meta.name": "Name",
    "meta.name.ph": "Golden hour portrait",
    "camera.aspectRatio": "Aspect ratio",
            "style.materials": "Materials & textures",
    "style.materials.ph": "exposed concrete, warm oak, brushed brass…",
    "style.mood": "Mood / atmosphere",
    "style.mood.ph": "calm, tense, nostalgic…",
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
    "style.artMovement": "Art movement",
    "style.artMovement.ph": "minimalist tropical modernism, brutalist…",
    "style.referenceStyle": "Reference style",
    "style.referenceStyle.ph": "ArchDaily editorial photography…",
    "style.artistReference": "Artist reference",
    "style.artistReference.ph": "in the style of …",
    "style.detailLevel": "Detail treatment",
    "style.detailLevel.ph": "micro-textures on stone and plaster…",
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
    "role.badgeSession": "Chỉ trong phiên — không lưu",
    "role.badgeSaved": "Quản trị — thay đổi được lưu",
    "role.lockedMsg": "Chế độ chỉ đọc — mở khoá quản trị để sửa.",
    "btn.save": "Lưu",
    "btn.cancel": "Huỷ",
    "col.output": "Kết quả",
    "btn.reset": "Khôi phục",
    "btn.yaml": "YAML",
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
    "tabs.addTip": "Thêm tab",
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
    "general.designStyle.ph": "cổ điển, hiện đại, tối giản, brutalist…",
    "sec.subjects": "Đối tượng",
    "sec.environment": "Môi trường",
    "sec.camera": "Máy ảnh",
    "sec.lighting": "Ánh sáng",
    "sec.style": "Phong cách",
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
    "msg.duplicatedShot": "Đã nhân bản shot.",
    "meta.name": "Tên",
    "meta.name.ph": "Chân dung giờ vàng",
    "camera.aspectRatio": "Tỷ lệ khung hình",
            "style.materials": "Chất liệu bề mặt",
    "style.materials.ph": "bê tông trần, gỗ sồi ấm, đồng xước…",
    "style.mood": "Mood / không khí",
    "style.mood.ph": "yên tĩnh, căng thẳng, hoài niệm…",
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
    "style.artMovement": "Trường phái nghệ thuật",
    "style.artMovement.ph": "modernism nhiệt đới tối giản, brutalist…",
    "style.referenceStyle": "Phong cách tham chiếu",
    "style.referenceStyle.ph": "nhiếp ảnh biên tập kiểu ArchDaily…",
    "style.artistReference": "Hoạ sĩ tham chiếu",
    "style.artistReference.ph": "theo phong cách của …",
    "style.detailLevel": "Xử lý chi tiết",
    "style.detailLevel.ph": "vi bề mặt trên đá và vữa…",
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

const state = { shots: [], activeId: null, tab: "subjects", secTab: null, field: null, subjectIndex: 0, collapsed: {}, lang: "en" };
const el = {};
const LOCK_ON = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><rect x="4" y="10" width="16" height="11" rx="2"/><path d="M8 10V7a4 4 0 0 1 8 0v3"/></svg>';
const LOCK_OFF = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><rect x="4" y="10" width="16" height="11" rx="2"/><path d="M8 10V7a4 4 0 0 1 7.5-2"/></svg>';


function t(key) {
  const dict = I18N[state.lang] || I18N.en;
  return dict[key] ?? I18N.en[key] ?? key;
}

/* ── boot ─────────────────────────────────────────────── */

document.addEventListener("DOMContentLoaded", () => {
  cacheElements();
  applySchemaOverrides(); // the saved layout defines the sections shots are built from
  bindToolbar();
  bindLangSwitch();
  bindTagPanel();
  loadState();
  loadRole();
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
    "tagList", "tagTarget", "tagHint", "tagAdd", "tagNewInput", "tagAddBtn", "tagResetBtn",
    "promptBtn", "promptEditBtn", "promptGate", "promptForm", "promptText", "promptCancel",
    "fieldGate", "fieldForm", "fieldRows", "fieldLayout", "fieldAddRow", "fieldSave", "fieldCancel", "fieldGateTitle",
    "docTabs", "secGate", "secForm", "secKey", "secName", "secLayout", "secError", "secCancel"
  ].forEach((id) => (el[id] = document.getElementById(id)));
}

/* ── tag library ──────────────────────────────────────── */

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
  "style.art_movement": ["minimalist tropical modernism", "brutalism", "art nouveau", "bauhaus", "japandi", "industrial"],
  "style.reference_style": ["ArchDaily editorial", "Kinfolk magazine", "architectural digest", "cinematic still", "documentary photo"],
  "style.artist_reference": ["in the style of Tadao Ando", "in the style of Peter Zumthor", "in the style of Gregory Crewdson"],
  "style.materials_and_textures": [
    "exposed board-formed concrete",
    "warm oak grain",
    "brushed brass",
    "rough lime plaster",
    "linen weave",
    "honed stone",
    "matte powder-coated steel",
    "dark timber slats"
  ],
  "style.detail_level": ["micro-textures on stone", "clean minimal surfaces", "fine fabric weave", "highly detailed"],
  "style.mood": ["calm", "tense", "nostalgic", "serene", "dramatic", "melancholic", "airy"],
  "exclude.exclude": [
    "distorted perspective", "crooked vertical lines", "blurry textures", "cartoonish",
    "oversaturated", "watermark", "floating objects", "extra fingers", "text artifacts",
    "low resolution", "jpeg artifacts", "plastic-looking surfaces", "waxy skin"
  ],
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
  if (el.fieldLayout) {
    el.fieldLayout.value = section.type === "cards" ? "cards" : section.type === "ops" ? "ops" : "single";
    el.fieldLayout.disabled = section.type === "subjects" || section.id === "exclude";
  }
  fieldsOf(section).forEach((entry) => el.fieldRows.appendChild(fieldEditorRow(entry)));
  syncGroupColumn();
  el.fieldGate.classList.remove("is-hidden");
  const first = el.fieldRows.querySelector("input");
  if (first) {
    first.focus();
    first.select();
  }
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

  const groupSelect = document.createElement("input");
  groupSelect.className = "input field-group";
  groupSelect.value = entry.group || "";
  groupSelect.placeholder = t("fields.groupNone");
  groupSelect.title = t("fields.group");
  groupSelect.spellcheck = false;
  groupSelect.addEventListener("input", syncGroupColumn);

  const remove = document.createElement("button");
  remove.type = "button";
  remove.className = "btn btn--sm btn--danger field-remove";
  remove.textContent = "✕";
  remove.title = t("btn.remove");
  remove.addEventListener("click", () => {
    if (el.fieldRows.querySelectorAll(".field-row").length === 1) return;
    row.remove();
  });

  row.append(keyInput, nameInput, typeSelect, groupSelect, remove);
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
    const group = row.querySelector(".field-group")?.value;
    if (group) entry.group = group.trim().toLowerCase().replace(/[^a-z0-9_]+/g, "_");
    return entry;
  }).filter((e) => e.key);
}

/* the "belongs to" column only matters when the tab is an operations tab */
function syncGroupColumn() {
  /* the "object" column is always on: blank = the field sits in the section itself,
     a name = the field sits inside that nested object (global_integration, …) */
}

/* switching a tab between one object, many cards (Subject 01, 02 …) and
   many operations (the inpaint shape: operations + integration + preservation) */
function convertSectionShape(section, fromType, toType) {
  if (fromType === toType) return;

  const plainFields = section.fields.filter((f) => !f.group);
  const groupFields = (group) => section.fields.filter((f) => f.group === group);

  state.shots.forEach((shot) => {
    const block = shot.data[section.id];
    const list = Array.isArray(block) ? block : [];
    const object = block && typeof block === "object" && !Array.isArray(block) ? block : {};

    if (toType === "cards") {
      const first = fromType === "ops" ? list[0] || object.operations?.[0] || {} : object;
      shot.data[section.id] = [first];
      return;
    }

    if (toType === "ops") {
      const ops = fromType === "cards" ? list : [object];
      const integration = {};
      const preservation = {};
      groupFields("integration").forEach((f) => (integration[f.key] = ""));
      groupFields("preservation").forEach((f) => (preservation[f.key] = []));
      shot.data[section.id] = {
        operations: ops.map((op) => {
          const entry = { ...op };
          plainFields.forEach((f) => {
            if (entry[f.key] === undefined) entry[f.key] = f.type === "list" || f.type === "colors" ? [] : "";
          });
          return entry;
        }),
        integration,
        preservation
      };
      return;
    }

    /* back to a single group: first operation plus its integration/preservation */
    const merged = {};
    if (fromType === "ops") {
      const first = object.operations?.[0] || {};
      plainFields.forEach((f) => (merged[f.key] = first[f.key] ?? (f.type === "list" ? [] : "")));
      groupFields("integration").forEach((f) => (merged[f.key] = object.integration?.[f.key] ?? ""));
      groupFields("preservation").forEach((f) => (merged[f.key] = object.preservation?.[f.key] ?? []));
    } else {
      plainFields.forEach((f) => {
        if (f.type === "list" || f.type === "colors") {
          const seen = [];
          list.forEach((card) => toStringArray(card[f.key]).forEach((v) => !seen.includes(v) && seen.push(v)));
          merged[f.key] = seen;
        } else {
          merged[f.key] = list.map((card) => card[f.key]).filter((v) => v !== "" && v !== undefined).join("; ");
        }
      });
    }
    shot.data[section.id] = merged;
  });
}

/* drop or create the matching data slot on every shot */
function reconcileFieldData(sectionId, fields) {
  const keys = new Set(fields.map((f) => f.key));
  state.shots.forEach((shot) => {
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
    const typeIds = [...new Set(fields.filter((f) => f.group).map((f) => f.group))];
    Object.keys(block).forEach((k) => {
      if (keys.has(k) || typeIds.includes(k)) return;
      delete block[k];
    });

    fields.filter((f) => !f.group).forEach((f) => {
      if (block[f.key] !== undefined) return;
      block[f.key] = f.type === "list" || f.type === "colors" ? [] : "";
    });

    /* each object type keeps at least one instance, with the new field set */
    typeIds.forEach((typeId) => {
      const typeFields = fields.filter((f) => f.group === typeId);
      if (!Array.isArray(block[typeId]) || !block[typeId].length) block[typeId] = [{}];
      block[typeId].forEach((inst) => {
        if (!inst || typeof inst !== "object") return;
        Object.keys(inst).forEach((k) => {
          if (!typeFields.some((f) => f.key === k)) delete inst[k];
        });
        typeFields.forEach((f) => {
          if (inst[f.key] === undefined) inst[f.key] = f.type === "list" || f.type === "colors" ? [] : "";
        });
      });
    });
  });
}

/* ── add a new top-level section (admin) ─────────────── */

function openSectionGate() {
  el.secKey.value = "";
  el.secName.value = "";
  if (el.secLayout) el.secLayout.value = "single";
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

    const layout = el.secLayout ? el.secLayout.value : "single";

    /* an operations tab starts with a useful skeleton: action / target / details */
    const fields = layout === "ops"
      ? [
          { key: "action", type: "text", label: "Action", ph: "replace / add / remove / modify" },
          { key: "target", type: "text", span: true, label: "Target", ph: "what to change" },
          { key: "details", type: "textarea", rows: 2, span: true, label: "Details", ph: "texture, scale, blending" },
          { key: "lighting", type: "textarea", rows: 2, span: true, group: "integration", label: "Lighting", ph: "match the original light" },
          { key: "keep_unchanged", type: "list", span: true, group: "preservation", label: "Keep unchanged", ph: "faces, composition" }
        ]
      : [{ key: "value", type: "text", label: name, ph: name }];

    const section = { id: key, name, fields };
    if (layout === "cards" || layout === "ops") section.type = layout;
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

  if (el.fieldLayout) el.fieldLayout.addEventListener("change", syncGroupColumn);

  el.fieldCancel.addEventListener("click", () => {
    el.fieldGate.classList.add("is-hidden");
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
    const rows = readFieldRows();
    if (!rows.length) {
      setStatus(t("fields.needOne"));
      return;
    }
    const seen = new Set();
    for (const r of rows) {
      if (seen.has(r.key)) {
        setStatus(`${t("fields.duplicate")} ${r.key}`);
        return;
      }
      seen.add(r.key);
    }

    const section = SCHEMA.find((s) => s.id === fieldEditing);
    if (!section) return;

    const layout = el.fieldLayout && !el.fieldLayout.disabled ? el.fieldLayout.value : null;
    const previousType = section.type || "single";
    if (layout) {
      if (layout === "ops") section.type = "ops";
      else if (layout === "cards") section.type = "cards";
      else delete section.type; // "single"
      convertSectionShape(section, previousType, layout);
    }

    section.fields = rows.map(toSchemaField);

    reconcileFieldData(fieldEditing, rows);
    persistSchema();

    el.fieldGate.classList.add("is-hidden");
    setStatus(t("fields.saved"));
    fieldEditing = null;
    renderAll();
    persistQuiet();
    saveCustomTags(loadCustomTags());
  });
}

function bindTagPanel() {
  const commit = () => {
    if (!guardEdit()) return;
    const shot = activeShot();
    if (!shot) return;
    const target = resolveTarget(shot);
    const value = el.tagNewInput.value.trim();
    if (!target || !value || target.locked) return;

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

  el.tagAddBtn.addEventListener("click", commit);
  el.tagNewInput.addEventListener("keydown", (event) => {
    if (event.key === "Enter") commit();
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

const CUSTOM_TAG_KEY = "prompt-json-studio-tags-v1";
const ROLE_KEY = "prompt-json-studio-role";
const INSTRUCTION_KEY = "prompt-json-studio-instruction";
const SCHEMA_KEY = "prompt-json-studio-schema-v1";
/* bump when a built-in section is added, so existing saved layouts pick it up once */
const SCHEMA_VERSION = 2;
const BUILTIN_ON_UPGRADE = ["inpaint"];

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

function fieldsOf(section) {
  return section.fields.map((f) => {
    const entry = { key: f.key, name: t(f.label), type: f.type || "text" };
    if (f.rows) entry.rows = f.rows;
    if (f.span) entry.span = true;
    if (f.group) entry.group = f.group;
    return entry;
  });
}

function toSchemaField(entry) {
  const field = { key: entry.key, type: entry.type || "text", label: entry.name, ph: entry.name };
  if (entry.rows) field.rows = entry.rows;
  if (entry.span) field.span = true;
  if (entry.group) field.group = entry.group; // "integration" / "preservation" of the inpaint tab
  return field;
}

/* the label of a section: a stored custom name, else the built-in i18n key */
function secLabel(section) {
  return section.name || t(`sec.${section.id}`);
}

function buildSections(saved) {
  const out = [];
  saved.forEach((entry) => {
    if (!entry || typeof entry.id !== "string" || !entry.id.trim()) return;
    const base = SCHEMA.find((s) => s.id === entry.id);
    const fields = (entry.fields || [])
      .filter((f) => f && typeof f.key === "string" && f.key.trim())
      .map(toSchemaField);
    if (!fields.length) return;
    const section = { id: entry.id, fields };
    if (base?.type) section.type = base.type;
    if (entry.type) section.type = entry.type;
    if (base?.alwaysEmitted) section.alwaysEmitted = true;
    if (entry.name) section.name = entry.name;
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

    if (next.length) {
      SCHEMA.length = 0;
      next.forEach((s) => SCHEMA.push(s));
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

function saveCustomTags(store) {
  tagCache = store;
  if (!isAdmin()) return; // session-only, never persisted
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

  const [pathPart, indexPart] = raw.split("#");
  const parts = pathPart.split(".");
  if (parts.length < 2) return null;

  /* section.field — or section.objectType.field for an object instance */
  const sectionId = parts[0];
  const fieldName = parts[parts.length - 1];
  const objectType = parts.length > 2 ? parts[1] : null;
  const section = SCHEMA.find((s) => s.id === sectionId);
  const field = section?.fields.find((f) => f.key === fieldName);
  if (!section || !field) return null;

  if (objectType && section.type !== "ops" && section.type !== "cards" && section.type !== "subjects") {
    const list = instancesOf(shot, section, objectType);
    const index = indexPart !== undefined ? Number(indexPart) : state.subjectIndex ?? 0;
    const inst = list[index] || list[0];
    if (!inst) return null;
    return {
      section,
      field,
      key: `${sectionId}.${objectType}.${fieldName}`,
      isList: field.type === "list" || field.type === "colors",
      get: () => inst[fieldName] ?? (field.type === "list" ? [] : ""),
      set: (v) => (inst[fieldName] = v),
      locked:
        Boolean(shot.locks.section[sectionId]) ||
        Boolean(objState(shot, sectionId, objectType, index).locked) ||
        Boolean(shot.locks.field[`${sectionId}.${objectType}.${fieldName}`])
    };
  }

  if (section.type === "cards") {
    const list = shot.data[sectionId];
    const index = indexPart !== undefined ? Number(indexPart) : state.subjectIndex ?? 0;
    const card = Array.isArray(list) ? list[index] : null;
    if (!card) return null;
    return {
      section,
      field,
      key: `${sectionId}.${fieldName}`,
      isList: field.type === "list" || field.type === "colors",
      get: () => card[fieldName] ?? (field.type === "list" ? [] : ""),
      set: (v) => (card[fieldName] = v),
      locked: Boolean(shot.locks.section[sectionId]) || Boolean(shot.locks.field[`${sectionId}.${fieldName}`])
    };
  }

  if (section.type === "ops") {
    const block = shot.data[sectionId] || {};
    const index = indexPart !== undefined ? Number(indexPart) : state.subjectIndex ?? 0;

    if (field.group === "integration" || field.group === "preservation") {
      const target = field.group === "integration" ? block.integration : block.preservation;
      return {
        section,
        field,
        key: `${sectionId}.${fieldName}`,
        isList: field.type === "list" || field.type === "colors",
        get: () => target?.[fieldName] ?? (field.type === "list" ? [] : ""),
        set: (v) => {
          if (!target) return;
          target[fieldName] = v;
        },
        locked: Boolean(shot.locks.section[sectionId]) || Boolean(shot.locks.field[`${sectionId}.${fieldName}`])
      };
    }

    const operation = block.operations?.[index];
    if (!operation) return null;
    return {
      section,
      field,
      key: `${sectionId}.${fieldName}`,
      isList: false,
      get: () => operation[fieldName] ?? "",
      set: (v) => (operation[fieldName] = v),
      locked: Boolean(shot.locks.section[sectionId]) || Boolean(shot.locks.field[`${sectionId}.${fieldName}`])
    };
  }

  if (section.type === "subjects") {
    const subjectIndex = indexPart !== undefined ? Number(indexPart) : state.subjectIndex ?? 0;
    const subject = shot.data.subjects[subjectIndex];
    if (!subject) return null;
    return {
      section,
      field,
      key: `${sectionId}.${fieldName}`,
      isList: false,
      get: () => subject[fieldName] ?? "",
      set: (v) => (subject[fieldName] = v),
      locked:
        Boolean(shot.locks.section[sectionId]) || Boolean(shot.locks.field[`${sectionId}.${fieldName}`])
    };
  }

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
  const store = loadCustomTags();
  const saved = store[key];
  const list = Array.isArray(saved)
    ? saved.map(normalizeTag).filter(Boolean)
    : (TAG_LIBRARY[key] || []).map((text) => ({ text, image: "" }));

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
  const store = loadCustomTags();
  store[key] = list;
  saveCustomTags(store);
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

  el.tagTarget.textContent = t(target.field.label);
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
  else {
    const hint = document.createElement("p");
    hint.className = "tag-hint";
    hint.textContent = t("tags.noPresets");
    el.tagList.appendChild(hint);
  }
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
  el.langSwitch.querySelectorAll(".seg-btn").forEach((b) => {
    b.classList.toggle("is-active", b.dataset.lang === state.lang);
    b.setAttribute("aria-pressed", String(b.dataset.lang === state.lang));
  });
}

function bindLangSwitch() {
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
    const shot = blankShot(state.shots.length + 1);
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

  /* YAML / JSON: the main button copies (the default), the caret opens Save. */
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
      const shot = activeShot();
      if (!shot) return;
      await copyText(outputText(shot, kind), kind.toUpperCase());
    };

    main.addEventListener("click", () => run("copy"));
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
    if (event.key === "Escape") closeMenus();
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
        rows.forEach((row) => imported.push(normalizeShot(row, stripExt(file.name))));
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

    if (section.type === "subjects") {
      const keys = section.fields.filter((f) => fieldEnabled(shot, section.id, f.key)).map((f) => f.key);
      if (!keys.length) return;
      lines.push(`${section.id}:`);
      keys.forEach((k, i) => lines.push(`${i === 0 ? "  - " : "    "}${k}:`));
      return;
    }

    if (section.type === "list") {
      const field = section.fields[0];
      if (field && fieldEnabled(shot, section.id, field.key)) lines.push(`${section.id}:`);
      return;
    }

    if (section.type === "cards") {
      const keys = section.fields.filter((f) => fieldEnabled(shot, section.id, f.key)).map((f) => f.key);
      if (!keys.length) return;
      lines.push(`${section.id}:`);
      keys.forEach((k, i) => lines.push(`${i === 0 ? "  - " : "    "}${k}:`));
      return;
    }

    if (section.type === "ops") {
      const flat = section.id === "inpaint";
      const pad = flat ? "" : "  ";
      const opKeys = section.fields.filter((f) => !f.group && fieldEnabled(shot, section.id, f.key)).map((f) => f.key);
      const integration = section.fields.filter((f) => f.group === "integration" && fieldEnabled(shot, section.id, f.key));
      const preservation = section.fields.filter((f) => f.group === "preservation" && fieldEnabled(shot, section.id, f.key));
      if (!flat) lines.push(`${section.id}:`);
      if (opKeys.length) {
        lines.push(`${pad}operations:`);
        opKeys.forEach((k, i) => lines.push(`${pad}${i === 0 ? "  - " : "    "}${k}:`));
      }
      if (integration.length) {
        lines.push(`${pad}global_integration:`);
        integration.forEach((f) => lines.push(`${pad}  ${f.key}:`));
      }
      if (preservation.length) {
        lines.push(`${pad}preservation:`);
        preservation.forEach((f) => lines.push(`${pad}  ${f.key}:`));
      }
      return;
    }

    const on = (f) => fieldEnabled(shot, section.id, f.key);
    const loose = section.fields.filter((f) => !f.group && on(f)).map((f) => f.key);
    const types = objectTypesOf(section)
      .map((type) => ({ id: type.id, keys: type.fields.filter(on).map((f) => f.key) }))
      .filter((t) => t.keys.length);
    if (!loose.length && !types.length) return;
    lines.push(`${section.id}:`);
    loose.forEach((k) => lines.push(`  ${k}:`));
    types.forEach((type) => {
      lines.push(`  ${type.id}:`);
      type.keys.forEach((k, i) => lines.push(`${i === 0 ? "    - " : "      "}${k}:`));
    });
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

function loadState() {
  let saved = null;
  try {
    saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || "null");
  } catch {
    saved = null;
  }
  if (saved && Array.isArray(saved.shots) && saved.shots.length) {
    state.shots = saved.shots.map((s) => normalizeShot(s, ""));
    state.activeId = saved.activeId ?? state.shots[0].id;
    state.tab = saved.tab || "subjects";
    state.secTab = saved.secTab || null;
    state.field = saved.field || null;
    state.collapsed = saved.collapsed && typeof saved.collapsed === "object" ? saved.collapsed : {};
    state.lang = saved.lang === "vi" ? "vi" : "en";
    state.restored = true;
  } else {
    state.shots = defaultShots();
    state.activeId = state.shots[0].id;
  }
}

function persist(message) {
  persistQuiet();
  if (message) setStatus(isAdmin() ? message : `${message} · ${t("role.sessionOnly")}`);
}

function persistQuiet() {
  if (!isAdmin()) return; // a session-only edit never reaches storage
  try {
    localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify({
        shots: state.shots,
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

function renderAll() {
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
  el.docTabs.innerHTML = "";

  if (!shot) return;

  /* the tab bar replaces the old stacked section headers */
  if (!SCHEMA.some((s) => s.id === state.secTab)) state.secTab = SCHEMA[0]?.id ?? null;

  SCHEMA.forEach((section) => el.docTabs.appendChild(buildTab(section, shot)));
  if (isAdmin()) el.docTabs.appendChild(buildTabAdd());

  const section = SCHEMA.find((s) => s.id === state.secTab);
  if (!section) return;

  const panel = document.createElement("div");
  panel.className = "doc-sec";
  if (!secEnabled(shot, section.id)) panel.classList.add("is-off");
  if (section.lockable !== false && shot.locks.section[section.id]) panel.classList.add("is-locked");

  const body = document.createElement("div");
  body.className = "doc-body";
  if (section.type === "subjects") body.appendChild(buildSubjectsBlock(section, shot));
  else if (section.type === "ops") body.appendChild(buildOpsBlock(section, shot));
  else if (section.type === "cards") body.appendChild(buildCardsBlock(section, shot));
  else {
    /* loose fields, then one repeatable card list per object type */
    const loose = section.fields.filter((f) => !f.group);
    const types = objectTypesOf(section);
    if (loose.length) {
      const head = document.createElement("div");
      head.className = "doc-group-head";
      head.textContent = `${t("sec.fields")}:`;
      body.appendChild(head);
      loose.forEach((field) => body.appendChild(buildFieldRow(section, field, shot)));
    }
    types.forEach((type) => {
      const head = document.createElement("div");
      head.className = "doc-group-head";
      head.textContent = `${type.id}:`;
      body.appendChild(head);
      body.appendChild(buildObjectType(section, shot, type));
    });
  }
  panel.appendChild(body);
  el.doc.appendChild(panel);
}

/* ── one object type inside a section: hide/lock + duplicate per instance ── */

function buildObjectType(section, shot, type) {
  const wrap = document.createElement("div");
  wrap.className = "doc-subjects";
  wrap.dataset.objType = `${section.id}.${type.id}`;

  const sectionLocked = section.lockable !== false && Boolean(shot.locks.section[section.id]);
  const list = instancesOf(shot, section, type.id);

  list.forEach((inst, index) => {
    const flag = objState(shot, section.id, type.id, index);
    const card = document.createElement("div");
    card.className = "doc-subject";
    if (flag.off) card.classList.add("is-off");
    if (flag.locked) card.classList.add("is-locked");

    const head = document.createElement("div");
    head.className = "doc-subject-head";
    const label = document.createElement("strong");
    const hint = (inst[type.fields[0]?.key] || "").toString().trim();
    label.textContent = `${type.id} ${String(index + 1).padStart(2, "0")}${hint ? ` · ${hint}` : ""}`;
    head.appendChild(label);

    /* hide + lock of the whole object instance */
    const acts = document.createElement("div");
    acts.className = "doc-acts";
    acts.appendChild(
      docAction("eye", !flag.off, t("tree.toggleTip"), () => {
        flag.off = !flag.off;
        renderDoc();
        renderJson();
        persist(flag.off ? t("msg.excluded") : t("msg.included"));
      })
    );
    acts.appendChild(
      docAction("lock", flag.locked, t("tree.lockTip"), () => {
        flag.locked = !flag.locked;
        renderDoc();
        renderJson();
        persist(flag.locked ? t("msg.locked") : t("msg.unlocked"));
      })
    );
    head.appendChild(acts);

    if (!sectionLocked) {
      const dup = document.createElement("button");
      dup.type = "button";
      dup.className = "chip-x chip-x--dup";
      dup.innerHTML = "&#10530;";
      dup.title = t("btn.duplicate");
      dup.addEventListener("click", () => {
        if (!guardEdit()) return;
        list.splice(index + 1, 0, JSON.parse(JSON.stringify(inst)));
        renderDoc();
        renderJson();
        persist(t("msg.addedSubject"));
      });
      head.appendChild(dup);

      const rm = document.createElement("button");
      rm.type = "button";
      rm.className = "chip-x";
      rm.innerHTML = "&times;";
      rm.title = t("btn.remove");
      rm.addEventListener("click", () => {
        if (!guardEdit()) return;
        if (list.length === 1) {
          setStatus(t("obj.needOne"));
          return;
        }
        list.splice(index, 1);
        state.subjectIndex = Math.max(0, Math.min(state.subjectIndex || 0, list.length - 1));
        renderDoc();
        renderJson();
        persist(t("msg.removedSubject"));
      });
      head.appendChild(rm);
    }
    card.appendChild(head);

    type.fields.forEach((field) => {
      const fieldKey = `${section.id}.${type.id}.${field.key}`;
      card.appendChild(
        buildOpsRow({
          section,
          field,
          shot,
          datumKey: `${fieldKey}#${index}`,
          fieldKey,
          locked: sectionLocked || flag.locked || Boolean(shot.locks.field[fieldKey]),
          value: inst[field.key] ?? blankFieldValue(field),
          setValue: (v) => (inst[field.key] = v),
          onSelect: () => {
            state.subjectIndex = index;
            state.tab = section.id;
          }
        })
      );
    });

    wrap.appendChild(card);
  });

  if (!sectionLocked) {
    const add = document.createElement("button");
    add.type = "button";
    add.className = "btn btn--sm";
    add.textContent = `${t("btn.addObject")} · ${type.id} +`;
    add.addEventListener("click", () => {
      if (!guardEdit()) return;
      list.push(blankInstance(type.fields));
      renderDoc();
      renderJson();
      persist(t("msg.addedSubject"));
    });
    wrap.appendChild(add);
  }

  return wrap;
}

/* ── generic repeatable section: N groups, each a copy of the field set ── */

function buildCardsBlock(section, shot) {
  const wrap = document.createElement("div");
  wrap.className = "doc-subjects";
  const sectionLocked = Boolean(shot.locks.section[section.id]);
  const list = Array.isArray(shot.data[section.id]) ? shot.data[section.id] : [];

  list.forEach((card, index) => {
    const box = document.createElement("div");
    box.className = "doc-subject";

    const head = document.createElement("div");
    head.className = "doc-subject-head";
    const label = document.createElement("strong");
    label.textContent = `${secLabel(section)} ${String(index + 1).padStart(2, "0")}`;
    head.appendChild(label);

    if (!sectionLocked && list.length > 1) {
      const rm = document.createElement("button");
      rm.type = "button";
      rm.className = "chip-x";
      rm.innerHTML = "&times;";
      rm.title = t("btn.remove");
      rm.addEventListener("click", () => {
        if (!guardEdit()) return;
        list.splice(index, 1);
        state.subjectIndex = Math.max(0, Math.min(state.subjectIndex || 0, list.length - 1));
        renderDoc();
        renderJson();
        persist(t("msg.removedSubject"));
      });
      head.appendChild(rm);
    }
    box.appendChild(head);

    section.fields.forEach((field) => {
      const fieldKey = `${section.id}.${field.key}`;
      box.appendChild(
        buildOpsRow({
          section,
          field,
          shot,
          datumKey: `${fieldKey}#${index}`,
          fieldKey,
          locked: sectionLocked || Boolean(shot.locks.field[fieldKey]),
          value: card[field.key] ?? (field.type === "list" ? [] : ""),
          setValue: (v) => (card[field.key] = v),
          onSelect: () => {
            state.subjectIndex = index;
            state.tab = section.id;
          }
        })
      );
    });

    wrap.appendChild(box);
  });

  if (!sectionLocked) {
    const add = document.createElement("button");
    add.type = "button";
    add.className = "btn btn--sm";
    add.textContent = `${t("btn.addGroup")} · ${secLabel(section)}`;
    add.addEventListener("click", () => {
      if (!guardEdit()) return;
      const blank = {};
      section.fields.forEach((f) => (blank[f.key] = f.type === "list" || f.type === "colors" ? [] : ""));
      (shot.data[section.id] || (shot.data[section.id] = [])).push(blank);
      renderDoc();
      renderJson();
      persist(t("msg.addedSubject"));
    });
    wrap.appendChild(add);
  }

  return wrap;
}

/* ── inpaint operations: repeatable cards grouped by field.group ── */

function buildOpsBlock(section, shot) {
  const wrap = document.createElement("div");
  wrap.className = "doc-subjects";
  const sectionLocked = Boolean(shot.locks.section[section.id]);
  const block = shot.data[section.id] || { operations: [], integration: {}, preservation: {} };

  block.operations.forEach((operation, index) => {
    const card = document.createElement("div");
    card.className = "doc-subject";

    const head = document.createElement("div");
    head.className = "doc-subject-head";
    const label = document.createElement("strong");
    const action = (operation.action || "").trim();
    label.textContent = `${secLabel(section)} ${String(index + 1).padStart(2, "0")}${action ? ` · ${action}` : ""}`;
    head.appendChild(label);

    /* hide + lock of the whole operation object */
    const flag = objState(shot, section.id, "operation", index);
    if (flag.off) card.classList.add("is-off");
    if (flag.locked) card.classList.add("is-locked");

    const acts = document.createElement("div");
    acts.className = "doc-acts";
    acts.appendChild(
      docAction("eye", !flag.off, t("tree.toggleTip"), () => {
        flag.off = !flag.off;
        renderDoc();
        renderJson();
        persist(flag.off ? t("msg.excluded") : t("msg.included"));
      })
    );
    acts.appendChild(
      docAction("lock", flag.locked, t("tree.lockTip"), () => {
        flag.locked = !flag.locked;
        renderDoc();
        renderJson();
        persist(flag.locked ? t("msg.locked") : t("msg.unlocked"));
      })
    );
    head.appendChild(acts);

    if (!sectionLocked) {
      const dup = document.createElement("button");
      dup.type = "button";
      dup.className = "chip-x chip-x--dup";
      dup.innerHTML = "&#10530;";
      dup.title = t("btn.duplicate");
      dup.addEventListener("click", () => {
        if (!guardEdit()) return;
        block.operations.splice(index + 1, 0, JSON.parse(JSON.stringify(operation)));
        renderDoc();
        renderJson();
        persist(t("msg.addedSubject"));
      });
      head.appendChild(dup);

      const rm = document.createElement("button");
      rm.type = "button";
      rm.className = "chip-x";
      rm.innerHTML = "&times;";
      rm.title = t("btn.remove");
      rm.addEventListener("click", () => {
        if (!guardEdit()) return;
        if (block.operations.length === 1) {
          setStatus(t("inpaint.needOne"));
          return;
        }
        block.operations.splice(index, 1);
        state.subjectIndex = Math.max(0, Math.min(state.subjectIndex || 0, block.operations.length - 1));
        renderDoc();
        renderJson();
        persist(t("msg.removedSubject"));
      });
      head.appendChild(rm);
    }
    card.appendChild(head);

    opsFields(section, null).forEach((field) => {
      const fieldKey = `${section.id}.${field.key}`;
      card.appendChild(
        buildOpsRow({
          section,
          field,
          shot,
          datumKey: `${fieldKey}#${index}`,
          fieldKey,
          locked: sectionLocked || Boolean(shot.locks.field[fieldKey]),
          value: operation[field.key] ?? "",
          setValue: (v) => (operation[field.key] = v),
          onSelect: () => {
            state.subjectIndex = index;
            state.tab = section.id;
          }
        })
      );
    });

    wrap.appendChild(card);
  });

  if (!sectionLocked) {
    const add = document.createElement("button");
    add.type = "button";
    add.className = "btn btn--sm";
    add.textContent = `${t("btn.addGroup")} · ${secLabel(section)}`;
    add.addEventListener("click", () => {
      if (!guardEdit()) return;
      block.operations.push(blankOperation(section.id));
      renderDoc();
      renderJson();
      persist(t("msg.addedSubject"));
    });
    wrap.appendChild(add);
  }

  const integration = opsFields(section, "integration");
  if (integration.length) {
    const heading = document.createElement("div");
    heading.className = "doc-group-head";
    heading.textContent = `${t("inpaint.globalIntegration")}:`;
    wrap.appendChild(heading);
    integration.forEach((field) => {
      const fieldKey = `${section.id}.${field.key}`;
      wrap.appendChild(
        buildOpsRow({
          section,
          field,
          shot,
          datumKey: fieldKey,
          fieldKey,
          locked: sectionLocked || Boolean(shot.locks.field[fieldKey]),
          value: block.integration[field.key] ?? "",
          setValue: (v) => (block.integration[field.key] = v),
          onSelect: () => (state.tab = section.id)
        })
      );
    });
  }

  const preservation = opsFields(section, "preservation");
  if (preservation.length) {
    const heading = document.createElement("div");
    heading.className = "doc-group-head";
    heading.textContent = `${t("inpaint.preservation")}:`;
    wrap.appendChild(heading);
    preservation.forEach((field) => {
      const fieldKey = `${section.id}.${field.key}`;
      wrap.appendChild(
        buildOpsRow({
          section,
          field,
          shot,
          datumKey: fieldKey,
          fieldKey,
          locked: sectionLocked || Boolean(shot.locks.field[fieldKey]),
          value: block.preservation[field.key] ?? [],
          setValue: (v) => (block.preservation[field.key] = v),
          onSelect: () => (state.tab = section.id)
        })
      );
    });
  }

  return wrap;
}

/* a field row with an explicit getter/setter (used by the ops cards) */
function buildOpsRow(opts) {
  const { section, field, shot, datumKey, fieldKey, locked, value, setValue, onSelect } = opts;
  const included = fieldEnabled(shot, section.id, field.key);

  const row = document.createElement("div");
  row.className = "doc-row doc-row--field";
  row.dataset.fieldKey = datumKey;
  if (!included) row.classList.add("is-off");
  if (locked) row.classList.add("is-locked");
  if (state.field === datumKey) row.classList.add("is-current");

  const key = document.createElement("span");
  key.className = "doc-key";
  key.textContent = `${t(field.label)}:`;
  key.title = `${field.key} — ${t(field.label)}`;
  key.dataset.rawKey = field.key;
  row.appendChild(key);

  const val = document.createElement("div");
  val.className = "doc-val";
  val.appendChild(
    buildValueChips(shot, section, field, value, locked, {
      emptyLabel: t("empty.noItems"),
      setValue,
      datumKey,
      onSelect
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
  acts.appendChild(
    docAction("lock", Boolean(shot.locks.field[fieldKey]), t("tree.lockTip"), () => {
      shot.locks.field[fieldKey] = !shot.locks.field[fieldKey];
      renderDoc();
      renderTags();
      renderJson();
      persist(shot.locks.field[fieldKey] ? t("msg.locked") : t("msg.unlocked"));
    })
  );
  row.insertBefore(acts, row.firstChild);

  row.addEventListener("click", () => {
    state.field = datumKey;
    state.subjectIndex = Number((datumKey.split("#")[1] ?? 0)) || 0;
    onSelect?.();
    persistQuiet();
    renderDoc();
    renderTags();
  });

  return row;
}

/* one tab: hide toggle, lock toggle, name, admin edit/remove */
function buildTab(section, shot) {
  const tab = document.createElement("div");
  tab.className = "doc-tab";
  tab.dataset.tab = section.id;
  if (section.id === state.secTab) tab.classList.add("is-active");
  if (!secEnabled(shot, section.id)) tab.classList.add("is-off");
  if (section.lockable !== false && shot.locks.section[section.id]) tab.classList.add("is-locked");

  if (!section.alwaysEmitted) {
    tab.appendChild(
      docAction("eye", secEnabled(shot, section.id), t("tree.toggleTip"), () => {
        shot.enabled[section.id] = !secEnabled(shot, section.id);
        renderDoc();
        renderJson();
        persist(secEnabled(shot, section.id) ? t("msg.included") : t("msg.excluded"));
      })
    );
  }

  if (section.lockable !== false) {
    tab.appendChild(
      docAction("lock", Boolean(shot.locks.section[section.id]), t("tree.lockTip"), () => {
        shot.locks.section[section.id] = !shot.locks.section[section.id];
        renderDoc();
        renderJson();
        persist(shot.locks.section[section.id] ? t("msg.locked") : t("msg.unlocked"));
      })
    );
  }

  const label = document.createElement("button");
  label.type = "button";
  label.className = "doc-tab__label";
  label.textContent = secLabel(section);
  label.title = `${section.id} — ${secLabel(section)}`;
  label.addEventListener("click", () => {
    state.secTab = section.id;
    if (section.type === "subjects") state.tab = section.id;
    persistQuiet();
    renderDoc();
    renderTags();
  });
  tab.appendChild(label);

  if (isAdmin()) {
    const menu = document.createElement("button");
    menu.type = "button";
    menu.className = "doc-tab__more";
    menu.innerHTML = "&#8943;";
    menu.title = t("fields.openTip");
    menu.setAttribute("aria-label", t("fields.openTip"));
    menu.addEventListener("click", (event) => {
      event.stopPropagation();
      if (!guardEdit()) return;
      openFieldEditor(section);
    });
    tab.appendChild(menu);

    if (SCHEMA.length > 1) {
      const del = document.createElement("button");
      del.type = "button";
      del.className = "doc-tab__del";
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
        if (state.secTab === section.id) state.secTab = SCHEMA[0]?.id ?? null;
        persistSchema();
        renderAll();
        persist(t("tabs.removed"));
      });
      tab.appendChild(del);
    }
  }

  return tab;
}

function buildTabAdd() {
  const add = document.createElement("button");
  add.type = "button";
  add.className = "doc-tab doc-tab--add";
  add.textContent = "+";
  add.title = t("tabs.addTip");
  add.setAttribute("aria-label", t("tabs.addTip"));
  add.addEventListener("click", () => openSectionGate());
  return add;
}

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
  key.textContent = `${t(field.label)}:`;
  key.title = `${field.key} — ${t(field.label)}`;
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

    if (field.type === "colors") {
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

function buildSubjectsBlock(section, shot) {
  const wrap = document.createElement("div");
  wrap.className = "doc-subjects";
  const sectionLocked = Boolean(shot.locks.section[section.id]);

  shot.data.subjects.forEach((subject, index) => {
    const card = document.createElement("div");
    card.className = "doc-subject";

    const head = document.createElement("div");
    head.className = "doc-subject-head";
    const label = document.createElement("strong");
    label.textContent = `${t("sec.subjects")} ${String(index + 1).padStart(2, "0")}`;
    head.appendChild(label);

    if (!sectionLocked) {
      const rm = document.createElement("button");
      rm.type = "button";
      rm.className = "chip-x";
      rm.innerHTML = "&times;";
      rm.title = t("btn.remove");
      rm.addEventListener("click", () => {
        if (!guardEdit()) return;
        shot.data.subjects.splice(index, 1);
        renderDoc();
        renderJson();
        persist(t("msg.removedSubject"));
      });
      head.appendChild(rm);
    }
    card.appendChild(head);

    section.fields.forEach((field) => {
      const fieldKey = `subjects.${field.key}`;
      const fieldLocked = Boolean(shot.locks.field[fieldKey]);
      const locked = sectionLocked || fieldLocked;
      const included = fieldEnabled(shot, "subjects", field.key);
      const datumKey = `${fieldKey}#${index}`;

      const row = document.createElement("div");
      row.className = "doc-row doc-row--field";
      row.dataset.fieldKey = datumKey;
      if (!included) row.classList.add("is-off");
      if (locked) row.classList.add("is-locked");
      if (state.field === datumKey) row.classList.add("is-current");

      const key = document.createElement("span");
      key.className = "doc-key";
      key.textContent = `${t(field.label)}:`;
      key.title = `${field.key} — ${t(field.label)}`;
      key.dataset.rawKey = field.key;
      row.appendChild(key);

      const val = document.createElement("div");
      val.className = "doc-val";
      const raw = subject[field.key] ?? "";

      const chipWrap = document.createElement("div");
      chipWrap.className = "chips";
      if (raw === "") {
        const none = document.createElement("span");
        none.className = "doc-empty";
        none.textContent = "—";
        chipWrap.appendChild(none);
      } else {
        const chip = document.createElement("span");
        chip.className = "chip";
        const txt = document.createElement("em");
        txt.className = "chip-name";
        txt.textContent = raw;
        txt.title = raw;
        chip.appendChild(txt);
        if (!locked) {
          const x = document.createElement("button");
          x.type = "button";
          x.className = "chip-x";
          x.innerHTML = "&times;";
          x.title = t("btn.remove");
          x.addEventListener("click", (event) => {
            event.stopPropagation();
            subject[field.key] = "";
            renderDoc();
            renderTags();
            renderJson();
                  persistQuiet();
          });
          chip.appendChild(x);
        }
        chipWrap.appendChild(chip);
      }
      val.appendChild(chipWrap);
      row.appendChild(val);

      const acts = document.createElement("div");
      acts.className = "doc-acts";
      acts.appendChild(
        docAction("eye", included, t("tree.toggleTip"), () => {
          setFieldEnabled(shot, "subjects", field.key, !included);
          renderDoc();
          renderTags();
          renderJson();
              persist(included ? t("msg.excluded") : t("msg.included"));
        })
      );
      acts.appendChild(
        docAction("lock", fieldLocked, t("tree.lockTip"), () => {
          shot.locks.field[fieldKey] = !shot.locks.field[fieldKey];
          renderDoc();
          renderTags();
          renderJson();
          persist(shot.locks.field[fieldKey] ? t("msg.locked") : t("msg.unlocked"));
        })
      );
      row.insertBefore(acts, row.firstChild);

      row.addEventListener("click", () => {
        state.field = datumKey;
        state.subjectIndex = index;
        persistQuiet();
        renderDoc();
        renderTags();
      });

      card.appendChild(row);
    });

    wrap.appendChild(card);
  });

  if (!sectionLocked) {
    const add = document.createElement("button");
    add.type = "button";
    add.className = "btn btn--sm";
    add.textContent = t("btn.addSubject");
    add.addEventListener("click", () => {
      if (!guardEdit()) return;
      shot.data.subjects.push(blankSubject());
      renderDoc();
      renderJson();
      persist(t("msg.addedSubject"));
    });
    wrap.appendChild(add);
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

function renderShotList() {
  el.shotList.innerHTML = "";
  if (!state.shots.length) {
    el.shotList.innerHTML = `<div class="empty-node">${escapeHtml(t("empty.noShots"))}</div>`;
    return;
  }

  state.shots.forEach((shot, index) => {
    const row = document.createElement("div");
    row.className = `frame${shot.id === state.activeId ? " is-active" : ""}`;
    row.dataset.shotId = shot.id;
    row.tabIndex = 0;
    row.setAttribute("role", "button");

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

    row.append(num, main, actions);
    el.shotList.appendChild(row);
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
  if (section.type === "cards") {
    const list = shot.data[section.id];
    const index = state.subjectIndex ?? 0;
    const card = Array.isArray(list) ? list[index] : null;
    if (!card) return field.type === "list" || field.type === "colors" ? [] : "";
    const scope = field.group ? card[field.group] || {} : card;
    return scope[field.key] ?? (field.type === "list" || field.type === "colors" ? [] : "");
  }
  if (section.type === "ops") {
    const block = shot.data[section.id] || {};
    if (field.group === "integration") return block.integration?.[field.key] ?? "";
    if (field.group === "preservation") return block.preservation?.[field.key] ?? [];
    const index = state.subjectIndex ?? 0;
    return block.operations?.[index]?.[field.key] ?? "";
  }
  const block = shot.data[section.id] || {};
  if (field.group) {
    const list = Array.isArray(block[field.group]) ? block[field.group] : [];
    const inst = list[state.subjectIndex ?? 0] || list[0];
    return inst?.[field.key] ?? (field.type === "list" || field.type === "colors" ? [] : "");
  }
  return block[field.key] ?? "";
}

function setFieldValue(shot, section, field, value) {
  if (section.type === "list") {
    shot.data[section.id] = value;
    return;
  }
  if (section.type === "cards") {
    const list = shot.data[section.id];
    const index = state.subjectIndex ?? 0;
    const card = Array.isArray(list) ? list[index] : null;
    if (!card) return;
    if (field.group) (card[field.group] || (card[field.group] = {}))[field.key] = value;
    else card[field.key] = value;
    return;
  }
  if (section.type === "ops") {
    const block = shot.data[section.id];
    if (field.group === "integration") {
      block.integration[field.key] = value;
      return;
    }
    if (field.group === "preservation") {
      block.preservation[field.key] = value;
      return;
    }
    const index = state.subjectIndex ?? 0;
    if (block.operations[index]) block.operations[index][field.key] = value;
    return;
  }
  const block = shot.data[section.id];
  if (field.group) {
    if (!Array.isArray(block[field.group])) block[field.group] = [{}];
    const index = Math.min(state.subjectIndex ?? 0, block[field.group].length - 1);
    if (!block[field.group][index]) block[field.group][index] = {};
    block[field.group][index][field.key] = value;
    return;
  }
  block[field.key] = value;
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

    section.fields.filter((f) => !f.group).forEach((field) => {
      if (!isOn(section.id, field.key)) return;
      let value = getFieldValue(shot, section, field);
      if (field.type === "number") {
        value = num(value);
      } else if (field.type === "colors") {
        value = shot.locks.section[section.id]
          ? value
          : (value || []).map((hex) => ({ hex: normalizeHex(hex) || hex, name: nearestColorName(hex) || "" }));
      }
      out[field.key] = guard(value, section.id, field.key);
    });

    objectTypesOf(section).forEach((type) => {
      const fieldsOn = type.fields.filter((f) => isOn(section.id, f.key));
      if (!fieldsOn.length) return;
      const list = (shot.data[section.id]?.[type.id] || []).filter(
        (_, index) => !objState(shot, section.id, type.id, index).off
      );
      if (!list.length) return;
      out[type.id] = list.map((inst, index) => {
        const lockedObj = objState(shot, section.id, type.id, index).locked;
        const entry = {};
        fieldsOn.forEach((f) => {
          let value = inst[f.key];
          if (f.type === "number") value = num(value);
          if (f.type === "colors" && !lockedObj) {
            value = (value || []).map((hex) => ({ hex: normalizeHex(hex) || hex, name: nearestColorName(hex) || "" }));
          }
          entry[f.key] = lockedObj ? "[Preserve Original]" : guard(value, section.id, `${type.id}.${f.key}`);
        });
        return entry;
      });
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

    if (section.type === "subjects") {
      const fieldsOn = section.fields.filter((f) => isOn(id, f.key));
      if (!fieldsOn.length) return;
      out[id] = sectionGuard(id)
        ? ["[Preserve Original]"]
        : (d[id] || []).map((s) => {
            const entry = {};
            fieldsOn.forEach((f) => (entry[f.key] = s[f.key] ?? ""));
            return entry;
          });
      return;
    }

    if (section.type === "list") {
      const field = section.fields[0];
      if (!field || !isOn(id, field.key)) return;
      out[id] = sectionGuard(id) ? ["[Preserve Original]"] : [...(d[id] || [])].map(withNoTag);
      return;
    }

    if (section.type === "cards") {
      const list = Array.isArray(d[id]) ? d[id] : [];
      const fields = section.fields.filter((f) => isOn(id, f.key));
      if (!fields.length) return;
      if (sectionGuard(id)) {
        out[id] = ["[Preserve Original]"];
        return;
      }
      out[id] = list.map((card) => {
        const entry = {};
        fields.forEach((f) => {
          let value = card[f.key];
          if (f.type === "colors") {
            value = (value || []).map((hex) => ({ hex: normalizeHex(hex) || hex, name: nearestColorName(hex) || "" }));
          }
          entry[f.key] = guard(value, id, f.key);
        });
        return entry;
      });
      return;
    }

    if (section.type === "ops") {
      const block = d[id] || {};
      const fields = section.fields.filter((f) => !f.group && isOn(id, f.key));
      /* only the keys an operation actually uses (the yaml stays short) */
      const ops = (block.operations || []).filter((_, i) => !objState(shot, id, "operation", i).off).map((op) => {
        const entry = {};
        fields.forEach((f) => {
          const raw = op[f.key];
          if (raw === "" || raw === undefined || raw === null) return;
          entry[f.key] = raw === "true" ? true : raw === "false" ? false : raw;
        });
        return entry;
      }).filter((op) => Object.keys(op).some((k) => k !== "enabled"));
      if (!ops.length) return;

      const integration = {};
      section.fields.filter((f) => f.group === "integration" && isOn(id, f.key)).forEach((f) => {
        const v = block.integration?.[f.key];
        if (v !== "" && v !== undefined && v !== null) integration[f.key] = v;
      });

      const preservation = {};
      section.fields.filter((f) => f.group === "preservation" && isOn(id, f.key)).forEach((f) => {
        const v = toStringArray(block.preservation?.[f.key]);
        if (v.length) preservation[f.key] = v;
      });

      const flat = id === "inpaint";
      if (sectionGuard(id)) {
        if (flat) out.operations = ["[Preserve Original]"];
        else out[id] = ["[Preserve Original]"];
        return;
      }

      if (flat) {
        out.operations = ops;
        if (Object.keys(integration).length) out.global_integration = integration;
        if (Object.keys(preservation).length) out.preservation = preservation;
      } else {
        const blockOut = { operations: ops };
        if (Object.keys(integration).length) blockOut.global_integration = integration;
        if (Object.keys(preservation).length) blockOut.preservation = preservation;
        out[id] = blockOut;
      }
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

function opsFields(section, group) {
  return section.fields.filter((f) => (group ? f.group === group : !f.group));
}

function blankOperation(sectionId = "inpaint") {
  const out = {};
  const section = SCHEMA.find((s) => s.id === sectionId);
  (section?.fields || []).filter((f) => !f.group).forEach((f) => {
    out[f.key] = f.type === "list" || f.type === "colors" ? [] : "";
  });
  out.enabled = "true";
  return out;
}

function blankSectionData(id) {
  if (id === "subjects") return [blankSubject()];
  if (id === "exclude") return [];

  const section = SCHEMA.find((s) => s.id === id);
  if (section?.type === "ops") {
    const integration = {};
    const preservation = {};
    section.fields.forEach((f) => {
      if (f.group === "integration") integration[f.key] = "";
      if (f.group === "preservation") preservation[f.key] = [];
    });
    return { operations: [blankOperation(id)], integration, preservation };
  }

  const obj = blankFieldsOf(section);
  return section.type === "cards" ? [obj] : obj;
}

/* a fresh data object: loose fields at the top, grouped fields inside nested objects */
/* a section owns loose fields plus any number of object *types*; every field
   carrying the same `group` belongs to one object type (advanced, operation…) */
function objectTypesOf(section) {
  const out = [];
  (section?.fields || []).forEach((field) => {
    if (!field.group) return;
    let type = out.find((t) => t.id === field.group);
    if (!type) {
      type = { id: field.group, fields: [] };
      out.push(type);
    }
    type.fields.push(field);
  });
  return out;
}

function blankFieldValue(field) {
  return field.type === "list" || field.type === "colors" ? [] : "";
}

function blankInstance(fields) {
  const inst = {};
  fields.forEach((f) => (inst[f.key] = blankFieldValue(f)));
  return inst;
}

function blankFieldsOf(section) {
  const obj = {};
  (section?.fields || []).filter((f) => !f.group).forEach((f) => (obj[f.key] = blankFieldValue(f)));
  /* every object type starts with one instance, so it can be duplicated */
  objectTypesOf(section).forEach((type) => {
    obj[type.id] = [blankInstance(type.fields)];
  });
  return obj;
}

function instancesOf(shot, section, typeId) {
  const block = shot.data[section.id];
  if (!block || typeof block !== "object") return [];
  const fields = objectTypesOf(section).find((t) => t.id === typeId)?.fields || [];

  /* older data kept one plain object per type — wrap it into a single instance */
  if (block[typeId] && typeof block[typeId] === "object" && !Array.isArray(block[typeId])) {
    block[typeId] = [{ ...blankInstance(fields), ...block[typeId] }];
  }
  if (!Array.isArray(block[typeId]) || !block[typeId].length) {
    block[typeId] = [blankInstance(fields)];
  }
  return block[typeId];
}

function objStateKey(sectionId, typeId, index) {
  return `${sectionId}.${typeId}#${index}`;
}

function objState(shot, sectionId, typeId, index) {
  const key = objStateKey(sectionId, typeId, index);
  if (!shot.objState) shot.objState = {};
  if (!shot.objState[key]) shot.objState[key] = { off: false, locked: false };
  return shot.objState[key];
}

function blankSubject() {
  return { subject: "", outfit: "", expression: "", pose_and_action: "" };
}

function blankShot(index) {
  const data = {};
  SCHEMA.forEach((section) => (data[section.id] = blankSectionData(section.id)));
  data.meta = { name: `Shot ${index}` };

  const enabled = {};
  SCHEMA.filter((s) => !s.alwaysEmitted).forEach((s) => (enabled[s.id] = true));
  enabled.exclude = false;

  return {
    id: `s${Date.now()}${Math.floor(Math.random() * 100000)}`,
    data,
    enabled,
    fields: {},
    locks: { section: {}, field: {} },
    objState: {}
  };
}

function defaultShots() {
  /* an empty template, so a session can start from nothing */
  const s0 = blankShot(1);
  s0.data.meta.name = "Shot trống";

  const s1 = blankShot(2);
  s1.data.meta.name = "Chân dung giờ vàng";
  s1.data.general.category = "architecture";
  s1.data.general.building_type = "residential";
  s1.data.general.design_style = "tropical modernism";
  s1.data.camera.aspect_ratio = "4:5";
  s1.data.style.mood = "yên tĩnh, hoài niệm, ấm áp";
  s1.data.subjects = [
    {
      subject: "nữ, 25 tuổi, tóc dài đen",
      outfit: "sơ mi linen trắng, quần ống rộng màu be",
      expression: "mắt nhìn xa, môi hơi mỉm",
      pose_and_action: "đứng nghiêng ba phần tư, vai thả lỏng, một tay chạm nhẹ lên lá."
    }
  ];
  s1.data.environment.location = "khu vườn nhiệt đới ven phố";
  s1.data.environment.weather = "trời quang, gió nhẹ";
  s1.data.environment.time_of_day = "giờ vàng, khoảng 17h30";
  s1.data.environment.entourage = ["vài tia nắng xuyên lá", "bóng đổ dài trên lối đá"];
  s1.data.camera.framing = "chủ thể lệch phải theo một phần ba, tiền cảnh lá mờ";
  s1.data.camera.focal_point = "khuôn mặt và bàn tay chạm lá";
  s1.data.camera.depth_of_field = "nông, hậu cảnh xoá mềm";
  s1.data.camera.camera_type = "mirrorless full-frame";
  s1.data.camera.camera_angle = "ngang tầm mắt, hơi thấp";
  s1.data.camera.lens = "85mm short telephoto, compressed portrait";
  s1.data.camera.height = "1,5 m";
  s1.data.camera.shot_type = "trung cảnh";
  s1.data.camera.camera_angle = "eye level";
  s1.data.lighting.light_source = "nắng chiều tự nhiên";
  s1.data.lighting.direction = "sáng xiên từ phải, ngược nhẹ";
  s1.data.lighting.color_palette = ["#F4E3C8", "#C08B5C", "#3D5A40", "#E8DDD0", "#2B2B2B"];
  s1.data.style.art_movement = "tropical modernism, quiet editorial photography";
  s1.data.style.materials_and_textures = ["linen weave", "warm oak grain", "rough lime plaster"];
  s1.data.lighting.color_grading = "warm Kodak Portra 400 film tones";
  s1.data.style.reference_style = "biên tập tạp chí Kinfolk";
  s1.data.style.artist_reference = "";
  s1.data.style.detail_level = "chi tiết cao, da và vải rõ thớ";
  s1.data.exclude = ["blurry", "extra fingers", "watermark", "oversaturated"];
  s1.enabled.exclude = true;

  const s2 = blankShot(2);
  s2.data.meta.name = "Kiến trúc góc thấp";
  s2.data.general.category = "architecture";
  s2.data.general.building_type = "office building";
  s2.data.general.design_style = "minimalist, brutalist";
  s2.data.camera.aspect_ratio = "4:5";
  s2.data.style.mood = "hiện đại, sạch, sang trọng";
  s2.data.subjects = [
    {
      subject: "biệt thự 3 tầng khối hộp",
      outfit: "tường trắng, khung kim loại đen, vách kính lớn",
      expression: "",
      pose_and_action: "công trình chiếm trung tâm khung hình, đứng yên, không có chuyển động."
    }
  ];
  s2.data.environment.location = "khu phố nhiệt đới";
  s2.data.environment.weather = "trời quang, sáng dịu";
  s2.data.environment.time_of_day = "giữa trưa";
  s2.data.environment.entourage = ["người đi bộ mờ chuyển động ở tiền cảnh", "xe hơi đỗ ven đường"];
  s2.data.camera.framing = "công trình neo giữa, cây viền hai bên, lớp cảnh rõ";
  s2.data.camera.focal_point = "mảng kính lớn của tầng hai";
  s2.data.camera.depth_of_field = "sâu, toàn khung nét";
  s2.data.camera.camera_type = "DSLR full-frame";
  s2.data.camera.camera_angle = "góc thấp nhìn lên";
  s2.data.camera.lens = "tilt-shift 24mm, keeps verticals true";
  s2.data.camera.height = "1,2 m";
  s2.data.camera.shot_type = "toàn cảnh";
  s2.data.camera.camera_angle = "low angle looking up";
  s2.data.lighting.light_source = "ánh sáng ban ngày tự nhiên";
  s2.data.lighting.direction = "sáng bên, khối kiến trúc nổi rõ";
  s2.data.lighting.color_palette = ["#F8F9FA", "#E9ECEF", "#1F2124", "#3D6B4F", "#A0C4D8"];
  s2.data.style.art_movement = "minimalist tropical modernism";
  s2.data.style.materials_and_textures = ["exposed board-formed concrete", "matte powder-coated steel", "honed stone"];
  s2.data.lighting.color_grading = "muted earthy tones, high-contrast desaturated";
  s2.data.style.reference_style = "nhiếp ảnh kiến trúc biên tập";
  s2.data.style.artist_reference = "";
  s2.data.style.detail_level = "vi bề mặt đá và vữa";
  s2.data.exclude = [
    "distorted perspective",
    "crooked vertical lines",
    "blurry textures",
    "cartoonish",
    "oversaturated",
    "watermark",
    "floating objects"
  ];
  s2.data.other.notes = "bật toàn bộ đèn hắt mái và đèn nội thất ấm nhìn qua kính";
  s2.enabled.exclude = true;

  return [s0, s1, s2];
}

/* ── normalisation ────────────────────────────────────── */

function normalizeShot(raw, fallbackName) {
  const shot = blankShot(1);
  shot.id = raw.id || `s${Date.now()}${Math.floor(Math.random() * 100000)}`;

  const src = raw.data && typeof raw.data === "object" ? raw.data : raw;

  if (raw.ui && typeof raw.ui === "object") {
  }

  const meta = src.meta || {};
  shot.data.meta = { name: meta.name || raw.name || raw.ui?.name || fallbackName || "Shot" };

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
  if (scene?.mood) shot.data.style.mood = scene.mood;
  var legacyAction = scene?.action || "";

  /* every object type (advanced:, …) of a plain section is a list of instances */
  SCHEMA.filter((sec) => sec.type !== "ops" && sec.type !== "cards" && sec.type !== "subjects" && sec.type !== "list").forEach((section) => {
    const block = src[section.id];
    if (!block || typeof block !== "object" || Array.isArray(block)) return;
    objectTypesOf(section).forEach((type) => {
      const raw = block[type.id];
      if (raw === undefined || raw === null) return;
      const list = Array.isArray(raw) ? raw : [raw];
      if (!shot.data[section.id]) shot.data[section.id] = {};
      shot.data[section.id][type.id] = list.map((source) => {
        const inst = blankInstance(type.fields);
        if (source && typeof source === "object") {
          type.fields.forEach((f) => {
            if (source[f.key] === undefined) return;
            inst[f.key] =
              f.type === "list" || f.type === "colors" ? toStringArray(source[f.key]) : String(source[f.key] ?? "");
          });
        }
        return inst;
      });
      if (!shot.data[section.id][type.id].length) shot.data[section.id][type.id] = [blankInstance(type.fields)];
    });
  });

  /* repeatable sections read as a list of groups */
  SCHEMA.filter((sec) => sec.type === "cards").forEach((section) => {
    const block = src[section.id];
    if (!Array.isArray(block)) return;
    shot.data[section.id] = block.map((raw) => {
      const card = {};
      section.fields.forEach((f) => {
        const v = raw && typeof raw === "object" ? raw[f.key] : undefined;
        card[f.key] = f.type === "list" || f.type === "colors" ? toStringArray(v) : v === null || v === undefined ? "" : String(v);
      });
      return card;
    });
    if (!shot.data[section.id].length) shot.data[section.id] = blankSectionData(section.id);
  });

  /* sections the admin added are read by their own field list */
  SCHEMA.forEach((section) => {
    if (["general", "environment", "camera", "lighting", "style", "exclude", "other", "subjects"].includes(section.id)) return;
    const block = src[section.id];
    if (!block || typeof block !== "object" || Array.isArray(block)) return;
    const clean = {};
    section.fields.forEach((f) => {
      const raw = f.group ? block[f.group]?.[0]?.[f.key] : block[f.key];
      if (raw === undefined) return;
      const value = f.type === "list" || f.type === "colors" ? toStringArray(raw) : String(raw ?? "");
      if (!f.group) {
        clean[f.key] = value;
        return;
      }
      if (!clean[f.group]) clean[f.group] = {};
      clean[f.group][f.key] = value;
    });
    shot.data[section.id] = { ...(shot.data[section.id] || {}), ...clean };
  });

  /* every operations tab (inpaint's shape: operations + integration + preservation) */
  SCHEMA.filter((sec) => sec.type === "ops").forEach((section) => {
    const flat = section.id === "inpaint";
    const srcBlock = flat ? src : src[section.id] || {};
    const rawOps = flat ? src.operations : srcBlock.operations;
    const block = shot.data[section.id] || (shot.data[section.id] = { operations: [], integration: {}, preservation: {} });

    if (Array.isArray(rawOps)) {
      block.operations = rawOps.map((raw) => {
        const op = blankOperation(section.id);
        if (raw && typeof raw === "object") {
          section.fields.filter((f) => !f.group).forEach((f) => {
            if (raw[f.key] === undefined) return;
            const v = raw[f.key];
            op[f.key] = f.type === "list" ? toStringArray(v) : v === null || v === undefined ? "" : String(v);
          });
        }
        return op;
      });
      if (!block.operations.length) block.operations = [blankOperation(section.id)];
    }

    const gi = flat ? src.global_integration : srcBlock.global_integration;
    if (gi && typeof gi === "object") {
      section.fields.filter((f) => f.group === "integration").forEach((f) => {
        if (gi[f.key] !== undefined) block.integration[f.key] = String(gi[f.key] ?? "");
      });
    }

    const pres = flat ? src.preservation : srcBlock.preservation;
    if (pres && typeof pres === "object") {
      section.fields.filter((f) => f.group === "preservation").forEach((f) => {
        block.preservation[f.key] = toStringArray(pres[f.key]);
      });
    }
  });

  const general = readSection("general", ["category", "building_type", "design_style"]);
  if (general) shot.data.general = { ...shot.data.general, ...general };

  const environment = readSection("environment", ["location", "weather", "time_of_day"]);
  if (environment) {
    shot.data.environment = { ...shot.data.environment, ...environment };
    shot.data.environment.entourage = toStringArray(src.environment?.entourage);
  }

  const legacyAspect = meta.aspect_ratio || raw.aspect_ratio || src.camera?.aspect_ratio || "";
  shot.data.camera.aspect_ratio = String(legacyAspect || "");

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
  if (camera) shot.data.camera = { ...shot.data.camera, ...camera };

  /* older files: angle / focal_length / aperture / shutter_speed */
  const legacyAngle = src.camera?.angle ?? src.camera?.camera_angle;
  if (legacyAngle && !shot.data.camera.camera_angle) shot.data.camera.camera_angle = legacyAngle;
  if (!shot.data.camera.lens) {
    const lens = [src.camera?.lens, src.camera?.focal_length].filter(Boolean).join(", ");
    if (lens) shot.data.camera.lens = lens;
  }

  /* older files kept framing / focal point / depth of field in their own block */
  if (src.composition && typeof src.composition === "object") {
    ["framing", "focal_point", "depth_of_field"].forEach((k) => {
      if (!shot.data.camera[k] && src.composition[k]) shot.data.camera[k] = src.composition[k];
    });
  }

  const lighting = readSection("lighting", ["light_source", "direction"]);
  if (lighting) shot.data.lighting = { ...shot.data.lighting, ...lighting };
  if (src.lighting && typeof src.lighting.color_grading === "string") {
    shot.data.lighting.color_grading = src.lighting.color_grading;
  }
  if (src.lighting && Array.isArray(src.lighting.color_palette)) {
    shot.data.lighting.color_palette = src.lighting.color_palette
      .map((entry) => (typeof entry === "string" ? entry : entry && entry.hex ? entry.hex : ""))
      .filter(Boolean);
  }

  /* older files kept these keys in style / rendering / look blocks */
  /* style arrives as one block now; older files spread it over style / rendering / look */
  const STYLE_KEYS = [
    "art_movement",
    "reference_style",
    "artist_reference",
    "detail_level",
    "mood"
  ];
  ["style", "rendering", "look"].forEach((blockId) => {
    const block = readSection(blockId, STYLE_KEYS);
    if (block) shot.data.style = { ...shot.data.style, ...block };
  });
  if (src.style && Array.isArray(src.style.materials_and_textures)) {
    shot.data.style.materials_and_textures = toStringArray(src.style.materials_and_textures);
  }

  const other = readSection("other", ["text_in_image", "notes"]);
  if (other) {
    shot.data.other = { ...shot.data.other, ...other };
    if (src.other && Array.isArray(src.other.references)) {
      shot.data.other.references = toStringArray(src.other.references);
    }
  }

  if (Array.isArray(src.subjects) && src.subjects.length) {
    if (typeof src.subjects[0] === "string") {
      shot.data.subjects = [{ subject: src.subjects[0], outfit: "", expression: "", pose_and_action: legacyAction }];
    } else {
      shot.data.subjects = src.subjects.map((s) => ({
        subject: s.subject ?? s.type ?? s.description ?? "",
        outfit: s.outfit ?? "",
        expression: s.expression ?? "",
        pose_and_action:
          s.pose_and_action ??
          [s.pose ?? s.position ?? "", s.action ?? legacyAction].filter(Boolean).join(". ")
      }));
    }
  }

  /* exclude replaces the old negative prompt; old files keep their wording */
  shot.data.exclude = toStringArray(src.exclude ?? src.negative_prompt ?? src.negative);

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
          : s.type === "ops"
            ? (s.id === "inpaint" ? Array.isArray(src.operations) : true) || (block !== undefined && block !== null)
            : block !== undefined && block !== null;
      shot.enabled[s.id] = present;
    });
  }

  if (raw.locks && raw.locks.section) shot.locks.section = { ...raw.locks.section };
  if (raw.locks && raw.locks.field) shot.locks.field = { ...raw.locks.field };
  if (raw.fields && typeof raw.fields === "object") shot.fields = { ...raw.fields };
  if (raw.objState && typeof raw.objState === "object") shot.objState = { ...raw.objState };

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
