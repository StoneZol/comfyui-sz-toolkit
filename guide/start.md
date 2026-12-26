# Getting started

[Guide](README.md) · [Toolkit home](../README.md)

## Install

1. Place this repository in `ComfyUI/custom_nodes/comfyui-sz-toolkit/`. Check that `__init__.py` and `requirements.txt` sit directly inside that folder.
2. From the Toolkit directory, use the Python interpreter that runs ComfyUI to install the dependencies.

   ```sh
   python -m pip install -r requirements.txt
   ```

3. Restart ComfyUI and reload the frontend. Search for **SZ Prompt Manager** in the node menu and look for **SZ Toolkit** in Settings.

## Make your first image

Start with a working text-to-image graph. This example uses two **CLIP Text Encode** nodes. You can skip model sync and leave every API connection blank.

1. Add **SZ Prompt Manager**. Create a pair named *Subject* and enter `traveler in a red coat` on the positive side.
2. Add a second pair named *Setting* and enter `railway platform, morning fog`. Leave the negative sides empty for now.
3. Connect `str_pos` and `str_neg` to the corresponding encoders’ text inputs. Convert the text widgets to inputs if needed. Keep the existing CLIP and conditioning connections.
4. Queue the graph. Change only *Setting* to `train window, distant mountains` and queue again. Check that the subject text stays in place. A consistent face may also need a [character LoRA](loras.md).
5. Save the workflow. Use a [template](prompts.md) to reuse the pair layout in another graph.

## Existing installations

The original standalone nodes can stay installed for old workflows. Disable the standalone Mask Editor DLC before enabling its [Toolkit counterpart](images.md). See [migration](migration.md) before copying libraries.

---

[Guide index](README.md) · [Node reference](nodes.md) →
