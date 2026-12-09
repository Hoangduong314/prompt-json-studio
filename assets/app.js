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

const state = { shots: [], activeId: null, tab: "meta", view: "json", lang: "en" };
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
  bindViewSwitch();
  loadState();
  applyI18n();
  applyView();
  renderAll();
});

function cacheElements() {
  [
    "shotList", "editorTitle", "editorMeta", "jsonPreview", "yamlPreview", "jsonMeta",
    "statusText", "tabs", "panels", "toast", "addShotBtn", "resetBtn", "importInput",
    "copyBtn", "downloadBtn", "viewSwitch", "viewJson", "viewYaml", "langSwitch",
    "warnBanner", "warnText"
  ].forEach((id) => (el[id] = document.getElementById(id)));
}

/* ── i18n ─────────────────────────────────────────────── */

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
    const text = outputText(shot);
    try {
      await navigator.clipboard.writeText(text);
      toast(`${t("msg.copiedToast")} · ${currentView().toUpperCase()}`);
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
      toast(ok ? `${t("msg.copiedToast")} · ${currentView().toUpperCase()}` : t("msg.copyBlocked"));
      setStatus(ok ? t("msg.copied") : t("msg.copyBlocked"));
    }
  });

  el.downloadBtn.addEventListener("click", () => {
    const shot = activeShot();
    if (!shot) return;
    const view = currentView();
    const base = slugify(shot.data.meta.name || "prompt");
    const name = `${base}.${view === "yaml" ? "yaml" : "json"}`;
    const blob = new Blob([outputText(shot)], {
      type: view === "yaml" ? "text/yaml;charset=utf-8" : "application/json"
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = name;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    toast(`${t("msg.downloadToast")} ${name}`);
    setStatus(`${t("msg.downloaded")} ${name}.`);
  });

  el.resetBtn.addEventListener("click", () => {
    if (!confirm(t("msg.resetConfirm"))) return;
    state.shots = defaultShots();
    state.activeId = state.shots[0].id;
    state.tab = "meta";
    renderAll();
    persist(t("msg.reset"));
  });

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

function currentView() {
  return state.view === "yaml" ? "yaml" : "json";
}

function applyView() {
  el.viewSwitch.querySelectorAll(".seg-btn").forEach((b) => {
    const on = b.dataset.view === currentView();
    b.classList.toggle("is-active", on);
    b.setAttribute("aria-pressed", String(on));
  });
  el.viewJson.classList.toggle("is-hidden", currentView() !== "json");
  el.viewYaml.classList.toggle("is-hidden", currentView() !== "yaml");
}

function bindViewSwitch() {
  el.viewSwitch.querySelectorAll(".seg-btn").forEach((button) => {
    button.addEventListener("click", () => {
      state.view = button.dataset.view === "yaml" ? "yaml" : "json";
      applyView();
      persistQuiet();
      setStatus(state.view === "yaml" ? t("msg.viewYaml") : t("msg.viewJson"));
    });
  });
}

function outputText(shot) {
  const obj = buildJson(shot);
  return currentView() === "yaml" ? toYaml(obj) : JSON.stringify(obj, null, 2);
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
    state.view = saved.view === "yaml" ? "yaml" : "json";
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
        view: state.view,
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
  renderPanels();
  renderJson();
  if (state.restored) {
    setStatus(t("msg.restored"));
    state.restored = false;
  } else if (!el.statusText.textContent || el.statusText.textContent === "—") {
    setStatus(t("msg.ready"));
  }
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

function renderPanels() {
  const shot = activeShot();
  el.tabs.innerHTML = "";
  el.panels.innerHTML = "";

  if (!shot) {
    el.editorTitle.textContent = "—";
    el.editorMeta.textContent = "";
    return;
  }

  el.editorTitle.textContent = shot.data.meta.name || "—";
  el.editorMeta.textContent = shot.data.meta.aspect_ratio || "";

  SCHEMA.forEach((section) => {
    const active = state.tab === section.id;

    const tab = document.createElement("button");
    tab.className = `tab${active ? " is-active" : ""}`;
    tab.type = "button";
    tab.dataset.tab = section.id;
    tab.setAttribute("role", "tab");
    tab.textContent = t(`sec.${section.id}`);
    if (!section.alwaysEmitted && !shot.enabled[section.id]) tab.classList.add("is-off");
    tab.addEventListener("click", () => {
      state.tab = section.id;
      persistQuiet();
      renderPanels();
    });
    el.tabs.appendChild(tab);

    const panel = document.createElement("div");
    panel.className = `panel${active ? " is-active" : ""}`;
    panel.dataset.panel = section.id;

    if (section.id === "meta") {
      panel.appendChild(buildFieldsCard(section, shot));
      panel.appendChild(buildTogglesCard(shot));
    } else if (section.type === "subjects") {
      panel.appendChild(buildSubjectsCard(section, shot));
    } else {
      panel.appendChild(buildFieldsCard(section, shot));
    }

    el.panels.appendChild(panel);
  });
}

function makeLockButton(shot, type, key, onChange) {
  const b = document.createElement("button");
  b.type = "button";
  const on = Boolean(shot.locks[type][key]);
  b.className = `lock${on ? " is-on" : ""}`;
  b.innerHTML = on ? LOCK_ON : LOCK_OFF;
  b.setAttribute("aria-pressed", String(on));
  b.title = t("hint.preserve");
  b.dataset.lockType = type;
  b.dataset.lockKey = key;
  b.addEventListener("click", (event) => {
    event.preventDefault();
    event.stopPropagation();
    const was = Boolean(shot.locks[type][key]);
    shot.locks[type][key] = !was;
    renderJson();
    persist(was ? t("msg.unlocked") : t("msg.locked"));
    onChange();
  });
  return b;
}

function buildFieldsCard(section, shot) {
  const card = document.createElement("div");
  card.className = "card";
  const sectionLocked = section.lockable !== false && Boolean(shot.locks.section[section.id]);
  if (sectionLocked) card.classList.add("is-locked");

  const head = document.createElement("div");
  head.className = "card-head";
  if (section.lockable !== false) {
    head.appendChild(makeLockButton(shot, "section", section.id, () => renderPanels()));
  }
  const h3 = document.createElement("h3");
  h3.textContent = t(`sec.${section.id}`);
  head.appendChild(h3);
  if (section.alwaysEmitted) {
    const hint = document.createElement("span");
    hint.className = "card-hint";
    hint.textContent = t("hint.alwaysEmitted");
    head.appendChild(hint);
  }
  card.appendChild(head);

  const grid = document.createElement("div");
  grid.className = "fields";
  section.fields.forEach((field) => grid.appendChild(buildField(section, field, shot)));
  card.appendChild(grid);

  if (section.id === "negative") {
    const hint = document.createElement("p");
    hint.className = "card-hint card-hint--block";
    hint.textContent = t("hint.preserve");
    card.appendChild(hint);
  }

  return card;
}

function buildField(section, field, shot) {
  const fieldLockKey = `${section.id}.${field.key}`;
  const wrapper = document.createElement("div");
  wrapper.className = "field";
  if (field.span) wrapper.classList.add("field-span");

  const label = document.createElement("span");
  label.className = "field-label";
  label.textContent = t(field.label);

  const sectionLocked = section.lockable !== false && Boolean(shot.locks.section[section.id]);
  const fieldLocked = Boolean(shot.locks.field[fieldLockKey]);
  const locked = sectionLocked || fieldLocked;

  if (section.lockable !== false) {
    label.appendChild(makeLockButton(shot, "field", fieldLockKey, () => renderPanels()));
    wrapper.classList.toggle("is-locked", locked);
  }
  wrapper.appendChild(label);

  const value = getFieldValue(shot, section, field);

  if (field.type === "list" || field.type === "colors") {
    wrapper.appendChild(
      buildListEditor(field, value, locked, field.type === "colors", (next) => {
        setFieldValue(shot, section, field, next);
        renderJson();
        renderWarn();
        persistQuiet();
      })
    );
    if (!locked) {
      wrapper.appendChild(
        buildInlineAdd(shot, section, field, (text) => {
          setFieldValue(shot, section, field, [...getFieldValue(shot, section, field), text]);
          renderPanels();
          renderJson();
          renderWarn();
          persist(t("msg.addedItem"));
        })
      );
    }
    return wrapper;
  }

  let control;
  if (field.type === "select") {
    control = document.createElement("select");
    control.className = "input";
    (field.options || []).forEach((opt) => {
      const o = document.createElement("option");
      o.value = opt;
      o.textContent = opt || "—";
      control.appendChild(o);
    });
    control.value = value ?? "";
  } else if (field.type === "textarea") {
    control = document.createElement("textarea");
    control.className = "textarea";
    control.rows = field.rows || 3;
  } else {
    control = document.createElement("input");
    control.className = "input";
    control.type = field.type === "number" ? "number" : "text";
    if (field.step) control.step = String(field.step);
    if (field.min !== undefined) control.min = String(field.min);
    if (field.max !== undefined) control.max = String(field.max);
    if (field.list) control.setAttribute("list", field.list);
    control.value = value ?? "";
  }

  if (field.type !== "select") control.value = value ?? "";
  if (field.ph) control.placeholder = t(field.ph);
  control.disabled = locked;
  control.addEventListener("input", (event) => {
    setFieldValue(shot, section, field, event.target.value);
    renderJson();
    renderWarn();
    persistQuiet();
    if (field.key === "name") {
      el.editorTitle.textContent = event.target.value || "—";
      renderShotList();
    }
  });
  if (field.type === "select") {
    control.addEventListener("change", (event) => {
      setFieldValue(shot, section, field, event.target.value);
      renderJson();
      persistQuiet();
    });
  }

  wrapper.appendChild(control);
  return wrapper;
}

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

function buildTogglesCard(shot) {
  const card = document.createElement("div");
  card.className = "card";

  const head = document.createElement("div");
  head.className = "card-head";
  const h3 = document.createElement("h3");
  h3.textContent = t("card.sections");
  head.appendChild(h3);
  const hint = document.createElement("span");
  hint.className = "card-hint";
  hint.textContent = t("hint.toggleOff");
  head.appendChild(hint);
  card.appendChild(head);

  const grid = document.createElement("div");
  grid.className = "toggle-grid";

  SCHEMA.filter((s) => !s.alwaysEmitted).forEach((section) => {
    const on = Boolean(shot.enabled[section.id]);
    const chip = document.createElement("label");
    chip.className = `toggle${on ? " is-on" : ""}`;

    const input = document.createElement("input");
    input.type = "checkbox";
    input.checked = on;
    input.addEventListener("change", (event) => {
      shot.enabled[section.id] = event.target.checked;
      chip.classList.toggle("is-on", event.target.checked);
      renderJson();
      persist(event.target.checked ? t("msg.included") : t("msg.excluded"));
    });

    const text = document.createElement("span");
    text.textContent = t(`sec.${section.id}`);

    chip.append(input, text);
    grid.appendChild(chip);
  });

  card.appendChild(grid);

  const note = document.createElement("p");
  note.className = "card-hint card-hint--block";
  note.textContent = t("hint.noDuplicates");
  card.appendChild(note);

  return card;
}

function buildSubjectsCard(section, shot) {
  const card = document.createElement("div");
  card.className = "card";
  const sectionLocked = Boolean(shot.locks.section[section.id]);
  if (sectionLocked) card.classList.add("is-locked");

  const head = document.createElement("div");
  head.className = "card-head";
  head.appendChild(makeLockButton(shot, "section", section.id, () => renderPanels()));

  const h3 = document.createElement("h3");
  h3.textContent = t("sec.subjects");
  head.appendChild(h3);

  const addBtn = document.createElement("button");
  addBtn.type = "button";
  addBtn.className = "btn btn--sm";
  addBtn.textContent = t("btn.addSubject");
  addBtn.disabled = sectionLocked;
  addBtn.addEventListener("click", () => {
    shot.data.subjects.push(blankSubject());
    renderPanels();
    renderJson();
    persist(t("msg.addedSubject"));
  });
  head.appendChild(addBtn);
  card.appendChild(head);

  const list = document.createElement("div");

  if (!shot.data.subjects.length) {
    const empty = document.createElement("div");
    empty.className = "empty-node";
    empty.textContent = t("empty.noSubjects");
    list.appendChild(empty);
  }

  shot.data.subjects.forEach((subject, index) => {
    const wrap = document.createElement("article");
    wrap.className = "subject";

    const sHead = document.createElement("div");
    sHead.className = "subject-head";
    const title = document.createElement("strong");
    title.textContent = `${t("sec.subjects")} ${String(index + 1).padStart(2, "0")}`;
    const remove = document.createElement("button");
    remove.type = "button";
    remove.className = "btn btn--danger btn--sm";
    remove.textContent = "✕";
    remove.title = t("btn.remove");
    remove.disabled = sectionLocked;
    remove.addEventListener("click", () => {
      shot.data.subjects.splice(index, 1);
      renderPanels();
      renderJson();
      persist(t("msg.removedSubject"));
    });
    sHead.append(title, remove);
    wrap.appendChild(sHead);

    const grid = document.createElement("div");
    grid.className = "fields fields--2";

    section.fields.forEach((field) => {
      const cell = document.createElement("div");
      cell.className = "field";

      const label = document.createElement("span");
      label.className = "field-label";
      label.textContent = t(field.label);

      const input = document.createElement("input");
      input.className = "input";
      input.type = "text";
      input.value = subject[field.key] ?? "";
      input.placeholder = field.ph ? t(field.ph) : "";
      input.disabled = sectionLocked;
      input.addEventListener("input", (event) => {
        subject[field.key] = event.target.value;
        renderJson();
        renderWarn();
        persistQuiet();
      });

      cell.append(label, input);
      grid.appendChild(cell);
    });

    wrap.appendChild(grid);
    list.appendChild(wrap);
  });

  card.appendChild(list);
  return card;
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

  const out = {
    name: d.meta.name,
    description: d.meta.description,
    target_model: d.meta.target_model,
    aspect_ratio: d.meta.aspect_ratio,
    mode: d.meta.mode,
    strength: num(d.meta.strength),
    seed: d.meta.seed === "" || d.meta.seed === null ? -1 : num(d.meta.seed),
    guidance_scale: num(d.meta.guidance_scale)
  };

  const sectionGuard = (sectionId) => {
    if (!shot.locks.section[sectionId]) return false;
    preserve.push(...(PRESERVE_SECTION[sectionId] || []));
    return true;
  };

  if (shot.enabled.scene) {
    out.scene = sectionGuard("scene")
      ? "[Preserve Original]"
      : {
          description: guard(d.scene.description, "scene", "description"),
          action: guard(d.scene.action, "scene", "action"),
          mood: guard(d.scene.mood, "scene", "mood")
        };
  }

  if (shot.enabled.subjects) {
    out.subjects = sectionGuard("subjects")
      ? ["[Preserve Original]"]
      : d.subjects.map((s) => ({
          subject: s.subject,
          outfit: s.outfit,
          expression: s.expression,
          pose: s.pose
        }));
  }

  if (shot.enabled.environment) {
    out.environment = sectionGuard("environment")
      ? "[Preserve Original]"
      : {
          location: guard(d.environment.location, "environment", "location"),
          weather: guard(d.environment.weather, "environment", "weather"),
          time_of_day: guard(d.environment.time_of_day, "environment", "time_of_day"),
          entourage: guard(d.environment.entourage, "environment", "entourage")
        };
  }

  if (shot.enabled.composition) {
    out.composition = sectionGuard("composition")
      ? "[Preserve Original]"
      : {
          framing: guard(d.composition.framing, "composition", "framing"),
          focal_point: guard(d.composition.focal_point, "composition", "focal_point"),
          depth_of_field: guard(d.composition.depth_of_field, "composition", "depth_of_field")
        };
  }

  if (shot.enabled.camera) {
    out.camera = sectionGuard("camera")
      ? "[Preserve Original]"
      : {
          camera_type: guard(d.camera.camera_type, "camera", "camera_type"),
          angle: guard(d.camera.angle, "camera", "angle"),
          lens: guard(d.camera.lens, "camera", "lens"),
          focal_length: guard(d.camera.focal_length, "camera", "focal_length"),
          aperture: guard(d.camera.aperture, "camera", "aperture"),
          shutter_speed: guard(d.camera.shutter_speed, "camera", "shutter_speed"),
          height: guard(d.camera.height, "camera", "height"),
          shot_type: guard(d.camera.shot_type, "camera", "shot_type")
        };
  }

  if (shot.enabled.lighting) {
    out.lighting = sectionGuard("lighting")
      ? "[Preserve Original]"
      : {
          light_source: guard(d.lighting.light_source, "lighting", "light_source"),
          direction: guard(d.lighting.direction, "lighting", "direction"),
          color_palette: guard(
            shot.locks.section.lighting
              ? d.lighting.color_palette
              : d.lighting.color_palette.map((hex) => ({
                  hex: normalizeHex(hex) || hex,
                  name: nearestColorName(hex) || ""
                })),
            "lighting",
            "color_palette"
          )
        };
  }

  if (shot.enabled.style) {
    out.style = sectionGuard("style")
      ? "[Preserve Original]"
      : {
          art_movement: guard(d.style.art_movement, "style", "art_movement"),
          reference_style: guard(d.style.reference_style, "style", "reference_style"),
          artist_reference: guard(d.style.artist_reference, "style", "artist_reference")
        };
  }

  if (shot.enabled.rendering) {
    out.rendering = sectionGuard("rendering")
      ? "[Preserve Original]"
      : {
          engine: guard(d.rendering.engine, "rendering", "engine"),
          resolution: guard(d.rendering.resolution, "rendering", "resolution"),
          detail_level: guard(d.rendering.detail_level, "rendering", "detail_level"),
          global_illumination: guard(d.rendering.global_illumination, "rendering", "global_illumination"),
          dynamic_range: guard(d.rendering.dynamic_range, "rendering", "dynamic_range")
        };
  }

  const cn = d.controlnet;
  if (shot.enabled.controlnet && (cn.input_image || cn.control_type || cn.control_weight !== "")) {
    out.reference = sectionGuard("controlnet")
      ? "[Preserve Original]"
      : {
          input_image: guard(cn.input_image, "controlnet", "input_image"),
          control_type: guard(cn.control_type, "controlnet", "control_type"),
          control_weight: guard(num(cn.control_weight), "controlnet", "control_weight")
        };
  }

  if (shot.enabled.negative) {
    out.negative_prompt = sectionGuard("negative") ? ["[Preserve Original]"] : [...d.negative];
  }

  if (shot.enabled.other) {
    out.other = sectionGuard("other")
      ? "[Preserve Original]"
      : {
          text_in_image: guard(d.other.text_in_image, "other", "text_in_image"),
          references: guard(d.other.references, "other", "references"),
          notes: guard(d.other.notes, "other", "notes")
        };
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

function renderJson() {
  const shot = activeShot();
  if (!shot) {
    el.jsonPreview.textContent = "{}";
    el.yamlPreview.textContent = "";
    el.jsonMeta.textContent = "";
    return;
  }
  const obj = buildJson(shot);
  el.jsonPreview.innerHTML = highlight(JSON.stringify(obj, null, 2));
  el.yamlPreview.innerHTML = highlightYaml(toYaml(obj));
  el.jsonMeta.textContent = `${Object.keys(obj).length} ${t("keys")}`;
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
