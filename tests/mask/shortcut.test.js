import { registerHooks } from "node:module";
import test from "node:test";
import assert from "node:assert/strict";

registerHooks({
  resolve(id, context, next) {
    if (id.endsWith("/scripts/app.js")) {
      return { shortCircuit: true, url: "data:text/javascript,export const app=globalThis.mockApp" };
    }
    return next(id, context);
  },
});

test("Paint Pen shortcut handles slider focus, immediate mount and toggle cleanup", async () => {
  let extension, input, signal;
  globalThis.mockApp = {
    extensionManager: {setting: {get: () => false}},
    registerExtension(value) { extension = value; },
  };
  globalThis.MutationObserver = class { observe() {} disconnect() {} };
  globalThis.Element = class extends EventTarget {
    style = {display:""};
    isConnected = true;
    setAttribute() {}
    closest() { return null; }
    remove() { this.isConnected = false; }
    getClientRects() { return [{}]; }
  };
  globalThis.document = {
    body: {}, head: { append() {} }, getElementById() {},
    createElement: () => new Element(),
    querySelector: () => ({ querySelector: () => input }),
  };
  globalThis.window = new EventTarget();
  window.EyeDropper = class {
    open(options) { signal = options.signal; return new Promise(() => {}); }
  };
  await import("../../js/mask/mask_editor_dlc.js");
  extension.setup();
  const toggle = extension.settings[0].onChange;
  const press = (type, options = {}) => {
    const target = new Element();
    target.closest = selector => selector.includes('[type="' + type + '"]') ? null : target;
    const event = Object.assign(new Event("keydown", {cancelable:true}),
      {code:"KeyC", key:"с", composedPath: () => [target]}, options);
    window.dispatchEvent(event);
    return event.defaultPrevented;
  };
  toggle(true);
  assert.equal(press("range"), false);
  input = Object.assign(new Element(), {value:"#abcdef", parentElement:{append(){}}});
  assert.equal(press("text"), false);
  assert.equal(press("range", {ctrlKey:true}), false);
  assert.equal(press("range"), true);
  assert.equal(signal.aborted, false);
  toggle(false);
  assert.equal(signal.aborted, true);
  assert.equal(input.style.display, "");
  assert.equal(press("range"), false);
});
