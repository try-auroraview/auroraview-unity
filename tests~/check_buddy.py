"""Compile the optional DCC Buddy sample with both real local Editor packages."""

import argparse
import json
import os
from pathlib import Path
import shutil
import subprocess
import tempfile

ROOT = Path(__file__).resolve().parents[1]


def prepare(project, buddy):
    sample = ROOT / "Samples~" / "SceneTools"
    manifest = json.loads(
        (sample / "Packages/manifest.json").read_text(encoding="utf-8")
    )
    for name, package in (("com.dcc-mcp.unity", buddy), ("com.auroraview.unity", ROOT)):
        metadata = json.loads((package / "package.json").read_text(encoding="utf-8"))
        if metadata.get("name") != name:
            raise ValueError("Expected local package " + name)
        manifest["dependencies"][name] = "file:" + package.resolve().as_posix()
    editor = project / "Assets/Editor"
    editor.mkdir(parents=True)
    (project / "Packages").mkdir()
    (project / "Packages/manifest.json").write_text(
        json.dumps(manifest), encoding="utf-8"
    )
    (project / "ProjectSettings").mkdir()
    shutil.copy2(
        sample / "ProjectSettings/ProjectVersion.txt", project / "ProjectSettings"
    )
    shutil.copy2(ROOT / "Samples~/DccMcpSceneTools/Editor/DccMcpSceneTools.cs", editor)
    shutil.copy2(ROOT / "tests~/BuddySmoke.cs", editor)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("package", type=Path)
    args = parser.parse_args()
    unity = os.getenv("UNITY_EDITOR")
    if not unity or not Path(unity).is_file():
        parser.error("Set UNITY_EDITOR to the licensed Unity Editor executable")
    evidence = ROOT / "build~/evidence"
    evidence.mkdir(parents=True, exist_ok=True)
    with tempfile.TemporaryDirectory(prefix="buddy-", dir=evidence) as directory:
        project = Path(directory)
        prepare(project, args.package)
        log = evidence / (project.name + ".log")
        print("Batch log", log, flush=True)
        subprocess.run(
            [
                unity,
                "-batchmode",
                "-nographics",
                "-quit",
                "-projectPath",
                str(project),
                "-logFile",
                str(log),
                "-executeMethod",
                "BuddySmoke.Run",
            ],
            check=True,
            timeout=1200,
            creationflags=getattr(subprocess, "CREATE_NO_WINDOW", 0),
        )
        receipt = json.loads((project / "receipt.json").read_text(encoding="utf-8-sig"))
        if not receipt["project_verified"] or not receipt["undeclared_method_rejected"]:
            raise RuntimeError("Missing DCC Buddy integration evidence")
        log.with_suffix(".json").write_text(
            json.dumps(receipt, indent=2), encoding="utf-8"
        )
        print(json.dumps(receipt, sort_keys=True))


if __name__ == "__main__":
    main()
