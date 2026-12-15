const SafePlateVoice = (() => {
  const normalize = (text) => text.normalize("NFKC").toLowerCase()
    .replace(/[’‘]/g, "'").trim().replace(/\s+/g, " ");
  const grammars = {
    "en-US": { prefix: /^(?:add|i(?: am|'m) allergic to|i have an allergy to|i can't eat|i cannot eat) /, join: "and", label: "Add soy" },
    "it-IT": { prefix: /^(?:aggiungi|sono allergic[oa] (?:a|al|alla|ai|alle)|ho un'allergia (?:a|al|alla|ai|alle)|non posso mangiare) /, join: "e", label: "Aggiungi soia" },
    "ru-RU": { prefix: /^(?:добавь|у меня аллергия на|мне нельзя|я не могу есть) /, join: "и", label: "Добавь сою" },
  };
  // The exception must bind to the complete group command. The excluded name
  // denotes the Chickpeas row. Chickpea flour has its own catalog ID.
  const legumeExceptions = {
    "ru-RU": /^добавь бобовые,? (?:но )?(?:без|кроме) нута\.?$/u,
    "en-US": /^add legumes,? (?:but )?(?:without|except) chickpeas\.?$/u,
    "it-IT": /^aggiungi (?:i )?legumi,? (?:ma )?(?:senza|tranne) (?:i )?ceci\.?$/u,
  };
  const russianNames = {
    soy: ["соя", "сою"], peanuts: ["арахис"], lupin: ["люпин", "люпины"],
    chickpeas: ["нут"], "chickpea-flour": ["нутовую муку", "муку из нута"],
    lentils: ["чечевица", "чечевицу"], "lentil-flour": ["чечевичную муку", "муку из чечевицы"],
    peas: ["горох", "горошек"], milk: ["молоко"], eggs: ["яйца"], fish: ["рыба", "рыбу"],
    wheat: ["пшеница", "пшеницу"], celery: ["сельдерей"], mustard: ["горчица", "горчицу"],
    sesame: ["кунжут"], "black-beans": ["чёрную фасоль", "черную фасоль"],
    "fava-beans": ["конские бобы"],
  };
  const italianListArticle = /^(?:alle|alla|agli|ai|al|a) /;
  const removeLeafPhrases = {
    "en-US": [/^(?:remove|i can (?:eat|tolerate)) (.+)$/u, /^(.+) is (?:fine|okay|ok)(?: for me)?$/u],
    "it-IT": [/^(?:rimuovi|togli|posso mangiare) (?:il |lo |la |i |gli |le |l')?(.+)$/u],
    "ru-RU": [/^(?:убери|удали|мне можно|я могу есть) (.+)$/u, /^(.+) мне подходит$/u],
  };
  const groupNames = new Set(["legumes", "legumi", "бобовые"]);
  const broadNames = new Set(["beans", "nuts", "shellfish", "fagioli", "frutta secca", "фасоль", "бобы", "орехи"]);
  const categoryIDs = new Set(["tree-nuts", "crustaceans", "molluscs"]);
  const ambiguous = /(?:^|[^\p{L}])(?:no|not|never|or|maybe|except|without|unless|any|some|all|only|remove|delete|actually|instead|don't|dont|cannot|can't|non|oppure|forse|tranne|senza|o|tutti|solo|togli|rimuovi|не|нет|или|либо|может|возможно|без|кроме|все|только|убери|удали)(?=$|[^\p{L}])/u;

  const conversation = {
    "en-US": {
      separator: /\s*[,\.]+\s*|\s+(?:(?:and\s+)?then|and(?:\s+also)?)\s+/u,
      lead: /^(?:(?:and\s+)?then|also)(?:\s+|$)/u,
      tentative: /^(?:maybe|may be|perhaps|probably|possibly|i think|i guess)(?:\s+|$)/u,
      softEnd: /\s+(?:maybe|perhaps|probably|possibly|i think)$/u,
      veto: /\b(?:wait|sorry|scratch|correction|rather|disregard)\b/u,
    },
    "it-IT": {
      separator: /\s*[,\.]+\s*|\s+(?:(?:e\s+)?poi|e(?:\s+anche)?)\s+/u,
      lead: /^(?:(?:e\s+)?poi|anche)(?:\s+|$)/u,
      tentative: /^(?:forse|probabilmente|magari|penso(?: che)?)(?:\s+|$)/u,
      softEnd: /\s+(?:forse|probabilmente|magari)$/u,
      veto: /\b(?:aspetta|scusa|correzione|piuttosto)\b/u,
    },
    "ru-RU": {
      separator: /\s*[,\.]+\s*|\s+(?:(?:(?:а|и)\s+)?потом|и(?:\s+ещ[её])?)\s+/u,
      lead: /^(?:(?:а\s+|и\s+)?потом|ещё|еще)(?:\s+|$)/u,
      tentative: /^(?:наверное|наверно|возможно|вероятно|может(?:\s+быть)?|думаю(?:\s+что)?)(?:\s+|$)/u,
      softEnd: /\s+(?:наверное|наверно|возможно|вероятно|может(?:\s+быть)?)$/u,
      veto: /(?:^|\s)(?:стоп|ой|поправка|извини|то есть)(?=\s|$)/u,
    },
  };

  function createParser(items) {
    const indexes = new Map(Object.keys(grammars).map((locale) => [locale, new Map()]));
    for (const item of items) {
      const translations = {
        "en-US": [...item.en.split(/\s+\/\s+/), ...(item.aliases ?? []),
          ...(item.id === "peanuts" ? ["peanut"] : [])],
        "it-IT": [item.it, ...(item.id === "chickpeas" ? ["cece"] : [])],
        "ru-RU": russianNames[item.id] ?? [],
      };
      for (const [locale, names] of Object.entries(translations)) {
        const index = indexes.get(locale);
        for (const name of names) {
          const key = normalize(name);
          if (!index.has(key)) index.set(key, new Set());
          index.get(key).add(item.id);
        }
      }
    }

    const treeNuts = new Set(items.filter((item) => item.category === "tree-nuts").map((item) => item.id));
    return (text, locale, { allowName = false, segments = [] } = {}) => {
      const command = normalize(text); // An ellipsis is a pause, not a question.
      const grammar = grammars[locale];
      const rules = conversation[locale];
      const empty = { ids: [], unknown: [], groups: [], canApply: false };
      if (!grammar || !rules || !command || command.length > 320 || /[?!;:]/u.test(command) || rules.veto.test(command)) return empty;
      if (legumeExceptions[locale].test(command)) {
        return { ...empty, groups: ["legumes-group"], excludeLegume: "chickpeas" };
      }
      const index = indexes.get(locale);
      const exactLeaf = (term, article = false) => {
        const hits = index.get(term) ?? (article ? index.get(term.replace(italianListArticle, "")) : undefined);
        const id = hits?.size === 1 ? [...hits][0] : null;
        return id && !categoryIDs.has(id) && !groupNames.has(term) && !broadNames.has(term) ? id : null;
      };

      // The named whole-tree-nut record and its exact children have different
      // meanings. A first clause is only a visual anchor; never save it or
      // infer every child. A restrictive continuation must bind to that same
      // anchor within this capture and consist entirely of exact child names.
      function parseTreeNutRefinement(text) {
        if (locale !== "en-US") return null;
        const intro = /^(?:(?:all?ora|so|well|here(?:'s| is) the thing)[., ]+)+/u;
        const body = text.replace(/…+/gu, ".").replace(/\.+$/u, "").trim().replace(intro, "");
        const head = /^(?:i(?: am|'m) allergic to|i have an allergy to) (?:tree )?nuts(?=$|[., ])/u;
        const anchor = body.match(head);
        if (!anchor) return null;
        const tail = body.slice(anchor[0].length).replace(/^[., ]+/u, "");
        const scope = { ...empty, categoryScope: "tree-nuts" };
        if (!tail) return scope;
        const open = { ...scope, refining: true };
        const notAll = /^(?:but +)?not all(?=$|[., ])/u.test(tail);
        const only = /^(?:(?:but +)?not all(?: of them)?(?:[., ]+))?(?:(?:but|and) +)?(?:i(?: am|'m) only allergic to|i(?: am|'m) allergic (?:only to|to only)|i have an allergy only to|only)(?=$| )/u;
        if (!only.test(tail)) return notAll ? open : empty;
        const names = tail.replace(only, "").trim().split(/\s*,\s*(?:and(?:\s+|$))?|\s+and(?:\s+|$)/u);
        if (!names.length || names.length > 8) return open;
        const ids = new Set();
        for (const [position, word] of names.entries()) {
          const name = word.trim();
          const id = exactLeaf(name) ?? exactLeaf(name + "s");
          if (!id || !treeNuts.has(id)) {
            // Do not guess a partial name or drop an already exact member
            // merely because the next positive conjunction is unfinished.
            // A conflicting, unrelated or revised term invalidates the preview.
            const unfinished = position === names.length - 1 && (!name ||
              (!ambiguous.test(name) && [...index].some(([form, candidates]) =>
                form !== name && form.startsWith(name) && [...candidates].some((id) => treeNuts.has(id)))));
            return unfinished ? { ...open, previewIds: [...ids] } : open;
          }
          ids.add(id);
        }
        return { ...open, ids: [...ids], canApply: true };
      }

      function parseList(text) {
        const body = text.replace(/…+/gu, ".").replace(/[.,]+$/u, "").trim();
        const words = body.split(rules.separator);
        if (words.length > 6) return null;
        let filler = false, explicit = false;
        const ids = new Set();
        for (const [i, word] of words.entries()) {
          let term = word.trim();
          const hasLead = rules.lead.test(term);
          term = term.replace(rules.lead, "");
          if (hasLead && !term && i < words.length - 1) continue;
          // In an active mic list these are conversational fillers before (or
          // after) a plainly named ingredient, not a second approval step.
          if (rules.tentative.test(term) || rules.softEnd.test(term)) {
            filler = true;
            term = term.replace(rules.tentative, "").replace(rules.softEnd, "").trim().replace(rules.lead, "");
            if (!term && i < words.length - 1) continue;
          }
          if (grammar.prefix.test(term)) {
            explicit = true;
            term = term.replace(grammar.prefix, "");
            if (rules.tentative.test(term) || rules.softEnd.test(term)) {
              filler = true;
              term = term.replace(rules.tentative, "").replace(rules.softEnd, "").trim().replace(rules.lead, "");
            }
          }
          // No partial salvage after a negation, question, unknown, scope change,
          // or correction: a contradictory tail can retract the whole list.
          if (!term || (!allowName && !explicit) || ambiguous.test(term) || rules.veto.test(term)) return null;
          const id = exactLeaf(term, locale === "it-IT" && explicit);
          if (!id) return null;
          ids.add(id);
        }
        // “Probably soy, then maybe milk” is an ingredient enumeration;
        // “I think I'm allergic to soy” is a qualified medical statement.
        // Do not convert a hedged declaration or command into an allergy fact.
        if (explicit && filler) return null;
        return { ...empty, ids: [...ids], canApply: ids.size > 0 };
      }

      // A clean first-person/explicit removal can uncheck one exact record
      // already on this card. Corrections elsewhere in the turn never delete
      // existing records, and food questions and third-party speech never do.
      const removalText = command.replace(/\.$/u, "");
      for (const pattern of removeLeafPhrases[locale]) {
        const match = removalText.match(pattern);
        if (!match) continue;
        const id = exactLeaf(match[1]);
        return id ? { ...empty, ids: [id], canApply: true, remove: true } : empty;
      }
      const treeNutResult = parseTreeNutRefinement(command);
      if (treeNutResult) return treeNutResult;
      const parsed = parseList(command);
      if (parsed) return parsed;
      // Some engines return one final segment per pause but supply no punctuation
      // or connecting words. Recover only when the whole set is still exact.
      if (segments.length > 1 && segments.length <= 6) {
        const separated = segments.map((segment) => normalize(segment).replace(/[.,…]+$/u, "")).join(", ");
        return parseList(separated) ?? empty;
      }
      return empty;
    };
  }


  function createTermMarker(items, locale) {
    const names = new Map();
    const escape = (name) => name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const key = (name) => name.toLowerCase().replace(/[’‘]/gu, "'");
    const put = (name, id) => {
      const normalized = key(name);
      names.set(normalized, names.has(normalized) && names.get(normalized) !== id ? null : id);
    };
    for (const item of items) {
      const localized = locale === "it-IT" ? [item.it]
        : locale === "ru-RU" ? russianNames[item.id] ?? []
          : [...item.en.split(/\s+\/\s+/u), ...(item.aliases ?? []),
            ...(item.id === "peanuts" ? ["peanut"] : [])];
      for (const form of localized) put(form, item.id);
    }
    if (locale === "en-US") {
      put("nuts", "tree-nuts");
      for (const item of items.filter(({ category }) => category === "tree-nuts")) {
        if (item.en.endsWith("s")) put(item.en.slice(0, -1), item.id);
      }
    }
    const source = [...names].filter(([, id]) => id).map(([name]) => name)
      .sort((a, b) => b.length - a.length).map(escape).join("|");
    const rx = new RegExp("(?<![\\p{L}\\p{N}])(" + source + ")(?![\\p{L}\\p{N}])", "giu");
    return (text) => {
      const parts = [];
      let end = 0;
      for (const match of text.matchAll(rx)) {
        if (match.index > end) parts.push({ text: text.slice(end, match.index) });
        parts.push({ text: match[0], id: names.get(key(match[0])) });
        end = match.index + match[0].length;
      }
      if (end < text.length) parts.push({ text: text.slice(end) });
      return parts;
    };
  }

  function getLocalRecognition() {
    if (!window.isSecureContext) return null;
    return [window.SpeechRecognition, window.webkitSpeechRecognition].find((Recognition) =>
      Recognition && "processLocally" in Recognition.prototype && typeof Recognition.available === "function") ?? null;
  }

  function listen(Recognition, locale, { onListening, onDraft, onComplete, onFailure }) {
    const recognition = new Recognition();
    recognition.lang = locale;
    recognition.processLocally = true;
    recognition.continuous = true;
    recognition.interimResults = true;
    recognition.maxAlternatives = 3;
    let active = true, speechEnded = false, parts = [], quietTimer, hardTimer;
    const segments = () => parts.map((part) => part[0].transcript);
    const transcript = () => segments().join(" ").trim();
    const exactAgreement = () => parts.length > 0 && parts.every((part) => part[0].confidence >= 0.85 &&
      Array.from(part).every((alternative) => normalize(alternative.transcript) === normalize(part[0].transcript)));
    function clearTimers() { clearTimeout(quietTimer); clearTimeout(hardTimer); }
    function cancel() {
      if (!active) return;
      active = false;
      clearTimers();
      try { recognition.abort(); } catch { /* It may already have stopped. */ }
    }
    function fail(error) {
      if (!active) return;
      cancel();
      onFailure(error);
    }
    function waitForQuiet() {
      quietTimer = setTimeout(() => {
        if (!active || !speechEnded) return;
        try { recognition.stop(); } catch { fail("unavailable"); }
      }, 1650);
    }
    const listening = () => { if (active) onListening?.(); };
    recognition.onstart = listening;
    recognition.onaudiostart = listening;
    recognition.onspeechstart = () => {
      if (!active) return;
      listening();
      speechEnded = false;
      clearTimeout(quietTimer);
    };
    recognition.onspeechend = () => {
      if (!active || speechEnded) return;
      // Start silence at the real acoustic boundary, not a late interim/final
      // transcript. Later speechstart still cancels the full 1650ms timer.
      speechEnded = true;
      waitForQuiet();
    };
    recognition.onresult = ({ results }) => {
      if (!active) return;
      parts = Array.from(results).filter((part) => part.length);
      listening();
      onDraft(transcript(), exactAgreement(), segments());
    };
    recognition.onerror = ({ error }) => fail(error);
    recognition.onnomatch = () => fail("no-match");
    recognition.onend = () => {
      if (!active) return;
      active = false;
      clearTimers();
      const complete = speechEnded && parts.every((part) => part.isFinal);
      onComplete(transcript(), complete && exactAgreement(), segments());
    };
    return {
      start() {
        try {
          if (!recognition.processLocally) throw new Error("Local speech unavailable");
          hardTimer = setTimeout(() => fail("timeout"), 12000);
          recognition.start();
        } catch (error) { fail(error?.name === "NotAllowedError" ? "not-allowed" : "unavailable"); }
      },
      cancel,
    };
  }

  return { createParser, createTermMarker, getLocalRecognition, listen, grammars };
})();
