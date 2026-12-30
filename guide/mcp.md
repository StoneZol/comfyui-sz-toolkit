# Local MCP server

[Guide](README.md) · [Toolkit home](../README.md)

**Experimental.** Share a [Producer](producer.md) draft with an external agent. Review the draft in ComfyUI before applying changes.

> Only share with trusted clients. An external model may receive project text and any records the client retrieves, including local model names, notes, triggers and saved prompts. No reference images, generated images, credentials or full workflow are sent by the tools. One session is active per ComfyUI process. It expires after two hours or a server restart. Closing the panel leaves access enabled. Sharing again rotates the key and replaces the external draft. Import before disconnecting or restarting.

1. Restart ComfyUI after installing the requirements. Open the local interface through localhost or 127.0.0.1. Wire Producer to Prompt Manager and optionally to LoRA Loader and Parameter Manager. A local chat model is optional for MCP.
2. Open **Producer → Assistant**, enter the story and choose 1–32 shots. Select **MCP → Share production**. Review the prompt fields and shot memory, then click **Start sharing**. Locked text is readable as context. Only selected fields are writable.
3. Click **Copy MCP config**. Merge the `sz-toolkit` entry into your local client's `mcpServers` and connect after sharing. The stdio client starts the bundled Python script. It uses the running ComfyUI port and needs no separate MCP package. Reuse the config until you move the installation.
4. Ask the agent to call `get_production`, search the libraries and build the requested shots with `put_scene`. For example, “Read the shared brief. Build the first three shots using the editable fields. Keep the same character and wardrobe. Check the draft and tell me which LoRAs you used.”
5. In **Assistant → MCP**, click **Review draft → Import draft**. Import replaces the Assistant draft. Check the cards and apply through the usual Producer confirmation. **Disconnect** discards the external draft and revokes access. Imported shots stay in the local Assistant draft.

## Check the active workflow

Compare the panel’s workflow ID, Producer node number and production ID with `get_production` (`workflowId`, `producerId`, `productionId`). A graph without an ID receives a temporary ID until reload. Only the matching workflow, node and production can review or disconnect the draft.

While open, the panel checks progress every two seconds. It shows the last tool call, errors and the number of draft shots written. A successful read can leave the counter at zero. **Review draft** appears after the first shot is written. Closing the panel stops polling.

Use **Allow positive** on any pair to enable its positive side for the agent. Add an optional hint if the name alone does not explain what belongs there. The agent sees your field names, formats, locks and hints. Omit a writable key to inherit its workflow value, or send an empty string to clear it. With **set_plan**, the agent can propose three shots with two frames each for a six-run travel sequence. Each new scene gets a custom frame count. An agent can include empty writable keys in the `inherit` list of `put_scene` to leave those fields to the workflow. For a full pair to inherit, leave both sides free of overrides.

## Tool reference

| Tools | Scope |
| --- | --- |
| `get_production` | Read a snapshot of the story, editable and locked fields, fixed LoRAs, size targets and per-scene image and approval counts. |
| `search_models`, `search_prompts`, `get_resource` | Search indexed model files, prompt pairs and templates. Optional `semantic=true` on LoRAs uses the configured local embedding service and falls back to text. |
| `set_plan` | Propose 1–32 shots and 1–100 runs per shot. Import shows the total before Apply. Existing scenes and results stay untouched while drafting. |
| `get_storyboard`, `put_scene`, `remove_scene` | Read or edit one-based shots in a separate draft. Use the current revision for each edit. Pass only writable keys in `values`. Omitted keys inherit their defaults. If any positive field is writable, supply at least one nonempty positive value. Use exact catalog filenames in `loras`. |
| `set_memory`, `set_resolution` | Replace the list of continuity events or propose a common size for one unlocked width and height pair. |

**Sampling settings.** Adding an accelerator LoRA to a shot does not set CFG or steps. MCP can suggest a shared resolution. Check sampling parameters in [Producer](producer.md#edit-a-scene) before running and set overrides for shots that need different values.

The Streamable HTTP endpoint is `POST /sz_toolkit/production/mcp` on the local ComfyUI server. Native HTTP clients require the current bearer token. The stdio configuration only references the local connection file at `user/sz-toolkit/production/mcp-connection.json`. Keep that file private and exclude it from backups and exports. The server never executes external commands or queues renders on behalf of MCP clients.

---

← [Local storyboard assistant](assistant.md) · [Move existing libraries](migration.md) →
