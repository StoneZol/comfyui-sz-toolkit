"""Shared optional stack sockets and linked LoRA preset records."""
import math

# Advertise one socket. LiteGraph adds numbered sockets as links are made.
STACK = ("SZ_LORA_STACK", {"lazy": True, "rawLink": True})


class StackInputs(dict):
    def __contains__(self, key):
        return super().__contains__(key) or (
            isinstance(key, str) and key.startswith("lora_stack_") and key[11:].isdigit()
        )

    def __missing__(self, key):
        if key in self:
            return STACK
        raise KeyError(key)


def linked_loras(items):
    if not isinstance(items, list):
        raise ValueError("Expected a list of linked LoRAs")
    links = []
    for item in items:
        if not isinstance(item, dict):
            raise ValueError("Invalid linked LoRA")
        name = str(item.get("lora") or "").replace("\\", "/")
        if not name or ":" in name or any(part in ("", ".", "..") for part in name.split("/")):
            raise ValueError("Expected a relative LoRA path")
        digest = str(item.get("hash") or "").lower()
        if digest and (len(digest) != 64 or any(c not in "0123456789abcdef" for c in digest)):
            raise ValueError("Invalid LoRA SHA-256")
        link = {"lora": name, "hash": digest}
        for key in ("strengthModel", "strengthClip"):
            try:
                weight = float(item.get(key, 1))
            except (TypeError, ValueError, OverflowError) as exc:
                raise ValueError("Invalid LoRA strength") from exc
            if not math.isfinite(weight):
                raise ValueError("Invalid LoRA strength")
            link[key] = weight
        links.append(link)
    return links
