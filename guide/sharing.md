# Prepare a clean example

[Guide](README.md) · [Toolkit home](../README.md)

A screenshot shows visible pixels. A generated PNG can also contain an editable workflow, including nodes outside the visible part of the canvas. Choose the smallest example that explains the issue.

## Make a demo graph

Start a fresh workflow. A new browser tab can still use the same local libraries and saved connections. Use demo names throughout the graph.

| Field | Example |
| --- | --- |
| Production | Coast by Rail |
| Subject | traveler in a red coat |
| Setting | railway platform, morning fog |
| Scenes | Platform, Mountain pass, Coast |
| Stages | Original, Detailed |
| Export folder | `Approved/{production}/{stage}` |

For a screenshot, close unrelated panels and crop to the relevant controls. Check the edges for other tabs, notifications, usernames, local paths and recent files. Look inside preview tiles, autocomplete results, the job list and the model sidebar. Keep connection settings and the MCP configuration panel out of the capture.

## Share an image

- **Picture only.** In SZ Image Saver enable `remove_metadata`. In Batch Saver turn off **Keep prompt and workflow** before exporting a separate copy. Check the exported file for embedded text and visible private details. Keep your editable original locally.
- **Reproducible example.** Keep metadata enabled only for a demo graph you have reviewed. Drop the exported PNG into a fresh ComfyUI workflow to check what reopens. Inspect the embedded `prompt` and `workflow` data as well. A restored shot can include model filenames, LoRA links, text and parameter values.

## Share a workflow or log

Open the exported JSON in a text editor. Check node titles, muted tags, disabled nodes, saved preset contents, scene notes, paths and custom widget values. A collapsed node can still contain data. Use a short excerpt of a log and remove authorization headers, private URLs and machine-specific paths.

Keep the ComfyUI user directory private. It can contain credentials, model notes, prompt libraries, Assistant drafts and the MCP connection file. Never attach a whole user directory to a bug report.

