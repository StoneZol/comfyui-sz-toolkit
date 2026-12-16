from pathlib import Path

import folder_paths


def data_dir(module):
    path = Path(folder_paths.get_user_directory()) / "sz-toolkit" / module
    path.mkdir(parents=True, exist_ok=True)
    return str(path)
