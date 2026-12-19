import { fetchLoraTree, getCachedLoraTree } from "./lora_tree.js";
import {
    displayFieldsFromEntry,
    getCachedCivitaiModels,
    getCachedLoraMeta,
    prefetchCivitaiMeta,
} from "./civitai_toolkit_info.js";
import {
    createPreviewButton,
    hidePreviewTip,
} from "./preview_tip.js";

// Folder browser popup

/**
 * Opens a folder-drill-down popup anchored near (x, y).
 * Calls onSelect(fullRelativePath) when a file is chosen.
 *
 * Search: empty = browse current folder; non-empty = recursive search
 * within the subtree rooted at the current breadcrumb path.
 */
export function openLoraBrowser(x, y, onSelect) {
    return openModelBrowser(x, y, onSelect, {
        label: "loras",
        cachedTree: getCachedLoraTree,
        fetchTree: fetchLoraTree,
        cachedModels: getCachedCivitaiModels,
        fetchModels: prefetchCivitaiMeta,
        metadata: getCachedLoraMeta,
    });
}

// The chooser and the saved pair show the same cover, base, title and file.
export function modelIdentity(full, meta, pathHint = "") {
    const file = full.replaceAll("\\", "/").split("/").pop();
    const civitaiName = (
        meta?.civitai_model_name || ""
    ).trim();
    const coverUrl = meta?.local_cover_path || null;
    const previewBtn = createPreviewButton(coverUrl);

    const baseModel = document.createElement("div");
    baseModel.className = "szfll-base-model";
    const bm = (meta?.base_model || "").trim();
    if (bm) {
        baseModel.textContent = bm;
        baseModel.title = bm;
    } else {
        baseModel.classList.add("empty");
        baseModel.textContent = "—";
    }

    const labelWrap = document.createElement("div");
    labelWrap.className = "szfll-entry-label-wrap";

    // In search hits, show folder structure first so you see where it lives.
    if (pathHint) {
        const pathLine = document.createElement("span");
        pathLine.className = "szfll-entry-path";
        pathLine.textContent =
            "📁 " + pathHint.split("/").join(" / ");
        pathLine.title = pathHint;
        labelWrap.appendChild(pathLine);
    }

    const label = document.createElement("span");
    label.className = "szfll-entry-label";
    if (
        civitaiName &&
        civitaiName.toLowerCase() !== file.toLowerCase()
    ) {
        label.textContent = civitaiName;
        const sub = document.createElement("span");
        sub.className = "szfll-entry-label-sub";
        sub.textContent = file;
        labelWrap.appendChild(label);
        labelWrap.appendChild(sub);
    } else {
        label.textContent = file;
        labelWrap.appendChild(label);
    }

    const tipLines = [];
    if (pathHint) tipLines.push(pathHint);
    if (civitaiName) tipLines.push(civitaiName);
    tipLines.push(full);
    labelWrap.title = tipLines.join("\n");
    return [previewBtn, baseModel, labelWrap];
}

export function activeMetadata(model, row) {
    if (!row) return model;
    const saved = displayFieldsFromEntry(row);
    return {
        ...model,
        civitai_model_name: model?.civitai_model_name || saved.civitaiName,
        local_cover_path: model?.local_cover_path || saved.coverPath,
        base_model: model?.base_model || saved.baseModel,
    };
}

export function openActiveLoras(x, y, stacks, onSelect) {
    return openModelBrowser(x, y, onSelect, {
        label: "Active LoRAs",
        grouped: true,
        cachedTree: () => stacks,
        fetchTree: async () => stacks,
        cachedModels: getCachedCivitaiModels,
        fetchModels: prefetchCivitaiMeta,
        metadata(full, row) {
            return activeMetadata(getCachedLoraMeta(full), row);
        },
    });
}

// One single-selection popup. Each loader supplies its own files and metadata.
export function openModelBrowser(x, y, onSelect, source) {
    const overlay = document.createElement("div");
    overlay.className = "szfll-popup-overlay";

    const popup = document.createElement("div");
    popup.className = "szfll-popup";

    overlay.appendChild(popup);
    document.body.appendChild(overlay);

    // position, clamped to viewport
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    popup.style.left = Math.max(4, Math.min(x, vw - 620)) + "px";
    popup.style.top = Math.max(4, Math.min(y, vh - 440)) + "px";

    // Capture Escape before the parent prompt editor's document listener.
    const keys = window.addEventListener ? window : document;
    const close = () => {
        if (searchTimer) clearTimeout(searchTimer);
        keys.removeEventListener(
            "keydown",
            onPopupKeyDown,
            true,
        );
        hidePreviewTip();
        overlay.remove();
    };
    overlay.addEventListener("mousedown", (e) => {
        if (e.target === overlay) close();
    });

    function getFocusables() {
        const search = popup.querySelector(".szfll-search");
        const crumbs = [
            ...popup.querySelectorAll(
                ".szfll-crumb:not(.current)",
            ),
        ];
        const groups = [
            ...popup.querySelectorAll(
                ".szfll-search-group.clickable",
            ),
        ];
        const entries = [
            ...popup.querySelectorAll(".szfll-entry"),
        ];
        return [
            search,
            ...groups,
            ...entries,
            ...crumbs,
        ].filter(Boolean);
    }

    function cycleFocus(backward) {
        const items = getFocusables();
        if (!items.length) return;
        const active = document.activeElement;
        let i = items.indexOf(active);
        if (i === -1) i = backward ? 0 : -1;
        const next =
            items[
                (i + (backward ? -1 : 1) + items.length) %
                    items.length
            ];
        next.focus();
        if (next.classList.contains("szfll-entry")) {
            next.scrollIntoView({ block: "nearest" });
        }
    }

    function onPopupKeyDown(e) {
        if (!overlay.isConnected) return;
        if (e.key === "Escape") {
            e.preventDefault();
            e.stopPropagation();
            close();
            return;
        }
        if (e.key !== "Tab") return;
        // Keep Tab inside the popup; don't let Comfy steal focus.
        e.preventDefault();
        e.stopPropagation();
        cycleFocus(e.shiftKey);
    }
    keys.addEventListener(
        "keydown",
        onPopupKeyDown,
        true,
    );

    // Enter / Space activate focused crumb or entry (Tab lands on them).
    popup.addEventListener("keydown", (e) => {
        if (e.key !== "Enter" && e.key !== " ") return;
        const el = e.target;
        if (!(el instanceof HTMLElement)) return;
        if (
            el.classList.contains("szfll-entry") ||
            el.classList.contains("szfll-crumb") ||
            el.classList.contains("szfll-search-group")
        ) {
            e.preventDefault();
            e.stopPropagation();
            el.click();
        }
    });

    let path = []; // array of folder names representing current drill-down position
    let searchQuery = "";
    let searchTimer = null;
    const SEARCH_DEBOUNCE_MS = 200;
    let tree = source.cachedTree();
    let activeList = null;
    const initialMeta = source.cachedModels?.();

    // Show the last good listing immediately, even when its TTL has expired.
    if (tree) {
        renderLevel({ focusSearch: true });
    } else {
        const loading = document.createElement("div");
        loading.className = "szfll-empty";
        loading.textContent = "Loading " + source.label + "…";
        popup.appendChild(loading);
    }

    source.fetchTree().then((fresh) => {
        if (!overlay.isConnected) return;
        const first = !tree;
        if (fresh !== tree) {
            tree = fresh;
            if (first) renderLevel({ focusSearch: true });
            else refreshList();
        }
        // The Toolkit endpoint can scan all model types. Never gate browsing on it.
        source.fetchModels?.().then((models) => {
            if (models && models !== initialMeta && overlay.isConnected) refreshList();
        });
    });

    function refreshList() {
        // Leave the active input, selection, IME state and pending search intact.
        // Keyboard navigation should not lose its focused row mid-selection.
        if (!activeList || activeList.contains(document.activeElement)) return;
        const node = path.reduce((parent, name) => parent?.[name], tree);
        if (!node) {
            path = [];
            renderLevel({ focusSearch: true });
            return;
        }
        hidePreviewTip();
        const top = activeList.scrollTop;
        const next = buildList(node, searchQuery.trim().toLowerCase());
        activeList.replaceWith(next);
        activeList = next;
        next.scrollTop = top;
    }

    /**
     * Path-aware search: `te/va/finalname` matches nested folders in order
     * (each `/`-segment must hit a later path segment via includes).
     * Plain queries (no `/`) still match filename / full path / Civitai / base.
     */
    function matchPathBySegments(query, pathStr) {
        const parts = String(query || "")
            .replace(/\\/g, "/")
            .split("/")
            .map((s) => s.trim().toLowerCase())
            .filter(Boolean);
        if (!parts.length) return true;
        const hay = String(pathStr || "")
            .replace(/\\/g, "/")
            .toLowerCase();
        const segs = hay.split("/").filter(Boolean);
        if (parts.length === 1) {
            const q = parts[0];
            return (
                hay.includes(q) ||
                segs.some((s) => s.includes(q))
            );
        }
        // Ordered nesting: te → va → name across successive path levels.
        let i = 0;
        for (const seg of segs) {
            if (i < parts.length && seg.includes(parts[i]))
                i += 1;
        }
        return i === parts.length;
    }

    function matchesQuery(
        q,
        { file, full, relFromRoot },
        meta,
    ) {
        const raw = String(q || "").trim();
        if (!raw) return true;
        if (matchPathBySegments(raw, file)) return true;
        if (matchPathBySegments(raw, relFromRoot))
            return true;
        if (matchPathBySegments(raw, full)) return true;
        // Civitai / base: only for single-token queries (not path drills).
        if (!/[/\\]/.test(raw)) {
            const civitai = (
                meta?.civitai_model_name || ""
            ).toLowerCase();
            if (civitai.includes(raw.toLowerCase()))
                return true;
            const base = (
                meta?.base_model || ""
            ).toLowerCase();
            if (base.includes(raw.toLowerCase()))
                return true;
        } else {
            // Last segment may still hit Civitai display name.
            const leaf = raw
                .replace(/\\/g, "/")
                .split("/")
                .map((s) => s.trim())
                .filter(Boolean)
                .pop();
            const civitai = (
                meta?.civitai_model_name || ""
            ).toLowerCase();
            if (
                leaf &&
                civitai.includes(leaf.toLowerCase())
            ) {
                // Still require folder segments to match path.
                const folderQ = raw
                    .replace(/\\/g, "/")
                    .replace(/\/[^/]*$/, "");
                if (
                    matchPathBySegments(
                        folderQ,
                        relFromRoot,
                    ) ||
                    matchPathBySegments(folderQ, full)
                ) {
                    return true;
                }
            }
        }
        return false;
    }

    function goToPath(nextPath) {
        path = nextPath;
        searchQuery = "";
        if (searchTimer) {
            clearTimeout(searchTimer);
            searchTimer = null;
        }
        renderLevel({ focusSearch: true });
    }

    /** Keep only matching files + folders that still contain matches. */
    function pruneTreeForSearch(node, folderPrefix, q) {
        if (!node || typeof node !== "object") return null;

        const fullPaths = node.__full_paths__ || {};
        const keptFiles = [];
        const keptFull = {};
        for (const file of node.__files__ || []) {
            const full =
                fullPaths[file] ||
                [...folderPrefix, file].join("/");
            const relFromRoot = [
                ...folderPrefix,
                file,
            ].join("/");
            if (
                matchesQuery(
                    q,
                    { file, full, relFromRoot },
                    source.metadata(full),
                )
            ) {
                keptFiles.push(file);
                keptFull[file] = full;
            }
        }
        keptFiles.sort((a, b) => a.localeCompare(b));

        const children = {};
        for (const key of Object.keys(node)) {
            if (
                key === "__files__" ||
                key === "__full_paths__"
            )
                continue;
            const child = pruneTreeForSearch(
                node[key],
                [...folderPrefix, key],
                q,
            );
            if (child) children[key] = child;
        }

        if (
            !keptFiles.length &&
            !Object.keys(children).length
        )
            return null;
        return {
            ...children,
            __files__: keptFiles,
            __full_paths__: keptFull,
        };
    }

    /** Nested search results — same folder hierarchy as browse mode. */
    function renderSearchTree(
        list,
        pruned,
        folderPrefix,
        depth,
    ) {
        const subfolders = Object.keys(pruned)
            .filter(
                (k) =>
                    k !== "__files__" &&
                    k !== "__full_paths__",
            )
            .sort((a, b) => a.localeCompare(b));

        for (const folder of subfolders) {
            const child = pruned[folder];
            const fileCount = countPrunedFiles(child);
            const row = document.createElement("div");
            row.className = "szfll-search-group clickable";
            row.tabIndex = 0;
            row.style.paddingLeft = `${8 + depth * 14}px`;
            row.textContent = `📁 ${folder}  ·  ${fileCount}`;
            row.title = `Open folder: ${[...path, ...folderPrefix, folder].join("/")}`;
            row.onclick = () => {
                goToPath(
                    [...path, ...folderPrefix, folder],
                );
            };
            list.appendChild(row);
            renderSearchTree(
                list,
                child,
                [...folderPrefix, folder],
                depth + 1,
            );
        }

        const fullPaths = pruned.__full_paths__ || {};
        for (const file of pruned.__files__ || []) {
            appendFileEntry(list, {
                file,
                full:
                    fullPaths[file] ||
                    [...folderPrefix, file].join("/"),
                pathHint: "",
                depth,
            });
        }
    }

    function countPrunedFiles(node) {
        if (!node) return 0;
        let n = (node.__files__ || []).length;
        for (const key of Object.keys(node)) {
            if (
                key === "__files__" ||
                key === "__full_paths__"
            )
                continue;
            n += countPrunedFiles(node[key]);
        }
        return n;
    }

    function focusSearchInput(search) {
        requestAnimationFrame(() => {
            if (!search.isConnected) return;
            search.focus();
            const len = search.value.length;
            try {
                search.setSelectionRange(len, len);
            } catch (_) {
                /* search inputs in some browsers are picky about selection */
            }
        });
    }

    function appendFileEntry(
        list,
        { full, pathHint, depth = 0, active, meta },
    ) {
        const entry = document.createElement("div");
        entry.className = "szfll-entry";
        entry.tabIndex = 0;
        if (depth > 0)
            entry.style.paddingLeft = `${8 + depth * 14}px`;

        const icon = document.createElement("span");
        icon.className = "szfll-entry-icon";
        icon.textContent = "🔹";

        entry.appendChild(icon);
        entry.append(...modelIdentity(full, meta || source.metadata(full), pathHint));
        if (active) {
            for (const [label, key] of [["M", "strengthModel"], ["C", "strengthClip"]]) {
                const badge = document.createElement("span");
                badge.className = "szfll-entry-strength";
                badge.title = key === "strengthModel" ? "MODEL" : "CLIP";
                badge.textContent = label + " " + (active[key] ?? active.strength ?? 1);
                entry.appendChild(badge);
            }
        }

        entry.onclick = () => {
            onSelect(active ?? full);
            close();
        };

        list.appendChild(entry);
    }

    function renderLevel({ focusSearch = false } = {}) {
        hidePreviewTip();

        // walk to current path
        let node = tree;
        for (const seg of path) {
            node = node[seg];
            if (!node) {
                // path became invalid (e.g. folder deleted) - reset to root
                path = [];
                node = tree;
                break;
            }
        }

        popup.innerHTML = "";

        const header = document.createElement("div");
        header.className = "szfll-popup-header";

        // breadcrumbs
        const crumbs = document.createElement("div");
        crumbs.className = "szfll-breadcrumbs";

        const rootCrumb = document.createElement("span");
        rootCrumb.className =
            "szfll-crumb" +
            (path.length === 0 ? " current" : "");
        rootCrumb.textContent = source.label;
        if (path.length > 0) rootCrumb.tabIndex = 0;
        rootCrumb.onclick = () => {
            goToPath([]);
        };
        crumbs.appendChild(rootCrumb);

        path.forEach((seg, idx) => {
            const sep = document.createElement("span");
            sep.className = "szfll-crumb-sep";
            sep.textContent = "/";
            crumbs.appendChild(sep);

            const crumb = document.createElement("span");
            const isCurrent = idx === path.length - 1;
            crumb.className =
                "szfll-crumb" + (isCurrent ? " current" : "");
            crumb.textContent = seg;
            if (!isCurrent) crumb.tabIndex = 0;
            crumb.onclick = () => {
                goToPath(path.slice(0, idx + 1));
            };
            crumbs.appendChild(crumb);
        });

        header.appendChild(crumbs);

        const q = searchQuery.trim().toLowerCase();
        const scopeLabel = path.length
            ? path.join("/")
            : "all folders";

        const search = document.createElement("input");
        search.type = "search";
        search.className = "szfll-search";
        search.placeholder = source.grouped ? "Search active LoRAs…" : q
            ? `Search in ${scopeLabel}…`
            : `Search in ${scopeLabel} (name · folder/sub/file)…`;
        search.value = searchQuery;
        search.autocomplete = "off";
        search.spellcheck = false;
        // Stop Comfy/LiteGraph from eating keystrokes while typing in the popup.
        search.addEventListener("keydown", (e) =>
            e.stopPropagation(),
        );
        search.addEventListener("keyup", (e) =>
            e.stopPropagation(),
        );
        search.addEventListener("keypress", (e) =>
            e.stopPropagation(),
        );
        search.oninput = () => {
            const pending = search.value;
            if (searchTimer) clearTimeout(searchTimer);
            searchTimer = setTimeout(() => {
                searchQuery = pending;
                renderLevel({ focusSearch: true });
            }, SEARCH_DEBOUNCE_MS);
        };
        header.appendChild(search);
        activeList = buildList(node, q);
        popup.append(header, activeList);
        if (focusSearch) focusSearchInput(search);
    }

    function buildList(node, q) {

        const list = document.createElement("div");
        list.className = "szfll-popup-list";
        list.addEventListener("scroll", hidePreviewTip, {passive:true});

        if (source.grouped) {
            let count = 0;
            for (const stack of node) {
                const title = stack.title + " #" + stack.id;
                let first = true;
                for (const active of stack.entries) {
                    const full = active.lora;
                    const file = full.replaceAll("\\", "/").split("/").pop();
                    const meta = source.metadata(full, active);
                    if (q && !title.toLowerCase().includes(q) &&
                        !matchesQuery(q, {file, full, relFromRoot:full}, meta)) continue;
                    if (first) {
                        const head = document.createElement("div");
                        head.className = "szfll-search-group";
                        head.textContent = title;
                        list.appendChild(head);
                        first = false;
                    }
                    appendFileEntry(list, {full, active, meta});
                    count++;
                }
            }
            if (!count) {
                const empty = document.createElement("div");
                empty.className = "szfll-empty";
                empty.textContent = q ? "No matches" : "No active LoRAs";
                list.appendChild(empty);
            }
            return list;
        }

        if (q) {
            // Keep folder nesting: prune subtree to matches, then render as a tree.
            const pruned = pruneTreeForSearch(node, [], q);
            if (!pruned) {
                const empty = document.createElement("div");
                empty.className = "szfll-empty";
                empty.textContent = "No matches";
                list.appendChild(empty);
            } else {
                renderSearchTree(list, pruned, [], 0);
            }

            return list;
        }

        // Browse mode: only the current folder level.
        const subfolders = Object.keys(node)
            .filter(
                (k) =>
                    k !== "__files__" &&
                    k !== "__full_paths__",
            )
            .sort((a, b) => a.localeCompare(b));

        const files = (node.__files__ || [])
            .slice()
            .sort((a, b) => a.localeCompare(b));
        const fullPaths = node.__full_paths__ || {};

        if (subfolders.length === 0 && files.length === 0) {
            const empty = document.createElement("div");
            empty.className = "szfll-empty";
            empty.textContent = "No files here";
            list.appendChild(empty);
            return list;
        }

        for (const folder of subfolders) {
            const entry = document.createElement("div");
            entry.className = "szfll-entry";
            entry.tabIndex = 0;

            const icon = document.createElement("span");
            icon.className = "szfll-entry-icon";
            icon.textContent = "📁";

            const label = document.createElement("span");
            label.className = "szfll-entry-label";
            label.textContent = folder;

            const arrow = document.createElement("span");
            arrow.className = "szfll-entry-arrow";
            arrow.textContent = "▸";

            entry.appendChild(icon);
            entry.appendChild(label);
            entry.appendChild(arrow);

            entry.onclick = () => {
                goToPath([...path, folder]);
            };

            list.appendChild(entry);
        }

        for (const file of files) {
            appendFileEntry(list, {
                file,
                full: fullPaths[file] || file,
                pathHint: "",
            });
        }

        return list;
    }
}
