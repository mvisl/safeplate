(() => {
  const byId = (id) => document.getElementById(id);
  const key = "safeplate.profile.v1";
  const known = new Map(catalog.map((item) => [item.id, item]));
  const catalogLanguage = /^it(?:-|$)/i.test(navigator.language) ? "it" : "en";
  const catalogName = (item) => item[catalogLanguage];
  const catalogCollator = new Intl.Collator(catalogLanguage, { sensitivity: "base" });
  const legumeGroup = { id: "legumes-group", en: "Legumes", it: "Legumi", image: "assets/kidney-beans.png" };
  const legumeNames = ["legumes", "legumi", "бобовые"];
  const companions = {
    chickpeas: [["chickpea-flour", "Check flour made from chickpeas"], ["sesame", "Often paired in hummus"]],
    "chickpea-flour": [["chickpeas", "Check whole chickpeas separately"]],
    sesame: [["chickpeas", "Often paired in hummus"]],
    wheat: [["eggs", "May be used together in breading"]],
    eggs: [["wheat", "May be used together in breading"]]
  };
  const copy = {
    en: { heading: "I have a food allergy", note: "Original wording · untranslated",
      request: "Please check the dish, including flour and coatings. Any shared frying oil, pans or utensils?" },
    it: { heading: "Ho un’allergia alimentare", note: "Nome originale · non tradotto",
      request: "Verificate il piatto, anche farina e panatura. Olio di frittura, pentole o utensili in comune?" }
  };

  let state = { ids: [], custom: [], dismissed: [], language: "it" };
  let storageAvailable = true;
  try {
    const saved = JSON.parse(localStorage.getItem(key));
    if (saved && Array.isArray(saved.ids) && Array.isArray(saved.custom)) {
      state = {
        ids: [...new Set(saved.ids.filter((id) => known.has(id)))],
        custom: [...new Set(saved.custom.filter((item) => typeof item === "string" && item.length > 0 && item.length <= 80))],
        dismissed: Array.isArray(saved.dismissed) ? saved.dismissed.filter((id) => known.has(id)) : [],
        language: saved.language === "en" ? "en" : "it"
      };
    }
  } catch { storageAvailable = false; }

  const itemKey = (item) => item.custom ? `custom:${item.en}` : `catalog:${item.id}`;
  let selectionOrder = [];
  try {
    const savedOrder = JSON.parse(localStorage.getItem(key))?.selectionOrder;
    if (Array.isArray(savedOrder)) selectionOrder = savedOrder;
  } catch { /* Older profiles can still use the order of their saved arrays. */ }

  const persist = () => {
    selectionOrder = items().map(itemKey);
    try { localStorage.setItem(key, JSON.stringify({ ...state, selectionOrder })); storageAvailable = true; }
    catch { storageAvailable = false; }
  };
  const el = (tag, value) => {
    const node = document.createElement(tag);
    if (value !== undefined) node.textContent = value;
    return node;
  };
  const hasItems = () => state.ids.length + state.custom.length > 0;
  function items() {
    const entries = new Map([
      ...state.ids.map((id) => known.get(id)),
      ...state.custom.map((name) => ({ en: name, it: name, custom: true }))
    ].map((item) => [itemKey(item), item]));
    const ordered = [];
    for (const id of selectionOrder) {
      if (!entries.has(id)) continue;
      ordered.push(entries.get(id));
      entries.delete(id);
    }
    return [...ordered, ...entries.values()];
  }
  const fold = (s) => s.normalize("NFD").replace(/\p{Diacritic}/gu, "").toLowerCase();

  function groupSeparator() {
    const separator = el("span", "|");
    separator.className = "legumes-separator";
    separator.setAttribute("aria-hidden", "true");
    return separator;
  }

  function suggestionChip() {
    const candidate = [...state.ids].reverse().flatMap((id) => companions[id] || [])
      .find(([id]) => !state.ids.includes(id) && !state.dismissed.includes(id) &&
        !state.custom.some((name) => [known.get(id).en, known.get(id).it].some((label) => fold(label) === fold(name))));
    if (!candidate) return null;
    const [id, reason] = candidate;
    const name = known.get(id).en;
    const li = el("li");
    li.className = "suggestion-chip";
    li.dataset.item = `suggestion:${id}`;
    li.title = reason;
    const add = el("button", name);
    add.type = "button";
    add.setAttribute("aria-label", "Add suggested ingredient: " + name + ". " + reason);
    const dismiss = el("button", "×");
    dismiss.type = "button";
    dismiss.setAttribute("aria-label", "Hide suggestion: " + name);
    add.onclick = () => {
      state.ids.push(id);
      persist();
      renderResults();
      updateSelection(id);
      byId("selected").querySelector(".just-added button")?.focus({preventScroll:true});
    };
    dismiss.onclick = () => {
      state.dismissed.push(id);
      persist();
      updateSelection();
      (byId("selected").querySelector(".suggestion-chip button") || byId("setup-title"))
        .focus({preventScroll:true});
    };
    li.append(add, dismiss);
    return li;
  }

  const legumesDialog = byId("legumes-dialog");
  legumesDialog.lang = catalogLanguage;
  const legumeMembers = catalog.filter((item) => legumeIDs.has(item.id))
    .sort((a, b) => catalogCollator.compare(catalogName(a), catalogName(b)));
  const legumeCopy = catalogLanguage === "it"
    ? { types: "tipi", of: "di", selected: "selezionati", all: "Seleziona tutti", none: "Deseleziona tutti", close: "Chiudi Legumi" }
    : { types: "types", of: "of", selected: "selected", all: "Select all", none: "Clear all", close: "Close Legumes" };
  const legumeCount = () => state.ids.filter((id) => legumeIDs.has(id)).length;
  const legumeStatus = (count) => `${count} ${legumeCopy.of} ${legumeMembers.length}`;

  function setLegumes(checked) {
    state.ids = checked
      ? [...new Set([...state.ids, ...legumeIDs])]
      : state.ids.filter((id) => !legumeIDs.has(id));
  }

  function syncLegumesDialog() {
    const count = legumeCount();
    byId("legumes-count").textContent = `${legumeStatus(count)} ${legumeCopy.selected}`;
    byId("legumes-all").setAttribute("aria-disabled", String(count === legumeMembers.length));
    byId("legumes-none").setAttribute("aria-disabled", String(count === 0));
    for (const input of byId("legumes-items").querySelectorAll("input")) {
      input.checked = state.ids.includes(input.value);
    }
  }

  function applyLegumesDialog() {
    persist();
    renderResults();
    updateSelection();
    syncLegumesDialog();
  }

  byId("legumes-title").textContent = catalogName(legumeGroup);
  byId("legumes-close").setAttribute("aria-label", legumeCopy.close);
  byId("legumes-close").onclick = () => legumesDialog.close();
  for (const [id, checked, label] of [
    ["legumes-all", true, legumeCopy.all], ["legumes-none", false, legumeCopy.none]
  ]) {
    const button = byId(id);
    button.textContent = label;
    button.onclick = () => {
      if (button.getAttribute("aria-disabled") === "true") return;
      setLegumes(checked);
      applyLegumesDialog();
    };
  }
  for (const item of legumeMembers) {
    const entry = el("li");
    const label = el("label");
    const check = el("input");
    check.type = "checkbox";
    check.value = item.id;
    check.onchange = () => {
      state.ids = check.checked ? [...state.ids, item.id] : state.ids.filter((id) => id !== item.id);
      applyLegumesDialog();
    };
    const artwork = ingredientArt(item);
    if (!item.image) artwork.classList.add("legume-art-fallback");
    label.append(artwork, el("span", catalogName(item)), check);
    entry.append(label);
    byId("legumes-items").append(entry);
  }
  legumesDialog.addEventListener("close", () => {
    const target = byId("legumes-chip") || byId("results").querySelector('input[data-ingredient="legumes-group"]')
      || byId("toggle-search");
    target.focus();
  });

  const clearSelection = byId("clear-selection");
  const clearDialog = byId("clear-selection-dialog");
  clearDialog.lang = clearSelection.lang = catalogLanguage;
  const clearCopy = catalogLanguage === "it"
    ? { action: "Svuota selezione", title: "Rimuovere tutti gli allergeni selezionati dalla scheda?", cancel: "Annulla", confirm: "Rimuovi tutti" }
    : { action: "Clear selection", title: "Remove all selected allergens from the card?", cancel: "Cancel", confirm: "Remove all" };
  clearSelection.textContent = clearCopy.action;
  byId("clear-selection-title").textContent = clearCopy.title;
  const cancelClear = byId("cancel-clear-selection");
  cancelClear.textContent = clearCopy.cancel;
  const confirmClear = byId("confirm-clear-selection");
  confirmClear.textContent = clearCopy.confirm;
  clearSelection.onclick = () => {
    if (hasItems()) clearDialog.showModal();
  };
  cancelClear.onclick = () => clearDialog.close();
  confirmClear.onclick = () => {
    state.ids = [];
    state.custom = [];
    persist();
    renderResults();
    updateSelection();
    clearDialog.close();
  };
  clearDialog.addEventListener("close", () => {
    (hasItems() ? clearSelection : byId("setup-title")).focus({preventScroll: true});
  });

  function updateSelection(added) {
    const tray = byId("selected");
    const animateLayout = !byId("setup").hidden && motionAllowed();
    const movingBlocks = [byId("results")];
    const previousChips = new Map();
    const previousBlocks = movingBlocks.map((block) => {
      const rect = block.getBoundingClientRect();
      block.getAnimations().forEach((animation) => animation.cancel());
      return rect;
    });
    if (animateLayout) {
      for (const chip of tray.children) previousChips.set(chip.dataset.item, chip.getBoundingClientRect());
    }
    const currentScroll = tray.scrollTop;
    const currentItems = items();
    clearSelection.hidden = currentItems.length === 0;
    byId("chosen").classList.toggle("has-selection", currentItems.length > 0);
    byId("desktop-empty").hidden = currentItems.length > 0;
    byId("selection-status").textContent = `${currentItems.length} ingredients selected`;
    byId("show").disabled = !hasItems();
    updateShortcut();
    const firstLegume = currentItems.find((item) => !item.custom && legumeIDs.has(item.id));
    const count = legumeCount();
    const visibleItems = currentItems.filter((item) => item.custom || !legumeIDs.has(item.id) || item === firstLegume);
    tray.replaceChildren(...visibleItems.map((item) => {
      const li = el("li");
      if (item === firstLegume) {
        li.dataset.item = "legumes-group";
        const detail = count === legumeMembers.length ? `${count} ${legumeCopy.types}` : legumeStatus(count);
        const button = el("button");
        button.id = "legumes-chip";
        button.lang = catalogLanguage;
        button.type = "button";
        button.setAttribute("aria-haspopup", "dialog");
        button.setAttribute("aria-controls", "legumes-dialog");
        const chevron = el("span", "⌄");
        chevron.setAttribute("aria-hidden", "true");
        const caption = el("span");
        caption.append(catalogName(legumeGroup), groupSeparator(), detail);
        button.append(caption, chevron);
        button.onclick = () => {
          syncLegumesDialog();
          legumesDialog.showModal();
          byId("legumes-items").scrollTop = 0;
        };
        if (legumeIDs.has(added)) li.classList.add("just-added");
        li.append(button);
        return li;
      }
      li.dataset.item = itemKey(item);
      const button = el("button");
      const remove = el("span", "×");
      remove.className = "remove-mark";
      remove.setAttribute("aria-hidden", "true");
      button.append(el("span", item.en), remove);
      if ((item.id || item.en) === added) li.classList.add("just-added");
      button.type = "button";
      button.setAttribute("aria-label", "Remove " + item.en);
      button.onclick = () => {
        if (item.custom) state.custom = state.custom.filter((name) => name !== item.en);
        else state.ids = state.ids.filter((id) => id !== item.id);
        persist();
        renderResults();
        updateSelection();
        (byId("selected").querySelector("button") || byId("setup-title")).focus({preventScroll:true});
      };
      li.append(button);
      return li;
    }));
    const suggestion = suggestionChip();
    if (suggestion) tray.append(suggestion);
    tray.scrollTop = currentScroll;
    const chip = tray.querySelector(".just-added");
    if (chip && tray.scrollHeight > tray.clientHeight) {
      const overflow = chip.getBoundingClientRect().bottom - tray.getBoundingClientRect().bottom + 5;
      if (overflow > 0) tray.scrollTop += overflow;
    }
    if (!animateLayout) return;

    const timing = { duration: 280, easing: "cubic-bezier(.22,.75,.28,1)" };
    const move = (node, previous) => {
      const current = node.getBoundingClientRect();
      const x = previous.left - current.left;
      const y = previous.top - current.top;
      if (Math.abs(x) + Math.abs(y) > 0.5) {
        node.animate([{ transform: `translate(${x}px, ${y}px)` }, { transform: "none" }], timing);
      }
    };
    for (const chip of tray.children) {
      const previous = previousChips.get(chip.dataset.item);
      const acceptedSuggestion = chip.classList.contains("just-added") &&
        previousChips.get(chip.dataset.item.replace(/^catalog:/, "suggestion:"));
      if (previous || acceptedSuggestion) move(chip, previous || acceptedSuggestion);
      if (acceptedSuggestion) {
        chip.animate([{ opacity: .4 }, { opacity: 1 }], timing);
      } else if (!previous) chip.animate([{ opacity: 0, transform: "translateY(6px)" }, {}], timing);
    }
    movingBlocks.forEach((block, index) => move(block, previousBlocks[index]));
  }
  function ingredientArt(item) {
    const image = el(item.image ? "img" : "span");
    image.className = "ingredient-art";
    if (item.image) {
      image.src = item.image + "?v=alpha-11";
      image.alt = "";
    } else {
      image.setAttribute("aria-hidden", "true");
    }
    return image;
  }
  function highlightMatch(node, label, query) {
    if (!query) { node.textContent = label; return; }
    const characters = Array.from(label);
    const offsets = [];
    for (const [index, character] of characters.entries()) {
      for (let i = 0; i < fold(character).length; i++) offsets.push(index);
    }
    const normalized = fold(label);
    let cursor = 0;
    let match = normalized.indexOf(query);
    while (match >= 0) {
      const start = offsets[match];
      const end = offsets[match + query.length - 1] + 1;
      node.append(characters.slice(cursor, start).join(""), el("mark", characters.slice(start, end).join("")));
      cursor = end;
      match = normalized.indexOf(query, match + query.length);
    }
    node.append(characters.slice(cursor).join(""));
  }

  function renderResults() {
    const query = fold(byId("search").textContent.trim().replace(/\s+/g, " "));
    const groupSearch = legumeNames.includes(query);
    const list = catalog.filter((item) => query
      ? (groupSearch && legumeIDs.has(item.id)) || [item.en, item.it, known.get(item.category)?.en, known.get(item.category)?.it].some((value) => value && fold(value).includes(query))
      : !item.category && !legumeIDs.has(item.id));
    if (!query || groupSearch) list.push(legumeGroup);
    list.sort((a, b) => catalogCollator.compare(catalogName(a), catalogName(b)));
    const customRow = byId("custom");
    customRow.hidden = Boolean(query && list.length);
    byId("results").replaceChildren(...list.map((item) => {
      const li = el("li"), label = el("label"), text = el("span"), check = el("input");
      const name = catalogName(item);
      highlightMatch(text, name, query);
      const isGroup = item === legumeGroup;
      if (isGroup) label.lang = catalogLanguage;
      const category = known.get(item.category);
      const group = category ? catalogName(category) : "";
      const alternate = item[catalogLanguage === "en" ? "it" : "en"];
      const alternateMatches = query && !fold(name).includes(query) && !fold(group).includes(query) && fold(alternate).includes(query);
      const detail = alternateMatches ? alternate : group;
      if (isGroup || detail) {
        const subtitle = el("small");
        if (isGroup) {
          const exclusions = catalogLanguage === "it" ? "senza arachidi, soia e lupini" : "no peanut, soy or lupin";
          subtitle.append(String(legumeMembers.length), groupSeparator(), exclusions);
        } else {
          highlightMatch(subtitle, detail, query);
        }
        text.append(subtitle);
      }
      check.type = "checkbox";
      check.dataset.ingredient = item.id;
      function updateCheckbox() {
        if (isGroup) {
          const count = state.ids.filter((id) => legumeIDs.has(id)).length;
          check.checked = count === legumeIDs.size;
          check.indeterminate = count > 0 && !check.checked;
        } else {
          check.checked = state.ids.includes(item.id);
        }
      }
      updateCheckbox();
      check.onchange = () => {
        if (isGroup) {
          setLegumes(check.checked);
        } else {
          state.ids = check.checked ? [...state.ids, item.id] : state.ids.filter((id) => id !== item.id);
        }
        persist();
        if (isGroup || legumeIDs.has(item.id)) {
          renderResults();
          byId("results").querySelector(`input[data-ingredient="${item.id}"]`)?.focus({preventScroll: true});
        }
        updateSelection(!isGroup && check.checked ? item.id : undefined);
      };
      label.append(ingredientArt(item), text, check);
      li.append(label);
      return li;
    }));
    if (!list.length) {
      const message = el("li", "No matching ingredients.");
      message.className = "empty-results";
      byId("results").append(message);
    }
    byId("results").append(customRow);
  }
  function drawQR(payload) {
    const canvas = byId("qr");
    const error = byId("qr-error");
    try {
      qrcode.stringToBytes = qrcode.stringToBytesFuncs["UTF-8"];
      const code = qrcode(0, "M");
      code.addData(payload, "Byte");
      code.make();
      const count = code.getModuleCount(), cell = 9;
      canvas.width = canvas.height = (count + 8) * cell;
      const ctx = canvas.getContext("2d");
      ctx.fillStyle = "#fae9d2";
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.fillStyle = "#21160f";
      for (let y = 0; y < count; y++) {
        for (let x = 0; x < count; x++) {
          if (code.isDark(y, x)) ctx.fillRect((x + 4) * cell, (y + 4) * cell, cell, cell);
        }
      }
      canvas.hidden = false;
      error.hidden = true;
    } catch { canvas.hidden = true; error.hidden = false; }
  }
  function renderCard() {
    const language = state.language, strings = copy[language];
    byId("back").lang = language;
    byId("language").value = language;
    byId("flag").dataset.language = language;
    byId("heading").textContent = strings.heading;
    byId("request").textContent = strings.request;
    const rows = items();
    byId("ingredients").replaceChildren(...rows.map((item) => {
      const row = el("li");
      const text = el("span", item[language]);
      if (item.custom) text.append(el("small", strings.note));
      row.append(ingredientArt(item), text);
      return row;
    }));
    drawQR([strings.heading, ...rows.map((item) => item[language] + (item.custom ? " — " + strings.note : "")), strings.request].join("\n"));
  }
  function face(back) {
    const frontFace = byId("front"), textFace = byId("back");
    frontFace.hidden = frontFace.inert = back;
    textFace.hidden = textFace.inert = !back;
    frontFace.setAttribute("aria-hidden", String(back));
    textFace.setAttribute("aria-hidden", String(!back));
    byId("flip-back").setAttribute("aria-label", back ? "Show QR code" : "Flip to allergy text");
  }

  const card = byId("card");
  const rotate = (angle) => ({ transform: `perspective(950px) rotateY(${angle}deg)` });
  const motionAllowed = () => !matchMedia("(prefers-reduced-motion: reduce)").matches;
  let turning = false;
  let drag = null;
  let suppressClickUntil = 0;

  async function turn(toText, startAngle = 0) {
    if (turning) return;
    turning = true;
    const motion = motionAllowed();
    try {
      if (motion) {
        await card.animate([rotate(startAngle), rotate(-90)], {
          duration: Math.max(110, 300 * (1 - Math.abs(startAngle) / 90)),
          easing: "ease-in", fill: "forwards"
        }).finished;
      }
      face(toText);
      if (motion) {
        const opening = card.animate([rotate(90), rotate(0)], {
          duration: 360, easing: "ease-out"
        });
        card.getAnimations().filter((animation) => animation !== opening)
          .forEach((animation) => animation.cancel());
        await opening.finished;
      }
      byId(toText ? "heading" : "front").focus({preventScroll:true});
    } finally {
      turning = false;
    }
  }
  card.addEventListener("pointerdown", (event) => {
    if (turning || drag || !event.isPrimary || event.button !== 0 || event.target.closest(".language")) return;
    const corner = event.target.closest(".fold");
    const bounds = card.getBoundingClientRect();
    if (event.clientX < bounds.left + bounds.width * .52) return;
    drag = { id: event.pointerId, x: event.clientX, y: event.clientY,
      width: bounds.width, corner, progress: 0, active: false };
    if (corner) corner.setPointerCapture(event.pointerId);
    if (event.pointerType === "mouse" && !event.target.closest("button")) event.preventDefault();
  });

  window.addEventListener("pointermove", (event) => {
    if (drag?.id !== event.pointerId) return;
    const horizontal = drag.x - event.clientX;
    const upward = drag.y - event.clientY;
    const vertical = Math.abs(upward);
    if (!drag.active) {
      if (!drag.corner && vertical > 12 && vertical > Math.abs(horizontal)) { drag = null; return; }
      if (horizontal < 7 || (!drag.corner && horizontal <= vertical)) return;
      drag.active = true;
      if (!drag.corner && event.pointerType === "mouse") card.setPointerCapture(event.pointerId);
      card.classList.add("is-dragging");
    }
    const pull = drag.corner && horizontal > 0 ? horizontal + Math.max(0, upward) * .4 : horizontal;
    drag.progress = Math.max(0, Math.min(1, pull / (drag.width * .53)));
    if (motionAllowed()) {
      card.style.transform = rotate(-80 * drag.progress).transform;
      card.style.setProperty("--drag-fold", `${56 + drag.progress * 47}px`);
    }
  });

  function releaseDrag(event, cancelled = false) {
    if (drag?.id !== event.pointerId) return;
    const { active, progress } = drag;
    drag = null;
    if (!active) return;
    suppressClickUntil = performance.now() + 350;
    const startAngle = -80 * progress;
    card.style.removeProperty("transform");
    card.style.removeProperty("--drag-fold");
    card.classList.remove("is-dragging");
    if (!cancelled && progress >= .42) {
      turn(!byId("front").hidden, startAngle);
    } else if (motionAllowed()) {
      card.animate([rotate(startAngle), rotate(0)], {duration: 220, easing: "ease-out"});
    }
  }
  window.addEventListener("pointerup", (event) => releaseDrag(event));
  window.addEventListener("pointercancel", (event) => releaseDrag(event, true));
  card.addEventListener("lostpointercapture", (event) => releaseDrag(event, true));
  card.addEventListener("click", (event) => {
    if (event.detail && performance.now() < suppressClickUntil) {
      event.preventDefault();
      event.stopImmediatePropagation();
      suppressClickUntil = 0;
    }
  }, true);

  function updateShortcut() {
    const shortcut = byId("edit");
    const editing = !byId("setup").hidden;
    const label = editing ? "My card" : "Edit ingredients";
    shortcut.hidden = false;
    shortcut.disabled = editing && !hasItems();
    searchShell.hidden = !editing;
    if (!editing && !searchPanel.inert) toggleSearch(false, false);
    shortcut.dataset.action = editing ? "qr" : "edit";
    shortcut.setAttribute("aria-label", label);
    shortcut.title = label;
  }

  let screenTransition;
  function switchScreen(change, incoming) {
    if (screenTransition) return;
    if (!motionAllowed()) {
      change();
      return;
    }
    if (document.startViewTransition) {
      const transition = document.startViewTransition(change);
      screenTransition = transition;
      transition.finished.catch(() => {}).finally(() => {
        if (screenTransition === transition) screenTransition = null;
      });
      return;
    }
    change();
    incoming.animate([{opacity: 0, transform: "translateY(8px)"}, {opacity: 1, transform: "none"}],
      {duration: 220, easing: "ease-out"});
  }

  function openCard(animate = false) {
    if (!hasItems()) return;
    const setup = byId("setup");
    const present = byId("present");
    const change = () => {
      renderCard();
      face(false);
      setup.hidden = true;
      present.hidden = false;
      updateShortcut();
      byId("saved-message").textContent = storageAvailable ? "Profile saved in this browser." : "This browser could not save the profile.";
      window.scrollTo(0, 0);
      if (animate) byId("front").focus({preventScroll: true});
    };
    if (animate) switchScreen(change, present);
    else change();
  }

  byId("edit").onclick = () => {
    if (!byId("setup").hidden) {
      openCard(true);
      return;
    }
    switchScreen(() => {
      byId("present").hidden = true;
      byId("setup").hidden = false;
      updateSelection();
      renderResults();
      window.scrollTo(0, 0);
      byId("setup-title").focus({preventScroll: true});
    }, byId("setup"));
  };
  const searchField = byId("search");
  searchField.addEventListener("beforeinput", (event) => {
    if (event.inputType === "insertParagraph" || event.inputType === "insertLineBreak") event.preventDefault();
  });
  function updateSearch() {
    const empty = !searchField.textContent.trim();
    searchField.dataset.empty = String(empty);
    byId("setup").classList.toggle("is-filtering", !empty);
    renderResults();
  }
  const searchShell = byId("header-search");
  const searchToggle = byId("toggle-search");
  const searchPanel = byId("ingredient-search");
  function toggleSearch(open, restoreFocus = true) {
    searchShell.classList.toggle("is-open", open);
    searchPanel.inert = !open;
    searchToggle.setAttribute("aria-expanded", String(open));
    if (open) searchField.focus({preventScroll: true});
    else {
      searchField.textContent = "";
      updateSearch();
      if (restoreFocus) searchToggle.focus({preventScroll: true});
    }
  }
  searchField.addEventListener("input", updateSearch);
  searchPanel.addEventListener("keydown", (event) => {
    if (event.key === "Escape") {
      event.preventDefault();
      toggleSearch(false);
    }
  });
  searchToggle.onclick = () => toggleSearch(true);
  byId("close-search").onclick = () => toggleSearch(false);
  searchField.parentElement.addEventListener("click", (event) => {
    if (event.target !== searchField && !event.target.closest("button")) {
      searchField.focus({preventScroll: true});
    }
  });
  byId("show").onclick = () => openCard(true);
  byId("front").onclick = () => turn(true);
  byId("flip-back").onclick = () => turn(!byId("front").hidden);
  byId("back").addEventListener("click", (event) => {
    if (event.target.closest(".language") || window.getSelection()?.toString()) return;
    turn(false);
  });
  byId("language").onchange = (event) => {
    state.language = event.target.value;
    persist();
    renderCard();
  };
  const customToggle = byId("custom").querySelector(".custom-toggle");
  const customInput = byId("custom-name");
  function toggleCustom(open, restoreFocus = true) {
    customToggle.setAttribute("aria-expanded", String(open));
    customToggle.hidden = open;
    byId("custom-body").hidden = !open;
    if (open) customInput.focus({preventScroll: true});
    else if (restoreFocus) customToggle.focus({preventScroll: true});
  }
  function cancelCustom() {
    customInput.value = "";
    customInput.setCustomValidity("");
    toggleCustom(false);
  }
  customToggle.onclick = () => toggleCustom(true);
  byId("cancel-custom").onclick = cancelCustom;
  customInput.addEventListener("keydown", (event) => {
    if (event.key === "Escape") cancelCustom();
  });
  byId("custom-form").onsubmit = (event) => {
    event.preventDefault();
    const input = byId("custom-name"), name = input.value.trim();
    if (!name || name.length > 80) return;
    if (items().some((item) => fold(item.en) === fold(name) || fold(item.it) === fold(name))) {
      input.setCustomValidity("This ingredient is already selected.");
      input.reportValidity();
      return;
    }
    state.custom.push(name);
    input.value = "";
    toggleCustom(false);
    persist();
    if (byId("setup").classList.contains("is-filtering")) {
      searchField.textContent = "";
      updateSearch();
      customToggle.focus({preventScroll: true});
    }
    updateSelection(name);
  };
  byId("custom-name").oninput = (event) => event.target.setCustomValidity("");
  if (hasItems()) openCard();
  else { byId("setup").hidden = false; renderResults(); updateSelection(); }
})();
