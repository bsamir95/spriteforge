# Image provider setup

The local generator and drawing engine work without credentials. External image generation is enabled per adapter through the environment of the Node.js process. Set credentials outside checked-in files.

| Adapter | Environment variables | Inputs |
| --- | --- | --- |
| OpenAI | `OPENAI_API_KEY`, `SPRITEFORGE_OPENAI_MODEL` | Text prompts and optional PNG references or masks |
| Compatible Images API | `SPRITEFORGE_IMAGE_URL`, `SPRITEFORGE_IMAGE_MODEL`, optional `SPRITEFORGE_IMAGE_KEY` | Compatible JSON generation and edit endpoints returning `b64_json` PNGs |
| ComfyUI | `SPRITEFORGE_COMFY_WORKFLOW`, `SPRITEFORGE_COMFY_MODEL`, optional `SPRITEFORGE_COMFY_URL` | An API-format graph with a Save Image output and `__PROMPT__` and optional `__SEED__` placeholder values |

Restart the process with the updated environment. Open **AI Center → Image providers** or call `provider.list`. Image generation sends the prompt and any selected reference to the configured provider and can incur fees. `image.generate` saves the result as a draft. Source images can be inspected and adjusted before approval.

The current suite covers the adapter interface with local fixtures. Live provider accounts and individual ComfyUI graphs need separate verification.

## Vision analysis (separate from image generation)

[Optional Vision provider setup](VISION-PROVIDER.az.md) describes the separately configured Responses and compatible Chat Completions adapters. Every external analysis request requires explicit image transmission confirmation; it never writes project state or automatically applies the model result. The local reference workflow needs no credentials. Live services were not tested with a real credential.
