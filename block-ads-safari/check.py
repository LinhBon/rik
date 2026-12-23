"""Run from a checkout with Python 3.9+ and Node.js 18+. No Apple SDK needed."""

import json
import plistlib
import re
import subprocess
from pathlib import Path
from xml.etree import ElementTree

ROOT = Path(__file__).resolve().parent
APP = ROOT / "Shared (App)" / "Resources"
EXT = ROOT / "Shared (Extension)" / "Resources"

manifest = json.loads((EXT / "manifest.json").read_text())
assert manifest["manifest_version"] == 3
assert set(manifest["permissions"]) == {"storage", "activeTab", "nativeMessaging"}
assert (EXT / manifest["background"]["service_worker"]).is_file()
assert (EXT / manifest["action"]["default_popup"]).is_file()
for entry in manifest["content_scripts"]:
    assert all((EXT / script).is_file() for script in entry["js"])
for folder in [APP, EXT]:
    for script in folder.glob("*.js"):
        subprocess.run(["node", "--check", str(script)], check=True)
    for page in folder.rglob("*.html"):
        for name in re.findall(r'(?:src|href)="([^"]+)"', page.read_text()):
            assert (page.parent / name).is_file(), name

index = (APP / "Base.lproj" / "Main.html").read_text()
for key in ["on", "auto", "pop", "links", "deep", "pick"]:
    assert index.count(f'id="sw-{key}"') == 1
for suffix in ["plist", "entitlements", "xcprivacy"]:
    for file in ROOT.rglob("*." + suffix):
        plistlib.loads(file.read_bytes())
for file in ROOT.rglob("*.storyboard"):
    ElementTree.parse(file)
project = (ROOT / "Block Ads.xcodeproj" / "project.pbxproj").read_text()
ids = set(re.findall(r'\b[A-F0-9]{24}\b', project))
objects = set(re.findall(r'^\t\t([A-F0-9]{24}) (?:/\*[^\n]*?\*/ )?= \{', project, re.M))
assert objects and ids == objects, sorted(ids - objects)
for name in re.findall(r'path = "?([^";]+)"?; sourceTree = "<group>"', project):
    assert any(p.is_file() for p in ROOT.glob("**/" + name)), name
print("Manifest, scripts, XML, local links and project references passed.")
