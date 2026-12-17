import { openDialog } from "../../dialog.js";

export function openPopup(opts = {}) {
  return openDialog({ module: "LoRA", width: 420, dismissOutside: true, ...opts });
}

export function openConfirmPopup({
  title = "Confirm",
  message = "",
  confirmLabel = "OK",
  cancelLabel = "Cancel",
  showCancel = true,
  danger = false,
  onConfirm,
  nested = true,
} = {}) {
  return openPopup({
    title,
    width: 360,
    nested,
    render(body, { close }) {
      const msg = document.createElement("div");
      msg.className = "szullc-preset-message";
      msg.textContent = message;

      const actions = document.createElement("div");
      actions.className = "szullc-preset-actions";

      if (showCancel) {
        const cancel = document.createElement("button");
        cancel.type = "button";
        cancel.className = "szullc-preset-btn";
        cancel.textContent = cancelLabel;
        cancel.addEventListener("click", (e) => {
          e.stopPropagation();
          close();
        });
        actions.appendChild(cancel);
      }

      const confirm = document.createElement("button");
      confirm.type = "button";
      confirm.className = "szullc-preset-btn" + (danger ? " danger" : " primary");
      confirm.textContent = confirmLabel;
      confirm.addEventListener("click", (e) => {
        e.stopPropagation();
        close();
        onConfirm?.();
      });
      actions.appendChild(confirm);

      body.append(msg, actions);
    },
  });
}
