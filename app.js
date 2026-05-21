const state = {
  app: null,
  scenario: null,
  menuStarted: false,
  hotspots: [],
  activeHotspotId: null,
  completed: new Set(),
  hotspotsVisible: true,
  quizAnswers: new Map(),
  viewYaw: 0,
  viewPitch: 0,
  drag: {
    active: false,
    startX: 0,
    startY: 0,
    originYaw: 0,
    originPitch: 0,
  },
};

const els = {
  moduleTitle: document.querySelector("#module-title"),
  lessonStatus: document.querySelector("#lesson-status"),
  sceneReadout: document.querySelector("#scene-readout"),
  backToMenu: document.querySelector("#back-to-menu"),
  toggleHotspots: document.querySelector("#toggle-hotspots"),
  restartButton: document.querySelector("#restart-module"),
  menuScreen: document.querySelector("#menu-screen"),
  introScreen: document.querySelector("#intro-screen"),
  startExperience: document.querySelector("#start-experience"),
  menuAttractor: document.querySelector("#menu-attractor"),
  viewerScreen: document.querySelector("#viewer-screen"),
  viewerStage: document.querySelector("#viewer-stage"),
  panoramaSurface: document.querySelector("#panorama-surface"),
  hotspotLayer: document.querySelector("#hotspot-layer"),
  hotspotList: document.querySelector("#hotspot-list"),
  progressText: document.querySelector("#progress-text"),
  progressBar: document.querySelector("#progress-bar"),
  contentPanel: document.querySelector("#content-panel"),
  contentKicker: document.querySelector("#content-kicker"),
  emptyState: document.querySelector("#empty-state"),
  scenarioTiles: Array.from(document.querySelectorAll("[data-scenario-id]")),
  mediaModal: document.querySelector("#media-modal"),
  mediaBackdrop: document.querySelector("#media-backdrop"),
  closeMediaModal: document.querySelector("#close-media-modal"),
  mediaTitle: document.querySelector("#media-title"),
  mediaVideo: document.querySelector("#media-video"),
  mediaCaption: document.querySelector("#media-caption"),
};

const MODULE_URL = "./content/module.json";
const HORIZONTAL_FOV = Math.PI / 2.35;
const MAX_PITCH = Math.PI / 3.8;
const SCENARIO_GIFS = {
  "water-treatment-process": "./assets/gifs/Water.gif",
  "water-network": "./assets/gifs/Water_Network.gif",
  "wastewater-treatment-process": "./assets/gifs/Wastewater.gif",
  "wastewater-network": "./assets/gifs/Wastewater_Network.gif",
  "bio-resources": "./assets/gifs/Maintenance.gif",
};

async function init() {
  bindEvents();
  try {
    state.app = await loadModuleData();
    renderMenu();
    showMenu();
  } catch (error) {
    console.error(error);
    els.moduleTitle.textContent = "Training scenarios unavailable";
    els.menuScreen.innerHTML = `
      <div class="menu-error">
        <h2>Prototype not ready</h2>
        <p>Check that <code>/content/module.json</code> exists and references valid panorama images.</p>
      </div>
    `;
  }
}

async function loadModuleData() {
  const embeddedModule = document.querySelector("#module-data");
  if (embeddedModule?.textContent?.trim()) {
    return JSON.parse(embeddedModule.textContent);
  }

  const response = await fetch(MODULE_URL);
  if (!response.ok) {
    throw new Error(`Failed to load module: ${response.status}`);
  }

  return response.json();
}

function bindEvents() {
  els.backToMenu.addEventListener("click", showMenu);
  els.toggleHotspots.addEventListener("click", toggleHotspots);
  els.restartButton.addEventListener("click", restartScenario);
  els.introScreen.addEventListener("click", startExperience);
  els.introScreen.addEventListener("keydown", (event) => {
    if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      startExperience();
    }
  });
  els.viewerStage.addEventListener("pointerdown", onPointerDown);
  els.mediaBackdrop.addEventListener("click", closeMediaModal);
  els.closeMediaModal.addEventListener("click", closeMediaModal);
  els.scenarioTiles.forEach((tile) => {
    tile.addEventListener("click", () => loadScenario(tile.dataset.scenarioId));
    tile.addEventListener("pointerup", () => loadScenario(tile.dataset.scenarioId));
  });
  window.addEventListener("pointermove", onPointerMove);
  window.addEventListener("pointerup", onPointerUp);
  window.addEventListener("pointercancel", onPointerUp);
  window.addEventListener("keydown", onKeyDown);
  window.addEventListener("resize", () => {
    updatePanoramaView();
    updateHotspots();
  });
}

function renderMenu() {
  const appTitle = state.app?.menuTitle ?? "Interactive Training Menu";
  document.title = `${appTitle} | 360 Training Prototype`;
  els.moduleTitle.textContent = appTitle;
  els.scenarioTiles.forEach((tile) => {
    const scenario = getScenario(tile.dataset.scenarioId);
    if (!scenario) {
      return;
    }
    const titleEl = tile.querySelector(".scenario-tile-title");
    if (titleEl) {
      titleEl.textContent = scenario.menuTitle ?? scenario.title;
    }
    tile.style.setProperty("--scenario-image", `url("${scenario.menuImage ?? scenario.media?.src ?? ""}")`);

    const gifSrc = SCENARIO_GIFS[scenario.id];
    let gif = tile.querySelector(".scenario-tile-gif");
    if (gifSrc) {
      if (!gif) {
        gif = document.createElement("img");
        gif.className = "scenario-tile-gif";
        gif.alt = "";
        gif.setAttribute("aria-hidden", "true");
        tile.appendChild(gif);
      }
      gif.src = gifSrc;
    } else if (gif) {
      gif.remove();
    }
  });
}

function getScenario(scenarioId) {
  return state.app?.scenarios?.find((item) => item.id === scenarioId) ?? null;
}

function showMenu() {
  state.scenario = null;
  state.hotspots = [];
  state.activeHotspotId = null;
  closeMediaModal();
  els.menuScreen.hidden = false;
  els.viewerScreen.hidden = true;
  els.backToMenu.hidden = true;
  els.toggleHotspots.hidden = true;
  els.restartButton.hidden = true;
  els.moduleTitle.textContent = state.app?.menuTitle ?? "Interactive Training Menu";
  if (!state.menuStarted) {
    syncAttractorPlayback(true);
  }
}

async function loadScenario(scenarioId) {
  const scenario = getScenario(scenarioId);
  if (!scenario) {
    return;
  }

  state.scenario = scenario;
  state.hotspots = scenario.hotspots ?? [];
  resetScenarioState();
  renderScenarioScaffold();
  els.menuScreen.hidden = true;
  els.viewerScreen.hidden = false;
  els.backToMenu.hidden = false;
  els.toggleHotspots.hidden = false;
  els.restartButton.hidden = false;
  syncAttractorPlayback(false);

  try {
    await loadPanorama();
    renderHotspotList();
    renderContentPanel();
    updateProgress();
    updateHotspots();
  } catch (error) {
    console.error(error);
  }
}

function syncAttractorPlayback(shouldPlay) {
  if (!els.menuAttractor) {
    return;
  }

  if (shouldPlay) {
    const playPromise = els.menuAttractor.play();
    if (playPromise && typeof playPromise.catch === "function") {
      playPromise.catch(() => {});
    }
    return;
  }

  els.menuAttractor.pause();
  els.menuAttractor.currentTime = 0;
}

function startExperience() {
  if (state.menuStarted) {
    return;
  }
  state.menuStarted = true;
  if (els.introScreen) {
    els.introScreen.classList.add("is-dismissed");
    els.introScreen.setAttribute("aria-hidden", "true");
    window.setTimeout(() => {
      els.introScreen.remove();
    }, 240);
  }
  syncAttractorPlayback(false);
}

function resetScenarioState() {
  state.activeHotspotId = null;
  state.completed.clear();
  state.quizAnswers.clear();
  state.hotspotsVisible = true;
  state.viewYaw = 0;
  state.viewPitch = 0;
  els.toggleHotspots.textContent = "Hide Hotspots";
  els.hotspotLayer.classList.remove("is-hidden");
  closeMediaModal();
}

function renderScenarioScaffold() {
  const title = state.scenario?.title ?? "Scenario";
  document.title = `${title} | 360 Training Prototype`;
  els.moduleTitle.textContent = title;
  els.sceneReadout.textContent = "Drag to look around";
  els.lessonStatus.textContent = "Loading panorama";
}

function loadPanorama() {
  return new Promise((resolve, reject) => {
    const src = state.scenario?.media?.src ?? "";
    const image = new Image();
    image.onload = () => {
      els.lessonStatus.textContent = "Scene ready";
      els.emptyState.hidden = true;
      els.panoramaSurface.style.backgroundImage = `url("${src}")`;
      updatePanoramaView();
      updateHotspots();
      resolve();
    };
    image.onerror = () => {
      els.lessonStatus.textContent = "Media missing";
      els.emptyState.hidden = false;
      reject(new Error("Panorama failed to load"));
    };
    image.src = src;
  });
}

function toggleHotspots() {
  state.hotspotsVisible = !state.hotspotsVisible;
  els.toggleHotspots.textContent = state.hotspotsVisible ? "Hide Hotspots" : "Show Hotspots";
  els.hotspotLayer.classList.toggle("is-hidden", !state.hotspotsVisible);
}

function restartScenario() {
  if (!state.scenario) {
    return;
  }
  resetScenarioState();
  els.lessonStatus.textContent = "Scene ready";
  updatePanoramaView();
  renderHotspotList();
  renderContentPanel();
  updateProgress();
  updateHotspots();
}

function updateHotspots() {
  const activeIds = new Set(state.hotspots.map((hotspot) => hotspot.id));

  for (const existing of Array.from(els.hotspotLayer.children)) {
    if (!activeIds.has(existing.dataset.hotspotId)) {
      existing.remove();
    }
  }

  for (const hotspot of state.hotspots) {
    let button = els.hotspotLayer.querySelector(`[data-hotspot-id="${hotspot.id}"]`);
    if (!button) {
      button = document.createElement("button");
      button.type = "button";
      button.className = "hotspot";
      button.dataset.hotspotId = hotspot.id;
      button.innerHTML = `
        <span class="hotspot-icon" aria-hidden="true">+</span>
        <span class="visually-hidden hotspot-label"></span>
      `;
      button.addEventListener("click", () => activateHotspot(hotspot.id));
      els.hotspotLayer.appendChild(button);
    }

    button.title = hotspot.label;
    button.setAttribute("aria-label", hotspot.label);
    const label = button.querySelector(".hotspot-label");
    if (label) {
      label.textContent = hotspot.label;
    }
    const icon = button.querySelector(".hotspot-icon");
    const hasVideo = hotspot.content?.media?.type === "video" && hotspot.content?.media?.src;
    button.classList.toggle("hotspot-video", Boolean(hasVideo));
    if (icon) {
      icon.textContent = hasVideo ? "▶" : "+";
    }

    const projected = projectYawPitch(hotspot.yaw, hotspot.pitch);
    if (!projected.visible) {
      button.style.opacity = "0";
      button.style.pointerEvents = "none";
      continue;
    }

    button.style.left = `${projected.x}px`;
    button.style.top = `${projected.y}px`;
    button.style.opacity = state.hotspotsVisible ? "1" : "0";
    button.style.pointerEvents = state.hotspotsVisible ? "auto" : "none";
    button.classList.toggle("is-active", hotspot.id === state.activeHotspotId);
    button.classList.toggle("is-complete", state.completed.has(hotspot.id));
  }
}

function projectYawPitch(yaw = 0, pitch = 0) {
  const width = els.viewerStage.clientWidth;
  const height = els.viewerStage.clientHeight;
  const relativeYaw = normalizeAngle(yaw - state.viewYaw);
  const verticalFov = HORIZONTAL_FOV * (height / Math.max(width, 1));
  const relativePitch = pitch - state.viewPitch;

  if (Math.abs(relativeYaw) > HORIZONTAL_FOV / 2 || Math.abs(relativePitch) > verticalFov / 2) {
    return { x: 0, y: 0, visible: false };
  }

  const normalizedX = 0.5 + relativeYaw / HORIZONTAL_FOV;
  const normalizedY = 0.5 - relativePitch / verticalFov;

  return {
    x: normalizedX * width,
    y: normalizedY * height,
    visible: true,
  };
}

function updatePanoramaView() {
  const width = els.viewerStage.clientWidth;
  const height = els.viewerStage.clientHeight;
  if (!width || !height || !state.scenario) {
    return;
  }

  const backgroundWidth = width * ((Math.PI * 2) / HORIZONTAL_FOV);
  const backgroundHeight = backgroundWidth / 2;
  const centerX = ((((state.viewYaw + Math.PI) / (Math.PI * 2)) % 1) + 1) % 1 * backgroundWidth;
  const centerY = (0.5 - state.viewPitch / Math.PI) * backgroundHeight;
  const offsetX = centerX - width / 2;
  const offsetY = centerY - height / 2;

  els.panoramaSurface.style.backgroundSize = `${backgroundWidth}px ${backgroundHeight}px`;
  els.panoramaSurface.style.backgroundPosition = `${-offsetX}px ${-offsetY}px`;
}

function onPointerDown(event) {
  if (!state.scenario || event.target.closest(".hotspot")) {
    return;
  }

  state.drag.active = true;
  state.drag.startX = event.clientX;
  state.drag.startY = event.clientY;
  state.drag.originYaw = state.viewYaw;
  state.drag.originPitch = state.viewPitch;
  els.viewerStage.classList.add("is-dragging");
}

function onPointerMove(event) {
  if (!state.drag.active || !state.scenario) {
    return;
  }

  const width = els.viewerStage.clientWidth || 1;
  const height = els.viewerStage.clientHeight || 1;
  const deltaX = event.clientX - state.drag.startX;
  const deltaY = event.clientY - state.drag.startY;

  state.viewYaw = normalizeAngle(state.drag.originYaw - (deltaX / width) * HORIZONTAL_FOV);
  state.viewPitch = clamp(
    state.drag.originPitch + (deltaY / height) * HORIZONTAL_FOV,
    -MAX_PITCH,
    MAX_PITCH
  );

  updatePanoramaView();
  updateHotspots();
}

function onPointerUp() {
  state.drag.active = false;
  els.viewerStage.classList.remove("is-dragging");
}

function onKeyDown(event) {
  if (event.key === "Escape") {
    closeMediaModal();
  }
}

function normalizeAngle(angle) {
  let result = angle;
  while (result <= -Math.PI) {
    result += Math.PI * 2;
  }
  while (result > Math.PI) {
    result -= Math.PI * 2;
  }
  return result;
}

function clamp(value, min, max) {
  return Math.min(Math.max(value, min), max);
}

function activateHotspot(hotspotId) {
  const hotspot = state.hotspots.find((item) => item.id === hotspotId);
  if (!hotspot) {
    return;
  }

  state.activeHotspotId = hotspotId;
  renderHotspotList();
  renderContentPanel();
  updateHotspots();

  if (hotspot.content?.media?.autoOpen) {
    openMediaModal(hotspot);
  }
}

function renderHotspotList() {
  els.hotspotList.innerHTML = "";

  if (!state.hotspots.length) {
    els.hotspotList.innerHTML = "<p class='muted'>No learning points configured yet.</p>";
    return;
  }

  for (const hotspot of state.hotspots) {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "hotspot-list-item";
    if (hotspot.id === state.activeHotspotId) {
      button.classList.add("is-active");
    }
    if (state.completed.has(hotspot.id)) {
      button.classList.add("is-complete");
    }
    button.addEventListener("click", () => activateHotspot(hotspot.id));
    button.innerHTML = `
      <span class="hotspot-list-title">${hotspot.label}</span>
      <span class="hotspot-list-meta">${hotspot.category ?? "Learning point"}</span>
    `;
    els.hotspotList.appendChild(button);
  }
}

function renderContentPanel() {
  const hotspot = state.hotspots.find((item) => item.id === state.activeHotspotId);

  if (!hotspot) {
    els.contentKicker.textContent = "Choose a point in the scene.";
    els.contentPanel.innerHTML = `
      <div class="placeholder-copy">
        <img class="content-gif" src="./assets/gifs/Look_Around.gif" alt="" aria-hidden="true" />
        <h2>Awaiting interaction</h2>
        <p>Select a hotspot in the scene or from the list to open the linked training content.</p>
      </div>
    `;
    return;
  }

  els.contentKicker.textContent = hotspot.category ?? "Learning point";
  const content = hotspot.content ?? {};

  if (content.type === "quiz") {
    renderQuizPanel(hotspot);
    return;
  }

  const body = Array.isArray(content.body) ? content.body : [];
  const bulletList = body.map((item) => `<li>${item}</li>`).join("");
  const hasMedia = content.media?.type === "video" && content.media?.src;
  const gifSrc = getHotspotGif(hotspot);

  els.contentPanel.innerHTML = `
    <div class="content-meta">${hotspot.label}</div>
    ${gifSrc ? `<img class="content-gif" src="${gifSrc}" alt="" aria-hidden="true" />` : ""}
    <h2>${content.title ?? hotspot.label}</h2>
    <p>${content.summary ?? ""}</p>
    ${bulletList ? `<ul>${bulletList}</ul>` : ""}
    <div class="content-actions">
      ${hasMedia ? `<button id="watch-hotspot-media" class="button" type="button">Watch Clip</button>` : ""}
      <button id="complete-hotspot" class="button button-primary" type="button">Mark complete</button>
    </div>
  `;

  els.contentPanel.querySelector("#watch-hotspot-media")?.addEventListener("click", () => {
    openMediaModal(hotspot);
  });
  els.contentPanel.querySelector("#complete-hotspot")?.addEventListener("click", () => {
    state.completed.add(hotspot.id);
    renderHotspotList();
    renderContentPanel();
    updateHotspots();
    updateProgress();
  });
}

function renderQuizPanel(hotspot) {
  const content = hotspot.content ?? {};
  const selectedAnswer = state.quizAnswers.get(hotspot.id);
  const options = (content.options ?? [])
    .map((option, index) => {
      let extraClass = "";
      if (selectedAnswer === index) {
        extraClass = option.correct ? "is-correct" : "is-wrong";
      }
      return `<button class="quiz-option ${extraClass}" type="button" data-option-index="${index}">${option.label}</button>`;
    })
    .join("");

  const feedback =
    typeof selectedAnswer === "number"
      ? content.options?.[selectedAnswer]?.feedback ?? "Answer recorded."
      : "Choose the best response to continue.";

  els.contentPanel.innerHTML = `
    <div class="content-meta">${hotspot.label}</div>
    <img class="content-gif" src="./assets/gifs/Quiz.gif" alt="" aria-hidden="true" />
    <h2>${content.title ?? hotspot.label}</h2>
    <p>${content.prompt ?? ""}</p>
    <div class="quiz-options">${options}</div>
    <div class="quiz-feedback">${feedback}</div>
  `;

  els.contentPanel.querySelectorAll("[data-option-index]").forEach((button) => {
    button.addEventListener("click", () => {
      const optionIndex = Number(button.dataset.optionIndex);
      state.quizAnswers.set(hotspot.id, optionIndex);
      if (content.options?.[optionIndex]?.correct) {
        state.completed.add(hotspot.id);
      }
      renderHotspotList();
      renderQuizPanel(hotspot);
      updateProgress();
      updateHotspots();
    });
  });
}

function getHotspotGif(hotspot) {
  if (hotspot.id === "hazard-zone") {
    return "./assets/gifs/Hazard.gif";
  }

  if (hotspot.category === "Observation") {
    return "./assets/gifs/Investigate.gif";
  }

  if (hotspot.category === "Procedure") {
    return "./assets/gifs/Action.gif";
  }

  return "";
}

function updateProgress() {
  const total = state.hotspots.length;
  const completed = state.completed.size;
  const ratio = total ? (completed / total) * 100 : 0;
  els.progressText.textContent = `${completed} of ${total} completed`;
  els.progressBar.style.width = `${ratio}%`;
}

function openMediaModal(hotspot) {
  const media = hotspot.content?.media;
  if (!media || media.type !== "video" || !media.src) {
    return;
  }

  els.mediaTitle.textContent = media.title ?? hotspot.label;
  els.mediaCaption.textContent = media.caption ?? "";
  els.mediaVideo.src = media.src;
  els.mediaModal.hidden = false;
  document.body.style.overflow = "hidden";

  const playPromise = els.mediaVideo.play();
  if (playPromise?.catch) {
    playPromise.catch(() => {});
  }
}

function closeMediaModal() {
  if (els.mediaModal.hidden) {
    return;
  }

  els.mediaVideo.pause();
  els.mediaVideo.removeAttribute("src");
  els.mediaVideo.load();
  els.mediaModal.hidden = true;
  document.body.style.overflow = "";
}

init();
