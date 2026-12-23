(() => {
  const $ = (id) => document.getElementById(id);
  const storageKey = "safeplate.light.fable.draft.v1";
  const known = new Map(catalog.map((item) => [item.id, item]));
  const sections = ["allergens", "note-step", "card"];
  const copies = {
    en: {
      language: "Card language", progress: (number) => `Step ${number} of 3`,
      allergenTitle: "Food allergies", allergenHint: "Choose the ingredients to show on your card.",
      search: "Search ingredients", catalog: "Ingredients", noResults: "No matching ingredients.",
      clear: "Clear all", clearShort: "Clear all", confirmClear: "Clear all selected ingredients?", cancel: "Cancel", menu: "Menu",
      noteTitle: "A note for the kitchen", noteHint: "Add any extra details you’d like the kitchen to see. This step is optional.",
      noteLabel: "Your note", notePlaceholder: "For example, please check the frying oil.", noteHelp: "Shown as written on the card and in the QR.",
      cardTitle: "Your allergy card",
      allergy: "I have a food allergy", noteOnCard: "Kitchen note (as written)",
      back: "Back", next: "Continue", show: "Show card", showQR: "Show QR", showText: "Show card",
      done: "Done", whole: "Whole category", wholeSelected: "Whole category selected", members: "Select individual ingredients.",
      outside: "Peanuts, soy and lupin are separate.", allLegumes: "All 20 legumes",
      voice: "Voice", speechLanguage: "Speech language", transcript: "What to add", reviewText: "Review", undo: "Undo",
      listen: "Speak", stop: "Cancel listening", install: "Enable offline speech",
      noSpeech: "Offline speech is unavailable. You can type here.", prepare: "Preparing offline speech…",
      readySpeech: "Say what to add, or type it below.", hearing: "Listening on this device…",
      speechError: "Listening ended. Review the text or try again.", checkMatches: "Review the matches before adding.",
      noMatches: "No clear match. Edit the phrase or choose ingredients in the list.", changed: "Selection updated",
      noChange: "Those ingredients are already selected.", undone: "Voice change undone.",
      exclusion: "Legumes selected without chickpeas. Chickpea flour remains selected.",
      qrError: "The list is too long for one QR code. You can show the text card.",
    },
    it: {
      language: "Lingua scheda", progress: (number) => `Passaggio ${number} di 3`,
      allergenTitle: "Allergie alimentari", allergenHint: "Scegli gli ingredienti da mostrare sulla scheda.",
      search: "Cerca ingredienti", catalog: "Ingredienti", noResults: "Nessun ingrediente corrispondente.",
      clear: "Deseleziona tutti", clearShort: "Deseleziona", confirmClear: "Deselezionare tutti gli ingredienti?", cancel: "Annulla", menu: "Menu",
      noteTitle: "Una nota per la cucina", noteHint: "Aggiungi eventuali dettagli per la cucina. Questo passaggio è facoltativo.",
      noteLabel: "La tua nota", notePlaceholder: "Per esempio, controllate l’olio di frittura.", noteHelp: "Compare come scritta sulla scheda e nel QR.",
      cardTitle: "La tua scheda allergie",
      allergy: "Ho un’allergia alimentare", noteOnCard: "Nota per la cucina (testo originale)",
      back: "Indietro", next: "Continua", show: "Mostra scheda", showQR: "Mostra QR", showText: "Mostra scheda",
      done: "Fatto", whole: "Categoria intera", wholeSelected: "Categoria intera selezionata", members: "Seleziona singoli ingredienti.",
      outside: "Arachidi, soia e lupini sono separati.", allLegumes: "Tutti e 20 i legumi",
      voice: "Voce", speechLanguage: "Lingua del riconoscimento", transcript: "Cosa aggiungere", reviewText: "Verifica", undo: "Annulla",
      listen: "Parla", stop: "Interrompi", install: "Attiva la voce offline",
      noSpeech: "Voce offline non disponibile. Puoi scrivere qui.", prepare: "Preparazione della voce offline…",
      readySpeech: "Pronuncia o scrivi cosa aggiungere.", hearing: "In ascolto su questo dispositivo…",
      speechError: "Ascolto terminato. Controlla il testo o riprova.", checkMatches: "Controlla le corrispondenze prima di aggiungere.",
      noMatches: "Nessuna corrispondenza certa. Modifica la frase o scegli dall’elenco.", changed: "Selezione aggiornata",
      noChange: "Gli ingredienti sono già selezionati.", undone: "Modifica vocale annullata.",
      exclusion: "Legumi selezionati senza ceci. La farina di ceci resta selezionata.",
      qrError: "L’elenco è troppo lungo per un solo codice QR. Puoi mostrare il testo della scheda.",
    },
  };
  const panelIDs = new Set(["tree-nuts", "crustaceans", "molluscs", "legumes-group"]);
  const legumes = { id: "legumes-group", en: "Legumes", it: "Legumi", image: "assets/kidney-beans.png" };
  const fold = (s) => s.normalize("NFD").replace(/\p{Diacritic}/gu, "").trim().toLowerCase();
  const node = (tag, text, name) => {
    const el = document.createElement(tag);
    if (text !== undefined) el.textContent = text;
    if (name) el.className = name;
    return el;
  };

  let saved;
  try { saved = JSON.parse(localStorage.getItem(storageKey)); } catch { /* In-memory draft. */ }
  let language = saved?.language === "it" || (!saved?.language && /^it\b/i.test(navigator.language)) ? "it" : "en";
  let note = typeof saved?.note === "string" ? saved.note.slice(0, 240) : "";
  let selection = new Set(Array.isArray(saved?.ids) ? saved.ids.filter((id) => known.has(id)) : []);
  let step = 0;
  let qrShown = false;
  let activeGroup = null;
  let groupOpener;
  let previewGroup = false;
  let voiceUndo = new Map();
  let feedback = null;
  const copy = () => copies[language];
  const name = (id) => (known.get(id) ?? legumes)[language];
  const ordered = (items) => items.sort((a, b) => a[language].localeCompare(b[language], language));
  const legumeCount = () => [...legumeIDs].filter((id) => selection.has(id)).length;
  const countLabel = () => language === "it" ? `${selection.size} selezionati` : `${selection.size} selected`;
  const persist = () => {
    try { localStorage.setItem(storageKey, JSON.stringify({ids: [...selection], note, language})); } catch { /* Retain the session draft. */ }
  };
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  const results = $("results");
  const search = $("search");
  const root = document.documentElement;
  const dock = document.querySelector(".search-dock");
  const narrow = matchMedia("(max-width: 819px)");
  let morphTimer;
  let keepSearchOpen = false;

  // Mobile first screen: once the title has scrolled away, the idle, empty search folds into the masthead lens.
  function setCompact(on) {
    if (on === root.classList.contains("is-compact")) return;
    root.classList.add("is-morphing");
    root.classList.toggle("is-compact", on);
    clearTimeout(morphTimer);
    morphTimer = setTimeout(() => root.classList.remove("is-morphing"), 480);
  }
  function syncSearch() {
    root.style.setProperty("--nav-blur-opacity", Math.min(1, Math.max(0, window.scrollY / 30)));
    const mobile = step === 0 && narrow.matches;
    if (!mobile) keepSearchOpen = false;
    const active = document.activeElement === search || keepSearchOpen || Boolean(search.value);
    // Focused or with a query, the work area keeps a screenful of height (light.css), so the pin below always holds.
    root.classList.toggle("is-searching", mobile && active);
    const idle = mobile && !active && $("voice").hidden;
    setCompact(idle && dock.parentElement.getBoundingClientRect().top <= parseFloat(getComputedStyle(dock).top) + 1);
  }
  // Mobile: park the search under the masthead, title scrolled away, first row 20px below.
  function pinSearch(smooth) {
    syncSearch();
    if (step !== 0 || !narrow.matches) return;
    const top = Math.ceil(dock.parentElement.getBoundingClientRect().top + window.scrollY - parseFloat(getComputedStyle(dock).top));
    if (Math.abs(top - window.scrollY) < 1) return;
    window.scrollTo({top, behavior: smooth && !reduced.matches ? "smooth" : "auto"});
  }
  $("search-open").onclick = () => {
    setCompact(false);
    search.focus({preventScroll:true});
  };
  search.addEventListener("focus", () => pinSearch(true));
  // A tap on the already focused field pins it again.
  search.closest("label").addEventListener("click", () => pinSearch(true));
  // Deferred, so a tap on the microphone lands before the capsule could fold.
  search.addEventListener("blur", (event) => {
    if (results.contains(event.relatedTarget)) keepSearchOpen = true;
    setTimeout(syncSearch, 150);
  });
  document.addEventListener("pointerdown", (event) => {
    if (results.contains(event.target) && document.activeElement === search) {
      keepSearchOpen = true;
    } else if (!results.contains(event.target) && !dock.contains(event.target)) {
      keepSearchOpen = false;
      requestAnimationFrame(syncSearch);
    }
  });
  document.addEventListener("focusin", (event) => {
    if (keepSearchOpen && !results.contains(event.target) && !dock.contains(event.target)) {
      keepSearchOpen = false;
      syncSearch();
    }
  });
  window.addEventListener("scroll", syncSearch, {passive:true});
  window.addEventListener("resize", syncSearch);

  function art(item) {
    const img = node("img");
    img.src = "../" + item.image;
    img.alt = "";
    return img;
  }

  function setChecked(ids, checked) {
    for (const id of ids) {
      if (checked) selection.add(id);
      else selection.delete(id);
      if (voiceUndo.has(id) && voiceUndo.get(id) !== checked) voiceUndo.delete(id);
    }
    if (!voiceUndo.size) feedback = null;
    persist();
    renderList(true);
    syncGroup();
    updateActions();
    renderFeedback();
  }

  function checkbox(id, checked, label, change) {
    const input = node("input");
    input.type = "checkbox";
    input.dataset.id = id;
    input.checked = checked;
    if (label) input.setAttribute("aria-label", label);
    input.addEventListener("change", () => change(input.checked));
    return input;
  }

  function rowFor(item, isGroup = panelIDs.has(item.id), detail = "") {
    const group = item.id === legumes.id;
    const checked = group ? legumeCount() === legumeIDs.size : selection.has(item.id);
    const mixed = group && !checked && legumeCount() > 0;
    const row = node("li", undefined, "row");
    row.dataset.row = item.id;
    row.classList.toggle("is-selected", checked);
    row.classList.toggle("is-preview", group && previewGroup);
    const copyWrap = node("span", undefined, "row-copy");
    const titleWrap = node("span");
    titleWrap.append(node("strong", item[language]));
    if (detail) titleWrap.append(node("small", detail));
    copyWrap.append(titleWrap);
    const change = (on) => setChecked(group ? legumeIDs : [item.id], on);
    if (isGroup) {
      const control = node("button", undefined, "group-open");
      control.type = "button";
      control.setAttribute("aria-haspopup", "dialog");
      control.onclick = () => openGroup(item.id, control);
      const arrow = node("span", undefined, "disclosure");
      arrow.setAttribute("aria-hidden", "true");
      control.append(art(item), copyWrap, arrow);
      row.append(control);
    } else {
      const label = node("label");
      const input = checkbox(item.id, checked, "", change);
      input.indeterminate = mixed;
      label.append(art(item), copyWrap, input);
      row.append(label);
    }
    return row;
  }

  function renderList(animate = false) {
    const query = fold($("search").value);
    const previouslyFocused = results.contains(document.activeElement) ? document.activeElement : null;
    const focusId = previouslyFocused?.closest("[data-row]")?.dataset.row;
    const focusSelector = previouslyFocused?.tagName === "INPUT" ? "input" : "button";
    const moving = animate && !query && !reduced.matches;
    const before = moving ? new Map([...results.children].map((row) => [row.dataset.row, row.getBoundingClientRect().top])) : null;
    const legumesSelected = legumeCount();
    const allLegumesSelected = legumesSelected === legumeIDs.size;
    const filtered = catalog.filter((item) => {
      if (query) return [item.en, item.it].some((label) => fold(label).includes(query))
        || item.aliases?.some((alias) => fold(alias) === query);
      if (legumeIDs.has(item.id)) return !allLegumesSelected && selection.has(item.id);
      return !item.category || selection.has(item.id);
    });
    const matchesLegumes = !query || [legumes.en, legumes.it].some((label) => fold(label).includes(query))
      || filtered.some((item) => legumeIDs.has(item.id));
    if (matchesLegumes) filtered.push(legumes);
    ordered(filtered);
    if (!query) {
      // Stable sort preserves the catalogue order within the selected and unselected portions.
      const selected = (item) => item.id === legumes.id ? allLegumesSelected : selection.has(item.id);
      filtered.sort((a, b) => Number(selected(b)) - Number(selected(a)));
    }
    results.replaceChildren(...filtered.map((item) => {
      let detail = known.get(item.category)?.[language] ?? "";
      if (item.id === legumes.id) {
        detail = !legumesSelected ? copy().outside : language === "it"
          ? `${legumesSelected} di ${legumeIDs.size} selezionati`
          : `${legumesSelected} of ${legumeIDs.size} selected`;
      } else if (panelIDs.has(item.id)) {
        const count = catalog.filter((entry) => entry.category === item.id && selection.has(entry.id)).length;
        if (selection.has(item.id)) detail = copy().wholeSelected;
        else if (count) detail = language === "it"
          ? `${count} ${count === 1 ? "selezionato" : "selezionati"}`
          : `${count} selected`;
      }
      return rowFor(item, undefined, detail);
    }));
    results.toggleAttribute("data-sorted", !query);
    $("count").textContent = countLabel();
    $("no-results").hidden = filtered.length > 0;
    if (focusId) results.querySelector(`[data-row="${focusId}"] ${focusSelector}`)?.focus({preventScroll:true});
    if (before) {
      const moves = [...results.children].map((row) => [row, before.get(row.dataset.row) - row.getBoundingClientRect().top]);
      for (const [row, delta] of moves) if (Number.isFinite(delta) && Math.abs(delta) > 2) {
        row.animate([{transform:`translateY(${delta}px)`}, {transform:"none"}], {
          duration: 340, easing:"cubic-bezier(.2,.8,.2,1)",
        });
      }
    }
  }

  function openGroup(id, opener) {
    activeGroup = id;
    groupOpener = opener;
    const items = id === legumes.id ? catalog.filter((item) => legumeIDs.has(item.id))
      : catalog.filter((item) => item.category === id);
    $("group-title").textContent = name(id);
    $("group-caption").textContent = id === legumes.id ? copy().outside : copy().members;
    const rows = ordered(items).map((item) => rowFor(item, false));
    rows.unshift(id === legumes.id
      ? rowFor({ ...legumes, [language]: copy().allLegumes }, false)
      : rowFor(known.get(id), false, copy().whole));
    $("group-rows").replaceChildren(...rows);
    $("group").showModal();
  }

  function syncGroup() {
    if (!$("group").open) return;
    for (const input of $("group-rows").querySelectorAll("input")) {
      const bulkLegumes = input.dataset.id === legumes.id;
      input.checked = bulkLegumes ? legumeCount() === legumeIDs.size : selection.has(input.dataset.id);
      input.indeterminate = bulkLegumes && !input.checked && legumeCount() > 0;
      input.closest(".row").classList.toggle("is-selected", input.checked);
    }
  }
  $("group-close").onclick = () => $("group").close();
  const groupSheet = $("group");
  const groupGrab = groupSheet.querySelector(".sheet-grab");
  let grabStart;
  groupGrab.addEventListener("pointerdown", (event) => {
    if (!event.isPrimary || event.button !== 0) return;
    grabStart = event.clientY;
    groupGrab.setPointerCapture(event.pointerId);
  });
  groupGrab.addEventListener("pointermove", (event) => {
    if (!groupGrab.hasPointerCapture(event.pointerId) || grabStart === undefined) return;
    groupSheet.style.translate = `0 ${Math.max(0, event.clientY - grabStart)}px`;
  });
  groupGrab.addEventListener("pointerup", (event) => {
    if (!groupGrab.hasPointerCapture(event.pointerId) || grabStart === undefined) return;
    if (event.clientY - grabStart >= 72) groupSheet.close();
  });
  groupGrab.addEventListener("lostpointercapture", () => {
    grabStart = undefined;
    groupSheet.style.removeProperty("translate");
  });

  // A tap on the dimmed backdrop dismisses a sheet, as it would in a native app.
  for (const sheet of document.querySelectorAll("dialog.sheet")) {
    sheet.addEventListener("click", (event) => {
      if (event.target !== sheet) return;
      const box = sheet.getBoundingClientRect();
      const inside = event.clientX >= box.left && event.clientX <= box.right
        && event.clientY >= box.top && event.clientY <= box.bottom;
      if (!inside) sheet.close();
    });
  }
  $("group").addEventListener("close", () => {
    const target = groupOpener?.isConnected ? groupOpener : results.querySelector(`[data-row="${activeGroup}"] button`);
    target?.focus({preventScroll:true});
    activeGroup = null;
  });

  function drawQR(host, payload) {
    try {
      qrcode.stringToBytes = qrcode.stringToBytesFuncs["UTF-8"];
      const qr = qrcode(0, "M");
      qr.addData(payload, "Byte");
      qr.make();
      const count = qr.getModuleCount(), cell = 6;
      const canvas = node("canvas");
      canvas.setAttribute("role", "img");
      canvas.setAttribute("aria-label", copy().showQR);
      canvas.width = canvas.height = (count + 8) * cell;
      const ctx = canvas.getContext("2d");
      ctx.fillStyle = "#ffffff";
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.fillStyle = "#242320";
      for (let y = 0; y < count; y++) {
        for (let x = 0; x < count; x++) if (qr.isDark(y, x)) ctx.fillRect((x + 4) * cell, (y + 4) * cell, cell, cell);
      }
      host.append(canvas);
    } catch {
      host.append(node("p", copy().qrError, "qr-message"));
    }
  }

  function renderSheet() {
    const host = $("card-sheet");
    const items = ordered([...selection].map((id) => known.get(id)));
    const noteText = note.trim();
    host.replaceChildren(node("h2", copy().allergy));
    if (qrShown) {
      drawQR(host, [copy().allergy, ...items.map((item) => item[language]),
        ...(noteText ? [copy().noteOnCard, noteText] : [])].join("\n"));
      return;
    }
    const list = node("ul", undefined, "rows");
    for (const item of items) {
      const row = node("li", undefined, "row");
      row.dataset.id = item.id;
      row.append(art(item), node("strong", item[language]));
      list.append(row);
    }
    host.append(list);
    if (noteText) {
      const block = node("div", undefined, "card-note");
      block.append(node("h3", copy().noteOnCard), node("p", noteText));
      host.append(block);
    }
  }

  const navigation = $("navigation");
  const destinations = navigation.querySelectorAll("nav button");
  destinations.forEach((button, index) => {
    button.onclick = () => {
      navigation.open = false;
      enterStep(index);
    };
  });
  document.addEventListener("click", (event) => {
    if (!navigation.contains(event.target)) navigation.open = false;
  });
  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && navigation.open) {
      navigation.open = false;
      navigation.querySelector("summary").focus();
    }
  });
  navigation.addEventListener("focusout", (event) => {
    if (event.relatedTarget && !navigation.contains(event.relatedTarget)) navigation.open = false;
  });

  function updateActions() {
    destinations.forEach((button, index) => {
      button.disabled = index > 0 && !selection.size;
      if (index === step) button.setAttribute("aria-current", "step");
      else button.removeAttribute("aria-current");
    });
    // Footer secondary: only on the ingredient step, and only with something to clear.
    $("clear-all").hidden = step !== 0 || !selection.size;
    $("step-progress").textContent = copy().progress(step + 1);
    const next = $("next");
    next.textContent = [copy().next, copy().show, qrShown ? copy().showText : copy().showQR][step];
    if (step === 0 && selection.size) {
      // The count rides along in the action instead of a separate caption.
      const badge = node("span", String(selection.size), "cta-count");
      badge.setAttribute("aria-hidden", "true");
      next.append(badge);
      next.setAttribute("aria-label", `${copy().next}, ${countLabel()}`);
    } else next.removeAttribute("aria-label");
    next.disabled = step === 0 && selection.size === 0;
    $("back").hidden = step === 0;
  }

  function enterStep(next) {
    if (next > 0 && !selection.size) return;
    if (step === 0 && next !== step && !$("voice").hidden) toggleVoice(false);
    step = next;
    qrShown = false;
    sections.forEach((id, index) => { $(id).hidden = index !== step; });
    if (step === 0) renderList();
    if (step === 2) renderSheet();
    updateActions();
    window.scrollTo(0, 0);
    syncSearch();
    $(sections[step]).querySelector("h1").focus({preventScroll:true});
  }
  $("next").onclick = () => {
    if (step < 2) enterStep(step + 1);
    else {
      qrShown = !qrShown;
      renderSheet();
      updateActions();
      window.scrollTo(0, 0);
    }
  };
  $("back").onclick = () => enterStep(step - 1);
  $("search").oninput = () => {
    renderList();
    results.scrollTop = 0;
    // Page scroll on mobile: hold the pinned position at once, whatever the result count or typing speed.
    pinSearch(false);
  };
  const confirmSheet = $("confirm");
  $("clear-all").onclick = () => {
    if (!selection.size) return;
    $("confirm-detail").textContent = countLabel();
    confirmSheet.returnValue = "";
    confirmSheet.showModal();
  };
  $("confirm-cancel").onclick = () => confirmSheet.close();
  $("confirm-ok").onclick = () => confirmSheet.close("clear");
  confirmSheet.addEventListener("close", () => {
    if (confirmSheet.returnValue !== "clear") {
      $("clear-all").focus({preventScroll: true});
      return;
    }
    setChecked([...selection], false);
    if (step > 0) enterStep(0);
    else $("allergen-title").focus({preventScroll: true});
  });
  $("note").value = note;
  function noteChanged() {
    note = $("note").value;
    $("note-count").textContent = `${note.length} / 240`;
    persist();
    updateActions();
  }
  $("note").oninput = noteChanged;

  function localize() {
    document.documentElement.lang = language;
    document.querySelectorAll("[data-copy]").forEach((element) => {
      element.textContent = copy()[element.dataset.copy];
    });
    $("language").setAttribute("aria-label", copy().language);
    $("clear-all").setAttribute("aria-label", copy().clear);
    navigation.querySelector("summary").setAttribute("aria-label", copy().menu);
    $("search").placeholder = copy().search;
    $("note").placeholder = copy().notePlaceholder;
    $("transcript").placeholder = SafePlateVoice.grammars[$("voice-language").value].label;
    results.setAttribute("aria-label", copy().catalog);
    $("note-count").textContent = `${note.length} / 240`;
    renderList();
    if (step === 2) renderSheet();
    updateActions();
    renderFeedback();
  }
  $("language").value = language;
  $("language").onchange = () => {
    language = $("language").value;
    persist();
    localize();
    if (!$("voice").hidden) { stopSpeech(); checkSpeech(); }
  };

  const parseVoice = SafePlateVoice.createParser(catalog);
  const Recognition = SafePlateVoice.getLocalRecognition();
  const voiceLocale = $("voice-language");
  const transcript = $("transcript");
  const listen = $("listen");
  voiceLocale.value = /^ru\b/i.test(navigator.language) ? "ru-RU" : language === "it" ? "it-IT" : "en-US";
  let speechSupport = "unavailable";
  let supportCheck = 0;
  let session = null;

  function setPreview(match) {
    previewGroup = Boolean(match);
    results.querySelector('[data-row="legumes-group"]')?.classList.toggle("is-preview", previewGroup);
  }
  function stopSpeech() {
    if (session) {
      session.cancel();
      session = null;
    }
    setPreview(false);
    updateSpeechButton();
  }
  function toggleVoice(open) {
    $("voice").hidden = !open;
    $("voice-toggle").setAttribute("aria-expanded", String(open));
    if (open) checkSpeech();
    else { ++supportCheck; stopSpeech(); }
    syncSearch();
  }
  $("voice-toggle").onclick = () => toggleVoice($("voice").hidden);
  function updateSpeechButton() {
    listen.hidden = !Recognition || speechSupport === "unavailable";
    listen.disabled = speechSupport === "checking" || speechSupport === "downloading";
    listen.textContent = session ? copy().stop : speechSupport === "available" ? copy().listen
      : speechSupport === "downloadable" ? copy().install : copy().prepare;
  }
  async function checkSpeech(install = false) {
    const request = ++supportCheck;
    speechSupport = Recognition ? "checking" : "unavailable";
    updateSpeechButton();
    $("voice-status").textContent = Recognition ? copy().prepare : copy().noSpeech;
    const options = {langs: [voiceLocale.value], processLocally:true};
    let support = "unavailable";
    try {
      if (Recognition && (!install || await Recognition.install(options))) support = await Recognition.available(options);
    } catch { /* The text path remains available. */ }
    if (request !== supportCheck) return;
    speechSupport = support === "downloadable" && !Recognition?.install ? "unavailable" : support;
    updateSpeechButton();
    $("voice-status").textContent = speechSupport === "unavailable" ? copy().noSpeech
      : speechSupport === "downloading" ? copy().prepare : copy().readySpeech;
    if (speechSupport === "downloading") setTimeout(() => {
      if (request === supportCheck && !$("voice").hidden) checkSpeech();
    }, 2500);
  }

  function renderFeedback() {
    $("voice-feedback").hidden = !feedback;
    $("voice-feedback-text").textContent = feedback ? copy()[feedback] : "";
    $("undo").hidden = !voiceUndo.size;
  }
  function applySpoken(ids, exclude) {
    const changes = new Map(ids.filter((id) => !selection.has(id)).map((id) => [id, true]));
    if (exclude && selection.has(exclude)) changes.set(exclude, false);
    if (!changes.size) return false;
    for (const [id, checked] of changes) checked ? selection.add(id) : selection.delete(id);
    voiceUndo = changes;
    feedback = exclude ? "exclusion" : "changed";
    persist();
    renderList(true);
    updateActions();
    renderFeedback();
    return true;
  }
  $("undo").onclick = () => {
    for (const [id, checked] of voiceUndo) checked ? selection.delete(id) : selection.add(id);
    voiceUndo.clear();
    feedback = "undone";
    persist();
    renderList(true);
    updateActions();
    renderFeedback();
    $("voice-toggle").focus({preventScroll:true});
  };

  function reviewVoice(text, auto = false) {
    const review = $("voice-matches");
    review.replaceChildren();
    const result = parseVoice(text, voiceLocale.value, {allowName:!auto});
    if (auto && legumeIDs.has(result.excludeLegume)) {
      const ids = [...legumeIDs].filter((id) => id !== result.excludeLegume);
      $("voice-status").textContent = applySpoken(ids, result.excludeLegume) ? "" : copy().noChange;
    } else if (auto && result.canApply && result.ids.length) {
      const status = applySpoken(result.ids) ? "" : copy().noChange;
      $("voice-status").textContent = result.unknown.length
        ? `${copy().noMatches} (${result.unknown.join(", ")})` : status;
    } else {
      for (const id of [...result.ids, ...result.groups]) {
        const button = node("button", name(id), "pill");
        button.type = "button";
        button.onclick = () => {
          if (result.groups.includes(id)) openGroup(id, button);
          else {
            if (!applySpoken([id])) $("voice-status").textContent = copy().noChange;
            button.remove();
            (review.querySelector("button") ?? transcript).focus({preventScroll:true});
          }
        };
        review.append(button);
      }
      $("voice-status").textContent = review.childElementCount ? copy().checkMatches : copy().noMatches;
    }
  }
  $("voice-form").onsubmit = (event) => {
    event.preventDefault();
    stopSpeech();
    reviewVoice(transcript.value);
  };
  transcript.oninput = () => {
    stopSpeech();
    $("voice-matches").replaceChildren();
  };
  voiceLocale.onchange = () => {
    stopSpeech();
    transcript.value = "";
    transcript.placeholder = SafePlateVoice.grammars[voiceLocale.value].label;
    $("voice-matches").replaceChildren();
    checkSpeech();
  };
  listen.onclick = () => {
    if (session) { stopSpeech(); $("voice-status").textContent = copy().speechError; return; }
    if (speechSupport === "downloadable") { checkSpeech(true); return; }
    if (speechSupport !== "available") return;
    transcript.value = "";
    $("voice-matches").replaceChildren();
    $("voice-status").textContent = copy().hearing;
    session = SafePlateVoice.listen(Recognition, voiceLocale.value, {
      onDraft(text) {
        transcript.value = text;
        const result = parseVoice(text, voiceLocale.value);
        setPreview(result.groups.includes(legumes.id) && !result.ids.length && !result.unknown.length);
      },
      onComplete(text, certain) {
        stopSpeech();
        if ($("voice").hidden || document.hidden) return;
        if (text) reviewVoice(text, certain);
        else $("voice-status").textContent = copy().speechError;
      },
      onFailure() { stopSpeech(); $("voice-status").textContent = copy().speechError; },
    });
    updateSpeechButton();
    session.start();
  };
  document.addEventListener("visibilitychange", () => { if (document.hidden) stopSpeech(); });
  window.addEventListener("pagehide", stopSpeech);
  localize();
  syncSearch();
})();
