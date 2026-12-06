(() => {
  const byId = (id) => document.getElementById(id);
  const key = "safeplate.profile.v1";
  const known = new Map(catalog.map((item) => [item.id, item]));
  const catalogLanguage = /^it(?:-|$)/i.test(navigator.language) ? "it" : "en";
  const catalogName = (item) => item[catalogLanguage];
  const catalogCollator = new Intl.Collator(catalogLanguage, { sensitivity: "base" });
  const legumeGroup = { id: "legumes-group", en: "Legumes", it: "Legumi", image: "assets/kidney-beans.png" };
  const legumeNames = ["legumes", "legumi", "бобовые"];
  // Peanut, soy and lupin are never part of the Legumes group. The dialog offers
  // them in their own section; nothing selects them except their own controls.
  const legumeOutsideIDs = ["peanuts", "soy", "lupin"];
  const chipCopy = catalogLanguage === "it" ? { remove: "Rimuovi " } : { remove: "Remove " };
  // `request` is the one body used verbatim by both the card and the QR text. It
  // asks the kitchen to check; it does not ask for or state any guarantee, and it
  // names no particular oil.
  const copy = {
    en: { heading: "I have a food allergy", note: "Original wording · untranslated", requestLabel: "Kitchen request",
      request: "Please check the ingredients, the type of oil, and any shared fryer or utensils against the allergens listed. If shared equipment cannot be avoided, could another preparation be checked?" },
    it: { heading: "Ho un’allergia alimentare", note: "Nome originale · non tradotto", requestLabel: "Richiesta alla cucina",
      request: "Vi chiedo di verificare gli ingredienti, il tipo di olio, la friggitrice e gli utensili in comune rispetto agli allergeni elencati. Se non si possono evitare attrezzature in comune, si può verificare un’altra preparazione?" }
  };

  let state = { ids: [], custom: [], language: "it" };
  let storageAvailable = true;
  try {
    const saved = JSON.parse(localStorage.getItem(key));
    if (saved && Array.isArray(saved.ids) && Array.isArray(saved.custom)) {
      state = {
        ids: [...new Set(saved.ids.filter((id) => known.has(id)))],
        custom: [...new Set(saved.custom.filter((item) => typeof item === "string" && item.length > 0 && item.length <= 80))],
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

  // Custom names are shown exactly as typed, never translated. Each approval is
  // for one exact unordered set of custom names in one card language; profiles
  // saved before approvals existed have none, so they ask again.
  let approvals = [];
  try {
    const savedApprovals = JSON.parse(localStorage.getItem(key))?.approvals;
    if (Array.isArray(savedApprovals)) approvals = savedApprovals.filter((entry) => typeof entry === "string");
  } catch { /* No readable approvals: every custom set asks again. */ }
  const approvalKey = (language) => JSON.stringify([language, ...[...state.custom].sort()]);
  const needsApproval = (language) => state.custom.length > 0 && !approvals.includes(approvalKey(language));

  const persist = () => {
    selectionOrder = items().map(itemKey);
    try { localStorage.setItem(key, JSON.stringify({ ...state, selectionOrder, approvals })); storageAvailable = true; }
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
  const searchKey = (s) => fold(s.trim().replace(/\s+/g, " "));
  // Exact alternative names from the catalogue ("garbanzos" for chickpeas). Each
  // points at one record only and matches only as a whole name, so an alias never
  // pulls in a derivative record and never selects anything by itself.
  const aliasIndex = new Map(catalog.flatMap((item) =>
    (item.aliases || []).map((alias) => [searchKey(alias), { id: item.id, label: alias }])));
  // True when `name` is this item's English or Italian name, or one of its aliases.
  const namesItem = (item, name) => [item.en, item.it].some((label) => fold(label) === fold(name)) ||
    (!item.custom && aliasIndex.get(searchKey(name))?.id === item.id);

  function groupSeparator() {
    const separator = el("span", "|");
    separator.className = "legumes-separator";
    separator.setAttribute("aria-hidden", "true");
    return separator;
  }

  const legumesDialog = byId("legumes-dialog");
  legumesDialog.lang = catalogLanguage;
  const legumeMembers = catalog.filter((item) => legumeIDs.has(item.id))
    .sort((a, b) => catalogCollator.compare(catalogName(a), catalogName(b)));
  const legumeCopy = catalogLanguage === "it"
    ? { of: "di", selected: "selezionati", all: "Seleziona tutti", none: "Deseleziona tutti", close: "Chiudi Legumi", closeWord: "Chiudi", toggle: "Seleziona tutti i legumi",
        scope: "Fuori dal gruppo" }
    : { of: "of", selected: "selected", all: "Select all", none: "Clear all", close: "Close Legumes", closeWord: "Close", toggle: "Select all legumes",
        scope: "Not in this group" };
  const legumeCount = () => state.ids.filter((id) => legumeIDs.has(id)).length;
  const legumeStatus = (count) => `${count} ${legumeCopy.of} ${legumeMembers.length}`;
  // Shared by the selected-group chip and the catalogue group row.
  const legumeSelectedLabel = (count = legumeCount()) =>
    `${count} ${catalogLanguage === "it" && count === 1 ? "selezionato" : legumeCopy.selected}`;

  function setLegumes(checked) {
    state.ids = checked
      ? [...new Set([...state.ids, ...legumeIDs])]
      : state.ids.filter((id) => !legumeIDs.has(id));
  }

  // One dialog serves four panels. Legumes is a list of members with no record of
  // its own. Tree nuts, Crustaceans and Molluscs each have a catalogue record for
  // the whole category plus the child records already filed under it; every one
  // of those records is its own checkbox. A whole-category check never adds or
  // removes children, and children never add up to the whole category, because
  // the listed children are not every member of it.
  const legumesPanel = { id: legumeGroup.id, title: catalogName(legumeGroup), members: legumeMembers, outside: legumeOutsideIDs };
  const categoryPanels = new Map(["tree-nuts", "crustaceans", "molluscs"].map((id) => [id, {
    id, whole: true, title: catalogName(known.get(id)), outside: [],
    members: catalog.filter((item) => item.category === id)
      .sort((a, b) => catalogCollator.compare(catalogName(a), catalogName(b)))
  }]));
  const categoryCopy = catalogLanguage === "it"
    ? { whole: "Categoria intera", hint: "Tutti i tipi, anche non elencati", members: "Solo voci specifiche, elenco parziale",
        individual: (count) => count === 1 ? "1 voce singola" : `${count} voci singole`,
        either: "Intera o voci singole", none: "Nessuna selezione" }
    : { whole: "Whole category", hint: "Every kind, listed below or not", members: "Specific items only, partial list",
        individual: (count) => count === 1 ? "1 individual item" : `${count} individual items`,
        either: "Whole or individual items", none: "Nothing selected" };
  // What is selected for a category, in words: the whole-category record and the
  // individually checked children are named separately, never merged.
  function categoryScope(panel, empty) {
    const count = panel.members.filter((item) => state.ids.includes(item.id)).length;
    const parts = [...(state.ids.includes(panel.id) ? [categoryCopy.whole] : []), ...(count ? [categoryCopy.individual(count)] : [])];
    return parts.join(" + ") || empty;
  }
  let activePanel = legumesPanel;

  function syncLegumesDialog() {
    if (activePanel.whole) {
      byId("legumes-count").textContent = categoryScope(activePanel, categoryCopy.none);
      const whole = byId("group-whole-items").querySelector("input");
      if (whole) whole.checked = state.ids.includes(activePanel.id);
    } else {
      const count = legumeCount();
      byId("legumes-count").textContent = `${legumeStatus(count)} ${legumeCopy.selected}`;
      byId("legumes-all").setAttribute("aria-disabled", String(count === legumeMembers.length));
      byId("legumes-none").setAttribute("aria-disabled", String(count === 0));
    }
    for (const input of byId("legumes-items").querySelectorAll("input")) {
      input.checked = state.ids.includes(input.value);
    }
    for (const button of byId("legumes-outside-items").children) {
      const chosen = state.ids.includes(button.value);
      button.setAttribute("aria-pressed", String(chosen));
      button.firstElementChild.textContent = chosen ? "✓" : "+";
    }
  }

  function applyLegumesDialog() {
    persist();
    renderResults();
    updateSelection();
    syncLegumesDialog();
  }

  const toggleID = (id, checked) => {
    state.ids = checked ? [...new Set([...state.ids, id])] : state.ids.filter((entry) => entry !== id);
  };
  byId("legumes-scope").textContent = legumeCopy.scope;
  byId("group-members-label").textContent = categoryCopy.members;
  byId("legumes-close").onclick = () => legumesDialog.close();
  for (const [id, checked, label] of [
    ["legumes-all", true, legumeCopy.all], ["legumes-none", false, legumeCopy.none]
  ]) {
    const button = byId(id);
    button.textContent = label;
    button.onclick = () => {
      if (activePanel.whole || button.getAttribute("aria-disabled") === "true") return;
      setLegumes(checked);
      applyLegumesDialog();
    };
  }
  // Fills the dialog for one panel. Building only reads the profile: nothing is
  // selected, cleared or saved until a control inside is used.
  function buildPanel(panel) {
    const category = Boolean(panel.whole);
    byId("legumes-title").textContent = panel.title;
    byId("legumes-close").setAttribute("aria-label", category ? `${legumeCopy.closeWord} ${panel.title}` : legumeCopy.close);
    byId("legumes-all").parentElement.hidden = category;
    byId("group-whole").hidden = !category;
    // The whole-category record is an ordinary ingredient row: the category's
    // own illustration and name, "Whole category" as the subtitle, and one
    // checkbox that toggles that record only, never the members below.
    const wholeRows = [];
    if (category) {
      const entry = el("li"), label = el("label"), text = el("span", panel.title), check = el("input");
      text.append(el("small", categoryCopy.whole));
      check.type = "checkbox";
      check.value = panel.id;
      check.title = categoryCopy.hint;
      check.onchange = () => {
        toggleID(panel.id, check.checked);
        applyLegumesDialog();
      };
      label.append(ingredientArt(known.get(panel.id)), text, check);
      entry.append(label);
      wholeRows.push(entry);
    }
    byId("group-whole-items").replaceChildren(...wholeRows);
    byId("legumes-items").replaceChildren(...panel.members.map((item) => {
      const entry = el("li");
      const label = el("label");
      const check = el("input");
      check.type = "checkbox";
      check.value = item.id;
      check.onchange = () => {
        toggleID(item.id, check.checked);
        applyLegumesDialog();
      };
      label.append(ingredientArt(item), el("span", catalogName(item)), check);
      entry.append(label);
      return entry;
    }));
    // Legumes only. Separate section below the group list: one toggle each for
    // peanut, soy and lupin. Each changes only its own record; "Select all" /
    // "Clear all", the group checkbox and the group count never read or write
    // these three.
    byId("legumes-outside-items").parentElement.hidden = panel.outside.length === 0;
    byId("legumes-outside-items").replaceChildren(...panel.outside.map((id) => {
      const button = el("button"), mark = el("span");
      button.type = "button";
      button.value = id;
      mark.className = "legumes-outside-mark";
      mark.setAttribute("aria-hidden", "true");
      button.append(mark, el("span", catalogName(known.get(id))));
      button.onclick = () => {
        toggleID(id, !state.ids.includes(id));
        applyLegumesDialog();
      };
      return button;
    }));
  }
  // A panel has up to two openers (catalogue row; for Legumes also the selected
  // chip). Either can be re-rendered, removed or hidden (search hides the chip)
  // while it is open, so focus returns to the opener when it is still visible,
  // else the nearest control.
  let legumesOpener = "chip";
  function openGroup(panel, opener) {
    activePanel = panel;
    legumesOpener = opener;
    buildPanel(panel);
    syncLegumesDialog();
    legumesDialog.showModal();
    byId("legumes-items").scrollTop = 0;
  }
  const openLegumes = (opener) => openGroup(legumesPanel, opener);
  legumesDialog.addEventListener("close", () => {
    const row = byId("results").querySelector(`[data-group-open="${activePanel.id}"]`);
    const chip = activePanel === legumesPanel ? byId("legumes-chip") : null;
    const candidates = [...(legumesOpener === "row" ? [row, chip] : [chip, row]),
      byId("results").querySelector(`input[data-ingredient="${activePanel.id}"]`), byId("toggle-search")];
    candidates.find((node) => node && node.getClientRects().length)?.focus();
  });

  const clearSelection = byId("clear-selection");
  const clearDialog = byId("clear-selection-dialog");
  // The action lives in a quiet "more" menu in the editor header, beside search.
  // The menu is only there while the editor is showing, something is selected
  // and search is closed; nothing about it is drawn in the chip area.
  const selectionMenu = byId("selection-menu");
  const selectionMenuButton = byId("selection-menu-button");
  const selectionMenuList = byId("selection-menu-list");
  clearDialog.lang = selectionMenu.lang = catalogLanguage;
  const clearCopy = catalogLanguage === "it"
    ? { menu: "Opzioni selezione", action: "Rimuovi tutti i selezionati", title: "Rimuovere tutti gli allergeni selezionati dalla scheda?", cancel: "Annulla", confirm: "Rimuovi tutti" }
    : { menu: "Selection options", action: "Remove all selected", title: "Remove all selected allergens from the card?", cancel: "Cancel", confirm: "Remove all" };
  clearSelection.textContent = clearCopy.action;
  selectionMenuButton.setAttribute("aria-label", clearCopy.menu);
  selectionMenuButton.title = clearCopy.menu;
  selectionMenuList.setAttribute("aria-label", clearCopy.menu);
  function closeSelectionMenu(restoreFocus = false) {
    if (selectionMenuList.hidden) return;
    selectionMenuList.hidden = true;
    selectionMenuButton.setAttribute("aria-expanded", "false");
    if (restoreFocus) selectionMenuButton.focus({preventScroll: true});
  }
  function openSelectionMenu() {
    selectionMenuList.hidden = false;
    selectionMenuButton.setAttribute("aria-expanded", "true");
    clearSelection.focus({preventScroll: true});
  }
  function syncSelectionMenu() {
    const available = !byId("setup").hidden && hasItems() && searchPanel.inert;
    if (!available) closeSelectionMenu();
    selectionMenu.hidden = !available;
  }
  selectionMenuButton.onclick = () => selectionMenuList.hidden ? openSelectionMenu() : closeSelectionMenu();
  selectionMenu.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && !selectionMenuList.hidden) {
      event.preventDefault();
      event.stopPropagation();
      closeSelectionMenu(true);
    } else if (event.key === "Tab") {
      closeSelectionMenu();
    } else if (["ArrowDown", "ArrowUp", "Home", "End"].includes(event.key)) {
      event.preventDefault();
      if (selectionMenuList.hidden) openSelectionMenu();
      else clearSelection.focus({preventScroll: true});
    }
  });
  document.addEventListener("pointerdown", (event) => {
    if (!selectionMenu.contains(event.target)) closeSelectionMenu();
  });
  byId("clear-selection-title").textContent = clearCopy.title;
  const cancelClear = byId("cancel-clear-selection");
  cancelClear.textContent = clearCopy.cancel;
  const confirmClear = byId("confirm-clear-selection");
  confirmClear.textContent = clearCopy.confirm;
  clearSelection.onclick = () => {
    closeSelectionMenu();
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
    (selectionMenu.hidden ? byId("setup-title") : selectionMenuButton).focus({preventScroll: true});
  });

  const untranslatedDialog = byId("untranslated-dialog");
  untranslatedDialog.lang = catalogLanguage;
  const untranslatedCopy = catalogLanguage === "it"
    ? { title: "Mostrare questi nomi senza traduzione?",
        text: (language) => `La scheda e il codice QR in ${language} li riporteranno esattamente come li hai scritti:`,
        languages: { it: "italiano", en: "inglese" }, cancel: "Annulla", confirm: "Mostra non tradotti" }
    : { title: "Show these names untranslated?",
        text: (language) => `The ${language} card and QR code will show them exactly as you typed them:`,
        languages: { it: "Italian", en: "English" }, cancel: "Cancel", confirm: "Show untranslated" };
  byId("untranslated-title").textContent = untranslatedCopy.title;
  byId("cancel-untranslated").textContent = untranslatedCopy.cancel;
  byId("confirm-untranslated").textContent = untranslatedCopy.confirm;
  let pendingApproval = null;
  // Runs `proceed` only once the current custom names are approved for `language`.
  // Nothing is changed or saved until the person accepts; cancelling (button,
  // Escape) leaves the profile as it was and lands in the editor.
  function requestApproval(language, proceed) {
    if (!needsApproval(language)) { proceed(); return; }
    if (untranslatedDialog.open || pendingApproval) return;
    pendingApproval = { key: approvalKey(language), proceed, accepted: false };
    byId("untranslated-text").textContent = untranslatedCopy.text(untranslatedCopy.languages[language]);
    byId("untranslated-items").replaceChildren(...items().filter((item) => item.custom).map((item) => {
      const entry = el("li", item.en);
      entry.lang = "";
      entry.dir = "auto";
      entry.translate = false;
      return entry;
    }));
    untranslatedDialog.showModal();
    byId("untranslated-items").scrollTop = 0;
  }
  byId("cancel-untranslated").onclick = () => untranslatedDialog.close();
  byId("confirm-untranslated").onclick = () => {
    if (pendingApproval) pendingApproval.accepted = true;
    untranslatedDialog.close();
  };
  untranslatedDialog.addEventListener("close", () => {
    const pending = pendingApproval;
    pendingApproval = null;
    if (!pending) return;
    if (pending.accepted) {
      approvals = [...approvals.filter((entry) => entry !== pending.key), pending.key].slice(-40);
      persist();
      pending.proceed();
      return;
    }
    byId("language").value = state.language;
    if (byId("setup").hidden) showEditor(true);
    else if (!document.activeElement || document.activeElement === document.body) {
      byId("setup-title").focus({preventScroll: true});
    }
  });

  // Quiet suggestions: a separate line of faint dashed chips under the selected
  // ones. Only directly related records are paired, nothing is ever picked
  // automatically, and a record that is already selected (or typed as a custom
  // name) is never offered. Adding one is the same change as ticking its row.
  const companions = { "chickpeas": ["chickpea-flour"], "chickpea-flour": ["chickpeas"] };
  const suggested = el("ul");
  suggested.id = "suggested";
  suggested.lang = catalogLanguage;
  suggested.setAttribute("aria-label", catalogLanguage === "it" ? "Suggerimenti" : "Suggestions");
  byId("selected").after(suggested);
  function renderSuggestions() {
    const ids = [...new Set(state.ids.flatMap((id) => companions[id] || []))].filter((id) =>
      known.has(id) && !state.ids.includes(id) && !state.custom.some((name) => namesItem(known.get(id), name)));
    suggested.replaceChildren(...ids.map((id) => {
      const li = el("li"), button = el("button"), plus = el("span", "+");
      const name = catalogName(known.get(id));
      plus.setAttribute("aria-hidden", "true");
      button.type = "button";
      button.setAttribute("aria-label", (catalogLanguage === "it" ? "Aggiungi " : "Add ") + name);
      button.append(plus, el("span", name));
      button.onclick = () => {
        if (state.ids.includes(id)) return;
        state.ids = [...state.ids, id];
        persist();
        renderResults();
        updateSelection(id);
        (suggested.querySelector("button") || byId("selected").querySelector(".just-added button") ||
          byId("selected").querySelector("button") || byId("setup-title")).focus({preventScroll: true});
      };
      li.append(button);
      return li;
    }));
  }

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
    byId("chosen").classList.toggle("has-selection", currentItems.length > 0);
    byId("desktop-empty").hidden = currentItems.length > 0;
    byId("selection-status").textContent = `${currentItems.length} ingredients selected`;
    byId("show").disabled = !hasItems();
    syncSearchCount();
    updateShortcut();
    const firstLegume = currentItems.find((item) => !item.custom && legumeIDs.has(item.id));
    const count = legumeCount();
    const visibleItems = currentItems.filter((item) => item.custom || !legumeIDs.has(item.id) || item === firstLegume);
    tray.replaceChildren(...visibleItems.map((item) => {
      const li = el("li");
      if (item === firstLegume) {
        li.dataset.item = "legumes-group";
        const detail = legumeSelectedLabel(count);
        const button = el("button");
        button.id = "legumes-chip";
        button.lang = catalogLanguage;
        button.type = "button";
        button.setAttribute("aria-haspopup", "dialog");
        button.setAttribute("aria-controls", "legumes-dialog");
        const svgNS = "http://www.w3.org/2000/svg";
        const chevron = document.createElementNS(svgNS, "svg");
        chevron.setAttribute("class", "chip-chevron");
        chevron.setAttribute("viewBox", "0 0 16 16");
        chevron.setAttribute("width", "16");
        chevron.setAttribute("height", "16");
        chevron.setAttribute("aria-hidden", "true");
        chevron.setAttribute("focusable", "false");
        const chevronPath = document.createElementNS(svgNS, "path");
        chevronPath.setAttribute("d", "M4 6.5l4 4 4-4");
        chevronPath.setAttribute("fill", "none");
        chevronPath.setAttribute("stroke", "currentColor");
        chevronPath.setAttribute("stroke-width", "1.6");
        chevronPath.setAttribute("stroke-linecap", "round");
        chevronPath.setAttribute("stroke-linejoin", "round");
        chevron.append(chevronPath);
        const caption = el("span");
        caption.append(catalogName(legumeGroup), groupSeparator(), detail);
        button.append(caption, chevron);
        button.onclick = () => openLegumes("chip");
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
      button.setAttribute("aria-label", chipCopy.remove + item.en);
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
    tray.scrollTop = currentScroll;
    renderSuggestions();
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
      if (previous) move(chip, previous);
      else chip.animate([{ opacity: 0, transform: "translateY(6px)" }, {}], timing);
    }
    movingBlocks.forEach((block, index) => move(block, previousBlocks[index]));
  }
  // The user's own names have no illustration. Their slot shows a neutral
  // outline tag instead: decorative only, it names no food. The <svg> is the
  // art slot itself, so it takes the slot's size from .ingredient-art and the
  // 24-unit glyph stays centred in the 48-unit viewBox at any slot size.
  function customArt() {
    const svgNS = "http://www.w3.org/2000/svg";
    const svg = document.createElementNS(svgNS, "svg");
    svg.setAttribute("class", "ingredient-art ingredient-art-custom");
    svg.setAttribute("viewBox", "0 0 48 48");
    svg.setAttribute("aria-hidden", "true");
    svg.setAttribute("focusable", "false");
    svg.setAttribute("fill", "none");
    svg.setAttribute("stroke", "currentColor");
    svg.setAttribute("stroke-width", "1.5");
    svg.setAttribute("stroke-opacity", ".7");
    svg.setAttribute("stroke-linecap", "round");
    svg.setAttribute("stroke-linejoin", "round");
    const glyph = document.createElementNS(svgNS, "g");
    glyph.setAttribute("transform", "translate(12 12)");
    const tag = document.createElementNS(svgNS, "path");
    tag.setAttribute("d", "M3 4.5A1.5 1.5 0 0 1 4.5 3h6.9a1.5 1.5 0 0 1 1.06.44l8.1 8.1a1.5 1.5 0 0 1 0 2.12l-6.9 6.9a1.5 1.5 0 0 1-2.12 0l-8.1-8.1A1.5 1.5 0 0 1 3 11.4z");
    const hole = document.createElementNS(svgNS, "circle");
    hole.setAttribute("cx", "7.75");
    hole.setAttribute("cy", "7.75");
    hole.setAttribute("r", "1.25");
    glyph.append(tag, hole);
    svg.append(glyph);
    return svg;
  }
  function ingredientArt(item) {
    if (item.custom && !item.image) return customArt();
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
    const query = searchKey(byId("search").textContent);
    const groupSearch = legumeNames.includes(query);
    const aliasHit = aliasIndex.get(query);
    const matches = (item) => (groupSearch && legumeIDs.has(item.id)) || aliasHit?.id === item.id || [item.en, item.it, known.get(item.category)?.en, known.get(item.category)?.it].some((value) => value && fold(value).includes(query));
    const list = catalog.filter((item) => query ? matches(item) : !item.category && !legumeIDs.has(item.id));
    // A query that finds a member (e.g. "chickpea", "ceci") also offers the group,
    // next to the individual matches. Peanut, soy and lupin are not members, so
    // queries matching only those never surface it.
    if (!query || groupSearch || list.some((item) => legumeIDs.has(item.id))) list.push(legumeGroup);
    list.sort((a, b) => catalogCollator.compare(catalogName(a), catalogName(b)));
    // Selected custom names sit as checked rows right above "Add ingredient",
    // in the order they were chosen; a search keeps only the matching ones.
    const customNames = items().filter((item) => item.custom).map((item) => item.en)
      .filter((name) => !query || fold(name).includes(query));
    const customRow = byId("custom");
    customRow.hidden = Boolean(query && list.length + customNames.length);
    const customRows = customNames.map((name) => {
      const li = el("li"), label = el("label"), text = el("span"), check = el("input");
      // Typed text is only ever inserted as text nodes, never as markup.
      highlightMatch(text, name, query);
      text.lang = "";
      text.dir = "auto";
      text.translate = false;
      check.type = "checkbox";
      check.checked = true;
      check.dataset.custom = name;
      check.onchange = () => {
        // A custom name exists only while selected, so unchecking removes it.
        state.custom = state.custom.filter((entry) => entry !== name);
        persist();
        renderResults();
        updateSelection();
        const toggle = customRow.querySelector(".custom-toggle");
        const next = customRow.hidden ? byId("results").querySelector("input[type=checkbox]") || byId("search")
          : toggle.hidden ? byId("custom-name") : toggle;
        next.focus({preventScroll: true});
      };
      label.append(ingredientArt({ custom: true }), text, check);
      li.append(label);
      return li;
    });
    byId("results").replaceChildren(...list.map((item) => {
      const li = el("li"), label = el("label"), text = el("span"), check = el("input");
      const name = catalogName(item);
      highlightMatch(text, name, query);
      const isGroup = item === legumeGroup;
      // Rows that open a panel: Legumes, and the three whole-category records.
      const panel = isGroup ? legumesPanel : categoryPanels.get(item.id);
      const category = known.get(item.category);
      const group = category ? catalogName(category) : "";
      const alternate = item[catalogLanguage === "en" ? "it" : "en"];
      const alternateMatches = query && !fold(name).includes(query) && !fold(group).includes(query) && fold(alternate).includes(query);
      // A row found only through an alias shows that alias, so the match is explained.
      const aliasMatches = aliasHit?.id === item.id && !fold(name).includes(query);
      const detail = aliasMatches ? aliasHit.label : alternateMatches ? alternate : group;
      if (panel || detail) {
        const subtitle = el("small");
        if (panel) {
          if (isGroup) {
            const exclusions = catalogLanguage === "it" ? "senza arachidi, soia e lupini" : "no peanut, soy or lupin";
            subtitle.append(legumeSelectedLabel(), groupSeparator(), exclusions);
          } else {
            // Any alias or other-language match first, then what is selected.
            if (detail) {
              highlightMatch(subtitle, detail, query);
              subtitle.append(groupSeparator());
            }
            subtitle.append(categoryScope(panel, categoryCopy.either));
          }
          const chevron = el("span", "›");
          chevron.className = "legumes-chevron";
          chevron.setAttribute("aria-hidden", "true");
          text.append(chevron);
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
        // Rows whose subtitle (or a visible parent's subtitle) counts the selection.
        if (panel || legumeIDs.has(item.id) || categoryPanels.has(item.category)) {
          renderResults();
          byId("results").querySelector(`input[data-ingredient="${item.id}"]`)?.focus({preventScroll: true});
        }
        updateSelection(!isGroup && check.checked ? item.id : undefined);
      };
      if (panel) {
        // Two sibling controls: the left button only opens the dialog, the right
        // checkbox only toggles the members (Legumes) or the one whole-category
        // record (Tree nuts, Crustaceans, Molluscs). Neither is nested in the other.
        const row = el("div"), open = el("button");
        row.className = "legumes-row";
        row.lang = catalogLanguage;
        open.type = "button";
        if (isGroup) open.id = "legumes-open";
        open.dataset.groupOpen = panel.id;
        open.className = "legumes-open";
        open.setAttribute("aria-haspopup", "dialog");
        open.setAttribute("aria-controls", "legumes-dialog");
        open.onclick = () => openGroup(panel, "row");
        open.append(ingredientArt(item), text);
        label.className = "legumes-toggle";
        check.setAttribute("aria-label", isGroup ? legumeCopy.toggle : `${name}, ${categoryCopy.whole}`);
        label.append(check);
        row.append(open, label);
        li.append(row);
        return li;
      }
      label.append(ingredientArt(item), text, check);
      li.append(label);
      return li;
    }), ...customRows);
    if (!list.length && !customRows.length) {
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
    // The label is on-card only; the request body is the same string in the QR text.
    byId("request-label").textContent = strings.requestLabel;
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
    cardRender++;
    placeCard();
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

  // Flip hint: once a person has flipped the card themselves, the recurring
  // corner cue stops for good. Kept under its own key, apart from the allergy
  // profile, so clearing or rewriting the profile never brings the cue back.
  // Without storage the cue still stops for the rest of this page view.
  const flipLearnedKey = "safeplate.flip-learned.v1";
  const markFlipLearned = (save) => {
    card.classList.add("flip-learned");
    if (save) try { localStorage.setItem(flipLearnedKey, "1"); } catch { /* This page view only. */ }
  };
  try { if (localStorage.getItem(flipLearnedKey) === "1") markFlipLearned(false); } catch { /* Cue stays on. */ }

  // Card placement is decided from the card's measured height, never from the
  // number of rows. Usable height = viewport height minus the header band
  // (main's top padding + the header). A card taller than 70% of it sits right
  // under the header (.is-tall, 20px gap); a shorter one is centred in the
  // viewport by CSS from --card-height. offsetHeight is layout height, so the
  // flip's transforms never disturb it.
  const present = byId("present");
  const pageHeader = document.querySelector("header");
  let cardRender = 0, placementKey = "", placementTall = false, placementHeld = "";
  function placeCard() {
    if (present.hidden) return;
    const height = card.offsetHeight;
    if (!height) return;
    const viewport = document.documentElement.clientHeight;
    const usable = viewport - parseFloat(getComputedStyle(pageHeader.parentElement).paddingTop) - pageHeader.offsetHeight;
    let tall = height > usable * 0.7;
    // Same viewport, face and content: the decision may only move towards
    // top-aligned, so a scrollbar appearing or leaving cannot make it oscillate.
    const key = [window.innerWidth, viewport, byId("front").hidden, cardRender].join();
    // The kitchen request was folded or unfolded on this very card: it keeps
    // the place it had, so the control stays under the pointer instead of the
    // card re-centring. Any new viewport, face or content places it afresh.
    if (key === placementHeld) return;
    releasePlacement();
    if (key === placementKey && placementTall) tall = true;
    placementKey = key;
    placementTall = tall;
    present.classList.toggle("is-tall", tall);
    present.style.setProperty("--card-height", height + "px");
  }
  if (window.ResizeObserver) new ResizeObserver(placeCard).observe(card);
  window.addEventListener("resize", placeCard);
  const cardTop = () => card.offsetTop - window.scrollY;
  function releasePlacement() {
    placementHeld = "";
    present.style.removeProperty("min-height");
  }

  // Kitchen request disclosure. The state lives only in the DOM: a newly opened
  // card always starts folded (the owner unfolds it when needed), and nothing is saved. Folding hides the prose
  // on the card only; the QR text is built from the copy and never changes.
  const requestToggle = byId("request-toggle");
  function setRequestOpen(open) {
    requestToggle.setAttribute("aria-expanded", String(open));
    byId("request").hidden = !open;
  }
  requestToggle.addEventListener("click", () => {
    if (turning) return;
    const open = requestToggle.getAttribute("aria-expanded") !== "true";
    placementHeld = placementKey;
    // A scrolled page keeps its length while the request is folded, so the
    // scroll position is not clamped and the scrollbar does not come and go.
    const page = document.documentElement;
    if (open) present.style.removeProperty("min-height");
    else if (page.scrollHeight > page.clientHeight) present.style.minHeight = present.offsetHeight + "px";
    setRequestOpen(open);
  });

  async function turn(toText, startAngle = 0, byUser = false) {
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
      const topBefore = cardTop();
      face(toText);
      placeCard();
      const shift = topBefore - cardTop();
      if (byUser) markFlipLearned(true);
      if (motion) {
        const opening = card.animate([rotate(90), rotate(0)], {
          duration: 360, easing: "ease-out"
        });
        card.getAnimations().filter((animation) => animation !== opening)
          .forEach((animation) => animation.cancel());
        // The faces differ in height, so the placement may change with the
        // face: the card glides to its new top while it opens instead of jumping.
        if (shift) card.animate([{translate: `0 ${shift}px`}, {translate: "0 0"}], {duration: 360, easing: "ease-out"});
        await opening.finished;
      }
      byId(toText ? "heading" : "front").focus({preventScroll:true});
    } finally {
      turning = false;
    }
  }
  card.addEventListener("pointerdown", (event) => {
    if (turning || drag || !event.isPrimary || event.button !== 0 || event.target.closest(".language, .kitchen-request-head")) return;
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
      turn(!byId("front").hidden, startAngle, true);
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
    syncSelectionMenu();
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
    // The editor only fades: a transform on it would become the containing
    // block of its fixed card button and drag the button off its place.
    incoming.animate(incoming.id === "setup" ? [{opacity: 0}, {opacity: 1}]
      : [{opacity: 0, transform: "translateY(8px)"}, {opacity: 1, transform: "none"}],
      {duration: 220, easing: "ease-out"});
  }

  function openCard(animate = false) {
    if (!hasItems()) return;
    requestApproval(state.language, () => revealCard(animate));
  }

  function revealCard(animate) {
    if (!hasItems()) return;
    const setup = byId("setup");
    const present = byId("present");
    const change = () => {
      setRequestOpen(false);
      renderCard();
      face(false);
      setup.hidden = true;
      present.hidden = false;
      placeCard();
      updateShortcut();
      byId("saved-message").textContent = storageAvailable ? "Profile saved in this browser." : "This browser could not save the profile.";
      window.scrollTo(0, 0);
      if (animate) byId("front").focus({preventScroll: true});
    };
    if (animate) switchScreen(change, present);
    else change();
  }

  // `force` is for a declined confirmation: the editor must appear even if a
  // screen transition is still running, where switchScreen would ignore the call.
  function showEditor(force = false) {
    const change = () => {
      byId("present").hidden = true;
      byId("setup").hidden = false;
      updateSelection();
      renderResults();
      window.scrollTo(0, 0);
      byId("setup-title").focus({preventScroll: true});
    };
    if (force && screenTransition) change();
    else switchScreen(change, byId("setup"));
  }

  byId("edit").onclick = () => {
    if (!byId("setup").hidden) {
      openCard(true);
      return;
    }
    showEditor();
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
    // Search stays reachable mid-list; a new query starts from its first match.
    if (!empty && window.scrollY > 0) window.scrollTo(0, 0);
  }
  const markStuckHeader = () => pageHeader.classList.toggle("is-stuck", window.scrollY > 6);
  window.addEventListener("scroll", markStuckHeader, { passive: true });
  markStuckHeader();
  const searchShell = byId("header-search");
  const searchToggle = byId("toggle-search");
  const searchPanel = byId("ingredient-search");
  // While the header search is open the chips are hidden, so the count is
  // announced instead: every exact record plus every custom name, as on the
  // card. It is not printed on the footer button, which must keep one size in
  // both modes. The spoken status follows the catalogue language, like the rows.
  const searchStatus = byId("search-status");
  searchStatus.lang = catalogLanguage;
  const selectedStatus = (count) => catalogLanguage !== "it" ? `${count} selected`
    : count === 1 ? "1 selezionato" : `${count} selezionati`;
  function syncSearchCount() {
    const searching = !searchPanel.inert;
    const count = state.ids.length + state.custom.length;
    const status = searching ? selectedStatus(count) : "";
    if (searchStatus.textContent !== status) searchStatus.textContent = status;
  }
  // Escape leaves search from the results and the card button too; the custom
  // name field keeps Escape for cancelling its own form.
  byId("setup").addEventListener("keydown", (event) => {
    if (event.key !== "Escape" || searchPanel.inert || event.target === customInput) return;
    event.preventDefault();
    toggleSearch(false);
  });
  function toggleSearch(open, restoreFocus = true) {
    searchShell.classList.toggle("is-open", open);
    searchPanel.inert = !open;
    searchToggle.setAttribute("aria-expanded", String(open));
    byId("setup").classList.toggle("is-searching", open);
    syncSelectionMenu();
    syncSearchCount();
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
  byId("front").onclick = () => turn(true, 0, true);
  byId("flip-back").onclick = () => turn(!byId("front").hidden, 0, true);
  byId("back").addEventListener("click", (event) => {
    if (event.target.closest(".language, .kitchen-request-head") || window.getSelection()?.toString()) return;
    turn(false, 0, true);
  });
  byId("language").onchange = (event) => {
    const target = event.target.value === "en" ? "en" : "it";
    // The card keeps its current language until the switch is approved.
    event.target.value = state.language;
    if (target === state.language) return;
    requestApproval(target, () => {
      state.language = target;
      persist();
      renderCard();
    });
  };
  const customToggle = byId("custom").querySelector(".custom-toggle");
  const customInput = byId("custom-name");
  function toggleCustom(open, restoreFocus = true) {
    customToggle.setAttribute("aria-expanded", String(open));
    customToggle.hidden = open;
    byId("custom-body").hidden = !open;
    // Focused in the same task as the tap: iOS only raises the keyboard for a
    // focus() made synchronously inside the user's gesture.
    if (open) customInput.focus({preventScroll: true});
    else {
      if (restoreFocus) customToggle.focus({preventScroll: true});
      syncKeyboard();
    }
  }
  // The on-screen keyboard shrinks only the visual viewport. While the name
  // field is focused the page is padded by the covered height, so the form can
  // always be scrolled above the keyboard, and the whole form row is brought
  // between the sticky header and the keyboard (or the card button, when that
  // is what would cover it). It runs on focus and when the keyboard height
  // changes, never on scroll, so the page stays freely scrollable.
  let keyboardInset = 0;
  function syncKeyboard(reveal = false) {
    const view = window.visualViewport;
    // A field hidden in this same task (Enter, Add) is still the active element
    // until the browser moves focus, so a closed form never counts as editing.
    const editing = document.activeElement === customInput && !byId("custom-body").hidden;
    const covered = view && editing && view.scale <= 1.01 ? Math.round(window.innerHeight - view.height) : 0;
    const inset = covered > 60 ? covered : 0;
    if (inset !== keyboardInset) {
      keyboardInset = inset;
      document.documentElement.style.setProperty("--keyboard-inset", inset + "px");
      reveal = true;
    }
    if (!reveal || !editing) return;
    const form = byId("custom-form").getBoundingClientRect();
    const viewTop = view ? view.offsetTop : 0;
    const viewBottom = view ? view.offsetTop + view.height : window.innerHeight;
    const button = byId("show").getBoundingClientRect();
    const covers = button.left < form.right && button.right > form.left && button.top < viewBottom && button.bottom > viewTop;
    const top = Math.max(viewTop, pageHeader.getBoundingClientRect().bottom) + 8;
    const bottom = (covers ? button.top : viewBottom) - 8;
    // The bottom edge wins in a viewport too short for both: the field stays in view.
    const delta = form.bottom > bottom ? form.bottom - bottom : form.top < top ? form.top - top : 0;
    if (Math.abs(delta) >= 1) window.scrollBy(0, delta);
  }
  window.visualViewport?.addEventListener("resize", () => syncKeyboard());
  customInput.addEventListener("focus", () => syncKeyboard(true));
  // Deferred so focus has settled: the spacer goes as soon as the field is left,
  // without waiting for the viewport to resize.
  customInput.addEventListener("blur", () => setTimeout(syncKeyboard));
  function cancelCustom() {
    customInput.value = "";
    customInput.setCustomValidity("");
    toggleCustom(false);
  }
  // Mid-search the row is only reachable when the query matched nothing, so that
  // query becomes the editable starting name; with no search the field is blank.
  // Nothing is added until the form is submitted, through the usual checks.
  customToggle.onclick = () => {
    const typed = searchField.textContent.trim().replace(/\s+/g, " ")
      .slice(0, customInput.maxLength).replace(/[\uD800-\uDBFF]$/, "").trim();
    customInput.value = typed;
    customInput.setCustomValidity("");
    toggleCustom(true);
    customInput.setSelectionRange(typed.length, typed.length);
  };
  byId("cancel-custom").onclick = cancelCustom;
  // Enter is left to the browser's implicit submission, so it runs the same
  // submit handler as the Add button exactly once. An Enter that only confirms
  // an IME composition (229 is Safari's keydown after compositionend) is not a
  // submit.
  customInput.addEventListener("keydown", (event) => {
    if (event.key === "Escape") cancelCustom();
    else if (event.key === "Enter" && (event.isComposing || event.keyCode === 229)) event.preventDefault();
  });
  byId("custom-form").onsubmit = (event) => {
    event.preventDefault();
    const input = byId("custom-name"), name = input.value.trim();
    if (!name || name.length > 80) return;
    const existing = items().find((item) => namesItem(item, name));
    // The form is only reachable mid-search when the query matched nothing, so
    // the search is cleared to bring the full list (and the row) back.
    const showFullList = () => {
      if (byId("setup").classList.contains("is-filtering")) {
        searchField.textContent = "";
        updateSearch();
      } else renderResults();
    };
    if (existing) {
      // Already selected: close the form and point at the row instead of adding
      // a duplicate. Catalogue rows hidden from the default list (group members,
      // sub-items) have no row to show, so those keep the inline message.
      if (!existing.custom && (existing.category || legumeIDs.has(existing.id))) {
        input.setCustomValidity("This ingredient is already selected.");
        input.reportValidity();
        return;
      }
      input.value = "";
      toggleCustom(false, false);
      showFullList();
      if (!revealRow(resultCheckbox(existing))) customToggle.focus({preventScroll: true});
      return;
    }
    state.custom.push(name);
    input.value = "";
    toggleCustom(false, false);
    persist();
    showFullList();
    updateSelection(name);
    if (!revealRow(resultCheckbox({ en: name, custom: true }))) customToggle.focus({preventScroll: true});
  };
  function resultCheckbox(item) {
    return [...byId("results").querySelectorAll("input[type=checkbox]")].find((check) =>
      item.custom ? check.dataset.custom === item.en : check.dataset.ingredient === item.id);
  }
  // Focuses a list row without moving the page, then scrolls only if the row is
  // outside the area left visible between the sticky header and footer.
  function revealRow(check) {
    if (!check) return false;
    check.focus({preventScroll: true});
    const row = check.closest("li"), rect = row.getBoundingClientRect();
    const footer = document.querySelector(".footer").getBoundingClientRect();
    const button = byId("show").getBoundingClientRect();
    const top = Math.max(0, pageHeader.getBoundingClientRect().bottom);
    // The footer box spans the viewport; only the button itself can cover a row.
    const coversRow = button.left < rect.right && button.right > rect.left;
    const bottom = coversRow ? Math.min(window.innerHeight, footer.top) : window.innerHeight;
    if (rect.top < top || rect.bottom > bottom) {
      row.scrollIntoView({ block: "center", behavior: motionAllowed() ? "smooth" : "auto" });
    }
    return true;
  }
  byId("custom-name").oninput = (event) => event.target.setCustomValidity("");
  if (hasItems() && !needsApproval(state.language)) openCard();
  else {
    byId("setup").hidden = false;
    renderResults();
    updateSelection();
    // A restored profile whose custom names are not approved for its language
    // waits in the editor behind the confirmation instead of opening the card.
    if (hasItems()) openCard(true);
  }
})();
