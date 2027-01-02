// Catalog terms stay separate from the editable user dictionary.
const key = s => s.normalize("NFC").toLowerCase().trim().replace(/\s+/g," ");
const indexes = new WeakMap();

function trimPeriods(text) {
  // Keep dotted initials such as C.C. and internal dots such as v1.5.
  if (/(?:^|[\s_])(?:\p{L}\.){2,}$/u.test(text)) return text;
  return text.replace(/\.+$/u,"").trimEnd();
}

// Keep internal qualifiers like character_(series), but drop prompt wrappers.
export function cleanTerm(raw) {
  let text = trimPeriods(raw.trim());
  if (/^<(?:lora|lyco|hypernet):/i.test(text)) return "";
  text = text.replace(/^(?:\\?[<(])+/u,"");
  while (/[)>]$/.test(text)) {
    const close = text.at(-1), open = close === ")" ? "(" : "<";
    if (text.split(open).length >= text.split(close).length) break;
    text = text.replace(/\\?[)>]$/u,"").trimEnd();
  }
  return trimPeriods(text.replace(/:[\d.]+$/u,"").trim());
}

export function indexTriggers(models) {
  if (indexes.has(models)) return indexes.get(models);
  const words = new Map(), phrases = new Map();
  function add(map, text, source) {
    const id = key(text);
    if (!map.has(id)) map.set(id, {id,text,source});
  }
  for (const field of ["user_groups","trained_words"]) {
    for (const model of models) {
      const source = model.civitai_model_name || model.filename || "LoRA";
      for (const group of model[field] || []) {
        if (typeof group !== "string") continue;
        for (const raw of group.split(/[,\n]+/)) {
          const text = cleanTerm(raw).replace(/\s+/g," ");
          if (!text || text.length>1200) continue;
          if (/[ _]/.test(text)) add(phrases,text,source);
          for (const part of text.split(/[ _]+/)) {
            const word = cleanTerm(part);
            if (word.length>=2 && /[\p{L}\p{N}]/u.test(word)) add(words,word,source);
          }
        }
      }
    }
  }
  const sorted = map => [...map.values()].sort((a,b)=>a.id.length-b.id.length);
  const index = {words:sorted(words),phrases:sorted(phrases)};
  indexes.set(models,index);
  return index;
}

export function completions({head,lastWord,needle,wordNeedle}, dictionary, models) {
  const words = new Map(), phrases = new Map();
  const catalog = models && indexTriggers(models);
  const storedWords = new Set((dictionary.words || []).map(cleanTerm).filter(Boolean).map(key));
  const storedPhrases = new Set((dictionary.items || []).map(row=>key(cleanTerm(row.text))));
  function addWord(text, source) {
    const id = key(text);
    if (!wordNeedle || id === wordNeedle || !id.startsWith(wordNeedle) || words.has(id)) return;
    words.set(id,{kind:"word",text,head,source});
  }
  function addPhrase(text, source) {
    const id = key(text);
    if (!/[ _]/.test(id) || id===needle || !id.replaceAll("_"," ").startsWith(needle.replaceAll("_"," ")) || phrases.has(id)) return;
    phrases.set(id,{kind:"phrase",text,source});
  }
  for (const text of storedWords) addWord(text);
  for (const text of storedPhrases) addPhrase(text);
  if (catalog) {
    if (wordNeedle) for (const row of catalog.words) {
      if (words.size>=8) break;
      if (row.id.startsWith(wordNeedle)) addWord(row.text,row.source);
    }
    for (const row of catalog.phrases) {
      if (phrases.size>=6) break;
      addPhrase(row.text,row.source);
    }
  }
  const items = [...Array.from(words.values()).slice(0,8), ...Array.from(phrases.values()).slice(0,6)];
  if (wordNeedle.length>=2 && !storedWords.has(key(wordNeedle))) {
    items.push({kind:"create",scope:"word",text:lastWord});
  }
  if (/[ _]/.test(needle) && !storedPhrases.has(key(needle))) {
    items.push({kind:"create",scope:"phrase",text:needle});
  }
  return items;
}
