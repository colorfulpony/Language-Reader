const SAMPLE_TEXT = `În fiecare dimineață, Ana își face cafeaua și deschide fereastra din bucătărie. Aerul rece intră încet în cameră, iar orașul începe să se trezească.

Pe masă are un caiet vechi. Notează câteva cuvinte în română, apoi încearcă să le spună cu voce tare. Nu înțelege totul din prima, dar nu se grăbește. Cu fiecare propoziție, limba devine puțin mai familiară.`;

const GLOSSARY = {
  "în fiecare dimineață": "every morning", "își face cafeaua": "makes her coffee", "deschide fereastra": "opens the window", "din bucătărie": "from the kitchen", "aerul rece": "the cold air", "intră încet": "enters slowly", "începe să se trezească": "begins to wake up", "pe masă": "on the table", "caiet vechi": "old notebook", "cu voce tare": "out loud", "din prima": "right away / on the first try", "nu se grăbește": "she does not rush", "cu fiecare propoziție": "with each sentence", "devine mai familiară": "becomes more familiar",
  "dimineață": "morning", "cafeaua": "the coffee", "fereastra": "the window", "bucătărie": "kitchen", "aerul": "the air", "rece": "cold", "încet": "slowly", "orașul": "the city", "începe": "begins", "masă": "table", "caiet": "notebook", "vechi": "old", "cuvinte": "words", "română": "Romanian", "voce": "voice", "tare": "loud", "înțelege": "understands", "totul": "everything", "grăbește": "hurries", "fiecare": "each / every", "propoziție": "sentence", "limba": "the language", "puțin": "a little", "familiară": "familiar"
};
const PHRASES = Object.keys(GLOSSARY).filter((key) => key.includes(" ")).sort((a, b) => b.length - a.length);
const TRANSLATION_MODES = {
  "ro-en": { id: "ro-en", source: "ro", target: "en", sourceLabel: "Romanian", targetLabel: "English", shortLabel: "RO → EN", dictionary: true },
  "en-uk": { id: "en-uk", source: "en", target: "uk", sourceLabel: "English", targetLabel: "Ukrainian", shortLabel: "EN → UK", dictionary: true }
};
let translationMode = TRANSLATION_MODES["ro-en"];
function getTranslationMode() { return translationMode; }
function setTranslationMode(modeId) {
  translationMode = TRANSLATION_MODES[modeId] || TRANSLATION_MODES["ro-en"];
  const mode = translationMode;
  dictionary = dictionaries[mode.id] || emptyDictionary(`${mode.sourceLabel} → ${mode.targetLabel} dictionary`);
  $("#languagePair").value = mode.id;
  $("#languagePairMeta").innerHTML = mode.shortLabel.split(" ")[0] + " <b>→</b> " + mode.shortLabel.split(" ")[2];
  $("#sourcePanelIntro").textContent = mode.dictionary ? "Paste a short Romanian passage here, or open a plain-text file to start reading." : "Paste a short English passage here, or open a plain-text file to translate it into Ukrainian.";
  $("#sourceInput").setAttribute("aria-label", mode.sourceLabel + " text input");
  $("#paperLanguage").textContent = "NOTES IN " + mode.sourceLabel.toUpperCase();
  $("#readingContent").setAttribute("aria-label", mode.sourceLabel + " reading surface");
  $("#languagePairHint").textContent = mode.id === "ro-en" ? "Romanian dictionary definitions and English translations." : "English dictionary definitions, forms, and Ukrainian translations.";
  $("#languageDictionaryBadge").textContent = "WTY DICTIONARY";
  $("#inspectorEmptyDescription").textContent = "Words, phrases, and full sentences will appear here with their " + mode.targetLabel.toLowerCase() + " meaning.";
  $("#footerLanguageMeta").textContent = "made for close reading · " + mode.sourceLabel + " / " + mode.targetLabel;
  $("#dictionaryLink").href = "https://yomidevs.github.io/wiktionary-to-yomitan/download/";
  $("#dictionaryLink").textContent = mode.id === "ro-en" ? "Get RO → EN dictionary ↗" : "Get EN → UK dictionary ↗";
  const importCopy = $("#dictionaryImportCopy");
  if (importCopy) importCopy.innerHTML = mode.id === "ro-en" ? "The bundled Romanian → English <i>main</i> dictionary includes definitions, examples, and inflections." : "The bundled English → Ukrainian dictionary provides local word meanings; sentence translation remains live.";
  const dictionaryStatus = $("#dictionaryStatus");
  if (dictionaryStatus) dictionaryStatus.textContent = dictionary.entries.length ? `${dictionary.name} · ${dictionary.entries.length.toLocaleString()} entries ready` : `${mode.sourceLabel} → ${mode.targetLabel} dictionary loading…`;
  return mode;
}
const $ = (selector) => document.querySelector(selector);
const sourceInput = $("#sourceInput");
const readingContent = $("#readingContent");
const emptyInspector = $("#inspectorEmpty");
const resultInspector = $("#inspectorResult");
const toast = $("#toast");
let hoverTimer; let toastTimer; let requestId = 0;
const emptyDictionary = (label = "No dictionary imported") => ({ name: label, entries: [], index: null });
const dictionaries = { "ro-en": emptyDictionary("Romanian → English dictionary"), "en-uk": emptyDictionary("English → Ukrainian dictionary") };
let dictionary = dictionaries["ro-en"];

const dictionaryCSS = `
.dictionary-import{margin-top:20px;padding-top:17px;border-top:1px solid var(--line)}
.dictionary-import-head{display:flex;justify-content:space-between;align-items:center;margin-bottom:8px}.dictionary-import-head b{font:600 12px Fraunces,Georgia,serif}.dictionary-import-head span{color:#8b8d89;font:9px "DM Mono",monospace;text-transform:uppercase}.dictionary-import p{color:var(--ink-soft);font-size:10px;line-height:1.45;margin-bottom:10px}.dictionary-import label{display:flex;align-items:center;gap:8px;padding:9px 10px;border:1px dashed #bcb2a4;color:var(--ink);font-size:10px;cursor:pointer;background:rgba(255,253,249,.4)}.dictionary-import label:hover{border-color:var(--terracotta);background:rgba(241,217,207,.3)}.dictionary-import input{display:none}.dictionary-import .dict-arrow{color:var(--terracotta);font-size:16px}.dictionary-status{margin-top:8px;color:#8b8d89;font:9px "DM Mono",monospace;line-height:1.4}.dictionary-status.ready{color:#5c8965}
.dictionary-entry{padding:13px 0;border-bottom:1px solid var(--line)}.dictionary-entry:last-child{border-bottom:0}.entry-head{display:flex;align-items:baseline;gap:8px;flex-wrap:wrap}.entry-expression{font:600 19px/1.15 Fraunces,Georgia,serif;color:var(--ink)}.entry-reading{font:11px "DM Mono",monospace;color:var(--terracotta)}.entry-tags{color:#8b8d89;font:9px "DM Mono",monospace;text-transform:uppercase;letter-spacing:.04em}.entry-glossary{margin-top:10px;color:var(--ink-soft);font-size:11px;line-height:1.5}.entry-glossary ol,.entry-glossary ul{margin:6px 0 0 17px;padding:0}.entry-glossary li{padding:2px 0}.entry-glossary em{color:var(--terracotta)}.entry-glossary strong{color:var(--ink)}.entry-examples{margin-top:8px;padding:8px 9px;border-left:2px solid var(--ochre);background:rgba(209,155,69,.08);color:var(--ink-soft);font-size:10px}.entry-examples b{color:var(--ink);font:500 9px "DM Mono",monospace;text-transform:uppercase}.forms-block{margin-top:17px;padding-top:12px;border-top:1px solid var(--line)}.forms-title{color:var(--ink-soft);font:500 9px "DM Mono",monospace;letter-spacing:.08em;text-transform:uppercase}.forms-list{display:flex;gap:5px;flex-wrap:wrap;margin-top:8px}.form-chip{padding:5px 7px;border:1px solid var(--line);color:var(--ink);background:rgba(255,253,249,.5);font:10px "DM Mono",monospace}.dictionary-empty{margin-top:13px;padding:11px;color:var(--ink-soft);font-size:10px;line-height:1.45;background:rgba(209,155,69,.08)}.source-badge{display:inline-block;margin-left:4px;padding:3px 5px;color:var(--terracotta);border:1px solid var(--terracotta-soft);font:9px "DM Mono",monospace;text-transform:uppercase}
`;
document.head.append(Object.assign(document.createElement("style"), { textContent: dictionaryCSS }));

function normalize(value) { return value.toLocaleLowerCase("ro-RO").replace(/[„”“"'’.,!?;:()\[\]{}]/g, "").replace(/\s+/g, " ").trim(); }
function escapeHTML(value) { return String(value).replace(/[&<>'"]/g, (char) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", "'": "&#39;", '"': "&quot;" }[char])); }
function localGloss(value) { const clean = normalize(value); return GLOSSARY[clean] || GLOSSARY[clean.replace(/^(un|o|unui|unei|niște)\s+/i, "")] || ""; }
function tokenize(value) {
  return (value.match(/\s+|[\p{L}\p{M}À-ž]+(?:[-'][\p{L}\p{M}À-ž]+)*|[^\s\p{L}\p{M}À-ž]/gu) || []).map((token) => {
    if (/^\s+$/.test(token) || /^[^\p{L}\p{M}À-ž]+$/u.test(token)) return escapeHTML(token);
    return `<span class="word" data-word="${escapeHTML(token)}">${escapeHTML(token)}</span>`;
  }).join("");
}
function phraseMatches(text) {
  const matches = [];
  PHRASES.forEach((phrase) => {
    const escaped = phrase.split(" ").map((part) => part.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")).join("\\s+");
    const regex = new RegExp(`(?<![\\p{L}\\p{M}])${escaped}(?![\\p{L}\\p{M}])`, "giu"); let match;
    while ((match = regex.exec(text))) matches.push({ start: match.index, end: match.index + match[0].length, text: match[0] });
  });
  matches.sort((a, b) => a.start - b.start || b.end - a.end);
  return matches.filter((match, index) => !matches.slice(0, index).some((other) => match.start < other.end && match.end > other.start));
}
function renderParagraph(text) { const matches = phraseMatches(text).sort((a, b) => a.start - b.start); let cursor = 0; return matches.map((match) => { const before = tokenize(text.slice(cursor, match.start)); cursor = match.end; return `${before}<span class="phrase" data-phrase="${escapeHTML(match.text)}">${escapeHTML(match.text)}</span>`; }).join("") + tokenize(text.slice(cursor)); }
function renderText(text, sample = false) {
  // Keep every line break and blank line from the source. The token spans still make
  // individual words and phrases inspectable, while CSS renders the whitespace as typed.
  const structured = String(text).replace(/\r\n?/g, "\n");
  const hasText = structured.trim().length > 0;
  readingContent.innerHTML = hasText ? `<div class="reading-text">${renderParagraph(structured)}</div>` : `<p class="empty-reading">Your ${getTranslationMode().sourceLabel.toLowerCase()} text will appear here.</p>`;
  const words = structured.match(/[\p{L}\p{M}À-ž]+/gu) || []; $("#wordCount").textContent = `${words.length} words`; $("#readingState").textContent = sample ? "sample passage" : hasText ? "your passage" : "waiting for text"; sourceInput.value = text; $("#charCount").textContent = `${text.length.toLocaleString()} chars`;
}
function clearActive() { readingContent.querySelectorAll(".active").forEach((node) => node.classList.remove("active")); }
function activate(node) { clearActive(); node?.classList.add("active"); }
function showToast(message) { toast.textContent = message; toast.classList.add("show"); clearTimeout(toastTimer); toastTimer = setTimeout(() => toast.classList.remove("show"), 2500); }
function showResult({ type, ro, en, note = "", breakdown = [], source = "from your reading", loading = false }) {
  emptyInspector.classList.add("hidden"); resultInspector.classList.remove("hidden"); $("#resultType").textContent = type; $("#resultSource").textContent = source; $("#resultRomanian").textContent = ro; $("#resultEnglish").textContent = loading ? "translating…" : en; $("#resultNote").textContent = note;
  if (breakdown.length) { $("#breakdownBlock").classList.remove("hidden"); $("#breakdownCount").textContent = `${breakdown.length} terms`; $("#breakdownList").innerHTML = breakdown.map(({ ro: word, en: meaning }) => `<div class="breakdown-row"><span class="ro">${escapeHTML(word)}</span><span class="en">${escapeHTML(meaning || "not in the local dictionary")}</span></div>`).join(""); } else { $("#breakdownBlock").classList.add("hidden"); $("#breakdownList").innerHTML = ""; }
}
async function translate(text) {
  const mode = getTranslationMode();
  const local = mode.id === "ro-en" ? localGloss(text) : ""; if (local) return { text: local, local: true };
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 9000);
  try {
    const response = await fetch(`https://api.mymemory.translated.net/get?q=${encodeURIComponent(text)}&langpair=${mode.source}|${mode.target}`, { headers: { Accept: "application/json" }, signal: controller.signal });
    const data = await response.json();
    const translated = data?.responseData?.translatedText?.trim();
    if (!response.ok || !translated) throw new Error("translation response unavailable");
    $("#networkStatus").textContent = "live translation connected";
    return { text: translated, local: false };
  } catch (error) {
    const timedOut = error?.name === "AbortError";
    $("#networkStatus").textContent = timedOut ? "translation timed out / local glosses active" : "translation unavailable / local glosses active";
    return { text: timedOut ? "Live translation timed out. Check your connection and try again." : "Live translation is unavailable right now. Check your connection and try again.", local: true, error: true };
  } finally {
    clearTimeout(timeout);
  }
}

function bytesToText(bytes) { return new TextDecoder("utf-8").decode(bytes); }
async function inflate(bytes) { const stream = new Blob([bytes]).stream().pipeThrough(new DecompressionStream("deflate-raw")); return new Uint8Array(await new Response(stream).arrayBuffer()); }
async function unzip(buffer) {
  const view = new DataView(buffer); const bytes = new Uint8Array(buffer); let end = -1;
  for (let i = bytes.length - 22; i >= Math.max(0, bytes.length - 65557); i -= 1) if (view.getUint32(i, true) === 0x06054b50) { end = i; break; }
  if (end < 0) throw new Error("ZIP end record not found");
  const count = view.getUint16(end + 10, true); const centralOffset = view.getUint32(end + 16, true); const files = {};
  let offset = centralOffset;
  for (let i = 0; i < count; i += 1) {
    if (view.getUint32(offset, true) !== 0x02014b50) break;
    const method = view.getUint16(offset + 10, true); const compressedSize = view.getUint32(offset + 20, true); const nameLength = view.getUint16(offset + 28, true); const extraLength = view.getUint16(offset + 30, true); const commentLength = view.getUint16(offset + 32, true); const localOffset = view.getUint32(offset + 42, true); const name = bytesToText(bytes.slice(offset + 46, offset + 46 + nameLength));
    const localNameLength = view.getUint16(localOffset + 26, true); const localExtraLength = view.getUint16(localOffset + 28, true); const start = localOffset + 30 + localNameLength + localExtraLength; const compressed = bytes.slice(start, start + compressedSize); let content;
    if (method === 0) content = compressed; else if (method === 8) content = await inflate(compressed); else throw new Error(`Unsupported ZIP compression: ${method}`);
    files[name] = content; offset += 46 + nameLength + extraLength + commentLength;
  }
  return files;
}
function glossaryHTML(value) {
  if (typeof value === "string") return sanitizeHTML(value);
  if (Array.isArray(value)) return value.map(glossaryHTML).join("");
  if (!value || typeof value !== "object") return "";
  if (value.type === "structured-content") return structuredHTML(value.content);
  return sanitizeHTML(value.text || value.content || value.data || "");
}
function sanitizeHTML(html) {
  const template = document.createElement("template"); template.innerHTML = String(html); template.content.querySelectorAll("script,style,iframe,object,embed").forEach((node) => node.remove()); template.content.querySelectorAll("*").forEach((node) => [...node.attributes].forEach((attribute) => { if (/^on/i.test(attribute.name) || /^(href|src)$/i.test(attribute.name) && /^javascript:/i.test(attribute.value)) node.removeAttribute(attribute.name); })); return template.innerHTML;
}
function structuredHTML(content) {
  if (Array.isArray(content)) return content.map(structuredHTML).join(""); if (typeof content === "string") return escapeHTML(content); if (!content || typeof content !== "object") return "";
  const tag = { p: "p", div: "div", span: "span", ul: "ul", ol: "ol", li: "li", strong: "strong", b: "b", i: "i", em: "em" }[content.tag] || "div"; return `<${tag}>${content.content ? structuredHTML(content.content) : escapeHTML(content.text || "")}</${tag}>`;
}
function rowToEntry(row) {
  if (Array.isArray(row)) return { expression: row[0] || "", reading: row[1] || "", tags: row[2] || "", rules: row[3] || "", score: row[4] || 0, glossary: row[5], sequence: row[6] || "", termTags: row[7] || "" };
  return { expression: row.expression || row.term || "", reading: row.reading || "", tags: row.definitionTags || row.tags || "", rules: row.rules || "", score: row.score || 0, glossary: row.glossary || row.definitions || "", sequence: row.sequence || "", termTags: row.termTags || "" };
}
async function importDictionary(file, modeId = getTranslationMode().id) {
  let files; let index = {};
  if (file.name.toLowerCase().endsWith(".json")) { const parsed = JSON.parse(await file.text()); if (Array.isArray(parsed)) files = { "term_bank_1.json": new TextEncoder().encode(JSON.stringify(parsed)) }; else { index = parsed; files = {}; } } else files = await unzip(await file.arrayBuffer());
  if (files["index.json"]) index = JSON.parse(bytesToText(files["index.json"]));
  const entries = [];
  Object.entries(files).filter(([name]) => /^term_bank_\d+\.json$/i.test(name)).forEach(([, bytes]) => { const rows = JSON.parse(bytesToText(bytes)); rows.forEach((row) => { const entry = rowToEntry(row); if (entry.expression) entries.push(entry); }); });
  if (!entries.length && index.entries) index.entries.forEach((entry) => entries.push(rowToEntry(entry)));
  if (!entries.length) throw new Error("No Yomitan term banks found in this file");
  const loaded = { name: index.title || file.name.replace(/\.zip$/i, ""), entries, index };
  dictionaries[modeId] = loaded;
  if (modeId === getTranslationMode().id) {
    dictionary = loaded;
    $("#dictionaryStatus").textContent = `${dictionary.name} · ${entries.length.toLocaleString()} entries ready`;
    $("#dictionaryStatus").classList.add("ready");
  }
  $("#dictionaryBadge").textContent = "dictionary loaded";
  const loadedMode = TRANSLATION_MODES[modeId] || getTranslationMode();
  showToast(`${loadedMode.sourceLabel} → ${loadedMode.targetLabel} dictionary loaded · ${entries.length.toLocaleString()} entries`);
  return loaded;
}
function lookup(word) { const key = normalize(word); return dictionary.entries.filter((entry) => normalize(entry.expression) === key).sort((a, b) => b.score - a.score).slice(0, 10); }
function meaningText(entry) { const holder = document.createElement("div"); holder.innerHTML = glossaryHTML(entry.glossary); return holder.textContent.replace(/\s+/g, " ").trim(); }
function relatedForms(entry) { if (!entry.sequence) return []; return [...new Set(dictionary.entries.filter((candidate) => String(candidate.sequence) === String(entry.sequence) && candidate.expression !== entry.expression).map((candidate) => candidate.expression))].slice(0, 24); }
function renderDictionaryEntries(query, entries) {
  $("#breakdownBlock").classList.add("hidden"); $("#dictionaryEntries").classList.remove("hidden"); $("#dictionaryEntries").innerHTML = entries.map((entry) => {
    const gloss = glossaryHTML(entry.glossary); const forms = relatedForms(entry); const tags = [entry.tags, entry.rules, entry.termTags].filter(Boolean).join(" · ");
    return `<article class="dictionary-entry"><div class="entry-head"><span class="entry-expression">${escapeHTML(entry.expression)}</span>${entry.reading ? `<span class="entry-reading">[${escapeHTML(entry.reading)}]</span>` : ""}${tags ? `<span class="entry-tags">${escapeHTML(tags)}</span>` : ""}</div><div class="entry-glossary">${gloss || "No definition text in this entry."}</div>${forms.length ? `<div class="forms-block"><div class="forms-title">Other forms / inflections</div><div class="forms-list">${forms.map((form) => `<span class="form-chip">${escapeHTML(form)}</span>`).join("")}</div></div>` : ""}</article>`;
  }).join(""); $("#resultNote").textContent = `${entries.length} full dictionary ${entries.length === 1 ? "entry" : "entries"} for this form.`;
}
async function inspectNode(node) {
  const text = node.dataset.phrase || node.dataset.word; activate(node); const entries = lookup(text);
  if (entries.length) { showResult({ type: "FULL DICTIONARY ENTRY", ro: text, en: "", source: `${dictionary.name} · Wiktionary data` }); $("#resultEnglish").textContent = meaningText(entries[0]).slice(0, 140) || "multiple meanings below"; renderDictionaryEntries(text, entries); return; }
  showResult({ type: node.dataset.phrase ? "PHRASE GLOSS" : "WORD GLOSS", ro: text, en: "", loading: true, source: node.dataset.phrase ? "phrase detected in your reading" : "hovered from your reading" }); const result = await translate(text); showResult({ type: node.dataset.phrase ? "PHRASE GLOSS" : "WORD GLOSS", ro: text, en: result.text, note: dictionary.entries.length ? "No exact dictionary entry; using phrase translation." : "Import a WTY/Yomitan dictionary for full meanings and forms.", source: node.dataset.phrase ? "phrase detected in your reading" : "hovered from your reading" });
}
function selectedText() { const selection = window.getSelection(); return selection && !selection.isCollapsed ? selection.toString().replace(/\s+/g, " ").trim() : ""; }
async function inspectSelection(text) {
  const id = ++requestId; clearActive(); $("#dictionaryEntries").classList.add("hidden"); showResult({ type: text.split(/\s+/).length > 1 ? "PASSAGE TRANSLATION" : "WORD GLOSS", ro: text, en: "", loading: true, source: "selected from the reading" }); const result = await translate(text); if (id !== requestId) return;
  const terms = [...new Map((text.match(/[\p{L}\p{M}À-ž]+/gu) || []).map((word) => [normalize(word), word])).values()].slice(0, 16); showResult({ type: text.split(/\s+/).length > 1 ? "PASSAGE TRANSLATION" : "WORD GLOSS", ro: text, en: result.text, note: result.local ? "Using a local gloss or cached phrase." : "Natural translation for the text you selected.", breakdown: terms.map((word) => ({ ro: word, en: lookup(word).length ? meaningText(lookup(word)[0]).slice(0, 100) : localGloss(word) })), source: "selected from the reading" });
}

// Add the dictionary import control without requiring a build step.
$("#dropZone").insertAdjacentHTML("afterend", `<div class="dictionary-import"><div class="dictionary-import-head"><b>Full dictionary</b><span id="dictionaryBadge">optional</span></div><p id="dictionaryImportCopy">Import the Romanian → English <i>main</i> dictionary ZIP from the WTY download page for definitions, examples, and inflections.</p><label for="dictionaryInput"><span class="dict-arrow">↥</span><span>Import a Yomitan dictionary ZIP</span><input id="dictionaryInput" type="file" accept=".zip,.json" /></label><div id="dictionaryStatus" class="dictionary-status">No full dictionary loaded yet.</div></div>`);
$("#inspectorResult").insertAdjacentHTML("beforeend", `<div id="dictionaryEntries" class="dictionary-entries hidden"></div>`);
$("#dictionaryInput").addEventListener("change", async (event) => { const file = event.target.files?.[0]; if (!file) return; $("#dictionaryStatus").textContent = "Reading dictionary ZIP…"; try { await importDictionary(file); } catch (error) { $("#dictionaryStatus").textContent = "Could not read that dictionary file."; showToast(error.message || "Dictionary import failed."); } });

readingContent.addEventListener("mouseover", (event) => { const node = event.target.closest?.(".phrase, .word"); if (!node || !readingContent.contains(node)) return; clearTimeout(hoverTimer); hoverTimer = setTimeout(() => inspectNode(node), 180); });
readingContent.addEventListener("click", (event) => { const node = event.target.closest?.(".phrase, .word"); if (node && readingContent.contains(node)) inspectNode(node); });
readingContent.addEventListener("mouseup", () => { const text = selectedText(); if (text) inspectSelection(text); });
$("#readButton").addEventListener("click", () => { if (!sourceInput.value.trim()) { showToast("Add a Romanian passage first."); sourceInput.focus(); return; } renderText(sourceInput.value); emptyInspector.classList.remove("hidden"); resultInspector.classList.add("hidden"); showToast("Your reading surface is ready."); });
$("#sampleButton").addEventListener("click", () => { setTranslationMode("ro-en");
renderText(SAMPLE_TEXT, true); emptyInspector.classList.remove("hidden"); resultInspector.classList.add("hidden"); showToast("Sample passage loaded."); });
sourceInput.addEventListener("input", () => { $("#charCount").textContent = `${sourceInput.value.length.toLocaleString()} chars`; });
$("#fileInput").addEventListener("change", async (event) => { const file = event.target.files?.[0]; if (!file) return; renderText(await file.text()); emptyInspector.classList.remove("hidden"); resultInspector.classList.add("hidden"); showToast(`${file.name} opened.`); });
const dropZone = $("#dropZone"); ["dragenter", "dragover"].forEach((name) => dropZone.addEventListener(name, (event) => { event.preventDefault(); dropZone.classList.add("dragging"); })); ["dragleave", "drop"].forEach((name) => dropZone.addEventListener(name, (event) => { event.preventDefault(); dropZone.classList.remove("dragging"); })); dropZone.addEventListener("drop", async (event) => { const file = [...event.dataTransfer.files].find((candidate) => candidate.type === "text/plain" || candidate.name.toLowerCase().endsWith(".txt")); if (!file) return showToast("Please drop a TXT file."); renderText(await file.text()); emptyInspector.classList.remove("hidden"); resultInspector.classList.add("hidden"); showToast(`${file.name} opened.`); });
$("#clearSelection").addEventListener("click", () => { clearActive(); window.getSelection()?.removeAllRanges(); emptyInspector.classList.remove("hidden"); resultInspector.classList.add("hidden"); $("#dictionaryEntries").classList.add("hidden"); });
$("#dictionaryLink").href = "https://yomidevs.github.io/wiktionary-to-yomitan/download/"; $("#dictionaryLink").textContent = "Get WTY dictionary ↗";
setTranslationMode("ro-en");
renderText(SAMPLE_TEXT, true);
