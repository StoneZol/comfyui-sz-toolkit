"""Run with the ComfyUI interpreter, no running server or personal library needed."""
import hashlib
import importlib.util
import json
from pathlib import Path
import sqlite3
import sys
import tempfile
from types import SimpleNamespace
from unittest.mock import patch

spec = importlib.util.spec_from_file_location("toolkit_files", Path(__file__).resolve().parents[1]
                                              / "modules/lora/toolkit_files.py")
module = importlib.util.module_from_spec(spec)
with tempfile.TemporaryDirectory() as tmp:
    root = Path(tmp)
    names = ["same name/step2.safetensors", "other/step2.safetensors"]
    paths = SimpleNamespace(get_filename_list=lambda _: names,
                            get_full_path=lambda _, name: root / name,
                            get_folder_paths=lambda _: [root])
    with patch.dict(sys.modules, folder_paths=paths):
        spec.loader.exec_module(module)
    for name in names:
        (root / name).parent.mkdir()
        (root / name).write_bytes(name.encode())
    (root / names[0]).with_suffix(".png").touch()
    sha = hashlib.sha256(names[0].encode()).hexdigest()
    database = root / "models.db"
    db = sqlite3.connect(database)
    db.execute("create table versions(hash, model_type, local_path, api_response)")
    files = [{"name":"step1.safetensors","hashes":{"SHA256":"A"*64}},
             {"name":"step2.safetensors","hashes":{"SHA256":sha.upper()}}]
    db.execute("insert into versions values (?, 'loras', 'step1.safetensors', ?)",
               ("a"*64, json.dumps({"files":files})))
    db.commit()
    db.close()
    records = module.resolve_files(database)
    assert len(records) == 1
    assert records[0]["filename"] == names[0]
    assert records[0]["hash"] == sha and records[0]["source"] == "a"*64
    assert records[0]["local_cover_path"].endswith("same%20name%2Fstep2.png")
    assert module.resolve_files(database) == records
    assert module._digest.cache_info().hits == 2
    (root / names[0]).write_bytes(b"replaced")
    assert not module.resolve_files(database)
print("Toolkit multi-file matching and cache checks passed")
