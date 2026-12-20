export function hideDataWidget(widget) {
  if (!widget) return;
  widget.hidden = true;
  // Must stay serializable — blank type drops fields_json from widgets_values,
  // so deletes/edits vanish after refresh and the previous payload comes back.
  widget.serialize = true;
  widget.computeSize = () => [0, -4];
  widget.draw = () => {};
  widget.mouse = () => false;
  if (!widget.type || widget.type === "converted-widget") widget.type = "text";
  widget.options = {
    ...(widget.options || {}),
    hidden: true,
    serialize: true,
    multiline: true,
  };
  const el = widget.element || widget.inputEl || widget.textEl || widget.domElement;
  if (el?.style) el.style.display = "none";
}
