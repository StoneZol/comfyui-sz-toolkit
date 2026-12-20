import { GRIP_ICON_SVG } from "../sp/icons.js";

export const MAX_FIELDS = 128;
export function selectOnFocus(input) {
  input.addEventListener("focus", () => {
    requestAnimationFrame(() => {
      if (document.activeElement === input) input.select();
    });
  });
  // mouseup.preventDefault keeps text selection, but breaks number spinner arrows
  // (one click becomes a burst of steps while the node is selected).
  if (input.type !== "number") {
    input.addEventListener("mouseup", (e) => e.preventDefault());
  }
}

/** Stop LiteGraph/Comfy from treating widget clicks as canvas drags. */
export function isolatePointer(el) {
  for (const type of ["pointerdown", "mousedown", "click", "dblclick", "wheel"]) {
    el.addEventListener(type, (e) => e.stopPropagation(), type === "wheel" ? { passive: true } : undefined);
  }
}

/** Move item from fromIndex to toIndex. Returns new array. */
export function moveItemToIndex(list, fromIndex, toIndex) {
  const items = [...(list || [])];
  if (fromIndex < 0 || fromIndex >= items.length) return items;
  const next = Math.max(0, Math.min(items.length - 1, toIndex));
  if (fromIndex === next) return items;
  const [moved] = items.splice(fromIndex, 1);
  items.splice(next, 0, moved);
  return items;
}

/**
 * Drop helper matching prompt-craft: insert before/after target by id.
 * ids are string field ids.
 */
export function dropItemById(list, fromId, toId, after) {
  const items = [...(list || [])];
  const from = items.findIndex((item) => String(item?.id) === String(fromId));
  let to = items.findIndex((item) => String(item?.id) === String(toId));
  if (from < 0 || to < 0) return items;
  if (after) to += 1;
  if (from < to) to -= 1;
  return moveItemToIndex(items, from, to);
}

/** Grip handle + 1-based position input (prompt-craft style). */
export function makeFieldOrderControls({ index, id, onReorder, onDrop, drag, scope, group=false }) {
  let surface;
  function clearMarker() {
    drag?.marker?.classList.remove("drop-above","drop-below");
    if (drag) drag.marker=null;
  }
  function finish() {
    clearMarker();
    surface?.classList.remove("dragging");
    if (drag) drag.source=null;
  }
  const dragHandle = document.createElement("div");
  dragHandle.className = "szvp-drag-handle";
  dragHandle.title = "Drag to reorder";
  dragHandle.innerHTML = GRIP_ICON_SVG;
  dragHandle.draggable = true;
  dragHandle.addEventListener("pointerdown", (e) => e.stopPropagation());
  dragHandle.addEventListener("mousedown", (e) => e.stopPropagation());
  dragHandle.addEventListener("dragstart", (e) => {
    e.stopPropagation();
    e.dataTransfer.effectAllowed = "move";
    e.dataTransfer.setData("text/plain", String(id));
    if (drag) {
      drag.source={scope,id,index,finish};
      if (group && surface) e.dataTransfer.setDragImage?.(surface,12,14);
    }
    surface?.classList.add("dragging");
  });
  dragHandle.addEventListener("dragend", () => {
    if (drag) return finish();
    const row = dragHandle.closest(".szvp-field-row");
    row?.classList.remove("dragging");
    row?.parentElement?.querySelectorAll(".szvp-field-row").forEach((el) => {
      el.classList.remove("drop-above", "drop-below");
    });
  });

  const pos = document.createElement("input");
  pos.className = "szvp-field-pos";
  pos.type = "number";
  pos.min = "1";
  pos.step = "1";
  pos.title = "Position";
  pos.value = String(index + 1);
  isolatePointer(pos);
  selectOnFocus(pos);

  function commitPos() {
    const parsed = parseInt(pos.value, 10);
    if (Number.isNaN(parsed)) {
      pos.value = String(index + 1);
      return;
    }
    onReorder?.(String(id), parsed - 1);
  }

  pos.addEventListener("keydown", (e) => {
    if (e.key === "Enter") {
      e.preventDefault();
      pos.blur();
    }
    if (e.key === "Escape") {
      pos.value = String(index + 1);
      pos.blur();
    }
  });
  pos.addEventListener("blur", commitPos);

  return { dragHandle, pos, wireRowDrop };

  function wireRowDrop(row) {
    surface=row;
    // A group drag must bubble through every child controller to the section.
    // List identity isolates sibling sections and other Parameter Manager nodes.
    const acceptsDrag=()=>!drag || drag.source?.scope===scope;
    function goesAfter(e) {
      if (group) return drag.source.index<index;
      const rect=row.getBoundingClientRect();
      return e.clientY>=rect.top+rect.height/2;
    }
    row.addEventListener("dragover", e=>{
      if (!acceptsDrag()) return;
      e.preventDefault();
      e.stopPropagation();
      if (drag) {
        e.dataTransfer.dropEffect="move";
        if (drag.marker!==row) clearMarker();
        if (drag.source.id===id) return;
        drag.marker=row;
      }
      const after=goesAfter(e);
      row.classList.toggle("drop-above",!after);
      row.classList.toggle("drop-below",after);
    });
    row.addEventListener("dragleave", e=>{
      if (!acceptsDrag() || (e.relatedTarget && row.contains(e.relatedTarget))) return;
      row.classList.remove("drop-above","drop-below");
    });
    row.addEventListener("drop", e=>{
      if (!acceptsDrag()) return;
      e.preventDefault();
      e.stopPropagation();
      const fromId=drag?.source.id ?? e.dataTransfer.getData("text/plain");
      const after=goesAfter(e);
      if (drag) drag.source.finish();
      else row.classList.remove("drop-above","drop-below");
      if (fromId && fromId!==String(id)) onDrop?.(fromId,String(id),after);
    });
  }
}
