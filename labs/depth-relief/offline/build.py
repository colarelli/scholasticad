"""Build the portable classroom ZIP from verified local assets, without downloads."""
import argparse
from hashlib import file_digest
import json
import os
from pathlib import Path
import runpy
import subprocess
from tempfile import TemporaryDirectory
from zipfile import ZipFile, ZIP_DEFLATED

HERE = Path(__file__).resolve().parent
LAB = HERE.parent
CAD = LAB.parents[1]
installer = runpy.run_path(str(LAB / "install-assets.py"))


def collect(php, scratch):
    manifest = json.loads((LAB / "assets.lock.json").read_text(encoding="utf-8"))
    roots = installer["version_roots"](manifest)
    urls = (LAB / "asset-urls.mjs").read_text(encoding="utf-8")
    if not all(f"'./{prefix}'" in urls for prefix in roots.values()):
        raise ValueError("Update asset-urls.mjs with install-assets.py --write-urls")
    files = {}
    for item in manifest["downloads"] + [f for pkg in manifest["packages"] for f in pkg["files"]]:
        path = installer["target_path"](item, roots)
        if not installer["matches"](path, item):
            raise ValueError("Run install-assets.py to restore " + item["path"])
        files[path.relative_to(LAB).as_posix()] = path

    names = """assets.lock.json asset-urls.mjs depth-model.mjs depth-worker.mjs
        sam-worker.mjs inference.mjs model-package.mjs laboratory.css strings-it.js
        strings-en.js localization.js examples.js raster.js mesh.js renderer.js
        corrections.js diagnostics.js depth-loader.js model-panel.js model-lab.js worksheet.js laboratory.js
        lesson.html lesson.css lesson.js project.js header.js journal.js"""
    files.update({name: LAB / name for name in names.split()})
    for asset in ("js/project-journal-core.js", "img/logo-schad.png", "img/schola-fabra-link.png", "fonts/lato/Lato-Light.ttf", "fonts/lato/OFL.txt"):
        files[asset] = CAD / asset
    files["offline.js"] = HERE / "offline.js"
    files["srelief.mjs"] = CAD / "js/helpers/srelief.mjs"
    html = subprocess.check_output(
        [php, "-r", "define('SCHOLASTICAD_OFFLINE_BUILD', true); require 'index.php';"],
        cwd=LAB, env={**os.environ, "SCHOLASTICAD_DEPTH_RELIEF_ALPHA": "1"})
    if b'offline.js' not in html or b'offline=1' not in html or b'href="../../"' in html:
        raise ValueError("Unexpected classroom page")
    files["index.html"] = scratch / "index.html"
    files["index.html"].write_bytes(html)
    return files


def compile_launcher(files, scratch, compiler):
    rows = []
    for name, path in sorted(files.items()):
        with path.open("rb") as stream:
            digest = file_digest(stream, "sha256").hexdigest().upper()
        rows.append(f"{digest} {name}\n")
    (scratch / "files.txt").write_bytes("".join(rows).encode("ascii"))
    subprocess.run([compiler, "/nologo", "/optimize+", "/out:Aula.exe",
                    "/resource:files.txt,files", str(HERE / "Aula.cs")], cwd=scratch, check=True)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("output", type=Path)
    parser.add_argument("--lesson-only", action="store_true",
                        help="Package the standalone lesson without models, PHP or launcher")
    parser.add_argument("--php", default="php")
    parser.add_argument("--csc", default=os.path.expandvars(
        r"%WINDIR%\Microsoft.NET\Framework64\v4.0.30319\csc.exe"))
    args = parser.parse_args()
    output = args.output.resolve()
    if output.suffix.lower() != ".zip" or output.is_relative_to(CAD):
        parser.error("Choose a .zip outside the public checkout")
    output.parent.mkdir(parents=True, exist_ok=True)
    with TemporaryDirectory(dir=output.parent) as tmp:
        scratch = Path(tmp)
        if args.lesson_only:
            with ZipFile(scratch / "lesson.zip", "w", ZIP_DEFLATED) as kit:
                for name in ("lesson.html", "lesson.css", "lesson.js"):
                    kit.write(LAB / name, name)
                kit.write(CAD / "LICENSE", "LICENSE")
            (scratch / "lesson.zip").replace(output)
            print(output, output.stat().st_size)
            return
        files = collect(args.php, scratch)
        compile_launcher(files, scratch, args.csc)
        archive = scratch / "kit.zip"
        with ZipFile(archive, "w", ZIP_DEFLATED, compresslevel=2) as kit:
            for name, path in files.items():
                kit.write(path, "lab/" + name)
            kit.write(scratch / "Aula.exe", "Aula.exe")
            kit.write(HERE / "LEGGIMI.txt", "LEGGIMI.txt")
            kit.write(CAD / "LICENSE", "LICENSE")
            kit.write(CAD / "img/TRADEMARKS.md", "source/img/TRADEMARKS.md")
            for name in ("labs/depth-relief/index.php", "labs/depth-relief/install-assets.py",
                         "labs/depth-relief/header.php", "includes/header-icons.php",
                         "labs/depth-relief/offline/Aula.cs", "labs/depth-relief/offline/build.py",
                         "includes/depth-relief-alpha.php", "includes/asset-version.php", "includes/version.php"):
                kit.write(CAD / name, "source/" + name)
        archive.replace(output)
    print(output, output.stat().st_size)


if __name__ == "__main__":
    main()
