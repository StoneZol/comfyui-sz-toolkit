# Local storyboard assistant

[Guide](README.md) · [Toolkit home](../README.md)

**Experimental.** Start with a [wired Producer](producer.md#wire-the-graph). For a first test, ask for two shots of the same traveler before and after boarding a train. Check that the coat stays the same and the surroundings change.

## Connections and Knowledge Base

1. Restart ComfyUI and open it on localhost. Go to **Settings → SZ Toolkit → Connections → Models & Knowledge Base**. Set the local OpenAI-compatible URL (default `http://127.0.0.1:1234/v1`), enter the optional API token and click **Save & test**. The server accepts HTTP on `localhost` or `127.0.0.1` with an explicit port and `/v1` on the same machine as ComfyUI. Changing the endpoint clears the old token. New tokens are stored in plaintext under the ComfyUI user directory in `sz-toolkit/knowledge/connection.json` and `sz-toolkit/catalog/civitai.token`. Keep both files private and exclude them from shared backups. Existing Windows Civitai keys are read through DPAPI until replaced or removed.
2. Populate SZ Models first. To enable semantic search, select **Knowledge Base**, enter `text-embedding-nomic-embed-text-v1.5` and set **Translation model** to a local chat model ID. Run **Sync changes**. LM Studio may load both models. Check memory before running a large sync. The status shows progress, resource count and total SQLite size. Run Sync changes again after catalog or prompt changes.

   Indexing translates one entry at a time, embeds it and commits its vector before continuing. Incomplete translations are retried in smaller parts and skipped if necessary. Stop keeps completed work. Use Sync changes to resume. Rebuild uses a staging index when an existing index is available. Bump the encoder revision if weights change under the same ID.
3. The index covers LoRAs, prompt pairs and templates. Assistant uses semantic matches for pairs and LoRAs with a text fallback. English translations of catalog entries are cached in `knowledge/embeddings.sqlite`. Nomic uses document and query prefixes. Chat model changes reuse vectors. Different encoders use separate spaces. Folder hints in `knowledge/memory/lora-library.md` use one line per folder, e.g. `Anima/Coast | lighthouse, maritime scenery`. The generated folder inventory is separate.
4. Under **Edit system prompts**, adjust Director, Resources, Writer and Reviewer instructions. These files live under `user/sz-toolkit/agents/`.

## How a draft is built

The selected chat model handles these jobs in sequence. You can draft without building a vector index.

1. **Interpreter** prepares an English brief for stories containing non-ASCII characters. If translation fails, Assistant reports the fallback and keeps the original story. ASCII-only input is treated as English.
2. **Director** proposes how to split the prompt across fields. Check the proposed layout and lock any text you want to keep across shots.
3. **Scene Writer** uses the Resources and Writer instructions together to choose LoRAs and draft individual shots. Assistant asks for titles and notes in the original language.
4. **Reviewer** runs when you click **Review continuity**. It reports issues without editing the draft.

## Choose a model and LoRAs

In **Producer → Assistant**, click **Connect** and choose a chat model. Settings → Connections controls Auto, Native or JSON tool mode. **Decide for me** accepts a usable plan, skips uncertain LoRA matches and can apply to an empty production. Replacing an existing storyboard still requires confirmation. Replace parks the old production with its images. Append is explicit.

Enter a story, choose 1–32 scenes and optionally attach a reference for a vision model. Wire Producer to Prompt Manager and optionally LoRA Loader. Choose **Ask me** to review LoRA matches, **Auto** to let the model select from local search results or **Manual only** to disable searches. **+ LoRAs for all shots** pins multiple files for upcoming shots. Click multiple cards across searches, then **Use selected**. Use **Edit shot LoRAs** to change one draft. Check model compatibility yourself.

Native tool calls support search_loras and add_scene. Switch to JSON mode for models without tool support. Stop keeps completed drafts. Continue uses the previous shots as context. Assistant supports text and one still image with compatible local OpenAI-style chat servers. It has no audio or video input or output.

## Review the prompt layout

Create storyboard opens a central prompt layout review. The model proposes editable fields and fixed presets from up to five local candidates per pair. Review the Shot plan if the model supplied one action per shot. Load opens the Prompt Manager picker. Loading or typing locks those values for the storyboard. Clear Lock to allow rewriting. Reset restores the incoming pair. Start drafting accepts these choices. If planning fails, review the template defaults. Continue and Regenerate reuse the same layout.

New LoRA requests appear in the center. Search uses the sidebar fields and supports transliterated names. Browse all clears the filter. Check the preview and filename, refine the query or skip. The production remembers a confirmed query by file hash (filename when unavailable). Forget clears that choice for future requests. The assistant passes confirmed names and triggers to the model as context. It does not train the model.

Use **+ Pair** to add custom fields. Locking a side keeps it fixed across the storyboard. Disable a pair to exclude both sides. Use workflow restores values from the connected pair. For a single size written as `1024x1536`, choose a connected Parameter Manager target. Locked and invalid targets cannot be selected. To give individual shots different sizes, edit them in Producer.

## Keep continuity between shots

**Shot memory** belongs to the current storyboard. Before drafting, review the Director’s proposed changes or use **+ Detail** to add your own. A row is keyed by subject and category. Use the same names at later shots to replace that detail. Enter visible English tags in **Show** and unwanted tags in **Avoid**. Both stay active until changed. An empty pair stops tracking that detail. Negative tags affect the entire image. Avoid excluding items still needed by another subject.

**One shot at a time** pauses after each draft. Use **Edit shot memory** to update the timeline, then **Continue** to write the next shot. Changing memory clears draft undo history and updates the Continuity pair on affected shots. It leaves existing text and rendered images intact. Check conflicting text and regenerate individual shots as needed. **Apply** puts the additional tags in an editable Continuity pair without modifying locked fields.

## Revise and apply

Use **Preview edit** to propose changes to existing shots, inspect the target list and draft the changes. Undo and Redo cover up to 20 in-memory draft revisions. Apply changes commits the current draft. **Review continuity** requests a separate text review.

Regenerate on a shot accepts optional direction and uses neighboring shots for context. Apply changes updates linked scenes in place and preserves existing takes. Use Generate another batch in Batch Saver to render again.

## Save and recover a draft

Save production or Update production writes the story, optional reference, drafts, field choices and LoRA memory to `user/sz-toolkit/production/assistant.sqlite`. The browser library stores a snapshot ID. Keep both when backing up.

Assistant opens the working draft for the current production ID automatically, falling back to the library snapshot. Manual edits save after a short pause and on closing the panel. Each completed shot and Apply also save locally. Save the workflow to retain its production ID across restarts. The working draft stays out of workflow JSON.

**Recover last draft** explicitly imports the last local autosave from this browser, even from another production. Keep the same wired manager and field IDs for Continue. Removing a library entry does not purge previous SQLite snapshots. API tokens are excluded.

Review and edit each shot, then confirm the changes in the center. Assistant activity shows tool names, progress, retries and input token counts when reported. Long stories use the beginning, a moving excerpt and the ending. Each request includes two recent shot summaries and up to six confirmed LoRAs. After two failed outputs, recovery uses compact JSON without tools or images at temperature 0.15. Six invalid responses pause that shot for Continue. Correct or regenerate flagged shots from older drafts before applying.

Prompt fields reflect the wired Prompt Manager and its production-wide overrides. Select the positive or negative sides to replace. Existing fields are sent to the local model as context. Master, quality, style and negative fields start locked. Empty templates use a new pair. Each shot includes only chosen files and inherits enabled Shared LoRAs. Matching files use the current loader weights. Scene stacks take priority over automatic links.

## Token budgets and temperature

**Agent token budgets** in Settings → SZ Toolkit → Connections applies server-wide. Choose separate values for story translation, Director planning and edits, Scene Writer with LoRA search, Reviewer and catalog translation. **Max reply** caps generated tokens per call (default 24000). **Context** is an optional soft limit for input plus reply. At 0, only Max reply applies. With a positive value the toolkit subtracts an estimated cost for text, tool schemas and message overhead from Context, reducing the reply allowance if needed. Image tokens are excluded. If the estimated input already fills the budget, the request stops without trimming your story. Set the actual model context in LM Studio. Budget changes apply on the next request or catalog job and do not invalidate existing vectors.

Model instructions, a style example and temperature (0–2, default 0.55) are stored per LM Studio model in this browser. Temperature applies to both new storyboards and regenerated shots. The Anima budget counts the selected manager’s combined prompt using the local Qwen tokenizer, separately for positive and negative. The default 256 is an advisory target for each assembled side, including continuity. It excludes external inputs and downstream additions. Longer drafts show a warning and can still be applied. Set it to 0 to disable counting. New LoRA strengths default to 1. Existing productions offer Replace or Append before applying a new script. No render, export or deletion tools are exposed. Use the optional MCP connection below for external agents.

To work with a separate agent, see [MCP](mcp.md).

---

← [Batch Saver](batch-saver.md) · [Local MCP server](mcp.md) →
