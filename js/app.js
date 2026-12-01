(() => {
  "use strict";

  /* ---------- translation dictionaries (dataset values are English) ---------- */
  const BODY_PART_ES = {
    "waist":"Cintura","upper arms":"Brazos (sup.)","upper legs":"Piernas (sup.)",
    "back":"Espalda","chest":"Pecho","shoulders":"Hombros","lower legs":"Piernas (inf.)",
    "lower arms":"Antebrazos","cardio":"Cardio","neck":"Cuello"
  };
  const EQUIPMENT_ES = {
    "body weight":"Peso corporal","dumbbell":"Mancuerna","cable":"Polea","barbell":"Barra",
    "leverage machine":"Máquina de palanca","band":"Banda","smith machine":"Máquina Smith",
    "kettlebell":"Kettlebell","weighted":"Con peso","stability ball":"Fitball","ez barbell":"Barra Z",
    "assisted":"Asistido","sled machine":"Máquina de trineo","medicine ball":"Balón medicinal",
    "rope":"Cuerda","roller":"Rodillo","resistance band":"Banda elástica","bosu ball":"Bosu",
    "olympic barbell":"Barra olímpica","wheel roller":"Rueda abdominal",
    "upper body ergometer":"Ergómetro de brazos","skierg machine":"Máquina SkiErg","hammer":"Martillo",
    "stationary bike":"Bicicleta estática","tire":"Neumático","trap bar":"Barra hexagonal",
    "elliptical machine":"Elíptica","stepmill machine":"Escalera mecánica"
  };
  const TARGET_ES = {
    "abs":"Abdominales","pectorals":"Pectorales","biceps":"Bíceps","glutes":"Glúteos",
    "delts":"Deltoides","triceps":"Tríceps","upper back":"Espalda alta","lats":"Dorsales",
    "calves":"Pantorrillas","quads":"Cuádriceps","forearms":"Antebrazos",
    "cardiovascular system":"Sist. cardiovascular","hamstrings":"Isquiotibiales","spine":"Columna",
    "traps":"Trapecios","adductors":"Aductores","serratus anterior":"Serrato anterior",
    "abductors":"Abductores","levator scapulae":"Elevador escápula"
  };
  const LANGS = [
    {code:"es", flag:"🇪🇸"}, {code:"en", flag:"🇬🇧"}, {code:"it", flag:"🇮🇹"},
    {code:"tr", flag:"🇹🇷"}, {code:"ru", flag:"🇷🇺"}, {code:"zh", flag:"🇨🇳"},
    {code:"hi", flag:"🇮🇳"}, {code:"pl", flag:"🇵🇱"}, {code:"ko", flag:"🇰🇷"}
  ];
  const t = (dict, key) => dict[key] || key;

  /* ---------- state ---------- */
  const state = {
    all: [],
    filtered: [],
    search: "",
    bodyPart: null,
    equipment: null,
    target: null,
    tab: "explore",
    favorites: new Set(JSON.parse(localStorage.getItem("rutina_favs") || "[]")),
    detailLang: "es",
    pageSize: 30,
    shown: 30,
    pendingFilters: {}
  };

  const $ = (sel) => document.querySelector(sel);
  const grid = $("#grid");
  const loader = $("#loader");
  const resultMeta = $("#resultMeta");
  const emptyState = $("#emptyState");
  const sentinel = $("#loadSentinel");
  const toast = $("#toast");

  function showToast(msg){
    toast.textContent = msg;
    toast.hidden = false;
    requestAnimationFrame(() => toast.classList.add("show"));
    clearTimeout(showToast._t);
    showToast._t = setTimeout(() => {
      toast.classList.remove("show");
      setTimeout(() => { toast.hidden = true; }, 200);
    }, 2200);
  }

  /* ---------- theme ---------- */
  const THEME_KEY = "atlas_theme";
  function applyTheme(theme){
    document.documentElement.setAttribute("data-theme", theme);
    $("#themeIconSun").hidden = theme === "dark";
    $("#themeIconMoon").hidden = theme !== "dark";
    const meta = $("#themeColorMeta");
    if(meta) meta.setAttribute("content", theme === "dark" ? "#15171B" : "#ECEEE9");
  }
  function initTheme(){
    const saved = localStorage.getItem(THEME_KEY);
    const theme = saved || (matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light");
    applyTheme(theme);
  }
  initTheme();
  $("#themeBtn").addEventListener("click", () => {
    const next = document.documentElement.getAttribute("data-theme") === "dark" ? "light" : "dark";
    localStorage.setItem(THEME_KEY, next);
    applyTheme(next);
  });

  /* ---------- install banner ---------- */
  const INSTALL_DISMISS_KEY = "atlas_install_dismissed";
  const installBanner = $("#installBanner");
  let deferredInstallPrompt = null;
  window.addEventListener("beforeinstallprompt", (ev) => {
    ev.preventDefault();
    deferredInstallPrompt = ev;
    const dismissed = localStorage.getItem(INSTALL_DISMISS_KEY);
    const standalone = matchMedia("(display-mode: standalone)").matches || navigator.standalone;
    if(!dismissed && !standalone) installBanner.hidden = false;
  });
  $("#installBtn").addEventListener("click", async () => {
    if(!deferredInstallPrompt) return;
    installBanner.hidden = true;
    deferredInstallPrompt.prompt();
    await deferredInstallPrompt.userChoice;
    deferredInstallPrompt = null;
  });
  $("#installDismiss").addEventListener("click", () => {
    installBanner.hidden = true;
    localStorage.setItem(INSTALL_DISMISS_KEY, "1");
  });
  window.addEventListener("appinstalled", () => {
    installBanner.hidden = true;
    deferredInstallPrompt = null;
  });

  function saveFavs(){
    localStorage.setItem("rutina_favs", JSON.stringify([...state.favorites]));
    updateFavCount();
  }
  function updateFavCount(){
    const c = state.favorites.size;
    const el = $("#favCount");
    el.hidden = c === 0;
    el.textContent = c > 99 ? "99+" : c;
  }

  /* ---------- load data ---------- */
  fetch("data/exercises.json")
    .then(r => {
      if(!r.ok) throw new Error("HTTP " + r.status);
      return r.json();
    })
    .then(data => {
      state.all = data;
      buildChips();
      applyFilters();
      loader.hidden = true;
      updateFavCount();
      const sharedId = new URLSearchParams(location.search).get("ejercicio");
      if(sharedId){
        const found = state.all.find(e => String(e.id) === String(sharedId));
        if(found) openDetail(found);
      }
    })
    .catch(err => {
      loader.querySelector("p").textContent = "No se pudo cargar data/exercises.json";
      console.error(err);
    });

  /* ---------- chip builders ---------- */
  function uniqueSorted(field){
    return [...new Set(state.all.map(e => e[field]))].sort();
  }

  function buildChips(){
    // quick body-part chip row under search
    const chipScroll = $("#chipScroll");
    const bodyParts = uniqueSorted("body_part");
    chipScroll.innerHTML = "";
    const allChip = makeChip("Todos", state.bodyPart === null, () => {
      state.bodyPart = null; state.shown = state.pageSize; applyFilters(); syncChipRow();
    });
    chipScroll.appendChild(allChip);
    bodyParts.forEach(bp => {
      chipScroll.appendChild(makeChip(t(BODY_PART_ES, bp), state.bodyPart === bp, () => {
        state.bodyPart = state.bodyPart === bp ? null : bp;
        state.shown = state.pageSize; applyFilters(); syncChipRow();
      }));
    });

    // filter sheet chip grids
    fillChipGrid("#bodyPartChips", bodyParts, BODY_PART_ES, "bodyPart");
    fillChipGrid("#equipmentChips", uniqueSorted("equipment"), EQUIPMENT_ES, "equipment");
    fillChipGrid("#targetChips", uniqueSorted("target"), TARGET_ES, "target");
  }

  function makeChip(label, active, onClick){
    const b = document.createElement("button");
    b.className = "chip" + (active ? " active" : "");
    b.textContent = label;
    b.addEventListener("click", onClick);
    return b;
  }

  function fillChipGrid(sel, values, dict, key){
    const container = $(sel);
    container.innerHTML = "";
    values.forEach(v => {
      const active = state.pendingFilters[key] === v;
      container.appendChild(makeChip(t(dict, v), active, () => {
        state.pendingFilters[key] = state.pendingFilters[key] === v ? null : v;
        fillChipGrid(sel, values, dict, key);
      }));
    });
  }

  function syncChipRow(){
    const bodyParts = uniqueSorted("body_part");
    const chipScroll = $("#chipScroll");
    [...chipScroll.children].forEach((c, i) => {
      if(i === 0){ c.classList.toggle("active", state.bodyPart === null); }
      else{ c.classList.toggle("active", bodyParts[i-1] === state.bodyPart); }
    });
  }

  /* ---------- filtering ---------- */
  function applyFilters(){
    const q = state.search.trim().toLowerCase();
    state.filtered = state.all.filter(e => {
      if(state.tab === "favorites" && !state.favorites.has(e.id)) return false;
      if(state.bodyPart && e.body_part !== state.bodyPart) return false;
      if(state.equipment && e.equipment !== state.equipment) return false;
      if(state.target && e.target !== state.target) return false;
      if(q && !e.name.toLowerCase().includes(q)) return false;
      return true;
    });
    renderGrid();
    updateFilterBadge();
  }

  function updateFilterBadge(){
    const n = [state.bodyPart, state.equipment, state.target].filter(Boolean).length;
    const badge = $("#filterBadge");
    badge.hidden = n === 0;
    badge.textContent = n;
  }

  /* ---------- render grid ---------- */
  function renderGrid(){
    grid.innerHTML = "";
    const list = state.filtered.slice(0, state.shown);
    resultMeta.textContent = state.filtered.length === 0
      ? ""
      : `${state.filtered.length} ejercicio${state.filtered.length === 1 ? "" : "s"}`;
    emptyState.hidden = state.filtered.length !== 0;
    if(state.tab === "favorites" && state.filtered.length === 0){
      $("#emptyStateText").innerHTML = "Aún no tienes favoritos.<br>Toca el corazón en cualquier ejercicio.";
      $("#emptyClearBtn").hidden = true;
    } else {
      $("#emptyStateText").innerHTML = "No hay ejercicios que coincidan.<br>Prueba a limpiar algún filtro.";
      $("#emptyClearBtn").hidden = false;
    }

    if(state.tab === "favorites" && state.filtered.length > 0){
      grid.classList.add("grouped");
      grid.appendChild(buildFavoriteGroups(state.filtered));
      return;
    }
    grid.classList.remove("grouped");

    const frag = document.createDocumentFragment();
    list.forEach(e => frag.appendChild(buildCard(e)));
    grid.appendChild(frag);
  }

  function buildFavoriteGroups(list){
    const groups = {};
    list.forEach(e => { (groups[e.body_part] = groups[e.body_part] || []).push(e); });
    const sortedKeys = Object.keys(groups).sort((a, b) =>
      t(BODY_PART_ES, a).localeCompare(t(BODY_PART_ES, b), "es")
    );
    const frag = document.createDocumentFragment();
    sortedKeys.forEach(key => {
      const section = document.createElement("div");
      section.className = "fav-group";
      const header = document.createElement("h3");
      header.className = "fav-group-header";
      header.textContent = `${t(BODY_PART_ES, key)} · ${groups[key].length}`;
      const subgrid = document.createElement("div");
      subgrid.className = "grid";
      groups[key].forEach(e => subgrid.appendChild(buildCard(e)));
      section.appendChild(header);
      section.appendChild(subgrid);
      frag.appendChild(section);
    });
    return frag;
  }

  function buildCard(e){
    const card = document.createElement("div");
    card.className = "card";
    card.dataset.id = e.id;

    const isFav = state.favorites.has(e.id);
    card.innerHTML = `
      <div class="card-media">
        <img src="images/${e.image.split('/').pop()}" alt="${escapeHtml(e.name)}" loading="lazy">
        <button class="card-fav" aria-label="Favorito" data-fav="${e.id}">
          <svg viewBox="0 0 24 24" width="14" height="14">
            <path d="M12 20s-7.5-4.6-10-9.3C.4 7 2 3.5 5.6 3c2-.3 3.8.7 6.4 3 2.6-2.3 4.4-3.3 6.4-3C22 3.5 23.6 7 22 10.7 19.5 15.4 12 20 12 20z"
              stroke="currentColor" stroke-width="1.8" fill="${isFav ? 'currentColor' : 'none'}"/>
          </svg>
        </button>
        <span class="card-id">#${e.id}</span>
      </div>
      <div class="card-body">
        <div class="card-name">${escapeHtml(e.name)}</div>
        <div class="card-target">${escapeHtml(t(TARGET_ES, e.target))}</div>
      </div>
    `;
    card.querySelector(".card-fav").addEventListener("click", (ev) => {
      ev.stopPropagation();
      toggleFav(e.id);
      ev.currentTarget.querySelector("path").setAttribute("fill", state.favorites.has(e.id) ? "currentColor" : "none");
      if(state.tab === "favorites") applyFilters();
    });
    card.addEventListener("click", () => openDetail(e));
    return card;
  }

  function toggleFav(id){
    if(state.favorites.has(id)) state.favorites.delete(id);
    else state.favorites.add(id);
    saveFavs();
  }

  function escapeHtml(s){
    return s.replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
  }

  /* ---------- infinite scroll ---------- */
  const io = new IntersectionObserver((entries) => {
    if(entries[0].isIntersecting && state.shown < state.filtered.length){
      state.shown += state.pageSize;
      renderGrid();
    }
  }, { rootMargin: "400px" });
  io.observe(sentinel);

  /* ---------- search ---------- */
  const searchInput = $("#searchInput");
  const clearSearch = $("#clearSearch");
  let searchTimer;
  searchInput.addEventListener("input", () => {
    clearSearch.hidden = searchInput.value.length === 0;
    clearTimeout(searchTimer);
    searchTimer = setTimeout(() => {
      state.search = searchInput.value;
      state.shown = state.pageSize;
      applyFilters();
    }, 150);
  });
  clearSearch.addEventListener("click", () => {
    searchInput.value = "";
    clearSearch.hidden = true;
    state.search = "";
    state.shown = state.pageSize;
    applyFilters();
  });

  /* ---------- tabs ---------- */
  $("#tabbar").addEventListener("click", (ev) => {
    const btn = ev.target.closest(".tab-item");
    if(!btn) return;
    state.tab = btn.dataset.tab;
    state.shown = state.pageSize;
    [...$("#tabbar").children].forEach(c => c.classList.toggle("active", c === btn));
    applyFilters();
    $("#mainContent").scrollIntoView({behavior:"instant"});
  });

  /* ---------- filter sheet ---------- */
  const filterOverlay = $("#filterOverlay");
  $("#filterBtn").addEventListener("click", () => {
    state.pendingFilters = { bodyPart: state.bodyPart, equipment: state.equipment, target: state.target };
    buildChips();
    filterOverlay.hidden = false;
  });
  filterOverlay.addEventListener("click", (ev) => {
    if(ev.target === filterOverlay) filterOverlay.hidden = true;
  });
  $("#resetFiltersBtn").addEventListener("click", () => {
    state.pendingFilters = { bodyPart:null, equipment:null, target:null };
    buildChips();
  });
  $("#applyFiltersBtn").addEventListener("click", () => {
    state.bodyPart = state.pendingFilters.bodyPart || null;
    state.equipment = state.pendingFilters.equipment || null;
    state.target = state.pendingFilters.target || null;
    state.shown = state.pageSize;
    filterOverlay.hidden = true;
    buildChips();
    applyFilters();
  });
  $("#emptyClearBtn").addEventListener("click", () => {
    state.bodyPart = state.equipment = state.target = null;
    state.search = "";
    searchInput.value = "";
    clearSearch.hidden = true;
    state.shown = state.pageSize;
    buildChips();
    applyFilters();
  });

  /* ---------- detail sheet ---------- */
  const detailOverlay = $("#detailOverlay");
  let currentExercise = null;

  function openDetail(e){
    currentExercise = e;
    $("#detailId").textContent = "#" + e.id;
    $("#detailName").textContent = e.name;
    $("#detailGif").src = "videos/" + e.gif_url.split("/").pop();
    $("#detailGif").alt = e.name;

    $("#detailTags").innerHTML = `
      <span class="tag body">${escapeHtml(t(BODY_PART_ES, e.body_part))}</span>
      <span class="tag target">${escapeHtml(t(TARGET_ES, e.target))}</span>
      <span class="tag equipment">${escapeHtml(t(EQUIPMENT_ES, e.equipment))}</span>
    `;

    const secWrap = $("#secondarySection");
    if(e.secondary_muscles && e.secondary_muscles.length){
      secWrap.hidden = false;
      $("#secondaryTags").innerHTML = e.secondary_muscles
        .map(m => `<span class="tag body">${escapeHtml(t(TARGET_ES, m))}</span>`)
        .join("");
    } else {
      secWrap.hidden = true;
    }

    buildLangRow(e);
    renderSteps(e);
    updateFavIcon();
    detailOverlay.hidden = false;
  }

  function buildLangRow(e){
    const row = $("#langRow");
    row.innerHTML = "";
    const available = LANGS.filter(l => e.instruction_steps && e.instruction_steps[l.code]);
    available.forEach(l => {
      const b = document.createElement("button");
      b.className = "lang-btn" + (l.code === state.detailLang ? " active" : "");
      b.textContent = `${l.flag} ${l.code.toUpperCase()}`;
      b.addEventListener("click", () => {
        state.detailLang = l.code;
        buildLangRow(e);
        renderSteps(e);
      });
      row.appendChild(b);
    });
  }

  function renderSteps(e){
    const stepsList = $("#detailSteps");
    let steps = (e.instruction_steps && e.instruction_steps[state.detailLang])
      || (e.instruction_steps && e.instruction_steps.en)
      || [];
    if(!steps.length && e.instructions){
      const text = e.instructions[state.detailLang] || e.instructions.en || "";
      steps = text.split(/(?<=[.!?])\s+/).filter(Boolean);
    }
    stepsList.innerHTML = steps.map((s, i) =>
      `<li><span class="step-num">${i+1}</span><span>${escapeHtml(s)}</span></li>`
    ).join("");
  }

  function updateFavIcon(){
    const favBtn = $("#detailFav");
    const active = currentExercise && state.favorites.has(currentExercise.id);
    favBtn.classList.toggle("active", !!active);
    favBtn.querySelector("path").setAttribute("fill", active ? "currentColor" : "none");
  }

  $("#detailShare").addEventListener("click", async () => {
    if(!currentExercise) return;
    const url = `${location.origin}${location.pathname}?ejercicio=${currentExercise.id}`;
    if(navigator.share){
      try{
        await navigator.share({ title: currentExercise.name, text: `Mira este ejercicio: ${currentExercise.name}`, url });
      }catch(err){ /* user cancelled share, ignore */ }
    } else {
      try{
        await navigator.clipboard.writeText(url);
        showToast("Enlace copiado");
      }catch(err){
        showToast("No se pudo copiar el enlace");
      }
    }
  });

  $("#detailFav").addEventListener("click", () => {
    if(!currentExercise) return;
    toggleFav(currentExercise.id);
    updateFavIcon();
    renderGrid();
  });
  $("#detailClose").addEventListener("click", () => { detailOverlay.hidden = true; });
  detailOverlay.addEventListener("click", (ev) => {
    if(ev.target === detailOverlay) detailOverlay.hidden = true;
  });

})();