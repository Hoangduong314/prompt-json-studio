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
    id: "meta",
    alwaysEmitted: true,
    lockable: false,
    fields: [
      { key: "name", type: "text", label: "meta.name", ph: "meta.name.ph" },
      { key: "description", type: "textarea", rows: 2, span: true, label: "meta.description", ph: "meta.description.ph" },
      { key: "target_model", type: "text", label: "meta.targetModel", ph: "meta.targetModel.ph" },
      { key: "aspect_ratio", type: "text", label: "meta.aspectRatio", ph: "16:9", list: "aspectRatios" },
      { key: "mode", type: "select", label: "meta.mode", options: ["txt2img", "img2img", "inpaint", "controlnet"] },
      { key: "strength", type: "number", step: 0.05, min: 0, max: 1, label: "meta.strength", ph: "1" },
      { key: "seed", type: "number", label: "meta.seed", ph: "-1" },
      { key: "guidance_scale", type: "number", step: 0.5, min: 0, max: 30, label: "meta.cfg", ph: "7" }
    ]
  },
  {
    id: "scene",
    fields: [
      { key: "description", type: "textarea", rows: 3, span: true, label: "scene.description", ph: "scene.description.ph" },
      { key: "action", type: "textarea", rows: 2, span: true, label: "scene.action", ph: "scene.action.ph" },
      { key: "mood", type: "text", label: "scene.mood", ph: "scene.mood.ph" }
    ]
  },
  {
    id: "subjects",
    type: "subjects",
    fields: [
      { key: "subject", type: "text", label: "subjects.subject", ph: "subjects.subject.ph" },
      { key: "outfit", type: "text", label: "subjects.outfit", ph: "subjects.outfit.ph" },
      { key: "expression", type: "text", label: "subjects.expression", ph: "subjects.expression.ph" },
      { key: "pose", type: "text", label: "subjects.pose", ph: "subjects.pose.ph" }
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
    id: "composition",
    fields: [
      { key: "framing", type: "text", span: true, label: "composition.framing", ph: "composition.framing.ph" },
      { key: "focal_point", type: "text", label: "composition.focalPoint", ph: "composition.focalPoint.ph" },
      { key: "depth_of_field", type: "text", label: "composition.depthOfField", ph: "composition.depthOfField.ph" }
    ]
  },
  {
    id: "camera",
    fields: [
      { key: "camera_type", type: "text", label: "camera.cameraType", ph: "camera.cameraType.ph" },
      { key: "angle", type: "text", label: "camera.angle", ph: "camera.angle.ph" },
      { key: "lens", type: "text", label: "camera.lens", ph: "camera.lens.ph" },
      { key: "focal_length", type: "text", label: "camera.focalLength", ph: "camera.focalLength.ph" },
      { key: "aperture", type: "text", label: "camera.aperture", ph: "camera.aperture.ph" },
      { key: "shutter_speed", type: "text", label: "camera.shutterSpeed", ph: "camera.shutterSpeed.ph" },
      { key: "height", type: "text", label: "camera.height", ph: "camera.height.ph" },
      { key: "shot_type", type: "text", label: "camera.shotType", ph: "camera.shotType.ph" }
    ]
  },
  {
    id: "lighting",
    fields: [
      { key: "light_source", type: "text", label: "lighting.lightSource", ph: "lighting.lightSource.ph" },
      { key: "direction", type: "text", label: "lighting.direction", ph: "lighting.direction.ph" },
      { key: "color_palette", type: "colors", span: true, label: "lighting.colorPalette", ph: "lighting.colorPalette.ph" }
    ]
  },
  {
    id: "style",
    fields: [
      { key: "art_movement", type: "text"                     , label: "style.artMovement", ph: "style.artMovement.ph" },
      { key: "reference_style", type: "text", label: "style.referenceStyle", ph: "style.referenceStyle.ph" },
      { key: "artist_reference", type: "text", span: true, label: "style.artistReference", ph: "style.artistReference.ph" }
    ]
  },
  {
    id: "rendering",
    fields: [
      { key: "engine", type: "text", label: "rendering.engine", ph: "rendering.engine.ph" },
      { key: "resolution", type: "text", label: "rendering.resolution", ph: "rendering.resolution.ph" },
      { key: "detail_level", type: "text", span: true, label: "rendering.detailLevel", ph: "rendering.detailLevel.ph" },
      { key: "global_illumination", type: "text", label: "rendering.globalIllumination", ph: "rendering.globalIllumination.ph" },
      { key: "dynamic_range", type: "text", label: "rendering.dynamicRange", ph: "rendering.dynamicRange.ph" }
    ]
  },
  {
    id: "controlnet",
    fields: [
      { key: "input_image", type: "text", span: true, label: "controlnet.inputImage", ph: "controlnet.inputImage.ph" },
      { key: "control_type", type: "select", label: "controlnet.controlType", options: ["", "canny", "depth", "mlsd", "lineart", "normal", "seg"] },
      { key: "control_weight", type: "number", step: 0.05, min: 0, max: 2, label: "controlnet.controlWeight", ph: "0.85" }
    ]
  },
  {
    id: "negative",
    type: "list",
    fields: [
      { key: "negative_prompt", type: "list", span: true, label: "negative.items", ph: "negative.items.ph" }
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
  scene: ["preserve original scene"],
  subjects: ["preserve original subject identity"],
  environment: ["preserve original environment"],
  composition: ["preserve original composition"],
  camera: ["preserve original camera setup"],
  lighting: ["preserve original lighting"],
  style: ["preserve original style"],
  rendering: ["preserve original rendering"],
  controlnet: ["preserve original structure reference"],
  negative: ["preserve original negative prompt"],
  other: ["preserve original extra instructions"]
};

const PRESERVE_FIELD = {
  "scene.description": ["preserve original scene description"],
  "scene.action": ["preserve original main action"],
  "scene.mood": ["preserve original mood"],
  "environment.location": ["preserve original location"],
  "environment.weather": ["preserve original weather"],
  "environment.time_of_day": ["preserve original time of day"],
  "environment.entourage": ["preserve original entourage"],
  "composition.framing": ["preserve original framing"],
  "composition.focal_point": ["preserve original focal point"],
  "composition.depth_of_field": ["preserve original depth of field"],
  "camera.camera_type": ["preserve original camera type"],
  "camera.angle": ["preserve original camera angle"],
  "camera.lens": ["preserve original lens"],
  "camera.focal_length": ["preserve original focal length"],
  "camera.aperture": ["preserve original aperture"],
  "camera.shutter_speed": ["preserve original shutter speed"],
  "camera.height": ["preserve original camera height"],
  "camera.shot_type": ["preserve original shot type"],
  "lighting.light_source": ["preserve original light source"],
  "lighting.direction": ["preserve original light direction"],
  "lighting.color_palette": ["preserve original colour palette"],
  "style.art_movement": ["preserve original art movement"],
  "style.reference_style": ["preserve original reference style"],
  "style.artist_reference": ["preserve original artist reference"],
  "rendering.engine": ["preserve original render engine"],
  "rendering.resolution": ["preserve original resolution"],
  "rendering.detail_level": ["preserve original detail level"],
  "rendering.global_illumination": ["preserve original global illumination"],
  "rendering.dynamic_range": ["preserve original dynamic range"],
  "controlnet.input_image": ["preserve original structure input"],
  "controlnet.control_type": ["preserve original control type"],
  "controlnet.control_weight": ["preserve original control weight"],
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
    "tags.hint": "Pick a field in the outline, then tap a tag to fill it.",
    "tags.none": "Select a field first.",
    "tree.always": "always",
    "tree.expand": "Expand or collapse",
    "tree.toggleTip": "Include in prompt",
    "tree.lockTip": "Preserve — lock this value",
    "btn.json": "JSON",
    "btn.json.title": "Export the shot as JSON",
    "col.patterns": "Patterns",
    "btn.savePattern": "Save",
    "btn.savePattern.title": "Save the current shot as a reusable pattern",
    "patterns.empty": "No patterns yet. Save one to reuse its settings.",
    "patterns.applyTip": "Apply this pattern to the current shot",
    "tags.noPresets": "No preset values for this key yet — add one below.",
    "tags.newPlaceholder": "New value tag",
    "msg.tagAdded": "Value tag added.",
    "msg.patternSaved": "Pattern saved.",
    "msg.patternDeleted": "Pattern deleted.",
    "msg.patternApplied": "Pattern applied:",
    "msg.untitled": "Untitled",
    "col.output": "Output",
    "btn.reset": "Reset",
    "btn.reset.title": "Discard your edits and restore the built-in shots",
    "btn.import": "Import",
    "btn.import.title": "Load prompt .json or .yaml files",
    "btn.copy": "Copy",
    "btn.copy.title": "Copy the active shot in the current view",
    "btn.download": "Download",
    "btn.download.title": "Download the active shot in the current view",
    "btn.addShot": "Add shot",
    "btn.addSubject": "Add subject",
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
    "warn.vietnamese": "Some fields are still in Vietnamese. Flux, Midjourney and SDXL read English most reliably — translate before exporting.",
    "warn.fields": "fields",
    "empty.noShots": "No shots yet. Add one to start.",
    "empty.noItems": "No items yet.",
    "empty.noSubjects": "No subjects yet.",
    "sec.meta": "Meta",
    "sec.scene": "Scene",
    "sec.subjects": "Subjects",
    "sec.environment": "Environment",
    "sec.composition": "Composition",
    "sec.camera": "Camera",
    "sec.lighting": "Lighting",
    "sec.style": "Style",
    "sec.rendering": "Rendering",
    "sec.controlnet": "ControlNet",
    "sec.negative": "Negative",
    "sec.other": "Other / Ref",
    "meta.name": "Name",
    "meta.name.ph": "Golden hour portrait",
    "meta.description": "Description",
    "meta.description.ph": "One or two sentences about what the image is.",
    "meta.targetModel": "Target model",
    "meta.targetModel.ph": "Midjourney v6, SDXL, Flux",
    "meta.aspectRatio": "Aspect ratio",
    "meta.mode": "Mode",
    "meta.strength": "Denoise strength",
    "meta.seed": "Seed",
    "meta.cfg": "Guidance scale (CFG)",
    "scene.description": "Overall scene",
    "scene.description.ph": "Where and what we see.",
    "scene.action": "Main action",
    "scene.action.ph": "What is happening in the frame.",
    "scene.mood": "Mood / atmosphere",
    "scene.mood.ph": "calm, tense, nostalgic…",
    "subjects.subject": "Subject",
    "subjects.subject.ph": "who or what is the focus",
    "subjects.outfit": "Outfit",
    "subjects.outfit.ph": "clothing, materials, colours",
    "subjects.expression": "Expression",
    "subjects.expression.ph": "smiling, pensive, neutral…",
    "subjects.pose": "Pose",
    "subjects.pose.ph": "standing, leaning, mid-stride…",
    "environment.location": "Location",
    "environment.location.ph": "tropical garden by the street, wet plaza…",
    "environment.weather": "Weather",
    "environment.weather.ph": "clear, overcast, light rain…",
    "environment.timeOfDay": "Time of day",
    "environment.timeOfDay.ph": "golden hour, noon, night…",
    "environment.entourage": "Entourage / scale elements",
    "environment.entourage.ph": "walking pedestrians, passing cars…",
    "composition.framing": "Framing & layout",
    "composition.framing.ph": "rule of thirds, subject right of centre, layered planes…",
    "composition.focalPoint": "Focal point",
    "composition.focalPoint.ph": "the glass facade, the subject's hands…",
    "composition.depthOfField": "Depth of field",
    "composition.depthOfField.ph": "shallow, deep, foreground bokeh…",
    "camera.cameraType": "Camera type",
    "camera.cameraType.ph": "DSLR, medium format, drone…",
    "camera.angle": "Camera angle",
    "camera.angle.ph": "low angle looking up, eye level…",
    "camera.lens": "Lens",
    "camera.lens.ph": "tilt-shift, macro, anamorphic…",
    "camera.focalLength": "Focal length",
    "camera.focalLength.ph": "24mm, 50mm, 85mm…",
    "camera.aperture": "Aperture",
    "camera.aperture.ph": "f/1.8",
    "camera.shutterSpeed": "Shutter speed",
    "camera.shutterSpeed.ph": "1/250s",
    "camera.height": "Camera height",
    "camera.height.ph": "1.6 m, 12 m drone…",
    "camera.shotType": "Shot type",
    "camera.shotType.ph": "wide, medium, close-up…",
    "lighting.lightSource": "Light source",
    "lighting.lightSource.ph": "soft daylight, tungsten lamp, neon…",
    "lighting.direction": "Light direction",
    "lighting.direction.ph": "side light, backlit, top-down…",
    "lighting.colorPalette": "Colour palette",
    "lighting.colorPalette.ph": "pick a colour",
    "style.artMovement": "Art movement",
    "style.artMovement.ph": "minimalist tropical modernism, brutalist…",
    "style.referenceStyle": "Reference style",
    "style.referenceStyle.ph": "ArchDaily editorial photography…",
    "style.artistReference": "Artist reference",
    "style.artistReference.ph": "in the style of …",
    "rendering.engine": "Render engine",
    "rendering.engine.ph": "Octane, Unreal, Cycles…",
    "rendering.resolution": "Resolution",
    "rendering.resolution.ph": "8k",
    "rendering.detailLevel": "Detail treatment",
    "rendering.detailLevel.ph": "micro-textures on stone and plaster…",
    "rendering.globalIllumination": "Global illumination",
    "rendering.globalIllumination.ph": "multi-bounce GI, ray tracing…",
    "rendering.dynamicRange": "Dynamic range",
    "rendering.dynamicRange.ph": "HDR with preserved highlights…",
    "controlnet.inputImage": "Structure input image",
    "controlnet.inputImage.ph": "URL or file name of the sketch / 3D view",
    "controlnet.controlType": "Control type",
    "controlnet.controlWeight": "Control weight",
    "negative.items": "Excluded elements",
    "negative.items.ph": "distorted perspective, warped verticals…",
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
    "tags.hint": "Chọn một trường ở cột cấu trúc, rồi bấm thẻ để điền.",
    "tags.none": "Chọn một trường trước.",
    "tree.always": "luôn có",
    "tree.expand": "Mở hoặc thu gọn",
    "tree.toggleTip": "Đưa vào prompt",
    "tree.lockTip": "Giữ nguyên — khoá giá trị này",
    "btn.json": "JSON",
    "btn.json.title": "Xuất shot ra JSON",
    "col.patterns": "Mẫu cấu hình",
    "btn.savePattern": "Lưu",
    "btn.savePattern.title": "Lưu shot hiện tại thành mẫu dùng lại",
    "patterns.empty": "Chưa có mẫu nào. Lưu một mẫu để dùng lại thiết lập.",
    "patterns.applyTip": "Áp mẫu này cho shot hiện tại",
    "tags.noPresets": "Chưa có tag sẵn cho khoá này — thêm ở dưới.",
    "tags.newPlaceholder": "Tag giá trị mới",
    "msg.tagAdded": "Đã thêm tag giá trị.",
    "msg.patternSaved": "Đã lưu mẫu.",
    "msg.patternDeleted": "Đã xoá mẫu.",
    "msg.patternApplied": "Đã áp mẫu:",
    "msg.untitled": "Chưa đặt tên",
    "col.output": "Kết quả",
    "btn.reset": "Khôi phục",
    "btn.reset.title": "Bỏ các thay đổi và khôi phục các shot có sẵn",
    "btn.import": "Nhập tệp",
    "btn.import.title": "Nạp tệp prompt .json hoặc .yaml",
    "btn.copy": "Sao chép",
    "btn.copy.title": "Sao chép shot đang chọn theo định dạng đang xem",
    "btn.download": "Tải xuống",
    "btn.download.title": "Tải shot đang chọn theo định dạng đang xem",
    "btn.addShot": "Thêm shot",
    "btn.addSubject": "Thêm đối tượng",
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
    "warn.vietnamese": "Còn trường đang viết tiếng Việt. Flux, Midjourney và SDXL hiểu tiếng Anh chính xác nhất — nên dịch trước khi xuất.",
    "warn.fields": "trường",
    "empty.noShots": "Chưa có shot nào. Bấm Thêm shot để bắt đầu.",
    "empty.noItems": "Chưa có mục nào.",
    "empty.noSubjects": "Chưa có đối tượng nào.",
    "sec.meta": "Thông tin",
    "sec.scene": "Bối cảnh",
    "sec.subjects": "Đối tượng",
    "sec.environment": "Môi trường",
    "sec.composition": "Bố cục",
    "sec.camera": "Máy ảnh",
    "sec.lighting": "Ánh sáng",
    "sec.style": "Phong cách",
    "sec.rendering": "Kết xuất",
    "sec.controlnet": "ControlNet",
    "sec.negative": "Loại trừ",
    "sec.other": "Khác / Tham chiếu",
    "meta.name": "Tên",
    "meta.name.ph": "Chân dung giờ vàng",
    "meta.description": "Mô tả",
    "meta.description.ph": "Một hai câu mô tả bức ảnh là gì.",
    "meta.targetModel": "Model mục tiêu",
    "meta.targetModel.ph": "Midjourney v6, SDXL, Flux",
    "meta.aspectRatio": "Tỷ lệ khung hình",
    "meta.mode": "Chế độ",
    "meta.strength": "Độ biến đổi (strength)",
    "meta.seed": "Seed",
    "meta.cfg": "Guidance scale (CFG)",
    "scene.description": "Bối cảnh tổng thể",
    "scene.description.ph": "Ở đâu và nhìn thấy gì.",
    "scene.action": "Hành động chính",
    "scene.action.ph": "Điều gì đang diễn ra trong khung hình.",
    "scene.mood": "Mood / không khí",
    "scene.mood.ph": "yên tĩnh, căng thẳng, hoài niệm…",
    "subjects.subject": "Nhân vật / vật thể",
    "subjects.subject.ph": "ai hoặc cái gì là tâm điểm",
    "subjects.outfit": "Trang phục",
    "subjects.outfit.ph": "quần áo, chất liệu, màu sắc",
    "subjects.expression": "Biểu cảm",
    "subjects.expression.ph": "mỉm cười, trầm tư, trung tính…",
    "subjects.pose": "Tư thế",
    "subjects.pose.ph": "đứng, tựa người, đang bước…",
    "environment.location": "Địa điểm",
    "environment.location.ph": "vườn nhiệt đới ven phố, quảng trường ướt…",
    "environment.weather": "Thời tiết",
    "environment.weather.ph": "trong xanh, âm u, mưa nhẹ…",
    "environment.timeOfDay": "Thời gian trong ngày",
    "environment.timeOfDay.ph": "giờ vàng, giữa trưa, ban đêm…",
    "environment.entourage": "Người / xe tạo tỷ lệ",
    "environment.entourage.ph": "người đi bộ mờ chuyển động, xe đỗ ven đường…",
    "composition.framing": "Bố cục khung hình",
    "composition.framing.ph": "một phần ba, chủ thể lệch phải, lớp cảnh rõ…",
    "composition.focalPoint": "Điểm nhấn",
    "composition.focalPoint.ph": "mặt kính công trình, đôi tay nhân vật…",
    "composition.depthOfField": "Độ sâu trường ảnh",
    "composition.depthOfField.ph": "nông, sâu, tiền cảnh xoá…",
    "camera.cameraType": "Loại máy ảnh",
    "camera.cameraType.ph": "DSLR, medium format, drone…",
    "camera.angle": "Góc máy",
    "camera.angle.ph": "góc thấp nhìn lên, ngang tầm mắt…",
    "camera.lens": "Ống kính",
    "camera.lens.ph": "tilt-shift, macro, anamorphic…",
    "camera.focalLength": "Tiêu cự",
    "camera.focalLength.ph": "24mm, 50mm, 85mm…",
    "camera.aperture": "Khẩu độ",
    "camera.aperture.ph": "f/1.8",
    "camera.shutterSpeed": "Tốc độ màn trập",
    "camera.shutterSpeed.ph": "1/250s",
    "camera.height": "Độ cao máy",
    "camera.height.ph": "1,6 m, drone 12 m…",
    "camera.shotType": "Cỡ cảnh",
    "camera.shotType.ph": "toàn cảnh, trung cảnh, cận cảnh…",
    "lighting.lightSource": "Nguồn sáng",
    "lighting.lightSource.ph": "ánh sáng ban ngày dịu, đèn tungsten, neon…",
    "lighting.direction": "Hướng sáng",
    "lighting.direction.ph": "sáng bên, ngược sáng, từ trên xuống…",
    "lighting.colorPalette": "Tông màu chủ đạo",
    "lighting.colorPalette.ph": "chọn một màu",
    "style.artMovement": "Trường phái nghệ thuật",
    "style.artMovement.ph": "modernism nhiệt đới tối giản, brutalist…",
    "style.referenceStyle": "Phong cách tham chiếu",
    "style.referenceStyle.ph": "nhiếp ảnh biên tập kiểu ArchDaily…",
    "style.artistReference": "Hoạ sĩ tham chiếu",
    "style.artistReference.ph": "theo phong cách của …",
    "rendering.engine": "Engine render",
    "rendering.engine.ph": "Octane, Unreal, Cycles…",
    "rendering.resolution": "Độ phân giải",
    "rendering.resolution.ph": "8k",
    "rendering.detailLevel": "Xử lý chi tiết",
    "rendering.detailLevel.ph": "vi bề mặt trên đá và vữa…",
    "rendering.globalIllumination": "Chiếu sáng toàn cục",
    "rendering.globalIllumination.ph": "GI đa lần nảy, ray tracing…",
    "rendering.dynamicRange": "Dải tương phản",
    "rendering.dynamicRange.ph": "HDR giữ chi tiết vùng sáng…",
    "controlnet.inputImage": "Ảnh cấu trúc đầu vào",
    "controlnet.inputImage.ph": "URL hoặc tên tệp ảnh nét vẽ / khối 3D",
    "controlnet.controlType": "Kiểu điều khiển",
    "controlnet.controlWeight": "Trọng số điều khiển",
    "negative.items": "Các yếu tố loại trừ",
    "negative.items.ph": "méo phối cảnh, đường đứng nghiêng…",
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

const state = { shots: [], activeId: null, tab: "meta", field: null, collapsed: {}, lang: "en" };
const el = {};
const LOCK_ON = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><rect x="4" y="10" width="16" height="11" rx="2"/><path d="M8 10V7a4 4 0 0 1 8 0v3"/></svg>';
const LOCK_OFF = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><rect x="4" y="10" width="16" height="11" rx="2"/><path d="M8 10V7a4 4 0 0 1 7.5-2"/></svg>';

const VIETNAMESE_RE = /[ăâđêôơưàáảãạằắẳẵặầấẩẫậèéẻẽẹềếểễệìíỉĩịòóỏõọồốổỗộờớởỡợùúủũụừứửữựỳýỷỹỵ]/i;

function t(key) {
  const dict = I18N[state.lang] || I18N.en;
  return dict[key] ?? I18N.en[key] ?? key;
}

function hasVietnamese(value) {
  return typeof value === "string" && VIETNAMESE_RE.test(value);
}

/* ── boot ─────────────────────────────────────────────── */

document.addEventListener("DOMContentLoaded", () => {
  cacheElements();
  bindToolbar();
  bindLangSwitch();
  bindTagPanel();
  loadState();
  applyI18n();
  renderAll();
});

function cacheElements() {
  [
    "shotList", "editorTitle", "editorMeta", "statusText", "doc", "toast",
    "addShotBtn", "resetBtn", "importInput", "copyBtn", "downloadBtn", "jsonBtn",
    "langSwitch", "warnBanner", "warnText", "patternList", "savePatternBtn",
    "tagList", "tagTarget", "tagHint", "tagAdd", "tagNewInput", "tagAddBtn"
  ].forEach((id) => (el[id] = document.getElementById(id)));
}

/* ── tag library ──────────────────────────────────────── */

const TAG_LIBRARY = {
  "meta.mode": ["img2img", "txt2img", "inpaint", "controlnet"],
  "meta.aspect_ratio": ["1:1", "3:2", "2:3", "4:3", "16:9", "9:16", "21:9"],
  "meta.target_model": ["Midjourney v6", "Flux.1", "SDXL", "SD 1.5", "DALL·E 3"],
  "scene.mood": ["calm", "tense", "nostalgic", "serene", "dramatic", "melancholic", "airy"],
  "subjects.expression": ["neutral", "subtle smile", "pensive", "laughing", "looking away", "eyes closed"],
  "subjects.pose": ["standing", "leaning", "mid-stride", "seated", "turning back", "hand on object"],
  "subjects.outfit": ["linen shirt", "wool coat", "tailored suit", "flowing dress", "workwear", "knitwear"],
  "environment.weather": ["clear", "overcast", "light rain", "fog", "snow", "hazy"],
  "environment.time_of_day": ["golden hour", "blue hour", "midday", "dusk", "night", "dawn"],
  "environment.entourage": ["motion-blurred pedestrians", "passing cars", "parked bicycles", "birds in flight", "street vendor"],
  "composition.framing": ["rule of thirds", "centred", "symmetrical", "layered planes", "tight crop", "wide establishing"],
  "composition.focal_point": ["glass facade", "subject's hands", "doorway", "horizon line", "central stair"],
  "composition.depth_of_field": ["shallow", "deep", "foreground bokeh", "tilt-shift miniature"],
  "camera.camera_type": ["DSLR", "mirrorless", "medium format", "drone", "cinema camera", "phone"],
  "camera.angle": ["eye level", "low angle looking up", "high angle", "bird's eye", "dutch tilt", "worm's eye"],
  "camera.lens": ["tilt-shift", "prime", "macro", "anamorphic", "wide zoom", "telephoto"],
  "camera.focal_length": ["16mm", "24mm", "35mm", "50mm", "85mm", "135mm", "200mm"],
  "camera.aperture": ["f/1.4", "f/1.8", "f/2.8", "f/4", "f/8", "f/11"],
  "camera.shutter_speed": ["1/60s", "1/125s", "1/250s", "1/500s", "1/1000s", "long exposure"],
  "camera.height": ["0.8 m", "1.2 m", "1.5 m", "1.7 m", "3 m", "12 m drone"],
  "camera.shot_type": ["extreme wide", "wide", "medium", "close-up", "detail"],
  "lighting.light_source": ["soft daylight", "hard midday sun", "tungsten lamp", "neon sign", "candlelight", "overcast sky"],
  "lighting.direction": ["side light", "backlit", "front fill", "top-down", "rim light", "grazing light"],
  "style.art_movement": ["minimalist tropical modernism", "brutalism", "art nouveau", "bauhaus", "japandi", "industrial"],
  "style.reference_style": ["ArchDaily editorial", "Kinfolk magazine", "architectural digest", "cinematic still", "documentary photo"],
  "style.artist_reference": ["in the style of Tadao Ando", "in the style of Peter Zumthor", "in the style of Gregory Crewdson"],
  "rendering.engine": ["Octane", "Unreal Engine", "Cycles", "V-Ray", "Corona", "photorealistic"],
  "rendering.resolution": ["2k", "4k", "8k"],
  "rendering.detail_level": ["micro-textures on stone", "clean minimal surfaces", "fine fabric weave", "highly detailed"],
  "rendering.global_illumination": ["multi-bounce GI", "ray tracing", "ambient occlusion", "soft env light"],
  "rendering.dynamic_range": ["HDR with preserved highlights", "filmic rolloff", "flat log"],
  "controlnet.control_type": ["canny", "depth", "mlsd", "lineart", "normal", "seg"],
  "negative.negative_prompt": [
    "distorted perspective", "crooked vertical lines", "blurry textures", "cartoonish",
    "oversaturated", "watermark", "floating objects", "extra fingers", "text artifacts",
    "low resolution", "jpeg artifacts"
  ],
  "other.text_in_image": ["no text", "signage only"],
  "other.notes": ["keep geometry true to the 3D model", "do not add or remove openings"]
};

function bindTagPanel() {
  el.tagAddBtn.addEventListener("click", () => {
    const value = el.tagNewInput.value.trim();
    if (!value || !state.field) return;
    const store = loadCustomTags();
    const list = store[state.field] || [];
    if (!list.includes(value)) list.push(value);
    store[state.field] = list;
    saveCustomTags(store);
    el.tagNewInput.value = "";
    renderTags();
    setStatus(t("msg.tagAdded"));
  });

  el.tagNewInput.addEventListener("keydown", (event) => {
    if (event.key === "Enter") el.tagAddBtn.click();
  });
}

/* ── custom value tags (per key, kept in localStorage) ── */

const CUSTOM_TAG_KEY = "prompt-json-studio-tags-v1";

function loadCustomTags() {
  try {
    const raw = JSON.parse(localStorage.getItem(CUSTOM_TAG_KEY) || "{}");
    return raw && typeof raw === "object" ? raw : {};
  } catch {
    return {};
  }
}

function saveCustomTags(store) {
  try {
    localStorage.setItem(CUSTOM_TAG_KEY, JSON.stringify(store));
  } catch {
    /* storage full or blocked — tags stay in memory for this session */
  }
}

/* ── right column: value tags for the selected key ────── */

function renderTags() {
  const shot = activeShot();
  el.tagList.innerHTML = "";

  if (!shot) {
    el.tagTarget.textContent = "";
    el.tagHint.classList.remove("is-hidden");
    el.tagAdd.classList.add("is-hidden");
    return;
  }

  const key = state.field;
  const sectionId = key ? key.split(".")[0] : state.tab;
  const fieldName = key ? key.split(".")[1] : null;
  const section = SCHEMA.find((s) => s.id === sectionId);
  const field = section?.fields.find((f) => f.key === fieldName);

  if (!key || !field) {
    el.tagTarget.textContent = "";
    el.tagHint.classList.remove("is-hidden");
    el.tagAdd.classList.add("is-hidden");
    return;
  }

  el.tagTarget.textContent = t(field.label);
  el.tagHint.classList.add("is-hidden");
  el.tagAdd.classList.remove("is-hidden");

  const isList = field.type === "list" || field.type === "colors";
  const current = section.type === "subjects" ? "" : getFieldValue(shot, section, field);
  const custom = loadCustomTags()[key] || [];
  const presets = [...(TAG_LIBRARY[key] || []), ...custom];

  if (!presets.length) {
    const hint = document.createElement("p");
    hint.className = "tag-hint";
    hint.textContent = t("tags.noPresets");
    el.tagList.appendChild(hint);
    return;
  }

  const group = document.createElement("div");
  group.className = "tag-group";

  presets.forEach((tag) => {
    const chip = document.createElement("button");
    chip.type = "button";
    chip.className = "tag";
    chip.textContent = tag;

    const active = isList
      ? Array.isArray(current) && current.includes(tag)
      : String(current || "") === tag;
    if (active) chip.classList.add("is-on");

    chip.addEventListener("click", () => {
      if (isList) {
        const list = Array.isArray(current) ? [...current] : [];
        const at = list.indexOf(tag);
        if (at >= 0) list.splice(at, 1);
        else list.push(tag);
        setFieldValue(shot, section, field, list);
      } else {
        setFieldValue(shot, section, field, active ? "" : tag);
      }
      renderDoc();
      renderTags();
      renderJson();
      persistQuiet();
    });

    group.appendChild(chip);
  });

  el.tagList.appendChild(group);
}

const PATTERN_KEY = "prompt-json-studio-patterns-v1";

function loadPatterns() {
  try {
    const raw = JSON.parse(localStorage.getItem(PATTERN_KEY) || "[]");
    return Array.isArray(raw) ? raw : [];
  } catch {
    return [];
  }
}

function savePatterns(list) {
  try {
    localStorage.setItem(PATTERN_KEY, JSON.stringify(list));
  } catch {
    setStatus(t("msg.savedFailed"));
  }
}

function renderPatternList() {
  const patterns = loadPatterns();
  el.patternList.innerHTML = "";

  if (!patterns.length) {
    const empty = document.createElement("p");
    empty.className = "pattern-empty";
    empty.textContent = t("patterns.empty");
    el.patternList.appendChild(empty);
    return;
  }

  patterns.forEach((pattern) => {
    const item = document.createElement("div");
    item.className = "pattern";

    const apply = document.createElement("button");
    apply.type = "button";
    apply.className = "pattern-apply";
    apply.title = t("patterns.applyTip");
    const nm = document.createElement("span");
    nm.className = "pattern-name";
    nm.textContent = pattern.name;
    const ct = document.createElement("span");
    ct.className = "pattern-meta";
    ct.textContent = pattern.meta || "";
    apply.append(nm, ct);
    apply.addEventListener("click", () => applyPattern(pattern));
    item.appendChild(apply);

    const del = document.createElement("button");
    del.type = "button";
    del.className = "chip-x";
    del.innerHTML = "&times;";
    del.title = t("btn.remove");
    del.addEventListener("click", () => {
      savePatterns(loadPatterns().filter((p) => p.id !== pattern.id));
      renderPatternList();
      setStatus(t("msg.patternDeleted"));
    });
    item.appendChild(del);

    el.patternList.appendChild(item);
  });
}

function saveCurrentPattern() {
  const shot = activeShot();
  if (!shot) return;

  const name = shot.data.meta.name || t("msg.untitled");
  const list = loadPatterns();
  list.unshift({
    id: `p${Date.now()}`,
    name,
    meta: [shot.data.meta.aspect_ratio, shot.data.meta.target_model].filter(Boolean).join(" · "),
    data: JSON.parse(JSON.stringify(shot.data)),
    enabled: { ...shot.enabled },
    fields: { ...shot.fields },
    locks: {
      section: { ...shot.locks.section },
      field: { ...shot.locks.field }
    }
  });
  savePatterns(list.slice(0, 40));
  renderPatternList();
  setStatus(t("msg.patternSaved"));
}

function applyPattern(pattern) {
  const shot = activeShot();
  if (!shot) return;

  shot.data = JSON.parse(JSON.stringify(pattern.data));
  shot.enabled = { ...pattern.enabled };
  shot.fields = { ...(pattern.fields || {}) };
  shot.locks = {
    section: { ...(pattern.locks?.section || {}) },
    field: { ...(pattern.locks?.field || {}) }
  };

  renderShotList();
  renderDoc();
  renderTags();
  renderJson();
  persist(`${t("msg.patternApplied")} ${pattern.name}`);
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
    const shot = blankShot(state.shots.length + 1);
    state.shots.push(shot);
    state.activeId = shot.id;
    state.tab = "meta";
    renderAll();
    persist(t("msg.addedShot"));
  });

  el.copyBtn.addEventListener("click", async () => {
    const shot = activeShot();
    if (!shot) return;
    const text = outputText(shot, "yaml");
    try {
      await navigator.clipboard.writeText(text);
      toast(`${t("msg.copiedToast")} · YAML`);
      setStatus(t("msg.copied"));
    } catch {
      const ta = document.createElement("textarea");
      ta.value = text;
      ta.style.position = "fixed";
      ta.style.opacity = "0";
      document.body.appendChild(ta);
      ta.select();
      const ok = document.execCommand("copy");
      document.body.removeChild(ta);
      toast(ok ? `${t("msg.copiedToast")} · YAML` : t("msg.copyBlocked"));
      setStatus(ok ? t("msg.copied") : t("msg.copyBlocked"));
    }
  });

  el.jsonBtn.addEventListener("click", () => {
    const shot = activeShot();
    if (!shot) return;
    download(`${slugify(shot.data.meta.name || "prompt")}.json`, outputText(shot, "json"), "application/json");
    setStatus(t("msg.jsonExported"));
  });

  el.downloadBtn.addEventListener("click", () => {
    const shot = activeShot();
    if (!shot) return;
    const name = `${slugify(shot.data.meta.name || "prompt")}.yaml`;
    download(name, outputText(shot, "yaml"), "text/yaml;charset=utf-8");
    setStatus(`${t("msg.downloaded")} ${name}.`);
  });

  el.resetBtn.addEventListener("click", () => {
    if (!confirm(t("msg.resetConfirm"))) return;
    state.shots = defaultShots();
    state.activeId = state.shots[0].id;
    state.tab = "meta";
    state.field = null;
    renderAll();
    persist(t("msg.reset"));
  });

  el.savePatternBtn.addEventListener("click", saveCurrentPattern);

  el.importInput.addEventListener("change", async (event) => {
    const files = Array.from(event.target.files || []);
    if (!files.length) return;
    const imported = [];
    for (const file of files) {
      try {
        const text = await file.text();
        const raw = /\.ya?ml$/i.test(file.name) ? parseYaml(text) : JSON.parse(text);
        const rows = Array.isArray(raw) ? raw : [raw];
        rows.forEach((row) => imported.push(normalizeShot(row, stripExt(file.name))));
      } catch (error) {
        setStatus(`${t("msg.importFailed")} ${file.name}: ${error.message}`);
      }
    }
    if (imported.length) {
      state.shots = imported;
      state.activeId = imported[0].id;
      state.tab = "meta";
      renderAll();
      persist(`${t("msg.imported")} (${imported.length})`);
    }
    event.target.value = "";
  });

  document.addEventListener("keydown", (event) => {
    if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "s") {
      event.preventDefault();
      el.downloadBtn.click();
    }
  });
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
    state.tab = saved.tab || "meta";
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
  if (message) setStatus(message);
}

function persistQuiet() {
  try {
    localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify({
        shots: state.shots,
        activeId: state.activeId,
        tab: state.tab,
        field: state.field,
        collapsed: state.collapsed,
        lang: state.lang
      })
    );
  } catch {
    setStatus(t("msg.savedFailed"));
  }
}

function setStatus(message) {
  el.statusText.textContent = message;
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
  renderPatternList();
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

  if (!shot) {
    el.editorTitle.textContent = "—";
    el.editorMeta.textContent = "";
    return;
  }

  el.editorTitle.textContent = shot.data.meta.name || "—";
  el.editorMeta.textContent = shot.data.meta.aspect_ratio || "";

  SCHEMA.forEach((section) => {
    el.doc.appendChild(buildSectionBlock(section, shot));
  });
}

function buildSectionBlock(section, shot) {
  const block = document.createElement("div");
  block.className = "doc-sec";

  const secOn = section.alwaysEmitted ? true : Boolean(shot.enabled[section.id]);
  const secLocked = section.lockable !== false && Boolean(shot.locks.section[section.id]);
  const collapsed = Boolean(state.collapsed[section.id]);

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

  const key = document.createElement("span");
  key.className = "doc-key doc-key--sec";
  key.textContent = `${section.id}:`;
  key.title = t(`sec.${section.id}`);
  head.appendChild(key);

  if (section.alwaysEmitted) {
    const badge = document.createElement("span");
    badge.className = "doc-badge";
    badge.textContent = t("tree.always");
    head.appendChild(badge);
  }

  const secActs = document.createElement("div");
  secActs.className = "doc-acts";
  if (!section.alwaysEmitted) {
    secActs.appendChild(
      docAction("eye", secOn, t("tree.toggleTip"), () => {
        shot.enabled[section.id] = !shot.enabled[section.id];
        renderDoc();
        renderJson();
        persist(shot.enabled[section.id] ? t("msg.included") : t("msg.excluded"));
      })
    );
  }

  if (section.lockable !== false) {
    secActs.appendChild(
      docAction("lock", secLocked, t("tree.lockTip"), () => {
        shot.locks.section[section.id] = !shot.locks.section[section.id];
        renderDoc();
        renderJson();
        persist(shot.locks.section[section.id] ? t("msg.locked") : t("msg.unlocked"));
      })
    );
  }
  head.appendChild(secActs);

  block.appendChild(head);

  if (!collapsed) {
    const body = document.createElement("div");
    body.className = "doc-body";
    if (section.type === "subjects") {
      body.appendChild(buildSubjectsBlock(section, shot));
    } else {
      section.fields.forEach((field) => body.appendChild(buildFieldRow(section, field, shot)));
    }
    block.appendChild(body);
  }

  return block;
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
    onClick();
  });
  return b;
}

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

  const key = document.createElement("span");
  key.className = "doc-key";
  key.textContent = `${field.key}:`;
  key.title = t(field.label);
  row.appendChild(key);

  const val = document.createElement("div");
  val.className = "doc-val";
  const value = getFieldValue(shot, section, field);

  if (field.type === "list" || field.type === "colors") {
    const chips = document.createElement("div");
    chips.className = "chips";
    (Array.isArray(value) ? value : []).forEach((item, index) => {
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
        txt.textContent = item;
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
          const next = [...value];
          next.splice(index, 1);
          setFieldValue(shot, section, field, next);
          renderDoc();
          renderTags();
          renderJson();
          persistQuiet();
        });
        chip.appendChild(x);
      }
      chips.appendChild(chip);
    });
    if (!chips.children.length) {
      const none = document.createElement("span");
      none.className = "doc-empty";
      none.textContent = t("empty.noItems");
      chips.appendChild(none);
    }
    val.appendChild(chips);
  } else {
    let control;
    if (field.type === "select") {
      control = document.createElement("select");
      control.className = "doc-input";
      (field.options || []).forEach((opt) => {
        const o = document.createElement("option");
        o.value = opt;
        o.textContent = opt || "—";
        control.appendChild(o);
      });
    } else if (field.type === "textarea") {
      control = document.createElement("textarea");
      control.className = "doc-input doc-input--area";
      control.rows = Math.min(field.rows || 2, 3);
    } else {
      control = document.createElement("input");
      control.className = "doc-input";
      control.type = field.type === "number" ? "number" : "text";
      if (field.step) control.step = String(field.step);
      if (field.min !== undefined) control.min = String(field.min);
      if (field.max !== undefined) control.max = String(field.max);
      if (field.list) control.setAttribute("list", field.list);
    }

    control.value = value ?? "";
    if (field.ph) control.placeholder = t(field.ph);
    control.disabled = locked;

    const commit = () => {
      setFieldValue(shot, section, field, control.value);
      renderJson();
      renderWarn();
      renderTags();
      persistQuiet();
      if (field.key === "name") {
        el.editorTitle.textContent = control.value || "—";
        renderShotList();
      }
    };
    control.addEventListener("input", commit);
    control.addEventListener("change", commit);
    control.addEventListener("focus", () => {
      state.field = fieldKey;
      persistQuiet();
      renderDoc();
      renderTags();
    });

    val.appendChild(control);
  }

  row.appendChild(val);

  const acts = document.createElement("div");
  acts.className = "doc-acts";
  acts.appendChild(
    docAction("eye", included, t("tree.toggleTip"), () => {
      setFieldEnabled(shot, section.id, field.key, !included);
      renderDoc();
      renderJson();
      renderWarn();
      persist(included ? t("msg.excluded") : t("msg.included"));
    })
  );
  if (section.lockable !== false) {
    acts.appendChild(
      docAction("lock", fieldLocked, t("tree.lockTip"), () => {
        shot.locks.field[fieldKey] = !shot.locks.field[fieldKey];
        renderDoc();
        renderJson();
        persist(shot.locks.field[fieldKey] ? t("msg.locked") : t("msg.unlocked"));
      })
    );
  }
  row.appendChild(acts);

  row.addEventListener("click", () => {
    state.field = fieldKey;
    state.tab = section.id;
    persistQuiet();
    renderDoc();
    renderTags();
  });

  return row;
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
      const row = document.createElement("div");
      row.className = "doc-row doc-row--field";
      row.dataset.fieldKey = `${fieldKey}.${index}`;

      const key = document.createElement("span");
      key.className = "doc-key";
      key.textContent = `${field.key}:`;
      key.title = t(field.label);
      row.appendChild(key);

      const val = document.createElement("div");
      val.className = "doc-val";
      const input = document.createElement("input");
      input.className = "doc-input";
      input.type = "text";
      input.value = subject[field.key] ?? "";
      input.placeholder = field.ph ? t(field.ph) : "";
      input.disabled = sectionLocked;
      input.addEventListener("input", () => {
        subject[field.key] = input.value;
        renderJson();
        renderWarn();
        persistQuiet();
      });
      input.addEventListener("focus", () => {
        state.field = fieldKey;
        persistQuiet();
        renderTags();
      });
      val.appendChild(input);
      row.appendChild(val);

      const acts = document.createElement("div");
      acts.className = "doc-acts";
      acts.appendChild(
        docAction("eye", fieldEnabled(shot, "subjects", field.key), t("tree.toggleTip"), () => {
          const now = fieldEnabled(shot, "subjects", field.key);
          setFieldEnabled(shot, "subjects", field.key, !now);
          renderDoc();
          renderJson();
          renderWarn();
          persist(now ? t("msg.excluded") : t("msg.included"));
        })
      );
      acts.appendChild(
        docAction("lock", Boolean(shot.locks.field[fieldKey]), t("tree.lockTip"), () => {
          shot.locks.field[fieldKey] = !shot.locks.field[fieldKey];
          renderDoc();
          renderJson();
          persist(shot.locks.field[fieldKey] ? t("msg.locked") : t("msg.unlocked"));
        })
      );
      row.appendChild(acts);

      row.addEventListener("click", () => {
        state.field = fieldKey;
        persistQuiet();
        renderTags();
        renderDoc();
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

function renderShotList() {
  el.shotList.innerHTML = "";
  if (!state.shots.length) {
    el.shotList.innerHTML = `<div class="empty-node">${escapeHtml(t("empty.noShots"))}</div>`;
    return;
  }

  state.shots.forEach((shot, index) => {
    const row = document.createElement("div");
    row.className = `frame${shot.id === state.activeId ? " is-active" : ""}`;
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
    const meta = document.createElement("div");
    meta.className = "frame-angle";
    const bits = [shot.data.meta.aspect_ratio, shot.data.meta.target_model].filter(Boolean);
    meta.textContent = bits.length ? bits.join(" · ") : "—";
    main.append(name, meta);

    const remove = document.createElement("button");
    remove.type = "button";
    remove.className = "btn btn--danger btn--sm frame-remove";
    remove.textContent = "✕";
    remove.title = t("btn.remove");
    remove.addEventListener("click", (event) => {
      event.stopPropagation();
      removeShot(shot.id);
    });

    const select = () => {
      if (state.activeId === shot.id) return;
      state.activeId = shot.id;
      renderAll();
      persist();
    };
    row.addEventListener("click", select);
    row.addEventListener("keydown", (e) => {
      if (e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        select();
      }
    });

    row.append(num, main, remove);
    el.shotList.appendChild(row);
  });
}

/* ── outline tree ─────────────────────────────────────── */

const EYE_ON = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12Z"/><circle cx="12" cy="12" r="3"/></svg>';
const EYE_OFF = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M3 3l18 18"/><path d="M10.6 6.2A9.8 9.8 0 0 1 12 6c6.4 0 10 6 10 6a17 17 0 0 1-3 3.6"/><path d="M6.2 7.4A17 17 0 0 0 2 12s3.6 7 10 7a9.7 9.7 0 0 0 4.2-.9"/></svg>';

function fieldEnabled(shot, sectionId, key) {
  return shot.fields[`${sectionId}.${key}`] !== false;
}

function setFieldEnabled(shot, sectionId, key, on) {
  shot.fields[`${sectionId}.${key}`] = on;
}

function treeAction(kind, active, title, onClick) {
  const b = document.createElement("button");
  b.type = "button";
  b.className = `tree-act tree-act--${kind}${active ? " is-on" : ""}`;
  b.title = title;
  b.setAttribute("aria-pressed", String(active));
  b.innerHTML =
    kind === "eye" ? (active ? EYE_ON : EYE_OFF) : active ? LOCK_ON : LOCK_OFF;
  b.addEventListener("click", (event) => {
    event.stopPropagation();
    onClick();
  });
  return b;
}

/* One row = one YAML key: value pair, editable. */
function buildInlineAdd(shot, section, field, onAdd) {
  const group = document.createElement("div");
  group.className = "inline-add";

  if (field.type === "colors") {
    const picker = document.createElement("input");
    picker.type = "color";
    picker.className = "picker";
    picker.value = "#F8F9FA";
    group.appendChild(picker);

    const input = document.createElement("input");
    input.className = "input";
    input.type = "text";
    input.placeholder = t(field.ph || "lighting.colorPalette.ph");
    input.value = "#F8F9FA";
    group.appendChild(input);

    picker.addEventListener("input", () => (input.value = picker.value.toUpperCase()));
    input.addEventListener("input", () => {
      const hex = normalizeHex(input.value);
      if (hex) picker.value = hex;
    });

    const nameTag = document.createElement("span");
    nameTag.className = "color-name";
    group.appendChild(nameTag);

    const sync = () => {
      const hex = normalizeHex(input.value) || picker.value.toUpperCase();
      nameTag.textContent = nearestColorName(hex) || "";
      nameTag.title = hex;
    };
    picker.addEventListener("input", sync);
    input.addEventListener("input", sync);
    sync();

    const button = document.createElement("button");
    button.type = "button";
    button.className = "btn btn--sm";
    button.textContent = t("btn.add");
    const submit = () => {
      const hex = normalizeHex(input.value);
      if (!hex) {
        setStatus(t("msg.badColor"));
        return;
      }
      onAdd(hex);
    };
    button.addEventListener("click", submit);
    input.addEventListener("keydown", (e) => {
      if (e.key === "Enter") submit();
    });
    group.appendChild(button);
    return group;
  }

  const input = document.createElement("input");
  input.className = "input";
  input.type = "text";
  input.placeholder = field.ph ? t(field.ph) : "";
  group.appendChild(input);

  const button = document.createElement("button");
  button.type = "button";
  button.className = "btn btn--sm";
  button.textContent = t("btn.add");
  const submit = () => {
    const v = input.value.trim();
    if (!v) return;
    onAdd(v);
  };
  button.addEventListener("click", submit);
  input.addEventListener("keydown", (e) => {
    if (e.key === "Enter") submit();
  });
  group.appendChild(button);
  return group;
}

function buildListEditor(field, items, disabled, swatch, onChange) {
  const box = document.createElement("div");
  box.className = "list";

  if (!items.length) {
    const empty = document.createElement("div");
    empty.className = "empty-node";
    empty.textContent = t("empty.noItems");
    box.appendChild(empty);
    return box;
  }

  items.forEach((item, index) => {
    const row = document.createElement("div");
    row.className = "list-row";

    let picker = null;
    if (swatch) {
      picker = document.createElement("input");
      picker.type = "color";
      picker.className = "picker";
      picker.value = normalizeHex(item) || "#FFFFFF";
      picker.disabled = disabled;
      row.appendChild(picker);
    }

    const input = document.createElement("input");
    input.className = "input";
    input.type = "text";
    input.value = item;
    input.disabled = disabled;
    if (swatch) input.dataset.color = "true";
    input.addEventListener("input", (event) => {
      const next = [...items];
      next[index] = event.target.value;
      const hex = normalizeHex(event.target.value);
      if (picker && hex) picker.value = hex;
      onChange(next);
    });
    row.appendChild(input);

    if (swatch) {
      const nameTag = document.createElement("span");
      nameTag.className = "color-name";
      nameTag.textContent = nearestColorName(item) || "";
      nameTag.title = normalizeHex(item) || "";
      row.appendChild(nameTag);

      picker.addEventListener("input", () => {
        const hex = picker.value.toUpperCase();
        input.value = hex;
        nameTag.textContent = nearestColorName(hex) || "";
        nameTag.title = hex;
        const next = [...items];
        next[index] = hex;
        onChange(next);
      });
    }

    const remove = document.createElement("button");
    remove.type = "button";
    remove.className = "btn btn--danger btn--sm";
    remove.textContent = "✕";
    remove.title = t("btn.remove");
    remove.disabled = disabled;
    remove.addEventListener("click", () => {
      onChange(items.filter((_, i) => i !== index));
      renderPanels();
      renderJson();
      persistQuiet();
    });

    row.appendChild(remove);
    box.appendChild(row);
  });

  return box;
}

/* ── data access ──────────────────────────────────────── */

function getFieldValue(shot, section, field) {
  if (section.type === "list") return shot.data[section.id] ?? [];
  return shot.data[section.id]?.[field.key] ?? "";
}

function setFieldValue(shot, section, field, value) {
  if (section.type === "list") {
    shot.data[section.id] = value;
    return;
  }
  shot.data[section.id][field.key] = value;
}

function activeShot() {
  return state.shots.find((s) => s.id === state.activeId) ?? null;
}

function removeShot(id) {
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
  const buildSection = (sectionId) => {
    const section = SCHEMA.find((s) => s.id === sectionId);
    const out = {};
    section.fields.forEach((field) => {
      if (!isOn(sectionId, field.key)) return;
      let value = d[sectionId][field.key];
      if (field.type === "number") {
        value = num(value);
      } else if (field.type === "colors") {
        value = shot.locks.section[sectionId]
          ? value
          : (value || []).map((hex) => ({ hex: normalizeHex(hex) || hex, name: nearestColorName(hex) || "" }));
      }
      out[field.key] = guard(value, sectionId, field.key);
    });
    return out;
  };

  const sectionGuard = (sectionId) => {
    if (!shot.locks.section[sectionId]) return false;
    preserve.push(...(PRESERVE_SECTION[sectionId] || []));
    return true;
  };

  /* meta is flattened at the root */
  const out = {};
  SCHEMA.find((s) => s.id === "meta").fields.forEach((field) => {
    if (!isOn("meta", field.key)) return;
    let value = d.meta[field.key];
    if (field.type === "number") value = field.key === "seed" && (value === "" || value === null) ? -1 : num(value);
    out[field.key] = value;
  });

  if (shot.enabled.scene) {
    out.scene = sectionGuard("scene") ? "[Preserve Original]" : buildSection("scene");
  }

  if (shot.enabled.subjects) {
    const fieldsOn = SCHEMA.find((s) => s.id === "subjects").fields.filter((f) =>
      isOn("subjects", f.key)
    );
    out.subjects = sectionGuard("subjects")
      ? ["[Preserve Original]"]
      : d.subjects.map((s) => {
          const entry = {};
          fieldsOn.forEach((f) => (entry[f.key] = s[f.key]));
          return entry;
        });
  }

  ["environment", "composition", "camera", "lighting", "style", "rendering"].forEach((id) => {
    if (!shot.enabled[id]) return;
    out[id] = sectionGuard(id) ? "[Preserve Original]" : buildSection(id);
  });

  const cn = d.controlnet;
  const cnOn = (k) => isOn("controlnet", k);
  if (shot.enabled.controlnet && (cn.input_image || cn.control_type || cn.control_weight !== "")) {
    const ref = {};
    if (cnOn("input_image")) ref.input_image = guard(cn.input_image, "controlnet", "input_image");
    if (cnOn("control_type")) ref.control_type = guard(cn.control_type, "controlnet", "control_type");
    if (cnOn("control_weight")) ref.control_weight = guard(num(cn.control_weight), "controlnet", "control_weight");
    out.reference = sectionGuard("controlnet") ? "[Preserve Original]" : ref;
  }

  if (shot.enabled.negative) {
    const negativeOn = isOn("negative", "negative_prompt");
    if (negativeOn) {
      out.negative_prompt = sectionGuard("negative") ? ["[Preserve Original]"] : [...d.negative];
    }
  }

  if (shot.enabled.other) {
    const otherOn = (k) => isOn("other", k);
    const other = {};
    if (otherOn("text_in_image")) other.text_in_image = guard(d.other.text_in_image, "other", "text_in_image");
    if (otherOn("references")) other.references = guard(d.other.references, "other", "references");
    if (otherOn("notes")) other.notes = guard(d.other.notes, "other", "notes");
    if (Object.keys(other).length) out.other = sectionGuard("other") ? "[Preserve Original]" : other;
  }

  if (preserve.length) {
    out.preserve = uniqueStrings(preserve);
    out.strict_preserve = true;
  }

  return out;
}


/* ── language warning ─────────────────────────────────── */

function collectVietnamese(obj, prefix = "", found = []) {
  if (typeof obj === "string") {
    if (hasVietnamese(obj)) found.push(prefix);
    return found;
  }
  if (Array.isArray(obj)) {
    obj.forEach((v, i) => collectVietnamese(v, `${prefix}[${i}]`, found));
    return found;
  }
  if (obj && typeof obj === "object") {
    Object.entries(obj).forEach(([k, v]) => collectVietnamese(v, prefix ? `${prefix}.${k}` : k, found));
  }
  return found;
}

function renderWarn() {
  const shot = activeShot();
  if (!shot || !el.warnBanner) return;
  const hits = collectVietnamese(buildJson(shot)).filter(
    (p) => !p.startsWith("name") && !p.startsWith("description") && !p.startsWith("preserve")
  );
  const unique = [...new Set(hits)];
  if (!unique.length) {
    el.warnBanner.classList.add("is-hidden");
    return;
  }
  el.warnBanner.classList.remove("is-hidden");
  el.warnText.textContent = `${t("warn.vietnamese")} (${unique.length} ${t("warn.fields")}: ${unique.slice(0, 4).join(", ")}${unique.length > 4 ? "…" : ""})`;
}

/* ── factories ────────────────────────────────────────── */

function blankSectionData(id) {
  if (id === "subjects") return [blankSubject()];
  if (id === "negative") return [];
  if (id === "lighting") return { light_source: "", direction: "", color_palette: [] };
  if (id === "environment") return { location: "", weather: "", time_of_day: "", entourage: [] };
  if (id === "controlnet") return { input_image: "", control_type: "", control_weight: "" };
  if (id === "other") return { text_in_image: "", references: [], notes: "" };

  const section = SCHEMA.find((s) => s.id === id);
  const obj = {};
  section.fields.forEach((field) => (obj[field.key] = ""));
  return obj;
}

function blankSubject() {
  return { subject: "", outfit: "", expression: "", pose: "" };
}

function blankShot(index) {
  const data = {};
  SCHEMA.forEach((section) => (data[section.id] = blankSectionData(section.id)));
  data.meta.name = `Shot ${index}`;
  data.meta.mode = "img2img";
  data.meta.strength = "1";
  data.meta.seed = "-1";
  data.meta.guidance_scale = "7";

  const enabled = {};
  SCHEMA.filter((s) => !s.alwaysEmitted).forEach((s) => (enabled[s.id] = true));
  enabled.negative = false;
  enabled.controlnet = false;

  return {
    id: `s${Date.now()}${Math.floor(Math.random() * 100000)}`,
    data,
    enabled,
    fields: {},
    locks: { section: {}, field: {} }
  };
}

function defaultShots() {
  const s1 = blankShot(1);
  s1.data.meta.name = "Chân dung giờ vàng";
  s1.data.meta.description = "Nửa thân nhân vật nữ trong giờ vàng, nắng xiên qua tán lá.";
  s1.data.meta.target_model = "Midjourney v6";
  s1.data.meta.aspect_ratio = "4:5";
  s1.data.scene.description = "Khu vườn nhiệt đới ven phố, nắng chiều xiên qua tán lá.";
  s1.data.scene.action = "Nhân vật đứng nghiêng, tay chạm nhẹ vào lá.";
  s1.data.scene.mood = "yên tĩnh, hoài niệm, ấm áp";
  s1.data.subjects = [
    {
      subject: "nữ, 25 tuổi, tóc dài đen",
      outfit: "sơ mi linen trắng, quần ống rộng màu be",
      expression: "mắt nhìn xa, môi hơi mỉm",
      pose: "đứng nghiêng, vai thả lỏng"
    }
  ];
  s1.data.environment.location = "khu vườn nhiệt đới ven phố";
  s1.data.environment.weather = "trời quang, gió nhẹ";
  s1.data.environment.time_of_day = "giờ vàng, khoảng 17h30";
  s1.data.environment.entourage = ["vài tia nắng xuyên lá", "bóng đổ dài trên lối đá"];
  s1.data.composition.framing = "chủ thể lệch phải theo một phần ba, tiền cảnh lá mờ";
  s1.data.composition.focal_point = "khuôn mặt và bàn tay chạm lá";
  s1.data.composition.depth_of_field = "nông, hậu cảnh xoá mềm";
  s1.data.camera.camera_type = "mirrorless full-frame";
  s1.data.camera.angle = "ngang tầm mắt, hơi thấp";
  s1.data.camera.lens = "85mm prime";
  s1.data.camera.focal_length = "85mm";
  s1.data.camera.aperture = "f/1.8";
  s1.data.camera.shutter_speed = "1/500s";
  s1.data.camera.height = "1,5 m";
  s1.data.camera.shot_type = "trung cảnh";
  s1.data.lighting.light_source = "nắng chiều tự nhiên";
  s1.data.lighting.direction = "sáng xiên từ phải, ngược nhẹ";
  s1.data.lighting.color_palette = ["#F4E3C8", "#C08B5C", "#3D5A40", "#E8DDD0", "#2B2B2B"];
  s1.data.style.art_movement = "nhiếp ảnh hiện thực đương đại";
  s1.data.style.reference_style = "biên tập tạp chí Kinfolk";
  s1.data.style.artist_reference = "";
  s1.data.rendering.engine = "photorealistic";
  s1.data.rendering.resolution = "8k";
  s1.data.rendering.detail_level = "chi tiết cao, da và vải rõ thớ";
  s1.data.rendering.global_illumination = "ánh sáng môi trường mềm";
  s1.data.rendering.dynamic_range = "HDR giữ chi tiết vùng sáng";
  s1.data.negative = ["blurry", "extra fingers", "watermark", "oversaturated"];
  s1.enabled.negative = true;

  const s2 = blankShot(2);
  s2.data.meta.name = "Kiến trúc góc thấp";
  s2.data.meta.description = "Biệt thự phố 3 tầng nhìn từ góc thấp, cây nhiệt đới viền khung.";
  s2.data.meta.target_model = "Flux.1";
  s2.data.meta.aspect_ratio = "4:5";
  s2.data.meta.mode = "controlnet";
  s2.data.scene.description = "Biệt thự nhà phố 3 tầng hiện đại tối giản nhìn từ góc đường.";
  s2.data.scene.action = "Tĩnh vật kiến trúc, không có chuyển động.";
  s2.data.scene.mood = "hiện đại, sạch, sang trọng";
  s2.data.subjects = [
    {
      subject: "biệt thự 3 tầng khối hộp",
      outfit: "tường trắng, khung kim loại đen, vách kính lớn",
      expression: "",
      pose: "chiếm trung tâm khung hình"
    }
  ];
  s2.data.environment.location = "khu phố nhiệt đới";
  s2.data.environment.weather = "trời quang, sáng dịu";
  s2.data.environment.time_of_day = "giữa trưa";
  s2.data.environment.entourage = ["người đi bộ mờ chuyển động ở tiền cảnh", "xe hơi đỗ ven đường"];
  s2.data.composition.framing = "công trình neo giữa, cây viền hai bên, lớp cảnh rõ";
  s2.data.composition.focal_point = "mảng kính lớn của tầng hai";
  s2.data.composition.depth_of_field = "sâu, toàn khung nét";
  s2.data.camera.camera_type = "DSLR full-frame";
  s2.data.camera.angle = "góc thấp nhìn lên";
  s2.data.camera.lens = "tilt-shift";
  s2.data.camera.focal_length = "24mm";
  s2.data.camera.aperture = "f/8";
  s2.data.camera.shutter_speed = "1/250s";
  s2.data.camera.height = "1,2 m";
  s2.data.camera.shot_type = "toàn cảnh";
  s2.data.lighting.light_source = "ánh sáng ban ngày tự nhiên";
  s2.data.lighting.direction = "sáng bên, khối kiến trúc nổi rõ";
  s2.data.lighting.color_palette = ["#F8F9FA", "#E9ECEF", "#1F2124", "#3D6B4F", "#A0C4D8"];
  s2.data.style.art_movement = "modernism nhiệt đới tối giản";
  s2.data.style.reference_style = "nhiếp ảnh kiến trúc biên tập";
  s2.data.style.artist_reference = "";
  s2.data.rendering.engine = "Octane";
  s2.data.rendering.resolution = "8k";
  s2.data.rendering.detail_level = "vi bề mặt đá và vữa";
  s2.data.rendering.global_illumination = "GI đa lần nảy";
  s2.data.rendering.dynamic_range = "HDR giữ chi tiết vùng sáng";
  s2.data.controlnet.input_image = "revit-view-01.png";
  s2.data.controlnet.control_type = "mlsd";
  s2.data.controlnet.control_weight = "0.85";
  s2.data.negative = [
    "distorted perspective",
    "crooked vertical lines",
    "blurry textures",
    "cartoonish",
    "oversaturated",
    "watermark",
    "floating objects"
  ];
  s2.data.other.notes = "bật toàn bộ đèn hắt mái và đèn nội thất ấm nhìn qua kính";
  s2.enabled.negative = true;
  s2.enabled.controlnet = true;

  return [s1, s2];
}

/* ── normalisation ────────────────────────────────────── */

function normalizeShot(raw, fallbackName) {
  const shot = blankShot(1);
  shot.id = raw.id || `s${Date.now()}${Math.floor(Math.random() * 100000)}`;

  const src = raw.data && typeof raw.data === "object" ? raw.data : raw;

  if (raw.ui && typeof raw.ui === "object") {
    shot.data.meta.name = raw.ui.name || "";
  }

  const meta = src.meta || {};
  shot.data.meta.name = meta.name || raw.name || raw.ui?.name || fallbackName || "Shot";
  shot.data.meta.description = meta.description || raw.description || "";
  shot.data.meta.target_model = meta.target_model || raw.target_model || raw.model || "";
  shot.data.meta.aspect_ratio = meta.aspect_ratio || raw.aspect_ratio || "";
  shot.data.meta.mode = meta.mode || raw.mode || "img2img";
  shot.data.meta.strength = String(meta.strength ?? raw.strength ?? "1");
  shot.data.meta.seed = String(meta.seed ?? (raw.seed === undefined || raw.seed === null ? "-1" : raw.seed));
  shot.data.meta.guidance_scale = String(
    meta.guidance_scale ?? raw.guidance_scale ?? raw.cfg_scale ?? ""
  );

  const readSection = (id, keys) => {
    const block = src[id];
    if (!block || typeof block !== "object" || Array.isArray(block)) return null;
    const out = {};
    keys.forEach((k) => (out[k] = block[k] ?? ""));
    return out;
  };

  const scene = readSection("scene", ["description", "action", "mood"]);
  if (scene) shot.data.scene = { ...shot.data.scene, ...scene };

  const environment = readSection("environment", ["location", "weather", "time_of_day"]);
  if (environment) {
    shot.data.environment = { ...shot.data.environment, ...environment };
    shot.data.environment.entourage = toStringArray(src.environment?.entourage);
  }

  const composition = readSection("composition", ["framing", "focal_point", "depth_of_field"]);
  if (composition) shot.data.composition = { ...shot.data.composition, ...composition };

  const camera = readSection("camera", [
    "camera_type",
    "angle",
    "lens",
    "focal_length",
    "aperture",
    "shutter_speed",
    "height",
    "shot_type"
  ]);
  if (camera) shot.data.camera = { ...shot.data.camera, ...camera };

  const lighting = readSection("lighting", ["light_source", "direction"]);
  if (lighting) shot.data.lighting = { ...shot.data.lighting, ...lighting };
  if (src.lighting && Array.isArray(src.lighting.color_palette)) {
    shot.data.lighting.color_palette = src.lighting.color_palette
      .map((entry) => (typeof entry === "string" ? entry : entry && entry.hex ? entry.hex : ""))
      .filter(Boolean);
  }

  const style = readSection("style", ["art_movement", "reference_style", "artist_reference"]);
  if (style) shot.data.style = { ...shot.data.style, ...style };

  const rendering = readSection("rendering", [
    "engine",
    "resolution",
    "detail_level",
    "global_illumination",
    "dynamic_range"
  ]);
  if (rendering) shot.data.rendering = { ...shot.data.rendering, ...rendering };

  const ref = src.reference || src.controlnet;
  if (ref && typeof ref === "object" && !Array.isArray(ref)) {
    shot.data.controlnet.input_image = ref.input_image ?? "";
    shot.data.controlnet.control_type = ref.control_type ?? "";
    shot.data.controlnet.control_weight = String(ref.control_weight ?? "");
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
      shot.data.subjects = [{ subject: src.subjects[0], outfit: "", expression: "", pose: "" }];
    } else {
      shot.data.subjects = src.subjects.map((s) => ({
        subject: s.subject ?? s.type ?? s.description ?? "",
        outfit: s.outfit ?? "",
        expression: s.expression ?? "",
        pose: s.pose ?? s.position ?? ""
      }));
    }
  }

  shot.data.negative = toStringArray(src.negative_prompt ?? src.negative);

  if (raw.enabled && typeof raw.enabled === "object") {
    Object.keys(shot.enabled).forEach((k) => {
      if (typeof raw.enabled[k] === "boolean") shot.enabled[k] = raw.enabled[k];
    });
  } else {
    SCHEMA.filter((s) => !s.alwaysEmitted).forEach((s) => {
      const block = src[s.id === "controlnet" ? "reference" : s.id];
      shot.enabled[s.id] = block !== undefined && block !== null;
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
  renderWarn();
}

function highlight(text) {
  const escaped = text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
  return escaped.replace(
    /("(?:\\.|[^"\\])*")(\s*:)?|\b(true|false|null)\b|(-?\d+(?:\.\d+)?(?:[eE][+-]?\d+)?)/g,
    (match, str, colon, lit, num) => {
      if (str) return colon ? `<span class="j-key">${str}</span>${colon}` : `<span class="j-str">${str}</span>`;
      if (lit) return `<span class="j-bool">${lit}</span>`;
      if (num) return `<span class="j-num">${num}</span>`;
      return match;
    }
  );
}

function highlightYaml(text) {
  const esc = text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
  return esc
    .split("\n")
    .map((line) => {
      const m = line.match(/^(\s*)(-\s+)?([^:]+):(.*)$/);
      if (!m) {
        if (/^\s*-\s/.test(line)) {
          return line.replace(/^(\s*)(-\s+)/, '$1<span class="y-dash">$2</span>');
        }
        return line;
      }
      const [, spaces, dash = "", key, rest] = m;
      const dashHtml = dash ? `<span class="y-dash">${dash}</span>` : "";
      const restHtml = rest.replace(
        /(\btrue\b|\bfalse\b|\bnull\b)|(-?\d+(?:\.\d+)?)/g,
        (mm, lit, num) => (lit ? `<span class="y-bool">${lit}</span>` : `<span class="y-num">${num}</span>`)
      );
      return `${spaces}${dashHtml}<span class="y-key">${key}</span>:${restHtml}`;
    })
    .join("\n");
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
    const v = raw.trim();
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
