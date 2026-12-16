import { registerNode } from "../ui.js";
import { app } from "../../../scripts/app.js";
import { api } from "../../../scripts/api.js";

registerNode("SZAnimaSmartAdapter", {
  name: "StoneZol.SZAnimaSmartAdapter",
  async beforeRegisterNodeDef(type, data) {
    const created = type.prototype.onNodeCreated;
    type.prototype.onNodeCreated = function (...args) {
      created?.apply(this, args);
      const sync = async (verify) => {
        if (this.syncing) return;
        this.syncing = true;
        try {
          let url = "/sync?verify=" + Number(verify);
          for (;;) {
            const response = await api.fetchApi("/sz_toolkit/anima" + url,
              { method: url === "/status" ? "GET" : "POST", cache: "no-store" });
            if (!response.ok) throw Error(response.statusText);
            const state = await response.json();
            if (state.error) throw Error(state.error);
            if (!state.running) {
              const r = state.result;
              button.name = "Sync library";
              app.extensionManager.toast.add({severity: r.errors ? "warn" : "success",
                summary: "SZ Anima Smart Adapter", life: 9000,
                detail: "Hashed " + r.scanned + " · skipped " + r.skipped +
                  " · unknown " + r.unknown + " · errors " + r.errors});
              break;
            }
            button.name = "Sync " + (state.done || 0) + " / " + (state.total || "…");
            this.setDirtyCanvas(true);
            url = "/status";
            await new Promise(resolve => setTimeout(resolve, 750));
          }
        } catch (e) {
          window.alert("SZ Anima Smart Adapter: " + e.message);
        } finally {
          button.name = "Sync library";
          this.syncing = false;
          this.setDirtyCanvas(true);
        }
      };
      const button = this.addWidget("button", "Sync library", null, () => sync(false), {serialize: false});
      this.addWidget("button", "Verify all SHA-256", null, () => sync(true), {serialize: false});
    };
  },
});
