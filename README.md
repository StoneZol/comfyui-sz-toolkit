# SZ Toolkit

**A connected set of custom nodes for ComfyUI, from the first prompt to a finished image series.**

[Getting started](guide/start.md) · [User guide](guide/README.md) · [Node reference](guide/nodes.md) · [Changelog](changelog/CHANGELOG.md)

## How we got here

We built our first custom nodes to make everyday work a little easier. One remembered image sizes. Another kept our favorite prompts handy. Then we wanted a faster way to switch LoRAs, and a better way to sort through the images we made.

The more nodes we built, the more often we found ourselves doing the same work twice. We’d load a character prompt, find the matching LoRA, set its weight and paste its trigger words. We already had all that information. Why couldn’t the nodes share it?

That’s when we decided to build an ecosystem. You can still pick up a single node for one job. When you connect a few, they start taking care of the handoffs.

## One character, three scenes

Imagine a traveler waiting on a platform, riding through the mountains and finally arriving at the coast.

1. **Find the character.** Browse previews and trigger words in [SZ Models](guide/models.md). Save the character prompt with its [linked LoRA](guide/loras.md) so they load together next time.
2. **Build the look.** Keep the traveler and style in separate [prompt pairs](guide/prompts.md). Save a wide landscape and a close portrait as [parameter states](guide/parameters.md).
3. **Direct the sequence.** In [Producer](guide/producer.md), share the character across all three scenes. Change the setting in each one and use the portrait framing only on the train.
4. **Pick the final images.** In [Batch Saver](guide/batch-saver.md), approve the platform and coast shots, rerun the train scene, then review the whole sequence in Storyboard and export it in order.

## More ways to work

- [Load, paint and save](guide/images.md) with image metadata, a Paint Pen eyedropper, recent colors and reusable file naming patterns.
- [Adapt LoRAs for Anima](guide/anima.md) with in-memory block remapping.
- [Draft a storyboard](guide/assistant.md) with a local model or [connect an external agent through MCP](guide/mcp.md). Both integrations are experimental and optional.

## Acknowledgments

Back when each node was a separate project, ChatGPT, Gemini and Grok helped us build the first prototypes. We promised them a monument. Here it is.

![A monument to ChatGPT, Gemini and Grok beneath a sunset, with the creator of SZ Toolkit orbiting the city in sunglasses](assets/sz-toolkit-monument.png)

*All logos and trademarks belong to their respective owners (OpenAI, Google, xAI). This artwork is a fan-made tribute and does not imply endorsement or affiliation.*

## License

SZ Toolkit is released under the [MIT License](LICENSE). See [third-party notices](THIRD_PARTY_NOTICES.md) and the [Anima mapping license](modules/anima/mapping/LICENSE) for bundled work.

## Contribute

Have a workflow that still takes too many clicks? Show us how you use it. Bug reports, guide improvements and pull requests are welcome.

For a pull request, describe the workflow, what changed and how you tested it. A small example graph helps us reproduce the behavior. Please remove private prompts, local paths and credentials before sharing.
