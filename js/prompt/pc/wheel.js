// Nodes 2.0 can forward wheel events to the graph canvas before the widget
// receives them. Resolve the visible editor at the pointer, without taking focus.
const lists = new WeakMap();
let listening = false;

function onWheel(event) {
    const { deltaMode, deltaY, clientX, clientY } = event;
    if (!deltaY || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;

    const hit = document.elementFromPoint(clientX, clientY);
    let root = hit?.closest(".szpc-root");
    if (!root && hit?.matches("canvas")) {
        // Only look behind a canvas, never through an open dialog or another node.
        const layer = document.elementsFromPoint(clientX, clientY)
            .find(el => el.closest(".lg-node"));
        root = layer?.closest(".szpc-root");
    }
    const list = lists.get(root);
    if (!list || !root.closest(".lg-node, .lg-node-widget, [data-testid='node-widget']")) return;

    event.stopImmediatePropagation();
    if (event.cancelable) event.preventDefault();
    else if (!event.defaultPrevented && event.composedPath().includes(list)) return;
    const unit = deltaMode === 1 ? 16 : deltaMode === 2 ? list.clientHeight : 1;
    list.scrollTop += deltaY * unit;
}

export function bindPromptWheel(root, list) {
    lists.set(root, list);
    root.dataset.captureWheel = "true";
    if (!listening) {
        window.addEventListener("wheel", onWheel, { capture: true, passive: false });
        listening = true;
    }
    // Preserve native scrolling in classic nodes.
    root.addEventListener("wheel", event => event.stopPropagation(), { passive: true });
}
