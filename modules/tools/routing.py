"""Paired graph channels. Output indexes are part of the workflow contract."""
from comfy_execution.graph_utils import ExecutionBlocker

CHANNELS = 128


class ChannelInputs(dict):
    """Advertise the first channel, accept numbered sockets added by LiteGraph."""

    def __init__(self, names, lazy):
        self.spec = (ANY, {"forceInput": True, "lazy": lazy, "rawLink": lazy})
        self.channels = {f"{name}_{i}" for name in names for i in range(1, CHANNELS + 1)}
        super().__init__((name + "_1", self.spec) for name in names)

    def __contains__(self, key):
        return key in self.channels

    def __missing__(self, key):
        if key in self:
            return self.spec
        raise KeyError(key)


class Wildcard(str):
    def __ne__(self, other):
        return False


ANY = Wildcard("*")


class SZRelay:
    CATEGORY = "SZ Toolkit/Tools"
    FUNCTION = "route"
    RETURN_TYPES = (ANY,) * CHANNELS
    RETURN_NAMES = tuple(f"out_{i}" for i in range(1, CHANNELS + 1))
    DESCRIPTION = "Bundle independent wires. Each input passes through to its matching output."

    @classmethod
    def INPUT_TYPES(cls):
        merge = cls is SZMerge
        required = {} if cls is SZRelay else {"enabled": ("BOOLEAN", {"default": True})}
        return {"required": required, "optional": ChannelInputs(
            ("true", "false") if merge else ("in",), merge
        )}

    def route(self, **inputs):
        blocked = ExecutionBlocker(None)
        return tuple(inputs.get(f"in_{i}", blocked) for i in range(1, CHANNELS + 1))


class SZSwitch(SZRelay):
    RETURN_TYPES = ("BOOLEAN",) + (ANY,) * (CHANNELS * 2)
    RETURN_NAMES = ("enabled",) + tuple(
        f"{side}_{i}" for i in range(1, CHANNELS + 1) for side in ("true", "false")
    )
    DESCRIPTION = "Route all channels to True or False. Wire enabled to SZ Merge."

    def route(self, enabled, **inputs):
        blocked = ExecutionBlocker(None)
        result = [enabled]
        for value in super().route(**inputs):
            result.extend((value, blocked) if enabled else (blocked, value))
        return tuple(result)


class SZMerge(SZRelay):
    DESCRIPTION = "Request only the selected branch. Connect enabled to SZ Switch or use the toggle."

    def route(self, enabled, **inputs):
        # A direct bypass shares the cached Switch with enabled. Comfy checks
        # cached ExecutionBlockers before even calling check_lazy_status.
        # Keep data as raw links and schedule only the selected dependencies.
        side = "true_" if enabled else "false_"
        blocked = ExecutionBlocker(None)
        outputs = tuple(inputs.get(f"{side}{i}", blocked) for i in range(1, CHANNELS + 1))
        return {"expand": {}, "result": outputs}

