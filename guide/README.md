# SZ Toolkit guide

[Toolkit home](../README.md) · [Install and run your first image](start.md) · [Node reference](nodes.md)

For a single image, start with the prompt and image tools. For a series, build a working graph first, then connect Producer and Batch Saver. The Assistant and MCP are optional.

## Set up

- [Getting started](start.md) — Install the pack and run a two-pair prompt.
- [Node reference](nodes.md) — Look up display names and API IDs.
- [Images and Mask Editor](images.md) — Load a source, paint a mask and save metadata.

## Build a reusable workflow

- [SZ Models](models.md) — Drag files onto loaders, browse detectors, check duplicates and move files.
- [Prompt Manager](prompts.md) — Reuse pairs, templates and autocomplete dictionaries.
- [LoRA Loader](loras.md) — Apply trigger words and link a stack to a pair.
- [Anima Smart Adapter](anima.md) — Wire the adapter and check block counts.
- [Parameter Manager](parameters.md) — Group controls and switch presets without changing locked values.
- [Relay, Switch and Merge](nodes.md#optional-processing-branches) — Route several wires and bypass an optional detailer.

## Create a series

- [Producer](producer.md) — Set shared values, override a scene and resume a run.
- [Batch Saver](batch-saver.md) — Compare stages within each run, order approvals and export matching versions to separate folders.

## Work with agents

- [Local storyboard assistant](assistant.md) — Plan shots, configure semantic search and revise a draft.
- [Local MCP server](mcp.md) — Share a draft with an external client.

## Bring existing data

- [Move existing libraries](migration.md) — Bring over libraries from standalone extensions.

## Share an example

- [Prepare a clean example](sharing.md) — Check screenshots, exported images and workflow JSON for private information.

## Before deleting anything

Read [Save and resume](producer.md#save-and-resume) and [Clean up working files](batch-saver.md#clean-up-working-files). A production preset stores the plan. Working images live separately on disk.
