/* Prompt JSON Studio
 * Browser port of the "Prompt Tools JSON Builder" Chrome extension.
 * chrome.storage.local -> localStorage, chrome.downloads -> anchor download.
 * JSON shape, lock semantics and import normalisation are preserved 1:1.
 */

const STORAGE_KEY = "prompt-json-studio-v1";

const SECTION_TOGGLES = [
  { key: "sceneEnabled", label: "Scene" },
  { key: "subjectsEnabled", label: "Subjects" },
  { key: "environmentEnabled", label: "Environment" },
  { key: "lightingEnabled", label: "Lighting" },
  { key: "cameraEnabled", label: "Camera" },
  { key: "styleEnabled", label: "Style" },
  { key: "compositionEnabled", label: "Composition" },
  { key: "renderingEnabled", label: "Rendering" },
  { key: "modificationsEnabled", label: "Modifications" }
];

const LIST_BINDINGS = [
  { containerId: "colorPaletteList", inputId: "newColorValue", path: ["prompt", "colorPalette"], swatch: true },
  { containerId: "environmentGroundElements", inputId: "newGroundElement", path: ["prompt", "environment", "groundElements"] },
  { containerId: "environmentVegetation", inputId: "newVegetation", path: ["prompt", "environment", "vegetation"] },
  { containerId: "environmentBackgroundElements", inputId: "newBackgroundElement", path: ["prompt", "environment", "backgroundElements"] },
  { containerId: "compositionForeground", inputId: "newCompositionForeground", path: ["prompt", "composition", "foreground"] }
];

const SECTION_LOCK_TEXT = {
  scene: ["preserve original scene description"],
  subjects: ["preserve original subject identity", "preserve original subject details"],
  environment: ["preserve original environment location", "preserve original setting type", "preserve original landscape layout"],
  lighting: ["preserve original lighting direction", "preserve original color temperature"],
  camera: ["preserve original camera angle", "preserve original lens characteristics"],
  style: ["preserve original style language", "preserve original mood"],
  composition: ["preserve original overall composition", "preserve original framing"],
  rendering: ["preserve original rendering style", "preserve original detail treatment"],
  modifications: ["preserve original modifications"]
};

const FIELD_LOCK_TEXT = {
  sceneDescription: ["preserve original scene description wording"],
  environmentLocation: ["preserve original environment location"],
  environmentSettingType: ["preserve original setting type"],
  environmentGroundElements: ["preserve original ground elements"],
  environmentVegetation: ["preserve original vegetation"],
  environmentBackgroundElements: ["preserve original background elements"],
  styleDescription: ["preserve original style wording"],
  styleMood: ["preserve original mood wording"],
  styleColorPalette: ["preserve original color palette"],
  compositionForeground: ["preserve original foreground framing"],
  otherModifications: ["preserve original modifications wording"]
};

const TEXT_BINDINGS = [
  ["shotName", (shot, v) => (shot.name = v)],
  ["angleType", (shot, v) => (shot.angleType = v)],
  ["mode", (shot, v) => (shot.prompt.mode = v)],
  ["strength", (shot, v) => (shot.prompt.strength = v === "" ? 1 : Number(v))],
  ["industry", (shot, v) => (shot.prompt.industry = v)],
  ["scene", (shot, v) => (shot.prompt.scene = v)],
  ["styleMood", (shot, v) => (shot.prompt.mood = v)],
  ["modifications", (shot, v) => (shot.prompt.modifications = v)],
  ["environmentLocation", (shot, v) => (shot.prompt.environment.location = v)],
  ["environmentSettingType", (shot, v) => (shot.prompt.environment.settingType = v)],
  ["lightingTimeOfDay", (shot, v) => (shot.prompt.lighting.timeOfDay = v)],
  ["lightingLightSource", (shot, v) => (shot.prompt.lighting.lightSource = v)],
  ["lightingDirection", (shot, v) => (shot.prompt.lighting.direction = v)],
  ["lightingQuality", (shot, v) => (shot.prompt.lighting.quality = v)],
  ["lightingShadowStyle", (shot, v) => (shot.prompt.lighting.shadowStyle = v)],
  ["lightingColorTemperature", (shot, v) => (shot.prompt.lighting.colorTemperature = v)],
  ["cameraAngle", (shot, v) => (shot.prompt.camera.angle = v)],
  ["cameraLens", (shot, v) => (shot.prompt.camera.lens = v)],
  ["cameraFNumber", (shot, v) => (shot.prompt.camera.fNumber = v)],
  ["cameraPerspectiveControl", (shot, v) => (shot.prompt.camera.perspectiveControl = v)],
  ["cameraFocus", (shot, v) => (shot.prompt.camera.focus = v)],
  ["cameraHeight", (shot, v) => (shot.prompt.camera.height = v)],
  ["cameraShotType", (shot, v) => (shot.prompt.camera.shotType = v)],
  ["compositionViewpoint", (shot, v) => (shot.prompt.composition.viewpoint = v)],
  ["compositionCameraAngle", (shot, v) => (shot.prompt.composition.cameraAngle = v)],
  ["compositionFraming", (shot, v) => (shot.prompt.composition.framing = v)],
  ["compositionMidground", (shot, v) => (shot.prompt.composition.midground = v)],
  ["compositionBackground", (shot, v) => (shot.prompt.composition.background = v)],
  ["compositionDepthCues", (shot, v) => (shot.prompt.composition.depthCues = v)],
  ["renderingVisualStyle", (shot, v) => (shot.prompt.rendering.visualStyle = v)],
  ["renderingRealismLevel", (shot, v) => (shot.prompt.rendering.realismLevel = v)],
  ["renderingResolution", (shot, v) => (shot.prompt.rendering.resolution = v)],
  ["renderingDetailLevel", (shot, v) => (shot.prompt.rendering.detailLevel = v)],
  ["renderingGlobalIllumination", (shot, v) => (shot.prompt.rendering.globalIllumination = v)],
  ["renderingDynamicRange", (shot, v) => (shot.prompt.rendering.dynamicRange = v)]
];

const state = { shots: [], activeShotId: null, collapsed: {}, view: "json" };
const el = {};
const LOCK_ON = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><rect x="4" y="10" width="16" height="11" rx="2"/><path d="M8 10V7a4 4 0 0 1 8 0v3"/></svg>';
const LOCK_OFF = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><rect x="4" y="10" width="16" height="11" rx="2"/><path d="M8 10V7a4 4 0 0 1 7.5-2"/></svg>';

/* ── boot ─────────────────────────────────────────────── */

document.addEventListener("DOMContentLoaded", () => {
  cacheElements();
  decorateLocks();
  decorateCollapsibles();
  bindToolbar();
  bindTabs();
  bindViewSwitch();
  renderSectionToggles();
  loadState();
  applyView(state.view || "json");
  renderAll();
});

function cacheElements() {
  const ids = [
    "shotList", "editorTitle", "editorMeta", "jsonPreview", "jsonMeta", "statusText",
    "shotName", "angleType", "mode", "strength", "industry", "scene",
    "styleTagList", "styleMood", "newStyleTag", "addStyleTagBtn", "modifications",
    "environmentLocation", "environmentSettingType",
    "lightingTimeOfDay", "lightingLightSource", "lightingDirection", "lightingQuality",
    "lightingShadowStyle", "lightingColorTemperature",
    "cameraAngle", "cameraLens", "cameraFNumber", "cameraPerspectiveControl",
    "cameraFocus", "cameraHeight", "cameraShotType",
    "compositionViewpoint", "compositionCameraAngle", "compositionFraming",
    "compositionMidground", "compositionBackground", "compositionDepthCues",
    "renderingVisualStyle", "renderingRealismLevel", "renderingResolution",
    "renderingDetailLevel", "renderingGlobalIllumination", "renderingDynamicRange",
    "subjectsList", "sectionToggles", "addShotBtn", "addSubjectBtn",
    "copyBtn", "downloadBtn", "resetBtn", "importInput", "addColorBtn",
    "newColorValue", "newColorPreview", "toast", "tabs", "panels",
    "yamlPreview", "viewSwitch", "viewJson", "viewYaml"
  ];
  ids.forEach((id) => (el[id] = document.getElementById(id)));
}

/* ── decoration: lock buttons + collapse toggles ──────── */

function makeLockButton(type, key) {
  const b = document.createElement("button");
  b.type = "button";
  b.className = "lock";
  b.dataset.lockType = type;
  b.dataset.lockKey = key;
  b.innerHTML = LOCK_OFF;
  b.setAttribute("aria-pressed", "false");
  b.title = "Lock — mark this as “preserve original” in the JSON";
  b.addEventListener("click", (event) => {
    event.preventDefault();
    event.stopPropagation();
    const shot = activeShot();
    if (!shot) return;
    const was = Boolean(shot.prompt.uiLocks[type][key]);
    shot.prompt.uiLocks[type][key] = !was;
    renderEditor();
    renderSubjects();
    renderListEditors();
    renderJson();
    persist(was ? "Unlocked — no longer preserved." : "Locked — emitted as “Preserve Original”.");
  });
  return b;
}

function decorateLocks() {
  document.querySelectorAll("[data-lock-section]").forEach((card) => {
    const key = card.dataset.lockSection;
    const head = card.querySelector(".card-head");
    if (!key || !head) return;
    head.prepend(makeLockButton("section", key));
  });

  document.querySelectorAll("[data-lock-field]").forEach((field) => {
    const key = field.dataset.lockField;
    const label = Array.from(field.children).find((c) => c.classList.contains("field-label"));
    if (!key || !label) return;
    label.appendChild(makeLockButton("field", key));
  });
}

function decorateCollapsibles() {
  document.querySelectorAll("[data-collapsible]").forEach((field) => {
    const label = Array.from(field.children).find((c) => c.classList.contains("field-label"));
    if (!label) return;
    const key = field.dataset.collapseKey;
    const body = document.createElement("div");
    body.className = "field-body";

    Array.from(field.childNodes).forEach((node) => {
      if (node !== label && !node.classList?.contains("field-label")) body.appendChild(node);
    });
    // Re-parent any remaining element children that are not the label.
    Array.from(field.children).forEach((node) => {
      if (node !== label && node !== body) body.appendChild(node);
    });

    label.classList.add("is-toggle");
    label.style.cursor = "pointer";
    label.addEventListener("click", (event) => {
      if (event.target.closest(".lock")) return;
      const next = !field.classList.contains("is-collapsed");
      field.classList.toggle("is-collapsed", next);
      state.collapsed[key] = next;
      persistQuiet();
    });

    field.append(body);
    if (state.collapsed[key] !== undefined) field.classList.toggle("is-collapsed", Boolean(state.collapsed[key]));
  });
}

/* ── toolbar ──────────────────────────────────────────── */

function bindToolbar() {
  el.addShotBtn.addEventListener("click", () => {
    const nextId = state.shots.reduce((max, s) => Math.max(max, s.shotId), 0) + 1;
    const shot = blankShot(nextId, `Shot ${nextId}`, "custom");
    state.shots.push(shot);
    state.activeShotId = shot.shotId;
    renderAll();
    persist(`Added Shot ${nextId}.`);
    el.shotName.focus();
    el.shotName.select();
  });

  el.addSubjectBtn.addEventListener("click", () => {
    const shot = activeShot();
    if (!shot) return;
    shot.prompt.subjects.push(blankSubject());
    renderSubjects();
    renderJson();
    persist("Added a subject.");
  });

  el.copyBtn.addEventListener("click", async () => {
    const shot = activeShot();
    if (!shot) return;
    const text = outputText(shot);
    try {
      await navigator.clipboard.writeText(text);
      toast(`${currentView().toUpperCase()} copied to clipboard`);
      setStatus(`Copied the active shot's ${currentView().toUpperCase()}.`);
    } catch {
      // Clipboard API needs a secure context; fall back to a temporary textarea.
      const ta = document.createElement("textarea");
      ta.value = text;
      ta.style.position = "fixed";
      ta.style.opacity = "0";
      document.body.appendChild(ta);
      ta.select();
      const ok = document.execCommand("copy");
      document.body.removeChild(ta);
      toast(ok ? `${currentView().toUpperCase()} copied` : "Copy blocked — select the output panel instead");
      setStatus(ok ? `Copied the active shot's ${currentView().toUpperCase()}.` : "Browser blocked clipboard access.");
    }
  });

  el.downloadBtn.addEventListener("click", () => {
    const shot = activeShot();
    if (!shot) return;
    const view = currentView();
    const name = `${slugify(shot.name || "prompt")}.${view === "yaml" ? "yaml" : "json"}`;
    const type = view === "yaml" ? "text/yaml;charset=utf-8" : "application/json";
    const blob = new Blob([outputText(shot)], { type });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = name;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    toast(`Downloading ${name}`);
    setStatus(`Downloaded ${name}.`);
  });

  el.resetBtn.addEventListener("click", () => {
    if (!confirm("Discard your edits and restore the three built-in shots?")) return;
    const defaults = defaultShots();
    state.shots = defaults;
    state.activeShotId = defaults[0].shotId;
    state.collapsed = {};
    renderAll();
    persist("Restored the built-in shots.");
  });

  el.importInput.addEventListener("change", async (event) => {
    const files = Array.from(event.target.files || []);
    if (!files.length) return;
    const imported = [];
    for (const file of files) {
      try {
        const raw = JSON.parse(await file.text());
        const rows = Array.isArray(raw) ? raw : [raw];
        rows.forEach((row) => imported.push(importShot(row, file.name, imported.length + 1)));
      } catch (error) {
        setStatus(`Could not import ${file.name}: ${error.message}`);
      }
    }
    if (imported.length) {
      state.shots = imported;
      state.activeShotId = imported[0].shotId;
      renderAll();
      persist(`Imported ${imported.length} shot(s) from JSON.`);
    }
    event.target.value = "";
  });

  el.addColorBtn.addEventListener("click", () => addListItem("colorPaletteList"));
  el.newColorValue.addEventListener("input", (e) => (el.newColorPreview.style.backgroundColor = e.target.value));
  el.newColorValue.addEventListener("keydown", (e) => {
    if (e.key === "Enter") addListItem("colorPaletteList");
  });

  el.addStyleTagBtn.addEventListener("click", addStyleTag);
  el.newStyleTag.addEventListener("keydown", (e) => {
    if (e.key === "Enter") addStyleTag();
  });

  TEXT_BINDINGS.forEach(([id, updater]) => {
    el[id]?.addEventListener("input", (event) => {
      const shot = activeShot();
      if (!shot) return;
      updater(shot, event.target.value);
      renderShotList();
      renderJson();
      persistQuiet();
    });
  });

  document.querySelectorAll("[data-list-add]").forEach((button) => {
    button.addEventListener("click", () => addListItem(button.dataset.listAdd));
  });

  document.querySelectorAll("[data-list-add]").forEach((button) => {
    const binding = LIST_BINDINGS.find((b) => b.containerId === button.dataset.listAdd);
    const input = binding && document.getElementById(binding.inputId);
    input?.addEventListener("keydown", (e) => {
      if (e.key === "Enter") addListItem(button.dataset.listAdd);
    });
  });

  document.addEventListener("keydown", (e) => {
    if ((e.ctrlKey || e.metaKey) && e.key === "s") {
      e.preventDefault();
      el.downloadBtn.click();
    }
  });
}

function bindTabs() {
  el.tabs.querySelectorAll(".tab").forEach((button) => {
    button.addEventListener("click", () => {
      const target = button.dataset.tab;
      el.tabs.querySelectorAll(".tab").forEach((t) => t.classList.toggle("is-active", t === button));
      el.panels.querySelectorAll(".panel").forEach((p) => p.classList.toggle("is-active", p.dataset.panel === target));
    });
  });
}

function bindViewSwitch() {
  const setView = (view) => {
    el.viewSwitch.querySelectorAll(".seg-btn").forEach((b) => {
      const on = b.dataset.view === view;
      b.classList.toggle("is-active", on);
      b.setAttribute("aria-selected", String(on));
    });
    el.viewJson.classList.toggle("is-hidden", view !== "json");
    el.viewYaml.classList.toggle("is-hidden", view !== "yaml");
    state.view = view;
  };

  applyView = setView;

  el.viewSwitch.querySelectorAll(".seg-btn").forEach((button) => {
    button.addEventListener("click", () => {
      setView(button.dataset.view);
      persistQuiet();
      setStatus(`Output shown as ${button.dataset.view.toUpperCase()}.`);
    });
  });

  setView(state.view || "json");
}

let applyView = () => {};

function currentView() {
  return state.view === "yaml" ? "yaml" : "json";
}

function outputText(shot) {
  const obj = buildJson(shot);
  return currentView() === "yaml" ? toYaml(obj) : JSON.stringify(obj, null, 2);
}

function renderSectionToggles() {
  el.sectionToggles.innerHTML = "";
  SECTION_TOGGLES.forEach((section) => {
    const chip = document.createElement("label");
    chip.className = "toggle";

    const input = document.createElement("input");
    input.type = "checkbox";
    input.dataset.sectionKey = section.key;
    input.addEventListener("change", (event) => {
      const shot = activeShot();
      if (!shot) return;
      shot[section.key] = event.target.checked;
      chip.classList.toggle("is-on", event.target.checked);
      renderJson();
      persist(`${event.target.checked ? "Included" : "Excluded"} ${section.label.toLowerCase()}.`);
    });

    const text = document.createElement("span");
    text.textContent = section.label;

    chip.append(input, text);
    el.sectionToggles.appendChild(chip);
  });
}

/* ── state ────────────────────────────────────────────── */

function loadState() {
  let saved = null;
  try {
    saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || "null");
  } catch {
    saved = null;
  }

  if (saved?.shots?.length) {
    state.shots = saved.shots.map(normalizeShot);
    state.activeShotId = saved.activeShotId ?? state.shots[0].shotId;
    state.collapsed = saved.collapsed ?? {};
    state.view = saved.view === "yaml" ? "yaml" : "json";
    setStatus("Restored your last session from this browser.");
  } else {
    const defaults = defaultShots();
    state.shots = defaults;
    state.activeShotId = defaults[0].shotId;
    setStatus("Loaded the built-in shots.");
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
      JSON.stringify({ shots: state.shots, activeShotId: state.activeShotId, collapsed: state.collapsed, view: state.view })
    );
  } catch {
    setStatus("Could not save locally — storage is full or blocked.");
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
  renderEditor();
  renderSubjects();
  renderListEditors();
  renderJson();
}

function renderShotList() {
  el.shotList.innerHTML = "";
  if (!state.shots.length) {
    el.shotList.innerHTML = '<div class="empty-node">No shots yet. Add one to start.</div>';
    return;
  }

  state.shots.forEach((shot, index) => {
    const row = document.createElement("div");
    row.className = `frame${shot.shotId === state.activeShotId ? " is-active" : ""}`;
    row.tabIndex = 0;
    row.setAttribute("role", "button");

    const num = document.createElement("div");
    num.className = "frame-num";
    num.textContent = String(index + 1).padStart(2, "0");

    const main = document.createElement("div");
    main.className = "frame-main";
    const name = document.createElement("div");
    name.className = "frame-name";
    name.textContent = shot.name || "Untitled shot";
    const angle = document.createElement("div");
    angle.className = "frame-angle";
    angle.textContent = shot.angleType || "—";
    main.append(name, angle);

    const remove = document.createElement("button");
    remove.type = "button";
    remove.className = "btn btn--danger btn--sm frame-remove";
    remove.textContent = "✕";
    remove.title = "Remove this shot";
    remove.addEventListener("click", (event) => {
      event.stopPropagation();
      removeShot(shot.shotId);
    });

    const select = () => {
      state.activeShotId = shot.shotId;
      renderAll();
      persist(`Editing ${shot.name || "shot"}.`);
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

function renderEditor() {
  const shot = activeShot();
  if (!shot) {
    el.editorTitle.textContent = "No shot selected";
    el.editorMeta.textContent = "";
    return;
  }

  el.editorTitle.textContent = shot.name || "Untitled shot";
  el.editorMeta.textContent = shot.angleType || "";

  TEXT_BINDINGS.forEach(([id]) => {
    const path = id;
    const value = readPath(shot, path);
    if (el[id] && document.activeElement !== el[id]) el[id].value = value ?? "";
  });

  renderStyleTags();

  document.querySelectorAll("[data-section-key]").forEach((input) => {
    const on = Boolean(shot[input.dataset.sectionKey]);
    input.checked = on;
    input.closest(".toggle")?.classList.toggle("is-on", on);
  });

  syncLocks(shot);
}

function readPath(shot, id) {
  const map = {
    shotName: shot.name,
    angleType: shot.angleType,
    mode: shot.prompt.mode,
    strength: shot.prompt.strength,
    industry: shot.prompt.industry,
    scene: shot.prompt.scene,
    styleMood: shot.prompt.mood,
    modifications: shot.prompt.modifications,
    environmentLocation: shot.prompt.environment.location,
    environmentSettingType: shot.prompt.environment.settingType,
    lightingTimeOfDay: shot.prompt.lighting.timeOfDay,
    lightingLightSource: shot.prompt.lighting.lightSource,
    lightingDirection: shot.prompt.lighting.direction,
    lightingQuality: shot.prompt.lighting.quality,
    lightingShadowStyle: shot.prompt.lighting.shadowStyle,
    lightingColorTemperature: shot.prompt.lighting.colorTemperature,
    cameraAngle: shot.prompt.camera.angle,
    cameraLens: shot.prompt.camera.lens,
    cameraFNumber: shot.prompt.camera.fNumber,
    cameraPerspectiveControl: shot.prompt.camera.perspectiveControl,
    cameraFocus: shot.prompt.camera.focus,
    cameraHeight: shot.prompt.camera.height,
    cameraShotType: shot.prompt.camera.shotType,
    compositionViewpoint: shot.prompt.composition.viewpoint,
    compositionCameraAngle: shot.prompt.composition.cameraAngle,
    compositionFraming: shot.prompt.composition.framing,
    compositionMidground: shot.prompt.composition.midground,
    compositionBackground: shot.prompt.composition.background,
    compositionDepthCues: shot.prompt.composition.depthCues,
    renderingVisualStyle: shot.prompt.rendering.visualStyle,
    renderingRealismLevel: shot.prompt.rendering.realismLevel,
    renderingResolution: shot.prompt.rendering.resolution,
    renderingDetailLevel: shot.prompt.rendering.detailLevel,
    renderingGlobalIllumination: shot.prompt.rendering.globalIllumination,
    renderingDynamicRange: shot.prompt.rendering.dynamicRange
  };
  return map[id];
}

function renderSubjects() {
  const shot = activeShot();
  el.subjectsList.innerHTML = "";
  if (!shot) {
    el.subjectsList.innerHTML = '<div class="empty-node">Select a shot to edit its subjects.</div>';
    return;
  }
  if (!shot.prompt.subjects.length) {
    el.subjectsList.innerHTML = '<div class="empty-node">No subjects yet.</div>';
    return;
  }

  const locked = Boolean(shot.prompt.uiLocks.section.subjects);

  shot.prompt.subjects.forEach((subject, index) => {
    const frag = document.getElementById("subjectTemplate").content.cloneNode(true);
    const card = frag.querySelector(".subject");

    frag.querySelector(".subject-title").textContent = `Subject ${String(index + 1).padStart(2, "0")}`;

    const removeBtn = frag.querySelector(".remove-subject");
    removeBtn.disabled = locked;
    removeBtn.addEventListener("click", () => {
      shot.prompt.subjects.splice(index, 1);
      renderSubjects();
      renderJson();
      persist("Removed a subject.");
    });

    card.querySelectorAll("[data-subject-field]").forEach((input) => {
      const field = input.dataset.subjectField;
      input.value = subject[field] ?? "";
      input.disabled = locked;
      input.addEventListener("input", (event) => {
        subject[field] = event.target.value;
        renderJson();
        persistQuiet();
      });
    });

    const materialsBox = frag.querySelector(".subject-materials");
    const newMaterial = frag.querySelector(".subject-new-material");
    const addMaterial = frag.querySelector(".add-subject-material");
    newMaterial.disabled = locked;
    addMaterial.disabled = locked;

    renderStringList(materialsBox, subject.materials, (next) => {
      subject.materials = next;
      renderSubjects();
      renderJson();
      persistQuiet();
    }, locked);

    addMaterial.addEventListener("click", () => {
      const value = newMaterial.value.trim();
      if (!value) return;
      subject.materials.push(value);
      newMaterial.value = "";
      renderSubjects();
      renderJson();
      persist("Added a subject material.");
    });
    newMaterial.addEventListener("keydown", (e) => {
      if (e.key === "Enter") addMaterial.click();
    });

    el.subjectsList.appendChild(frag);
  });
}

function renderListEditors() {
  const shot = activeShot();
  LIST_BINDINGS.forEach((binding) => {
    const container = document.getElementById(binding.containerId);
    if (!container) return;
    container.innerHTML = "";
    if (!shot) return;

    const locked = isListLocked(shot, binding.containerId);
    const list = getByPath(shot, binding.path);

    renderStringList(container, list, (next) => {
      setByPath(shot, binding.path, next);
      renderListEditors();
      renderJson();
      persistQuiet();
    }, locked, Boolean(binding.swatch));

    const addButton = document.querySelector(`[data-list-add="${binding.containerId}"]`)
      || document.getElementById(container.id === "colorPaletteList" ? "addColorBtn" : "");
    const input = document.getElementById(binding.inputId);
    if (addButton) addButton.disabled = locked;
    if (input) input.disabled = locked;
  });
}

function renderStringList(container, items, onChange, disabled = false, swatch = false) {
  if (!items.length) {
    const empty = document.createElement("div");
    empty.className = "empty-node";
    empty.textContent = "No items yet.";
    container.appendChild(empty);
    return;
  }

  items.forEach((item, index) => {
    const row = document.createElement("div");
    row.className = "list-row";

    let preview = null;
    if (swatch) {
      preview = document.createElement("div");
      preview.className = "swatch";
      preview.style.backgroundColor = item;
      row.appendChild(preview);
    }

    const input = document.createElement("input");
    input.className = "input";
    input.type = "text";
    input.value = item;
    input.disabled = disabled;
    input.addEventListener("input", (event) => {
      const next = [...items];
      next[index] = event.target.value;
      if (preview) preview.style.backgroundColor = event.target.value;
      onChange(next);
    });

    const remove = document.createElement("button");
    remove.type = "button";
    remove.className = "btn btn--danger btn--sm";
    remove.textContent = "✕";
    remove.title = "Remove this item";
    remove.disabled = disabled;
    remove.addEventListener("click", () => onChange(items.filter((_, i) => i !== index)));

    row.append(input, remove);
    container.appendChild(row);
  });
}

function renderStyleTags() {
  const shot = activeShot();
  if (!shot) return;
  el.styleTagList.innerHTML = "";

  if (!shot.prompt.style.length) {
    el.styleTagList.innerHTML = '<div class="empty-node">No style keywords yet.</div>';
    return;
  }

  shot.prompt.style.forEach((tag, index) => {
    const chip = document.createElement("label");
    chip.className = `chip${tag.enabled ? " is-on" : ""}`;

    const box = document.createElement("input");
    box.type = "checkbox";
    box.checked = tag.enabled;
    box.style.display = "none";
    box.addEventListener("change", (event) => {
      tag.enabled = event.target.checked;
      renderStyleTags();
      renderJson();
      persistQuiet();
    });

    const text = document.createElement("span");
    text.textContent = tag.text;

    const x = document.createElement("button");
    x.type = "button";
    x.className = "chip-x";
    x.innerHTML = "&times;";
    x.title = "Remove keyword";
    x.addEventListener("click", (event) => {
      event.preventDefault();
      event.stopPropagation();
      shot.prompt.style.splice(index, 1);
      renderStyleTags();
      renderJson();
      persist(`Removed "${tag.text}".`);
    });

    chip.addEventListener("click", (event) => {
      if (event.target === x) return;
      box.checked = !box.checked;
      tag.enabled = box.checked;
      renderStyleTags();
      renderJson();
      persistQuiet();
    });

    chip.append(box, text, x);
    el.styleTagList.appendChild(chip);
  });
}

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
  el.jsonMeta.textContent = `${Object.keys(obj).length} keys`;
}

/* ── YAML view: plain key: value, no flow styles ──────── */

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

/* ── mutations ────────────────────────────────────────── */

function addStyleTag() {
  const shot = activeShot();
  if (!shot) return;
  const value = el.newStyleTag.value.trim();
  if (!value) return;
  shot.prompt.style.push({ text: value, enabled: true });
  el.newStyleTag.value = "";
  renderStyleTags();
  renderJson();
  persist(`Added style keyword "${value}".`);
}

function addListItem(containerId) {
  const shot = activeShot();
  if (!shot) return;
  if (isListLocked(shot, containerId)) {
    setStatus("This field is locked — unlock it to edit.");
    return;
  }
  const binding = LIST_BINDINGS.find((b) => b.containerId === containerId);
  if (!binding) return;

  const input = document.getElementById(binding.inputId);
  const value = input.value.trim();
  if (!value) return;

  setByPath(shot, binding.path, [...getByPath(shot, binding.path), value]);
  input.value = "";
  if (containerId === "colorPaletteList") el.newColorPreview.style.backgroundColor = "transparent";
  renderListEditors();
  renderJson();
  persist(`Added "${value}".`);
}

function removeShot(shotId) {
  if (state.shots.length === 1) {
    setStatus("At least one shot is required.");
    return;
  }
  const index = state.shots.findIndex((s) => s.shotId === shotId);
  if (index === -1) return;
  state.shots.splice(index, 1);
  const fallback = state.shots[Math.max(0, index - 1)] ?? state.shots[0];
  state.activeShotId = fallback.shotId;
  renderAll();
  persist("Removed a shot.");
}

function activeShot() {
  return state.shots.find((s) => s.shotId === state.activeShotId) ?? null;
}

/* ── lock helpers ─────────────────────────────────────── */

function syncLocks(shot) {
  document.querySelectorAll(".lock").forEach((button) => {
    const { lockType: type, lockKey: key } = button.dataset;
    const on = Boolean(shot.prompt.uiLocks[type]?.[key]);
    button.classList.toggle("is-on", on);
    button.setAttribute("aria-pressed", String(on));
    button.innerHTML = on ? LOCK_ON : LOCK_OFF;
    button.title = on ? "Locked — emitted as “Preserve Original”" : "Lock — mark this as “preserve original” in the JSON";
  });

  document.querySelectorAll("[data-lock-section]").forEach((card) => {
    const locked = Boolean(shot.prompt.uiLocks.section[card.dataset.lockSection]);
    card.classList.toggle("is-locked", locked);
    card.querySelectorAll("input, textarea, select, button").forEach((control) => {
      if (control.closest(".lock")) return;
      if (control.classList.contains("chip-x")) return;
      if (control.classList.contains("frame-remove")) return;
      if (control.id === "addSubjectBtn") return;
      control.disabled = locked;
    });
  });

  document.querySelectorAll("[data-lock-field]").forEach((field) => {
    const locked = Boolean(shot.prompt.uiLocks.field[field.dataset.lockField]);
    field.classList.toggle("is-locked", locked);
    field.querySelectorAll("input, textarea, select, button").forEach((control) => {
      if (control.closest(".lock")) return;
      control.disabled = locked;
    });
  });

  const subjectLocked = Boolean(shot.prompt.uiLocks.section.subjects);
  el.addSubjectBtn.disabled = subjectLocked;
}

function isListLocked(shot, containerId) {
  const container = document.getElementById(containerId);
  const scope = container?.closest("[data-lock-field], [data-lock-section]");
  if (!scope) return false;
  if (scope.dataset.lockField) return Boolean(shot.prompt.uiLocks.field[scope.dataset.lockField]);
  return Boolean(shot.prompt.uiLocks.section[scope.dataset.lockSection]);
}

/* ── JSON builder (ported verbatim) ───────────────────── */

function buildJson(shot) {
  const guard = (value, sectionKey, fieldKey) => {
    const locked =
      (sectionKey && shot.prompt.uiLocks.section[sectionKey]) ||
      (fieldKey && shot.prompt.uiLocks.field[fieldKey]);
    if (!locked) return value;
    return Array.isArray(value) ? ["[Preserve Original]"] : "[Preserve Original]";
  };

  const json = {
    shot_id: shot.shotId,
    shot_name: shot.name,
    angle_type: shot.angleType,
    mode: shot.prompt.mode,
    strength: shot.prompt.strength,
    industry: shot.prompt.industry
  };

  if (shot.sceneEnabled) {
    json.scene = guard(shot.prompt.scene, "scene", "sceneDescription");
  }

  if (shot.subjectsEnabled) {
    json.subjects = shot.prompt.uiLocks.section.subjects
      ? ["(preserve origin)"]
      : shot.prompt.subjects.map((s) => ({
          type: s.type,
          description: s.description,
          details: s.details,
          materials: s.materials,
          position: s.position
        }));
  }

  if (shot.environmentEnabled) {
    json.environment = {
      location: guard(shot.prompt.environment.location, "environment", "environmentLocation"),
      settingType: guard(shot.prompt.environment.settingType, "environment", "environmentSettingType"),
      groundElements: guard(shot.prompt.environment.groundElements, "environment", "environmentGroundElements"),
      vegetation: guard(shot.prompt.environment.vegetation, "environment", "environmentVegetation"),
      backgroundElements: guard(shot.prompt.environment.backgroundElements, "environment", "environmentBackgroundElements")
    };
  }

  if (shot.lightingEnabled) {
    json.lighting = {
      timeOfDay: guard(shot.prompt.lighting.timeOfDay, "lighting"),
      lightSource: guard(shot.prompt.lighting.lightSource, "lighting"),
      direction: guard(shot.prompt.lighting.direction, "lighting"),
      quality: guard(shot.prompt.lighting.quality, "lighting"),
      shadowStyle: guard(shot.prompt.lighting.shadowStyle, "lighting"),
      colorTemperature: guard(shot.prompt.lighting.colorTemperature, "lighting")
    };
  }

  if (shot.cameraEnabled) {
    json.camera = {
      angle: guard(shot.prompt.camera.angle, "camera"),
      lens: guard(shot.prompt.camera.lens, "camera"),
      f_number: guard(shot.prompt.camera.fNumber, "camera"),
      perspective_control: guard(shot.prompt.camera.perspectiveControl, "camera"),
      focus: guard(shot.prompt.camera.focus, "camera"),
      height: guard(shot.prompt.camera.height, "camera"),
      shot_type: guard(shot.prompt.camera.shotType, "camera")
    };
  }

  if (shot.styleEnabled) {
    const styleText = shot.prompt.style
      .filter((s) => s.enabled)
      .map((s) => s.text)
      .join(", ");
    json.style = guard(styleText, "style", "styleDescription");
    json.mood = guard(shot.prompt.mood, "style", "styleMood");
    json.color_palette = guard(shot.prompt.colorPalette, "style", "styleColorPalette");
  }

  if (shot.compositionEnabled) {
    json.composition = {
      viewpoint: guard(shot.prompt.composition.viewpoint, "composition"),
      cameraAngle: guard(shot.prompt.composition.cameraAngle, "composition"),
      framing: guard(shot.prompt.composition.framing, "composition"),
      foreground: guard(shot.prompt.composition.foreground, "composition", "compositionForeground"),
      midground: guard(shot.prompt.composition.midground, "composition"),
      background: guard(shot.prompt.composition.background, "composition"),
      depthCues: guard(shot.prompt.composition.depthCues, "composition")
    };
  }

  if (shot.renderingEnabled) {
    json.rendering = {
      visualStyle: guard(shot.prompt.rendering.visualStyle, "rendering"),
      realismLevel: guard(shot.prompt.rendering.realismLevel, "rendering"),
      resolution: guard(shot.prompt.rendering.resolution, "rendering"),
      detailLevel: guard(shot.prompt.rendering.detailLevel, "rendering"),
      globalIllumination: guard(shot.prompt.rendering.globalIllumination, "rendering"),
      dynamicRange: guard(shot.prompt.rendering.dynamicRange, "rendering")
    };
    const preserve = buildPreserveList(shot);
    if (preserve.length) {
      json.preserve = preserve;
      json.strict_preserve = true;
    }
  }

  if (shot.modificationsEnabled) {
    json.modifications = guard(shot.prompt.modifications, "modifications", "otherModifications");
  }

  return json;
}

function buildPreserveList(shot) {
  const fromSections = Object.entries(SECTION_LOCK_TEXT).flatMap(([key, values]) =>
    shot.prompt.uiLocks.section[key] ? values : []
  );
  const fromFields = Object.entries(FIELD_LOCK_TEXT).flatMap(([key, values]) =>
    shot.prompt.uiLocks.field[key] ? values : []
  );
  return uniqueStrings([...fromSections, ...fromFields]);
}

/* ── normalisation (ported) ───────────────────────────── */

function importShot(raw, fileName, fallbackId) {
  return normalizeShot({
    ...raw,
    shotId: raw.shot_id ?? fallbackId,
    name: raw.shot_name ?? stripExt(fileName),
    angleType: raw.angle_type ?? "imported"
  });
}

function normalizeShot(raw) {
  const shot = blankShot(raw.shotId ?? 1, raw.name ?? raw.shot_name ?? "Imported shot", raw.angleType ?? raw.angle_type ?? "imported");

  shot.sceneEnabled = raw.sceneEnabled ?? Boolean(raw.scene);
  shot.subjectsEnabled = raw.subjectsEnabled ?? Boolean(raw.subjects);
  shot.environmentEnabled = raw.environmentEnabled ?? Boolean(raw.environment);
  shot.lightingEnabled = raw.lightingEnabled ?? Boolean(raw.lighting);
  shot.cameraEnabled = raw.cameraEnabled ?? Boolean(raw.camera);
  shot.styleEnabled = raw.styleEnabled ?? (Boolean(raw.style) || Boolean(raw.color_palette));
  shot.compositionEnabled = raw.compositionEnabled ?? Boolean(raw.composition);
  shot.renderingEnabled = raw.renderingEnabled ?? (Boolean(raw.rendering) || Boolean(raw.preserve));
  shot.modificationsEnabled = raw.modificationsEnabled ?? Boolean(raw.modifications);

  shot.prompt.mode = raw.prompt?.mode ?? raw.mode ?? shot.prompt.mode;
  shot.prompt.strength = raw.prompt?.strength ?? raw.strength ?? shot.prompt.strength;
  shot.prompt.industry = raw.prompt?.industry ?? raw.industry ?? shot.prompt.industry;
  shot.prompt.scene = raw.prompt?.scene ?? raw.scene ?? "";
  shot.prompt.style = normalizeStyle(raw.prompt?.style ?? raw.style ?? "");
  shot.prompt.mood = raw.prompt?.mood ?? raw.mood ?? "";
  shot.prompt.modifications = raw.prompt?.modifications ?? raw.modifications ?? "";
  shot.prompt.subjects = normalizeSubjects(raw.prompt?.subjects ?? raw.subjects);

  shot.prompt.environment = { ...shot.prompt.environment, ...normalizeEnvironment(raw.prompt?.environment ?? raw.environment ?? {}) };
  shot.prompt.lighting = { ...shot.prompt.lighting, ...normalizeLighting(raw.prompt?.lighting ?? raw.lighting ?? {}) };
  shot.prompt.camera = { ...shot.prompt.camera, ...normalizeCamera(raw.prompt?.camera ?? raw.camera ?? {}) };
  shot.prompt.composition = { ...shot.prompt.composition, ...normalizeComposition(raw.prompt?.composition ?? raw.composition ?? {}) };
  shot.prompt.rendering = { ...shot.prompt.rendering, ...normalizeRendering(raw.prompt?.rendering ?? raw.rendering ?? {}) };
  shot.prompt.colorPalette = toStringArray(raw.prompt?.colorPalette ?? raw.color_palette);
  shot.prompt.preserve = toStringArray(raw.prompt?.preserve ?? raw.preserve);
  shot.prompt.uiLocks = normalizeLocks(raw.prompt?.uiLocks ?? {});

  return shot;
}

function normalizeStyle(styleData) {
  if (Array.isArray(styleData)) {
    return styleData.map((s) =>
      typeof s === "string" ? { text: s, enabled: true } : { text: s.text || "", enabled: s.enabled !== false }
    );
  }
  if (typeof styleData === "string" && styleData.trim()) {
    return styleData
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean)
      .map((s) => ({ text: s, enabled: true }));
  }
  return [];
}

function normalizeSubjects(subjects) {
  if (!Array.isArray(subjects) || !subjects.length) return [blankSubject()];
  if (typeof subjects[0] === "string") {
    // section was locked on export: ["(preserve origin)"]
    const s = blankSubject();
    s.description = subjects[0];
    return [s];
  }
  return subjects.map((s) => ({
    type: s.type ?? "",
    description: s.description ?? "",
    details: s.details ?? "",
    materials: toStringArray(s.materials),
    position: s.position ?? ""
  }));
}

function normalizeCamera(c) {
  return {
    angle: pick(c, ["angle", "Angle"]),
    lens: pick(c, ["lens", "Lens"]),
    fNumber: pick(c, ["fNumber", "f_number", "FNumber"]),
    perspectiveControl: pick(c, ["perspectiveControl", "perspective_control", "PerspectiveControl"]),
    focus: pick(c, ["focus", "Focus"]),
    height: pick(c, ["height", "Height"]),
    shotType: pick(c, ["shotType", "shot_type", "ShotType"])
  };
}

function normalizeEnvironment(e) {
  return {
    location: pick(e, ["location", "Location"]),
    settingType: pick(e, ["settingType", "SettingType"]),
    groundElements: toStringArray(pick(e, ["groundElements", "GroundElements"], [])),
    vegetation: toStringArray(pick(e, ["vegetation", "Vegetation"], [])),
    backgroundElements: toStringArray(pick(e, ["backgroundElements", "BackgroundElements"], []))
  };
}

function normalizeLighting(l) {
  return {
    timeOfDay: pick(l, ["timeOfDay", "TimeOfDay"]),
    lightSource: pick(l, ["lightSource", "LightSource"]),
    direction: pick(l, ["direction", "Direction"]),
    quality: pick(l, ["quality", "Quality"]),
    shadowStyle: pick(l, ["shadowStyle", "ShadowStyle"]),
    colorTemperature: pick(l, ["colorTemperature", "ColorTemperature"])
  };
}

function normalizeComposition(c) {
  return {
    viewpoint: pick(c, ["viewpoint", "Viewpoint"]),
    cameraAngle: pick(c, ["cameraAngle", "CameraAngle"]),
    framing: pick(c, ["framing", "Framing"]),
    foreground: toStringArray(pick(c, ["foreground", "Foreground"], [])),
    midground: pick(c, ["midground", "Midground"]),
    background: pick(c, ["background", "Background"]),
    depthCues: pick(c, ["depthCues", "DepthCues"])
  };
}

function normalizeRendering(r) {
  return {
    visualStyle: pick(r, ["visualStyle", "VisualStyle"]),
    realismLevel: pick(r, ["realismLevel", "RealismLevel"]),
    resolution: pick(r, ["resolution", "Resolution"]),
    detailLevel: pick(r, ["detailLevel", "DetailLevel"]),
    globalIllumination: pick(r, ["globalIllumination", "GlobalIllumination"]),
    dynamicRange: pick(r, ["dynamicRange", "DynamicRange"])
  };
}

function normalizeLocks(locks) {
  const out = { section: {}, field: {} };
  Object.keys(SECTION_LOCK_TEXT).forEach((k) => (out.section[k] = Boolean(locks.section?.[k])));
  Object.keys(FIELD_LOCK_TEXT).forEach((k) => (out.field[k] = Boolean(locks.field?.[k])));
  return out;
}

/* ── factories ────────────────────────────────────────── */

function blankSubject() {
  return { type: "sub_subject", description: "", details: "", materials: [], position: "" };
}

function blankShot(id, name, angleType) {
  return {
    shotId: id,
    name,
    angleType,
    sceneEnabled: true,
    subjectsEnabled: true,
    environmentEnabled: true,
    lightingEnabled: true,
    cameraEnabled: true,
    styleEnabled: true,
    compositionEnabled: true,
    renderingEnabled: true,
    modificationsEnabled: false,
    prompt: {
      mode: "img2img",
      strength: 1,
      industry: "Architecture",
      scene: "",
      subjects: [blankSubject()],
      environment: { location: "", settingType: "", groundElements: [], vegetation: [], backgroundElements: [] },
      lighting: { timeOfDay: "", lightSource: "", direction: "", quality: "", shadowStyle: "", colorTemperature: "" },
      camera: { angle: "", lens: "", fNumber: "", perspectiveControl: "", focus: "", height: "", shotType: "" },
      style: [],
      mood: "",
      colorPalette: [],
      composition: { viewpoint: "", cameraAngle: "", framing: "", foreground: [], midground: "", background: "", depthCues: "" },
      rendering: { visualStyle: "", realismLevel: "", resolution: "", detailLevel: "", globalIllumination: "", dynamicRange: "" },
      preserve: [],
      uiLocks: normalizeLocks({}),
      modifications: ""
    }
  };
}

function defaultShots() {
  const s1 = blankShot(1, "Shot 1 — Low angle", "low_angle");
  s1.prompt.scene = "Biệt thự nhà phố 3 tầng hiện đại phong cách tối giản nhìn từ góc đường";
  s1.prompt.subjects = [
    {
      type: "main_building",
      description: "Biệt thự 3 tầng hiện đại vươn cao với ban công kính và cây xanh rủ xuống",
      details:
        "Kiến trúc 3 tầng khối hộp mạnh mẽ xếp chồng lên nhau, vách kính lớn, tường trắng kết hợp khung kim loại đen và các mảng xanh nhiệt đới.",
      materials: [
        "smooth white plaster facade",
        "matte dark grey metal accents",
        "large reflective floor-to-ceiling glass windows",
        "textured grey stone cladding on ground level",
        "warm wooden balcony decking"
      ],
      position: "dominant center, looming upward"
    }
  ];
  s1.prompt.environment = {
    location: "tropical urban neighborhood",
    settingType: "lush residential garden bordering the street",
    groundElements: [
      "textured stone pathway leading to entrance",
      "minimalist landscape design with low shrubs"
    ],
    vegetation: [
      "tall palm trees framing the background",
      "large banana leaves in the extreme foreground blurred",
      "dense tropical broadleaf plants"
    ],
    backgroundElements: ["clear bright soft sky", "subtle silhouettes of neighboring modern houses"]
  };
  s1.prompt.lighting = {
    timeOfDay: "midday sunlight",
    lightSource: "Soft natural daylight from above and slightly to the side",
    direction: "side lighting enhancing architectural volumes",
    quality: "soft diffused light with crisp specular highlights on glass",
    shadowStyle: "long defined architectural shadows cast on the white walls",
    colorTemperature: "neutral daylight around 5500K"
  };
  s1.prompt.camera = {
    angle: "low angle, looking up",
    lens: "24mm tilt-shift lens",
    fNumber: "f/8",
    perspectiveControl: "vertical lines perfectly corrected and parallel",
    focus: "hyper-sharp focus on the main architectural facade",
    height: "",
    shotType: ""
  };
  s1.prompt.style = normalizeStyle(
    "photorealistic architectural photography, ultra detailed, cinematic exterior, ArchDaily editorial style, 8k resolution, volumetric lighting"
  );
  s1.prompt.mood = "modern, imposing yet clean, luxurious, and harmonious with tropical greenery";
  s1.prompt.colorPalette = ["#F8F9FA", "#E9ECEF", "#1F2124", "#3D6B4F", "#A0C4D8", "#F2EDE6", "#6C757D"];
  s1.prompt.composition = {
    viewpoint: "street level perspective looking upward",
    cameraAngle: "low angle",
    framing: "rule of thirds, building anchored in the center",
    foreground: [
      "large out-of-focus tropical leaves partially framing the bottom edges of the camera",
      "soft blurred plants creating depth of field"
    ],
    midground: "crisp and detailed villa facade",
    background: "soft sky gradient smoothly transitioning from light blue to white",
    depthCues: "strong depth of field with foreground vegetation blur and sharp midground"
  };
  s1.prompt.rendering = {
    visualStyle: "photorealistic architectural rendering",
    realismLevel: "ultra realistic, octane render quality",
    resolution: "8k",
    detailLevel: "extremely detailed micro-textures on stone and plaster",
    globalIllumination: "realistic multi-bounce global illumination",
    dynamicRange: "high dynamic range (HDR) with preserved highlight details"
  };

  const s2 = blankShot(2, "Shot 2 — High angle", "high_angle");
  s2.prompt.scene = "Biệt thự nhà phố 3 tầng hiện đại phong cách tối giản nhìn từ trên cao";
  s2.prompt.subjects = [
    {
      type: "main_building",
      description: "Biệt thự 3 tầng hiện đại với ban công kính, mái nhà và cây xanh nhìn từ trên cao",
      details:
        "Nhìn rõ cấu trúc mái nhà và sự xếp chồng của 3 tầng khối hộp mạnh mẽ, lan can kính và cây xanh trang trí.",
      materials: [
        "white plaster facade",
        "dark grey metal accents",
        "large reflective glass windows",
        "textured grey stone",
        "wooden balcony decking"
      ],
      position: "dominant center"
    }
  ];
  s2.prompt.environment = {
    location: "tropical urban neighborhood",
    settingType: "lush residential garden viewed from above",
    groundElements: ["stone pathway visible below", "minimalist landscape design layout"],
    vegetation: ["palm tree canopies", "tops of dense tropical plants", "hanging vines flowing downwards"],
    backgroundElements: ["surrounding urban roofs", "street level context below"]
  };
  s2.prompt.lighting = {
    timeOfDay: "midday sunlight",
    lightSource: "Soft natural daylight from directly above",
    direction: "top-down lighting with slight angle",
    quality: "soft diffused light",
    shadowStyle: "short cast shadows on the ground and lower balconies",
    colorTemperature: ""
  };
  s2.prompt.camera = {
    angle: "high angle, bird's-eye view",
    lens: "35mm architectural drone photography",
    fNumber: "f/8",
    perspectiveControl: "vertical lines converging naturally",
    focus: "sharp architectural facade and roof layout",
    height: "",
    shotType: ""
  };
  s2.prompt.style = normalizeStyle(
    "photorealistic architectural aerial photography, ultra detailed, cinematic exterior, ArchDaily style, 8k"
  );
  s2.prompt.mood = "modern, clean, luxurious and harmonious with greenery";
  s2.prompt.colorPalette = [...s1.prompt.colorPalette];
  s2.prompt.composition = {
    viewpoint: "aerial perspective",
    cameraAngle: "high angle looking down",
    framing: "rule of thirds",
    foreground: ["tops of tall tropical trees framing the edges"],
    midground: "villa roof and upper balconies",
    background: "surrounding neighborhood and landscape below",
    depthCues: "atmospheric perspective on ground elements"
  };
  s2.prompt.rendering = {
    visualStyle: "photorealistic architectural rendering",
    realismLevel: "ultra realistic",
    resolution: "8k",
    detailLevel: "extremely detailed textures",
    globalIllumination: "realistic light bounce",
    dynamicRange: "high dynamic range"
  };
  s2.prompt.modifications =
    "Activate and make all exterior downlights under ceiling overhangs. Turn on warm interior lights so they are clearly visible through every glass window and balcony door.";
  s2.modificationsEnabled = true;

  const s3 = blankShot(3, "Shot 3 — Close up", "close_up");
  s3.prompt.scene = "Chi tiết kiến trúc cận cảnh với chất liệu và ánh sáng nổi bật";
  s3.prompt.camera.angle = "macro close-up";
  s3.prompt.camera.lens = "85mm macro";
  s3.prompt.camera.fNumber = "f/2.8";
  s3.prompt.composition.cameraAngle = "extreme close-up";
  s3.prompt.composition.viewpoint = "detail shot perspective";
  s3.prompt.composition.framing = "tight frame on a material junction";
  s3.prompt.subjects = [
    {
      type: "detail_focus",
      description: "Cận cảnh chi tiết vật liệu và nút giao kiến trúc",
      details: "Nhấn mạnh các lớp vật liệu, phản xạ ánh sáng trên kính và độ sắc nét của đường nét hiện đại.",
      materials: ["glass", "stone", "powder-coated metal"],
      position: "tight frame"
    }
  ];
  s3.prompt.lighting = {
    timeOfDay: "late afternoon",
    lightSource: "raking side light",
    direction: "low grazing angle to reveal texture",
    quality: "crisp directional light",
    shadowStyle: "soft-edged micro shadows in material joints",
    colorTemperature: "warm 4200K"
  };
  s3.prompt.style = normalizeStyle("architectural material study, macro detail, ultra sharp, editorial, 8k");
  s3.prompt.mood = "precise, tactile, quiet luxury";
  s3.prompt.colorPalette = ["#F8F9FA", "#1F2124", "#3D6B4F", "#F2EDE6"];
  s3.prompt.rendering = {
    visualStyle: "photorealistic material close-up",
    realismLevel: "ultra realistic",
    resolution: "8k",
    detailLevel: "micro-texture level detail",
    globalIllumination: "subtle bounce between adjacent materials",
    dynamicRange: "high dynamic range"
  };

  return [s1, s2, s3];
}

/* ── small utilities ──────────────────────────────────── */

function getByPath(object, path) {
  return path.reduce((acc, key) => acc[key], object);
}

function setByPath(object, path, value) {
  let current = object;
  for (let i = 0; i < path.length - 1; i += 1) current = current[path[i]];
  current[path[path.length - 1]] = value;
}

function pick(source, keys, fallback = "") {
  if (!source || typeof source !== "object") return fallback;
  for (const key of keys) {
    if (source[key] !== undefined && source[key] !== null) return source[key];
  }
  return fallback;
}

function toStringArray(list) {
  if (!Array.isArray(list)) return [];
  return list
    .map((item) => {
      if (typeof item === "string") return item;
      if (item && typeof item.value === "string") return item.value;
      return String(item ?? "");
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
    value
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 80) || "prompt"
  );
}

function stripExt(fileName) {
  return fileName.replace(/\.json$/i, "");
}
