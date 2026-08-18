// Fast bootstrap: load the UI, preload the dictionary, and index it without blocking the page.
const mainScript = document.createElement("script");
mainScript.src = "app-main.js";
mainScript.onload = async () => {
  const fastController = installFastDictionaryDisplay();
  const bundledDictionaries = [
    { mode: "ro-en", path: "dictionaries/wty-ro-en.zip", name: "wty-ro-en.zip" },
    { mode: "en-uk", path: "dictionaries/wty-en-uk-gloss.zip", name: "wty-en-uk-gloss.zip" }
  ];
  const results = await Promise.allSettled(bundledDictionaries.map(async (item) => {
    const response = await fetch(item.path, { cache: "no-store" });
    if (!response.ok) throw new Error(`${item.name} not found`);
    const blob = await response.blob();
    return importDictionary(new File([blob], item.name, { type: "application/zip" }), item.mode);
  }));
  await fastController.buildDictionaryIndex(dictionaries["ro-en"]);
  await fastController.buildDictionaryIndex(dictionaries["en-uk"]);
  const status = document.querySelector("#dictionaryStatus");
  if (status) {
    const active = getTranslationMode();
    const loaded = dictionaries[active.id];
    status.textContent = loaded?.entries?.length ? `${loaded.name} · preloaded locally` : "Bundled dictionary unavailable · start with run-app.ps1 or import a ZIP manually.";
  }
  if (results.some((result) => result.status === "rejected")) console.warn("One or more bundled dictionaries could not be loaded.");
};

function installFastDictionaryDisplay() {
  const style = document.createElement("style");
  style.textContent = `.inflection-card{margin-top:10px;padding:10px;border-left:2px solid var(--ochre);background:rgba(209,155,69,.09);color:var(--ink-soft);font-size:10px;line-height:1.5}.inflection-card b{color:var(--ink)}.lemma-detail{margin-top:12px;padding-top:10px;border-top:1px solid var(--line)}.lemma-detail-title,.entry-section-title{color:var(--terracotta);font:500 9px "DM Mono",monospace;letter-spacing:.08em;text-transform:uppercase}.lemma-detail .entry-glossary{margin-top:7px}.entry-sections{margin-top:10px;display:grid;gap:7px}.entry-section{padding:7px 8px;background:rgba(30,48,65,.035);font-size:10px;line-height:1.45}.entry-section-title{display:block;margin-bottom:3px;font-size:8px}.form-chip.more{color:var(--ink-soft)}`;
  document.head.appendChild(style);

  let buildingDictionary = null; const indexCache = new Map();
  let hoverTimer; let selectionCommitTimer; let pointerSelecting = false; let activeSelectionText = ""; let interactionId = 0;
  function fastKey(value) { return removeDiacritics(String(value || "").toLowerCase().replace(/[„”“"'’.,!?;:()\[\]{}]/g, "").replace(/\s+/g, " ").trim()); }
  function removeDiacritics(value) { return String(value).normalize("NFD").replace(/[\u0300-\u036f]/g, ""); }
  function addToIndex(map, key, entry) { if (!key) return; const list = map.get(key); if (list) list.push(entry); else map.set(key, [entry]); }
  function inflectionData(entry) { if (!String(entry.tags || "").includes("non-lemma") || !Array.isArray(entry.glossary)) return []; return entry.glossary.flatMap((item) => { if (!Array.isArray(item) || typeof item[0] !== "string") return []; const labels = Array.isArray(item[1]) ? item[1] : [item[1]]; return [{ lemma: item[0], labels: labels.filter(Boolean).map(String) }]; }); }
  function buildDictionaryIndex(targetDictionary = dictionary) {
    if (!targetDictionary?.entries?.length) return Promise.resolve();
    if (indexCache.has(targetDictionary)) return Promise.resolve();
    if (buildingDictionary?.target === targetDictionary) return buildingDictionary.promise;
    const lookupIndex = new Map(); const formIndex = new Map(); const entries = targetDictionary.entries; let cursor = 0;
    const promise = new Promise((resolve) => {
      const chunk = () => {
        const end = Math.min(cursor + 20000, entries.length);
        for (; cursor < end; cursor += 1) {
          const entry = entries[cursor]; const inflections = inflectionData(entry);
          if (inflections.length) { entry.inflections = inflections; entry.glossary = []; }
          addToIndex(lookupIndex, fastKey(entry.expression), entry); addToIndex(lookupIndex, fastKey(entry.reading), entry);
          (entry.inflections || []).forEach((form) => { const key = fastKey(form.lemma); if (!formIndex.has(key)) formIndex.set(key, new Set()); formIndex.get(key).add(entry.expression); });
        }
        if (cursor < entries.length) setTimeout(chunk, 0);
        else { indexCache.set(targetDictionary, { lookupIndex, formIndex }); if (buildingDictionary?.target === targetDictionary) buildingDictionary = null; resolve(); }
      };
      chunk();
    });
    buildingDictionary = { target: targetDictionary, promise };
    return promise;
  }
  function fastLookup(value) { const cached = indexCache.get(dictionary); return cached ? cached.lookupIndex.get(fastKey(value)) || [] : []; }
  function fastForms(value) { const cached = indexCache.get(dictionary); return cached ? [...(cached.formIndex.get(fastKey(value)) || new Set())].slice(0, 28) : []; }
  function englishFormCandidates(value) {
    const word = fastKey(value); const candidates = []; const add = (lemma, label) => { if (lemma && lemma !== word && !candidates.some((item) => item.lemma === lemma)) candidates.push({ lemma, label }); };
    const irregular = { went: "go", gone: "go", saw: "see", seen: "see", did: "do", done: "do", had: "have", made: "make", took: "take", taken: "take", came: "come", bought: "buy", thought: "think", found: "find", left: "leave", felt: "feel", told: "tell", gave: "give", knew: "know", known: "know", wrote: "write", written: "write" };
    if (irregular[word]) add(irregular[word], "irregular past form");
    if (/ied$/.test(word)) add(`${word.slice(0, -3)}y`, "past tense / past participle");
    if (/ed$/.test(word)) {
      const stem = word.slice(0, -2); add(stem, "past tense / past participle"); add(word.slice(0, -1), "past tense / past participle");
      if (/(.)\1$/.test(stem)) add(stem.slice(0, -1), "past tense / past participle");
    }
    if (/ing$/.test(word)) {
      const stem = word.slice(0, -3); add(stem, "present participle / gerund"); add(`${stem}e`, "present participle / gerund");
      if (/(.)\1$/.test(stem)) add(stem.slice(0, -1), "present participle / gerund");
    }
    if (/ies$/.test(word)) add(`${word.slice(0, -3)}y`, "third-person singular / plural form");
    if (/es$/.test(word)) add(word.slice(0, -2), "third-person singular / plural form");
    if (/s$/.test(word) && !/ss$/.test(word)) add(word.slice(0, -1), "third-person singular / plural form");
    return candidates;
  }
  function lookupDictionary(value) {
    const direct = fastLookup(value); if (direct.length || activeMode().id !== "en-uk") return { entries: direct, form: null };
    for (const candidate of englishFormCandidates(value)) {
      const matches = fastLookup(candidate.lemma); if (!matches.length) continue;
      const verbMatches = matches.filter((entry) => /(^|\s|,)(v|verb)(\s|,|$)/i.test(`${entry.tags} ${entry.rules}`));
      return { entries: verbMatches.length ? verbMatches : matches, form: { query: value, lemma: candidate.lemma, label: candidate.label } };
    }
    return { entries: [], form: null };
  }
  function readingSelection() { const selection = window.getSelection(); if (!selection || selection.isCollapsed || !selection.rangeCount) return ""; const range = selection.getRangeAt(0); const reading = document.querySelector("#readingContent"); if (!reading || !reading.contains(range.commonAncestorContainer)) return ""; return selection.toString().replace(/\s+/g, " ").trim(); }
  function setSelectionStatus(locked) { const status = document.querySelector("#selectionLock"); if (status) status.classList.toggle("hidden", !locked); const button = document.querySelector("#clearSelection"); if (button) button.textContent = locked ? "clear selection" : "clear"; }
  function invalidateInteraction() { interactionId += 1; clearTimeout(hoverTimer); clearTimeout(selectionCommitTimer); }
  function releaseSelection({ clearView = false, clearBrowser = true } = {}) { activeSelectionText = ""; pointerSelecting = false; invalidateInteraction(); setSelectionStatus(false); if (clearBrowser) window.getSelection()?.removeAllRanges(); if (clearView) { clearActive(); document.querySelector("#inspectorEmpty")?.classList.remove("hidden"); document.querySelector("#inspectorResult")?.classList.add("hidden"); document.querySelector("#dictionaryEntries")?.classList.add("hidden"); } }
  function lockSelection(text) { activeSelectionText = text; pointerSelecting = false; invalidateInteraction(); setSelectionStatus(true); }
  function selectionIsActive() { return Boolean(activeSelectionText || pointerSelecting || readingSelection()); }
  function activeMode() { return typeof getTranslationMode === "function" ? getTranslationMode() : { id: "ro-en", dictionary: true, shortLabel: "RO → EN" }; }
  function nodeText(node) { if (node == null) return ""; if (typeof node === "string" || typeof node === "number") return String(node); if (Array.isArray(node)) return node.map(nodeText).join(""); return nodeText(node.content); }
  function glossNodeParts(node) { const glosses = []; const examples = []; (node.content || []).forEach((item) => { if (item?.tag !== "li") return; const text = []; let exampleText = ""; function walk(child) { if (child == null) return; if (typeof child === "string" || typeof child === "number") { text.push(String(child)); return; } if (Array.isArray(child)) { child.forEach(walk); return; } const marker = child.data?.content || ""; if (marker === "tags" || String(marker).startsWith("details-entry-")) { if (String(marker).startsWith("details-entry-examples")) exampleText = nodeText(child.content).replace(/\s+/g, " ").trim(); return; } walk(child.content); } walk(item.content); const clean = text.join("").replace(/\s+/g, " ").trim(); if (clean) glosses.push(clean); if (exampleText) examples.push(exampleText); }); return { glosses, examples }; }
  function entryParts(entry) { const sections = []; const glosses = []; const examples = []; function walk(node) { if (node == null) return; if (Array.isArray(node)) { node.forEach(walk); return; } if (typeof node === "string" || typeof node === "number") return; const marker = node.data?.content || ""; if (marker === "glosses") { const part = glossNodeParts(node); glosses.push(...part.glosses); examples.push(...part.examples); return; } if (marker === "glossary") { const collect = (child) => { if (child == null) return; if (Array.isArray(child)) { child.forEach(collect); return; } if (typeof child === "object" && child.tag === "li") { const translation = nodeText(child.content).replace(/\s+/g, " ").trim(); if (translation) glosses.push(translation); return; } if (typeof child === "object") collect(child.content); }; collect(node.content); return; } if (marker === "sense-label") { const sense = nodeText(node.content).replace(/\s+/g, " ").trim(); if (sense) sections.push({ title: "Sense", text: sense }); return; } if (marker === "backlink") return; if (String(marker).startsWith("details-entry-")) { const summary = (node.content || []).find((child) => child?.tag === "summary"); const body = (node.content || []).filter((child) => child?.tag !== "summary"); if (summary) sections.push({ title: nodeText(summary.content), text: nodeText(body).replace(/\s+/g, " ").trim() }); return; } if (node.type === "structured-content") { walk(node.content); return; } walk(node.content); } walk(entry.glossary); return { sections, glosses, examples }; }
  function displayTags(entry) { return [entry.tags, entry.rules, entry.termTags].filter(Boolean).filter((tag) => !String(tag).includes("non-lemma")).join(" · "); }
  function lemmaEntries(lemma) { return fastLookup(lemma).filter((entry) => !String(entry.tags || "").includes("non-lemma")).slice(0, 5); }
  function sectionsHTML(parts) { const sections = [...parts.sections]; if (parts.examples.length) sections.push({ title: "Examples", text: parts.examples.join(" · ") }); return sections.length ? `<div class="entry-sections">${sections.map((section) => `<div class="entry-section"><span class="entry-section-title">${escapeHTML(section.title)}</span>${escapeHTML(section.text)}</div>`).join("")}</div>` : ""; }
  function glossHTML(parts) { return parts.glosses.length ? `<ol>${parts.glosses.map((gloss) => `<li>${escapeHTML(gloss)}</li>`).join("")}</ol>` : "No translation gloss was supplied for this entry."; }
  function renderLemma(parent) { const parts = entryParts(parent); return `<div class="lemma-detail"><div class="lemma-detail-title">Lemma: ${escapeHTML(parent.expression)}${displayTags(parent) ? ` · ${escapeHTML(displayTags(parent))}` : ""}</div>${sectionsHTML(parts)}<div class="entry-glossary">${glossHTML(parts)}</div></div>`; }
  function renderDictionary(entries) { const cards = entries.map((entry) => { const inflections = entry.inflections || []; if (!inflections.length) { const parts = entryParts(entry); const forms = fastForms(entry.expression); return `<article class="dictionary-entry"><div class="entry-head"><span class="entry-expression">${escapeHTML(entry.expression)}</span>${entry.reading ? `<span class="entry-reading">[${escapeHTML(entry.reading)}]</span>` : ""}${displayTags(entry) ? `<span class="entry-tags">${escapeHTML(displayTags(entry))}</span>` : ""}</div>${sectionsHTML(parts)}<div class="entry-glossary">${glossHTML(parts)}</div>${forms.length ? `<div class="forms-block"><div class="forms-title">Other forms / inflections</div><div class="forms-list">${forms.map((form) => `<span class="form-chip">${escapeHTML(form)}</span>`).join("")}</div></div>` : ""}</article>`; } const analyses = [...new Map(inflections.map((item) => [`${item.lemma}|${item.labels.join("/")}`, item])).values()]; const lemma = analyses[0].lemma; const grammar = [...new Set(analyses.flatMap((item) => item.labels))]; const parents = lemmaEntries(lemma); const forms = fastForms(lemma); return `<article class="dictionary-entry"><div class="entry-head"><span class="entry-expression">${escapeHTML(entry.expression)}</span>${entry.reading ? `<span class="entry-reading">[${escapeHTML(entry.reading)}]</span>` : ""}<span class="entry-tags">INFLECTED FORM</span></div><div class="inflection-card"><b>Inflected form of ${escapeHTML(lemma)}</b><br />${escapeHTML(grammar.join(" · "))}</div>${parents.map(renderLemma).join("") || `<div class="lemma-detail"><div class="lemma-detail-title">Base form</div><div class="entry-glossary">No separate lemma entry was found.</div></div>`}${forms.length ? `<div class="forms-block"><div class="forms-title">Other forms of ${escapeHTML(lemma)}</div><div class="forms-list">${forms.map((form) => `<span class="form-chip">${escapeHTML(form)}</span>`).join("")}</div></div>` : ""}</article>`; }).join(""); const hasInflection = entries.some((entry) => entry.inflections?.length); const translations = hasInflection ? entries.flatMap((entry) => entry.inflections?.flatMap((item) => lemmaEntries(item.lemma).flatMap((parent) => entryParts(parent).glosses)) || []) : entries.flatMap((entry) => entryParts(entry).glosses); const translation = [...new Set(translations)].join(" · ") || "No translation gloss found"; document.querySelector("#dictionaryEntries").innerHTML = cards; document.querySelector("#dictionaryEntries").classList.remove("hidden"); document.querySelector("#breakdownBlock").classList.add("hidden"); document.querySelector("#resultType").textContent = hasInflection ? "INFLECTED FORM" : "FULL DICTIONARY ENTRY"; document.querySelector("#resultEnglish").textContent = translation.length > 130 ? `${translation.slice(0, 127)}…` : translation; document.querySelector("#resultNote").textContent = `${entries.length} dictionary ${entries.length === 1 ? "entry" : "entries"} · full definition shown below.`; }
  function showInferredForm(form) { const label = escapeHTML(form.label); document.querySelector("#dictionaryEntries").insertAdjacentHTML("afterbegin", `<div class="inflection-card"><b>${escapeHTML(form.query)}</b> is a form of <b>${escapeHTML(form.lemma)}</b><br />${label}</div>`); document.querySelector("#resultType").textContent = "INFLECTED FORM"; document.querySelector("#resultNote").textContent = `${form.label} of ${form.lemma} · full dictionary entry shown below.`; }
  async function inspect(query, node) {
    if (selectionIsActive()) return;
    setSelectionStatus(false);
    const id = ++interactionId;
    const mode = activeMode();
    const lookupResult = mode.dictionary ? lookupDictionary(query) : { entries: [], form: null };
    const entries = lookupResult.entries;
    document.querySelector("#inspectorEmpty").classList.add("hidden");
    document.querySelector("#inspectorResult").classList.remove("hidden");
    document.querySelector("#resultRomanian").textContent = query;
    document.querySelector("#resultSource").textContent = entries.length ? `${dictionary.name} \u00b7 indexed lookup` : "from your reading";
    document.querySelector("#dictionaryEntries").classList.add("hidden");
    if (entries.length) {
      if (id !== interactionId || selectionIsActive()) return;
      renderDictionary(entries);
      if (lookupResult.form) showInferredForm(lookupResult.form);
      return;
    }
    document.querySelector("#resultType").textContent = node?.dataset?.phrase ? "PHRASE GLOSS" : "WORD GLOSS";
    document.querySelector("#resultEnglish").textContent = "translating...";
    document.querySelector("#resultNote").textContent = "";
    const result = await translate(query);
    if (id !== interactionId || selectionIsActive()) return;
    document.querySelector("#resultEnglish").textContent = result.text;
    document.querySelector("#resultNote").textContent = result.error ? "Live translation unavailable. Clear the lookup and try again." : result.local ? "Local phrasebook gloss." : "Looked up with live translation.";
  }
  async function inspectSelection(text) {
    if (!text) return;
    lockSelection(text);
    const id = interactionId;
    document.querySelector("#inspectorEmpty").classList.add("hidden");
    document.querySelector("#inspectorResult").classList.remove("hidden");
    document.querySelector("#dictionaryEntries").classList.add("hidden");
    document.querySelector("#resultType").textContent = text.split(/\s+/).length > 1 ? "PASSAGE TRANSLATION" : "WORD GLOSS";
    document.querySelector("#resultRomanian").textContent = text;
    document.querySelector("#resultEnglish").textContent = "translating...";
    document.querySelector("#resultSource").textContent = "selected from the reading";
    const result = await translate(text);
    if (id !== interactionId || activeSelectionText !== text) return;
    document.querySelector("#resultEnglish").textContent = result.text;
    const mode = activeMode();
    const words = mode.dictionary ? [...new Map((text.match(/[\p{L}\p{M}]+/gu) || []).map((word) => [fastKey(word), word])).values()].slice(0, 16) : [];
    const rows = words.map((word) => {
      const lookupResult = mode.dictionary ? lookupDictionary(word) : { entries: [] };
      const entries = lookupResult.entries;
      const target = entries.find((entry) => !String(entry.tags || "").includes("non-lemma")) || entries[0];
      const meaning = target ? entryParts(target).glosses.join(" \u00b7 ") : "";
      return { ro: word, en: meaning || "not in the local dictionary" };
    });
    document.querySelector("#breakdownBlock").classList.toggle("hidden", !rows.length);
    document.querySelector("#breakdownCount").textContent = `${rows.length} terms`;
    document.querySelector("#breakdownList").innerHTML = rows.map((row) => `<div class="breakdown-row"><span class="ro">${escapeHTML(row.ro)}</span><span class="en">${escapeHTML(row.en)}</span></div>`).join("");
    document.querySelector("#resultNote").textContent = result.error ? "Live translation unavailable. Clear the selection and try again." : result.local ? "Using a local gloss or cached phrase." : "Natural translation for the text you selected.";
  }
  function pointerNode(event) { return event.target?.closest?.(".phrase, .word"); }
  const reading = document.querySelector("#readingContent");
  function beginSelectionGesture(event) {
    if (event.button !== undefined && event.button !== 0) return;
    pointerSelecting = true;
    invalidateInteraction();
  }
  function commitSelection() {
    pointerSelecting = false;
    const text = readingSelection();
    if (text) inspectSelection(text);
  }
  reading.addEventListener("pointerdown", beginSelectionGesture, true);
  reading.addEventListener("mouseover", (event) => {
    const node = event.target?.closest?.(".phrase, .word");
    if (!node || !reading.contains(node)) return;
    if (selectionIsActive()) { clearTimeout(hoverTimer); event.stopImmediatePropagation(); return; }
    if (event.relatedTarget && node.contains(event.relatedTarget)) return;
    event.stopImmediatePropagation();
    clearTimeout(hoverTimer);
    hoverTimer = setTimeout(() => {
      if (!selectionIsActive()) inspect(node.dataset.phrase || node.dataset.word, node);
    }, 160);
  }, true);
  reading.addEventListener("click", (event) => {
    const node = event.target?.closest?.(".phrase, .word");
    if (!node || !reading.contains(node)) return;
    event.preventDefault();
    event.stopImmediatePropagation();
    clearTimeout(hoverTimer);
  }, true);
  reading.addEventListener("mouseup", (event) => {
    if (event.button !== undefined && event.button !== 0) return;
    event.stopImmediatePropagation();
    clearTimeout(selectionCommitTimer);
    selectionCommitTimer = setTimeout(commitSelection, 40);
  }, true);
  document.querySelector("#clearSelection")?.addEventListener("click", () => releaseSelection(), true);
  document.querySelector("#languagePair")?.addEventListener("change", (event) => {
    const mode = setTranslationMode(event.target.value);
    releaseSelection({ clearView: true });
    buildDictionaryIndex(dictionary).then(() => {
      if (getTranslationMode().id === mode.id) {
        const status = document.querySelector("#dictionaryStatus");
        if (status) status.textContent = `${dictionary.name} · ready locally`;
      }
    });
    showToast(mode.id === "en-uk" ? "English → Ukrainian selected. Add an English passage." : "Romanian → English selected.");
  });
  ["#readButton", "#sampleButton", "#fileInput", "#dropZone"].forEach((selector) => {
    document.querySelector(selector)?.addEventListener("click", () => releaseSelection(), true);
    document.querySelector(selector)?.addEventListener("drop", () => releaseSelection(), true);
  });
  document.addEventListener("mouseup", (event) => {
    if (!pointerSelecting || (event.target && reading.contains(event.target))) return;
    clearTimeout(selectionCommitTimer);
    selectionCommitTimer = setTimeout(commitSelection, 40);
  }, true);
  document.addEventListener("selectionchange", () => {
    const text = readingSelection();
    if (!text || pointerSelecting || text === activeSelectionText) return;
    clearTimeout(selectionCommitTimer);
    selectionCommitTimer = setTimeout(() => {
      const latest = readingSelection();
      if (latest && latest !== activeSelectionText) inspectSelection(latest);
    }, 100);
  });
  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && selectionIsActive()) releaseSelection({ clearView: true });
  });
  document.querySelector("#dictionaryInput")?.addEventListener("change", () => { setTimeout(() => buildDictionaryIndex(dictionary), 700); });
  setInterval(() => { if (dictionary?.entries?.length && !indexCache.has(dictionary) && !buildingDictionary) buildDictionaryIndex(dictionary); }, 1000);
  return { buildDictionaryIndex };
}

document.head.appendChild(mainScript);
