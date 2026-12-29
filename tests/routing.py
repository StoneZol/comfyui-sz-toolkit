"""Run with the same arguments as smoke.py. No models or GPU required."""
import asyncio
import json
from copy import deepcopy
import sys
import tempfile
from types import SimpleNamespace
import smoke

calls = []


class Probe:
    @classmethod
    def INPUT_TYPES(cls):
        return {"required": {"value": ("INT", {}), "label": ("STRING", {})}}

    FUNCTION = "track"
    RETURN_TYPES = ("INT",)

    def track(self, value, label):
        calls.append((label, value))
        return (value + 1,)


class Sink(Probe):
    OUTPUT_NODE = True


class CfgSink(Sink):
    @classmethod
    def INPUT_TYPES(cls):
        return {"required": {"cfg": ("FLOAT", {}), "label": ("STRING", {})}}

    RETURN_TYPES = ("FLOAT",)

    def track(self, cfg, label):
        calls.append((label, cfg))
        return (cfg,)


with tempfile.TemporaryDirectory() as root:
    smoke.check(root)
    import execution
    import nodes
    nodes.NODE_CLASS_MAPPINGS.update(sys.modules["sz_toolkit"].NODE_CLASS_MAPPINGS)
    nodes.NODE_CLASS_MAPPINGS.update(Probe=Probe, Sink=Sink, CfgSink=CfgSink)
    server = SimpleNamespace(client_id=None, send_sync=lambda *a, **k: None)
    for i, enabled in enumerate((True, False)):
        graph = {
            "1": {"class_type": "SZSizePresets", "inputs": {"width": 512, "height": 768}},
            "2": {"class_type": "SZRelay", "inputs": {"in_128": ["1", 1]}},
            "3": {"class_type": "SZSwitch", "inputs": {"enabled": enabled, "in_128": ["2", 127]}},
            "4": {"class_type": "Probe", "inputs": {"value": ["3", 255], "label": "yes"}},
            "5": {"class_type": "Probe", "inputs": {"value": ["3", 256], "label": "no"}},
            "6": {"class_type": "SZMerge", "inputs": {"enabled": ["3", 0], "true_128": ["4", 0], "false_128": ["5", 0]}},
            "7": {"class_type": "Sink", "inputs": {"value": ["6", 127], "label": "sink"}},
        }
        for mode in ("direct", "manager", "bypass", "standalone"):
            if mode == "bypass":
                # The bypass comes from the same cached node as the control.
                graph["6"]["inputs"]["false_128"] = ["3", 256]
            if mode == "manager":
                field = {"type": "BOOLEAN", "value": enabled}
                graph["8"] = {"class_type": "SZValuePresets", "inputs": {
                    "fields_json": json.dumps({"version": 2, "fields": [field]})
                }}
                graph["3"]["inputs"]["enabled"] = ["8", 0]
            if mode == "standalone":
                graph["6"]["inputs"]["false_128"] = ["5", 0]
                graph["6"]["inputs"]["enabled"] = enabled
                for key in ("4", "5"):
                    graph[key]["inputs"]["value"] = ["2", 127]
            calls.clear()
            worker = execution.PromptExecutor(server, cache_args={"ram": 0, "ram_inactive": 0})
            result = asyncio.run(execution.validate_prompt(str(i), graph, ["7"]))
            assert result[0], result
            worker.execute(deepcopy(graph), str(i), {}, ["7"])
            expected = [("yes" if enabled else "no", 768), ("sink", 769)]
            if mode == "bypass" and not enabled:
                expected = [("sink", 768)]
            assert calls == expected, (mode, enabled, calls, worker.status_messages)
            if mode == "bypass":
                # Reuse the executor and the upstream cache when toggling.
                for value in (not enabled, enabled):
                    calls.clear()
                    field["value"] = value
                    graph["8"]["inputs"]["fields_json"] = json.dumps({"version": 2, "fields": [field]})
                    worker.execute(deepcopy(graph), f"flip-{i}-{value}", {}, ["7"])
                    assert calls == ([("yes", 768), ("sink", 769)] if value else [("sink", 768)]), calls
        cfg_graph = {
            "1": {"class_type": "SZValuePresets", "inputs": {"fields_json": json.dumps({
                "version": 2, "fields": [{"name": "cfg", "type": "FLOAT", "value": 1.75}]
            })}},
            "2": {"class_type": "SZSwitch", "inputs": {"enabled": enabled, "in_1": ["1", 0]}},
            "3": {"class_type": "CfgSink", "inputs": {"cfg": ["2", 1], "label": "yes"}},
            "4": {"class_type": "CfgSink", "inputs": {"cfg": ["2", 2], "label": "no"}},
        }
        calls.clear()
        result = asyncio.run(execution.validate_prompt("cfg", cfg_graph, ["3", "4"]))
        assert result[0], result
        worker.execute(cfg_graph, "cfg", {}, ["3", "4"])
        assert calls == [("yes" if enabled else "no", 1.75)], calls
    print("Switch, Relay, lazy Merge and CFG routing passed")

