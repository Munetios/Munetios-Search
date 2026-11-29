(() => {
  "use strict";

  const launcher = document.querySelector(".mu-app-launcher");
  const grids = [...launcher.querySelectorAll("[data-app-grid]")];
  const tiles = [...launcher.querySelectorAll("[data-app]")].map((tile) => {
    const link = tile.querySelector("a");
    const label = link.querySelector("[data-label]");
    return { tile, link, label, name: label.textContent, id: tile.dataset.app };
  });
  const search = document.getElementById("searchApps");
  const empty = document.getElementById("launcherEmpty");
  const translations = window.MunetiosLauncherTranslations;
  const orderKey = "munetiosAppOrder";
  const preview = launcher.hasAttribute("data-app-preview");
  let dragging = null;
  let dropTarget = null;
  let schoolMode = false;

  if (window.top !== window.self) launcher.dataset.embedded = "";

  function readSetting(key) {
    try { return localStorage.getItem(key); }
    catch { return null; }
  }

  function loadAppOrder() {
    if (preview) return;
    const identities = new Map(tiles.map(({ id, tile }) => [id, tile]));
    for (const { link, tile } of tiles) identities.set(link.href, tile);
    identities.set("https://calendar.munetios.com/new/meals", identities.get("meals"));
    identities.set("https://calendar.munetios.com/new/meals/", identities.get("meals"));

    let order;
    try { order = JSON.parse(readSetting(orderKey)); }
    catch { return; }
    if (!Array.isArray(order)) return;

    const restored = new Set();
    grids.forEach((grid, index) => {
      if (!Array.isArray(order[index])) return;
      const list = document.createDocumentFragment();
      for (const identity of order[index]) {
        const tile = identities.get(identity);
        if (!tile || restored.has(tile)) continue;
        restored.add(tile);
        list.append(tile);
      }
      grid.prepend(list);
    });
  }

  function saveAppOrder() {
    if (preview) return;
    const order = grids.map((grid) => [...grid.children].map((tile) => tile.dataset.app));
    try { localStorage.setItem(orderKey, JSON.stringify(order)); }
    catch {}
  }

  function normalize(text) {
    return text.normalize("NFKD").replace(/(\p{Script=Latin})\p{Mark}+/gu, "$1").toLowerCase();
  }

  function filter() {
    const terms = normalize(search.value).trim().split(/\s+/).filter(Boolean);
    let hasResults = false;
    for (const { id, tile, searchText } of tiles) {
      const matches = !(schoolMode && id === "ai") && terms.every((term) => searchText.includes(term));
      tile.hidden = !matches;
      hasResults ||= matches;
    }
    for (const grid of grids) {
      grid.hidden = !dragging && !Array.from(grid.children).some((tile) => !tile.hidden);
    }
    empty.hidden = hasResults;
  }

  function localize() {
    let locale = "en";
    try { [locale] = Intl.getCanonicalLocales(readSetting("munetiosLanguage") || navigator.language || "en"); }
    catch {}
    const base = locale.split("-")[0];
    const regional = (base === "pt" && locale === "pt") ? "pt-BR" : locale;
    const labels = { ...translations.en, ...translations[base], ...translations[regional] };
    document.documentElement.lang = Object.hasOwn(translations, base) ? locale : "en";
    document.documentElement.dir = base === "ar" ? "rtl" : "ltr";
    document.title = labels.title;
    document.getElementById("launcherTitle").textContent = labels.title;
    document.getElementById("searchLabel").textContent = labels.searchPlaceholder;
    search.placeholder = labels.searchPlaceholder;
    empty.textContent = labels.empty;
    grids[0].setAttribute("aria-label", labels.apps);
    grids[1]?.setAttribute("aria-label", labels.moreApps);

    for (const app of tiles) {
      app.label.textContent = labels[app.id] || app.name;
      const translatedNames = Object.values(translations).map((catalog) => catalog[app.id]).filter(Boolean);
      app.searchText = normalize([app.label.textContent, app.name, ...translatedNames, app.tile.dataset.keywords, new URL(app.link.href).hostname].join(" "));
    }
  }

  function refreshPreferences() {
    let parentSchoolMode = false;
    try { parentSchoolMode = window.top.localStorage.getItem("schoolMode") === "true"; }
    catch {}
    schoolMode = parentSchoolMode || readSetting("schoolMode") === "true";
    localize();
    filter();
  }

  function highlightDropTarget(tile) {
    if (dropTarget === tile) return;
    dropTarget?.classList.remove("is-drop-target");
    dropTarget = tile;
    dropTarget?.classList.add("is-drop-target");
  }

  function finishDrag() {
    if (!dragging) return;
    dragging.classList.remove("is-dragging");
    dragging = null;
    highlightDropTarget(null);
    for (const grid of grids) grid.classList.remove("is-reordering");
    filter();
  }

  for (const { tile, id } of tiles) {
    tile.addEventListener("dragstart", (event) => {
      dragging = tile;
      event.dataTransfer.effectAllowed = "move";
      event.dataTransfer.setData("text/plain", id);
      tile.classList.add("is-dragging");
      for (const grid of grids) grid.classList.add("is-reordering");
      filter();
    });
    tile.addEventListener("dragend", finishDrag);
  }

  for (const grid of grids) {
    grid.addEventListener("dragover", (event) => {
      if (!dragging) return;
      event.preventDefault();
      event.dataTransfer.dropEffect = "move";
      const target = event.target.closest("[data-app]");
      highlightDropTarget(target === dragging ? null : target);
    });

    grid.addEventListener("drop", (event) => {
      if (!dragging) return;
      event.preventDefault();
      const target = event.target.closest("[data-app]");
      if (!target) {
        grid.append(dragging);
      } else if (target !== dragging) {
        const bounds = target.getBoundingClientRect();
        const isRtl = document.documentElement.dir === "rtl";
        const isAfter = event.clientX > bounds.left + bounds.width / 2;
        grid.insertBefore(dragging, isAfter !== isRtl ? target.nextElementSibling : target);
      }
      saveAppOrder();
      finishDrag();
    });
  }

  search.addEventListener("input", filter);
  window.addEventListener("storage", (event) => {
    if (!event.key || event.key === "munetiosLanguage" || event.key === "schoolMode") refreshPreferences();
  });
  window.addEventListener("pageshow", refreshPreferences);
  loadAppOrder();
  refreshPreferences();
})();
