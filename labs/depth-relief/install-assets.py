"""Install the laboratory assets defined in assets.lock.json."""
from concurrent.futures import ThreadPoolExecutor
from hashlib import file_digest, sha256
import json
from pathlib import Path
import shutil
import subprocess
import tarfile
import sys
from tempfile import TemporaryDirectory

ROOT = Path(__file__).resolve().parent


def matches(path, item):
    if not path.is_file() or path.stat().st_size != item["bytes"]:
        return False
    with path.open("rb") as stream:
        return file_digest(stream, "sha256").hexdigest() == item["sha256"]


def download(url, path):
    subprocess.run(["curl", "--fail", "--silent", "--show-error", "--location",
                    "--retry", "2", "--connect-timeout", "20", "--max-time", "600",
                    "--output", str(path), url], check=True)


def version_roots(manifest):
    entries = manifest["downloads"] + [
        item for package in manifest["packages"] for item in package["files"]
    ]
    roots = {}
    for kind in ("models", "runtime"):
        prefix = f"assets/{kind}/"
        content = "".join(
            f'{item["path"]} {item["sha256"]}\n'
            for item in sorted(entries, key=lambda item: item["path"])
            if item["path"].startswith(prefix)
        )
        roots[kind] = f"assets/{kind}/{sha256(content.encode()).hexdigest()}/"
    return roots


def target_path(item, roots):
    _, kind, relative = item["path"].split("/", 2)
    return ROOT / (roots[kind] + relative if kind in roots else item["path"])


def install(item, scratch, roots, archive=None):
    target = target_path(item, roots)
    if matches(target, item):
        return
    target.parent.mkdir(parents=True, exist_ok=True)
    staged = scratch / item["sha256"]
    legacy = ROOT / item["path"]
    if target != legacy and matches(legacy, item):
        shutil.copyfile(legacy, staged)
    elif archive:
        with tarfile.open(archive, "r:gz") as package:
            with package.extractfile(item["member"]) as stream, staged.open("wb") as output:
                while chunk := stream.read(1024 * 1024):
                    output.write(chunk)
    else:
        download(item["url"], staged)
    if not matches(staged, item):
        raise ValueError(f"SHA-256 or size mismatch: {item['path']}")
    staged.replace(target)
    print(f"Installed {item['path']}", flush=True)


def main():
    manifest = json.loads((ROOT / "assets.lock.json").read_text(encoding="utf-8"))
    roots = version_roots(manifest)
    module = "// Generated from assets.lock.json by install-assets.py --write-urls.\n"
    for kind, url in roots.items():
        module += f"export const {kind}URL = new URL('./{url}', import.meta.url).href;\n"
    urls_file = ROOT / "asset-urls.mjs"
    if "--write-urls" in sys.argv[1:]:
        urls_file.write_text(module, encoding="utf-8")
        return
    if urls_file.read_text(encoding="utf-8") != module:
        raise ValueError("Asset URLs differ from the lockfile. Run install-assets.py --write-urls.")
    with TemporaryDirectory(prefix=".asset-install-", dir=ROOT) as folder:
        scratch = Path(folder)
        for package in manifest["packages"]:
            missing = [item for item in package["files"] if not matches(target_path(item, roots), item)]
            if not missing:
                continue
            archive = scratch / package["sha256"]
            needs_archive = any(not matches(ROOT / item["path"], item) for item in missing)
            if needs_archive:
                download(package["url"], archive)
                if not matches(archive, package):
                    raise ValueError(f"Package checksum mismatch: {package['url']}")
            else:
                archive = None
            for item in missing:
                install(item, scratch, roots, archive)
        with ThreadPoolExecutor(max_workers=4) as pool:
            list(pool.map(lambda item: install(item, scratch, roots), manifest["downloads"]))
    print("Laboratory assets verified.", flush=True)


if __name__ == "__main__":
    main()
