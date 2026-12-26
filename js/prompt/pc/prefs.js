import { tagImportControl } from "./tag_import.js";
import { app } from "../../../../scripts/app.js";
import { getUiPrefs, updateUiPrefs, rebuildAutocomplete } from "./api.js";

const LEGACY_KEY = "szpc-ui-prefs";

const MANAGER_TABS = new Set(["presets", "prompts", "templates", "suggest"]);

/** Persisted in SQLite (survive Comfy / browser restart). */
const DEFAULTS = {
  otherCollections: false,
  showEmpty: false,
  searchInPrompts: false,
  /** Suggest segments from saved pairs / autocomplete dict. */
  promptAutocomplete: false,
  autocompleteLoras: true,
  linkedLoras: true,
  autoConnectTriggers: false,
  detectDuplicates: true,
  detectConflicts: true,
  highlightTags: true,
  /** Last Library manager tab: presets | prompts | templates | suggest */
  managerTab: "presets",
  /** Skip Load-pair replace + Clear-pair confirms. */
  skipPairReplaceConfirm: false,
  /** Show Civitai button on pairs — import triggers from Toolkit local DB. */
  civitaiToolkitImport: true,
  /** Preset section on nodes + Presets tab in the manager. */
  presetsEnabled: true,
  /** Template section on nodes + Templates tab in the manager. */
  templatesEnabled: true,
  /** Prev / next arrows on pairs — flip through saved pairs under the browse folder (incl. sub-folders). */
  pairBrowse: false,
  /** Prev / next on the Loaded template chip — flip through templates under the browse folder. */
  templateBrowse: false,
  /** Last changelog version the user dismissed (What's new). */
  lastSeenChangelog: "",
};

export const UI_PREFS_EVENT = "szpc-ui-prefs-changed";

let cache = { ...DEFAULTS };
let loaded = false;
let loadPromise = null;

function normalizeManagerTab(value) {
  let val = String(value || "").trim().toLowerCase();
  if (val === "stacks") val = "presets";
  return MANAGER_TABS.has(val) ? val : "presets";
}

function coercePref(key, value) {
  if (key === "managerTab") return normalizeManagerTab(value);
  if (key === "lastSeenChangelog") return String(value || "").trim();
  return Boolean(value);
}

function readLegacyLocal() {
  try {
    const raw = localStorage.getItem(LEGACY_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== "object") return null;
    const prefs = { ...DEFAULTS };
    for (const key of Object.keys(DEFAULTS)) {
      if (key in parsed) prefs[key] = coercePref(key, parsed[key]);
    }
    return prefs;
  } catch {
    return null;
  }
}

function clearLegacyLocal() {
  try {
    localStorage.removeItem(LEGACY_KEY);
  } catch {
    /* ignore */
  }
}

function applyPrefs(prefs) {
  cache = { ...DEFAULTS };
  const incoming = prefs || {};
  for (const key of Object.keys(DEFAULTS)) {
    if (key in incoming) cache[key] = coercePref(key, incoming[key]);
  }
  loaded = true;
  return cache;
}

/** Load prefs from SQLite (once). Migrates old localStorage values if present. */
export async function ensureUiPrefs() {
  if (loaded) return cache;
  if (!loadPromise) {
    loadPromise = (async () => {
      const result = await getUiPrefs();
      if (!result.ok) {
        applyPrefs(DEFAULTS);
        return cache;
      }

      let prefs = { ...DEFAULTS, ...(result.prefs || {}) };
      const legacy = readLegacyLocal();
      if (legacy) {
        const merged = { ...prefs, ...legacy };
        const patch = {};
        for (const key of Object.keys(DEFAULTS)) {
          if (key in merged) patch[key] = coercePref(key, merged[key]);
        }
        const saved = await updateUiPrefs(patch);
        if (saved.ok) {
          prefs = saved.prefs || patch;
          clearLegacyLocal();
        } else {
          prefs = patch;
        }
      }
      return applyPrefs(prefs);
    })().catch(() => applyPrefs(DEFAULTS));
  }
  return loadPromise;
}

const globalToggles = {
  promptAutocomplete: "Enable prompt autocomplete",
  autocompleteLoras: "Suggest words and phrases from local LoRA triggers",
  linkedLoras: "Apply linked LoRAs from prompt pairs",
  autoConnectTriggers: "Automatically connect LoRA when applying triggers",
  detectDuplicates: "Detect duplicate prompt tags",
  detectConflicts: "Detect positive / negative conflicts",
  highlightTags: "Highlight issues in tag fields",
  skipPairReplaceConfirm: "Skip confirmation when replacing or clearing a pair",
  civitaiToolkitImport: "Show Triggers button for LoRA stacks and SZ Models",
  presetsEnabled: "Enable presets",
  templatesEnabled: "Enable templates",
  pairBrowse: "Show prompt pair navigation",
  templateBrowse: "Show template navigation",
};

const settingId = key => "SZToolkit.PromptManager." + key;



export const promptSettings = Object.entries(globalToggles).map(([key, name]) => ({
  id: settingId(key),
  category: ["SZ Toolkit", "Prompt Manager", name],
  name,
  type: "boolean",
  defaultValue: DEFAULTS[key],
  onChange(value, previous) {
    if (key === "promptAutocomplete" && value === true && previous === false) {
      rebuildAutocomplete(() => {}).then(result => {
        if (!result.ok) console.warn("[SZ Prompt Manager]", result.error);
      }).catch(error => console.warn("[SZ Prompt Manager]", error));
    }
    window.dispatchEvent(new CustomEvent(UI_PREFS_EVENT, { detail: { key } }));
  },
}));

promptSettings.push({
  id: settingId("importTags"), name:"Import autocomplete tags",
  category:["SZ Toolkit","Prompt Manager","Import autocomplete tags"],
  type:tagImportControl,defaultValue:""
});

export function getUiPref(key) {
  if (Object.hasOwn(globalToggles, key)) {
    return app.extensionManager?.setting?.get(settingId(key)) ?? DEFAULTS[key];
  }
  return Object.prototype.hasOwnProperty.call(DEFAULTS, key) ? cache[key] : undefined;
}

export function setUiPref(key, value) {
  if (Object.hasOwn(globalToggles, key)) return;
  if (!Object.prototype.hasOwnProperty.call(DEFAULTS, key)) return;
  cache[key] = coercePref(key, value);
  window.dispatchEvent(new CustomEvent(UI_PREFS_EVENT, { detail: { key } }));
  updateUiPrefs({ [key]: cache[key] }).then((result) => {
    if (result?.ok && result.prefs) applyPrefs(result.prefs);
  });
}
