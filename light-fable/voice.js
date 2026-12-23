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
  const groupNames = new Set(["legumes", "legumi", "бобовые"]);
  const broadNames = new Set(["beans", "nuts", "shellfish", "fagioli", "frutta secca", "фасоль", "бобы", "орехи"]);
  const categoryIDs = new Set(["tree-nuts", "crustaceans", "molluscs"]);
  const ambiguous = /(?:^|[^\p{L}])(?:no|not|never|or|maybe|except|without|unless|any|some|all|only|remove|delete|actually|instead|don't|dont|cannot|can't|non|oppure|forse|tranne|senza|o|tutti|solo|togli|rimuovi|не|нет|или|либо|может|возможно|без|кроме|все|только|убери|удали)(?=$|[^\p{L}])/u;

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

    return (text, locale, { allowName = false } = {}) => {
      const command = normalize(text);
      const grammar = grammars[locale];
      const empty = { ids: [], unknown: [], groups: [], canApply: false };
      if (!grammar || command.length > 320 || /[?!;:…]/u.test(command)) return empty;
      if (legumeExceptions[locale].test(command)) {
        return { ...empty, groups: ["legumes-group"], excludeLegume: "chickpeas" };
      }
      const hasIntent = grammar.prefix.test(command);
      const body = command.replace(grammar.prefix, "").replace(/\.$/, "");
      if ((!hasIntent && !allowName) || ambiguous.test(body)) return empty;
      // A comma followed by a conjunction is one list boundary.
      const separator = new RegExp(`\\s*,\\s*(?:${grammar.join}\\s+)?|(?:^|\\s+)${grammar.join}(?:\\s+|$)`, "u");
      const terms = body.split(separator).map((term) => term.trim());
      const ids = new Set(), groups = new Set(), unknown = new Set();
      for (const term of terms) {
        if (!term || /[.]/.test(term) || grammar.prefix.test(term)
            || /^(?:and|e|и)(?:\s|$)/u.test(term)) return empty;
        if (groupNames.has(term) || (locale === "it-IT" && term === "i legumi")) {
          groups.add("legumes-group");
          continue;
        }
        if (broadNames.has(term)) return empty;
        const index = indexes.get(locale);
        const matches = index.get(term) ?? (locale === "it-IT" && hasIntent
          ? index.get(term.replace(italianListArticle, "")) : undefined);
        if (matches?.size > 1) return empty;
        if (matches?.size === 1) {
          const [id] = matches;
          (categoryIDs.has(id) ? groups : ids).add(id);
        } else {
          if ([...indexes.values()].some((other) => other !== index && other.has(term))) return empty;
          unknown.add(term);
        }
      }
      // An unknown single word in a clear list can be reported independently.
      // An unknown phrase may qualify a nearby item, so show matches for review.
      const canApply = groups.size === 0 && [...unknown].every((term) => /^\p{L}+$/u.test(term));
      return { ids: [...ids], unknown: [...unknown], groups: [...groups], canApply };
    };
  }

  function getLocalRecognition() {
    if (!window.isSecureContext) return null;
    return [window.SpeechRecognition, window.webkitSpeechRecognition].find((Recognition) =>
      Recognition && "processLocally" in Recognition.prototype && typeof Recognition.available === "function") ?? null;
  }

  function listen(Recognition, locale, { onDraft, onComplete, onFailure }) {
    const recognition = new Recognition();
    recognition.lang = locale;
    recognition.processLocally = true;
    recognition.continuous = false;
    recognition.interimResults = true;
    recognition.maxAlternatives = 3;
    let active = true, speechEnded = false, parts = [];
    const transcript = () => parts.map((part) => part[0].transcript).join(" ").trim();
    function cancel() {
      if (!active) return;
      active = false;
      try { recognition.abort(); } catch { /* It may already have stopped. */ }
    }
    function fail(error) {
      if (!active) return;
      cancel();
      onFailure(error);
    }
    recognition.onspeechend = () => { speechEnded = true; };
    recognition.onresult = ({ results }) => {
      if (!active) return;
      parts = Array.from(results).filter((part) => part.length);
      onDraft(transcript());
    };
    recognition.onerror = ({ error }) => fail(error);
    recognition.onnomatch = () => fail("no-match");
    recognition.onend = () => {
      if (!active) return;
      active = false;
      const complete = speechEnded && parts.length > 0 && parts.every((part) => part.isFinal);
      const certain = complete && parts.every((part) => part[0].confidence >= 0.75 &&
        Array.from(part).every((alternative) => normalize(alternative.transcript) === normalize(part[0].transcript)));
      onComplete(transcript(), certain);
    };
    return {
      start() {
        try {
          if (!recognition.processLocally) throw new Error("Local speech unavailable");
          recognition.start();
        } catch { fail("unavailable"); }
      },
      cancel,
    };
  }

  return { createParser, getLocalRecognition, listen, grammars };
})();
