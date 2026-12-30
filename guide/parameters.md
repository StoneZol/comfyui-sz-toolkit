# Parameter Manager

[Guide](README.md) · [Toolkit home](../README.md)

## Create two states for the same graph

1. Drag **+ Connect parameter** to a widget input such as KSampler steps, cfg, sampler_name or scheduler. Up to 128 controls appear automatically. Supported inputs include INT, FLOAT, BOOLEAN, STRING and COMBO with readable scalar options.
2. Rename a control in its row. Drag the grip to change its place in a group or move it to another group. The output sockets stay in place. An output can feed several compatible inputs.
3. Choose **Save state**. Enter a preset name (for example, Anima) and a state name (Quality). Change values, keep the preset name and enter another state name (Fast). Existing names show **Overwrite state**.
4. Switch with the arrows or dropdown. The preset button shows `*` for edits. Reset restores the selected state. Detach keeps the live values. Browse the library to load a saved version or delete a state or preset.
5. Disconnecting the last wire removes the live controller. Stored states retain missing inputs on overwrite. State counts show matched and total controls.

## Adjust values

Drag a number left or right, click to type, or use the step buttons. Floating-point controls such as CFG use a step of 0.1 unless the target specifies a finer step. Integer controls retain the target’s step. The same controls appear in Producer.

## Reuse a preset on another node

Load a KSampler preset on a detailer to reuse `cfg` and `steps`. Exact bindings take priority. If the original target is absent, the manager matches the actual input name and type, checks the value against the new widget and skips locked fields. Renaming a control does not change the input name. Use **Choose targets** when more than one destination matches.

To route a parameter through **SZ Switch** or **SZ Relay**, connect it to a free data input. For a new parameter, connect the router output to a scalar widget to finish binding. Both Switch branches must accept the shared value. The separate **enabled** input controls the branch.

## Switch LoRAs with a state

Connect the stack output of [LoRA Loader](loras.md) to **lora_stack**. Another socket appears for additional loaders. Choose the target when more than one loader is connected. In **Save state** or a group's **Save** dialog, open **Linked LoRAs**, select the files, click **Use selection** and save. For example, link the accelerator to Fast and leave Quality empty.

**Preset → LoRA** applies links when you switch states. **LoRA → Preset** follows the active files. **Bidirectional** does both and starts from the saved preset on restore. **Off** disables synchronization. Reverse matching ignores unrelated files and keeps the current state if the selection is ambiguous. A LoRA required by another active preset can remain enabled.

## Groups and locks

Choose **+ Create group** on **Unassigned** to move all remaining controls into a named group together. This keeps the current values and output wires.

**Groups** are always visible in Parameter Manager and Producer. Fields start grouped by destination. Use **+ Group** to add a group, rename it and drag fields into it. A resolution pair moves together. Removing a group leaves its parameters in Unassigned. New fields also appear there once you customize the layout.

Use **Save** inside a group to create a preset or add named states. **Load** opens the group library. Arrows, the state selector and reset affect only compatible unlocked members. An asterisk marks changes. Group presets and full-manager presets have separate libraries. Bindings still use the receiving node ID, class and widget. Producer inherits the layout until you customize it locally. Its edits leave graph controls unchanged. Save and delete operations in the preset library are shared.

**Locks** keep individual controls unchanged when switching presets or states and when resetting a state. Width and height have separate locks. Manual edits and automatic seed updates still work. Lock choices are saved in the workflow.

**Shared parameters** have an amber warning and a wire count, including multiple inputs on the same node. Click the warning or × to choose one wire to disconnect. With a single wire, × disconnects it immediately.

## Seeds and image sizes

**Seed and noise_seed** offer fixed, increment, decrement and randomize after each successful queue submission. The dice button changes the value immediately. Saving a state also saves the mode.

**Width and height** form a movable block when separate INT controls feed the same node’s `width` and `height` inputs. A control can also feed another destination. Each control belongs to at most one size block. Swap dimensions or load, save and manage sizes through the Size Presets library.

Workflows keep the selected state, current values, group layout and locks. A manual adjustment can differ from the selected state. Use reset to return to the saved values or reload from the library to pick up later changes. In Producer, check the scene and shared overrides before comparing a run with the values on the graph.

---

← [Anima Smart Adapter](anima.md) · [Producer](producer.md) →
