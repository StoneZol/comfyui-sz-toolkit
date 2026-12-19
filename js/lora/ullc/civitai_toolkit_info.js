import { events, list } from "../../models/library.js";

events.addEventListener("change", () => { prefetchCivitaiMeta(true); });

// SZ Models is the only runtime source of LoRA metadata.
let _civitaiModelsCache = null;
let _civitaiModelsCacheTime = 0;
let _fetchPromise = null;
const CIVITAI_MODELS_CACHE_MS = 5 * 60 * 1000; // 5 min — SZ Models index rarely changes mid-session

/** @type {Map<string, object>} full/relative path → model */
let _metaByPath = new Map();
/** @type {Set<() => void>} listeners notified when the index is rebuilt */
const _readyListeners = new Set();

function _normPath(p) {
    return String(p || "")
        .replace(/\\/g, "/")
        .toLowerCase();
}

function _slim(model) {
    if (!model) return null;
    return {
        szCatalog: model.szCatalog,
        filename: model.filename,
        model_type: model.model_type,
        civitai_model_name: model.civitai_model_name,
        local_cover_path: model.local_cover_path,
        base_model: model.base_model,
        version_name: model.version_name,
        trained_words: model.trained_words,
        tags: model.tags,
        model_description: model.model_description,
        version_description: model.version_description,
        hash: model.hash,
        civitai_stats: model.civitai_stats,
    };
}

function _rebuildIndexes(models) {
    _metaByPath = new Map();
    if (!Array.isArray(models)) return;

    const loras = models.filter(
        (m) =>
            String(m.model_type || "").toLowerCase() ===
            "loras",
    );
    const pool = loras.length ? loras : models;

    for (const m of pool) {
        const slim = _slim(m);
        const full = _normPath(m.filename);
        if (!full) continue;
        _metaByPath.set(full, slim);
    }

    for (const cb of _readyListeners) {
        try {
            cb();
        } catch (_) {
            /* listener errors shouldn't break the index */
        }
    }
}

/**
 * Subscribe to index rebuilds (node re-renders when SZ Models meta lands).
 * Returns an unsubscribe function.
 */
export function onCivitaiMetaReady(cb) {
    if (typeof cb !== "function") return () => {};
    _readyListeners.add(cb);
    if (_metaByPath.size) {
        queueMicrotask(() => {
            if (_readyListeners.has(cb)) cb();
        });
    }
    return () => _readyListeners.delete(cb);
}

export async function fetchCivitaiLocalModels(
    force = false,
) {
    const now = Date.now();
    if (
        !force &&
        _civitaiModelsCache &&
        now - _civitaiModelsCacheTime <
            CIVITAI_MODELS_CACHE_MS
    ) {
        return _civitaiModelsCache;
    }
    // Coalesce concurrent callers into one HTTP round-trip.
    if (!force && _fetchPromise) return _fetchPromise;

    _fetchPromise = (async () => {
        const local = await list("loras", null, true);
        _civitaiModelsCache = local.models;
        _civitaiModelsCacheTime = Date.now();
        _rebuildIndexes(_civitaiModelsCache);
        return _civitaiModelsCache;
    })();

    try {
        return await _fetchPromise;
    } finally {
        _fetchPromise = null;
    }
}

/** Warm the index early (node create / first paint). Soft — never throws. */
export function prefetchCivitaiMeta(force = false) {
    return fetchCivitaiLocalModels(force).catch(() => null);
}

export function getCachedCivitaiModels() {
    return _civitaiModelsCache;
}

// Exact relative paths prevent collisions between identically named LoRAs.
export function getCachedLoraMeta(loraPath) {
    if (!loraPath || !_metaByPath.size) return null;
    const target = _normPath(loraPath);
    return _metaByPath.get(target) ?? null;
}

/** Soft lookup — returns null if SZ Models missing / not indexed. */
export async function getCivitaiLoraMeta(loraPath) {
    if (!loraPath) return null;
    const cached = getCachedLoraMeta(loraPath);
    if (cached) return cached;
    try {
        await fetchCivitaiLocalModels();
        return getCachedLoraMeta(loraPath);
    } catch (_) {
        return null;
    }
}

/**
 * Display fields persisted on each stack entry inside loras_data so the
 * node can paint Civitai names/covers on load without waiting for SZ Models.
 * Python ignores unknown keys.
 */
export function displayFieldsFromMeta(meta) {
    if (!meta) {
        return {
            civitaiName: "",
            coverPath: "",
            baseModel: "",
        };
    }
    return {
        civitaiName: String(
            meta.civitai_model_name || "",
        ).trim(),
        coverPath: String(
            meta.local_cover_path || "",
        ).trim(),
        baseModel: String(meta.base_model || "").trim(),
    };
}

/** Snapshot currently stored on an entry (empty strings if absent). */
export function displayFieldsFromEntry(entry) {
    return {
        civitaiName: String(
            entry?.civitaiName || "",
        ).trim(),
        coverPath: String(entry?.coverPath || "").startsWith("/sz_toolkit/models/cover/") ? entry.coverPath : "",
        baseModel: String(entry?.baseModel || "").trim(),
    };
}

/**
 * Write SZ Models display fields onto entry if they differ.
 * Returns true when entry was mutated (caller should persist).
 */
export function syncEntryDisplayFromMeta(entry, meta) {
    if (!entry || !meta) return false;
    const next = displayFieldsFromMeta(meta);
    const prev = displayFieldsFromEntry(entry);
    let changed = false;

    function setField(key, value) {
        const prevVal = prev[key] || "";
        const nextVal = value || "";
        if (prevVal === nextVal) return;
        if (nextVal) entry[key] = nextVal;
        else delete entry[key];
        changed = true;
    }

    setField("civitaiName", next.civitaiName);
    setField("coverPath", next.coverPath);
    setField("baseModel", next.baseModel);
    return changed;
}

/** Drop persisted SZ Models display fields (e.g. after replacing the file). */
export function clearEntryDisplay(entry) {
    if (!entry) return;
    delete entry.civitaiName;
    delete entry.coverPath;
    delete entry.baseModel;
}

/**
 * Refresh persisted display fields for a list of entries from the warm index.
 * Returns true if any entry changed.
 */
export function syncEntriesDisplayFromCache(entries) {
    if (!Array.isArray(entries) || !_metaByPath.size)
        return false;
    let changed = false;
    for (const entry of entries) {
        if (!entry?.lora) continue;
        const meta = getCachedLoraMeta(entry.lora);
        if (!meta) continue;
        if (syncEntryDisplayFromMeta(entry, meta))
            changed = true;
    }
    return changed;
}

/** Seed display fields when adding/replacing a lora (sync, if index warm). */
export function seedEntryDisplay(entry) {
    if (!entry?.lora) return false;
    const meta = getCachedLoraMeta(entry.lora);
    if (!meta) return false;
    return syncEntryDisplayFromMeta(entry, meta);
}

export async function openLoraDetails(loraPath) {
    try {
        await fetchCivitaiLocalModels();
        let model = getCachedLoraMeta(loraPath);
        if (!model) {
            await fetchCivitaiLocalModels(true);
            model = getCachedLoraMeta(loraPath);
        }
        if (!model) throw Error("File not found in SZ Models: " + loraPath);
        const { openFileDetails } = await import("../../models/details.js");
        await openFileDetails(model);
    } catch (e) {
        alert("Could not open SZ Models details. " + e.message);
    }
}
