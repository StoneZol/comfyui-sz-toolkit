# SZ Toolkit guide

[Toolkit home](../README.md) · [Install and run your first image](start.md) · [Node reference](nodes.md)

For a single image, start with the prompt and image tools. For a series, build a working graph first, then connect Producer and Batch Saver. The Assistant and MCP are optional.

## Set up

- [Getting started](start.md) — Install the pack and run a two-pair prompt.
- [Node reference](nodes.md) — Look up display names and API IDs.
- [Images and Mask Editor](images.md) — Load a source, paint a mask and save metadata.

## Build a reusable workflow

- [SZ Models](models.md) — Sync the catalog, inspect previews and manage duplicates.
- [Prompt Manager](prompts.md) — Reuse pairs, templates and autocomplete dictionaries.
- [LoRA Loader](loras.md) — Apply trigger words and link a stack to a pair.
- [Anima Smart Adapter](anima.md) — Wire the adapter and check block counts.
- [Parameter Manager](parameters.md) — Group controls and switch presets without changing locked values.

## Create a series

- [Producer](producer.md) — Set shared values, override a scene and resume a run.
- [Batch Saver](batch-saver.md) — Compare takes, order approvals and export the sequence.

## Work with agents

- [Local storyboard assistant](assistant.md) — Plan shots, configure semantic search and revise a draft.
- [Local MCP server](mcp.md) — Share a draft with an external client.

## Bring existing data

- [Move existing libraries](migration.md) — Bring over libraries from standalone extensions.

## Before deleting anything

Read [Save and resume](producer.md#save-and-resume) and [Clean up working files](batch-saver.md#clean-up-working-files). A production preset stores the plan. Working images live separately on disk.
