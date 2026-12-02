"""Build named OFL derivatives for the Three.js typeface format (fonttools 4.61.0)."""
import argparse
import hashlib
from io import BytesIO
import json
from pathlib import Path
from urllib.request import urlopen

from fontTools.pens.basePen import BasePen
from fontTools.pens.boundsPen import BoundsPen
from fontTools.ttLib import TTFont
from fontTools.varLib.instancer import instantiateVariableFont

ROOT = Path(__file__).resolve().parents[2]
SOURCES = json.loads(Path(__file__).with_name("sources.json").read_text(encoding="utf-8"))


class TypefacePen(BasePen):
    def __init__(self, glyphs, scale):
        super().__init__(glyphs)
        self.value = []
        self.scale = scale

    def add(self, operation, *points):
        self.value.append(operation)
        self.value.extend(str(round(v * self.scale)) for point in points for v in point)

    def _moveTo(self, point):
        self.add("m", point)

    def _lineTo(self, point):
        self.add("l", point)

    def _qCurveToOne(self, control, end):
        self.add("q", end, control)

    def _curveToOne(self, a, b, end):
        self.add("b", end, a, b)


def fetch(record, kind, locals_dir):
    spec = record[kind]
    if locals_dir:
        data = (locals_dir / (record["key"] + spec["filename"])).read_bytes()
    else:
        with urlopen(spec["url"], timeout=30) as response:
            data = response.read()
    if hashlib.sha256(data).hexdigest() != spec["sha256"]:
        raise ValueError(f"Hash mismatch for {spec['url']}")
    return data


def write_font(font, name, license_text):
    scale = 1000 / font["head"].unitsPerEm
    glyphs = font.getGlyphSet()
    rendered = {}
    for value, key in sorted(font.getBestCmap().items()):
        path = TypefacePen(glyphs, scale)
        bounds = BoundsPen(glyphs)
        glyphs[key].draw(path)
        glyphs[key].draw(bounds)
        limits = bounds.bounds
        rendered[chr(value)] = {
            "ha": round(glyphs[key].width * scale),
            "x_min": round(limits[0] * scale) if limits else 0,
            "x_max": round(limits[2] * scale) if limits else 0,
            "o": " ".join(path.value),
        }
    head = font["head"]
    hhea = font["hhea"]
    return {
        "glyphs": rendered, "familyName": name,
        "ascender": round(hhea.ascent * scale), "descender": round(hhea.descent * scale),
        "underlinePosition": round(font["post"].underlinePosition * scale),
        "underlineThickness": round(font["post"].underlineThickness * scale),
        "boundingBox": {k: round(v * scale) for k, v in
                        {"xMin": head.xMin, "yMin": head.yMin, "xMax": head.xMax, "yMax": head.yMax}.items()},
        "resolution": 1000,
        "original_font_information": {
            "copyright": font["name"].getDebugName(0),
            "license": license_text.splitlines()[0],
        },
    }


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--local-inputs", type=Path)
    parser.add_argument("--family", action="append", help="Limit generation to these catalog IDs")
    args = parser.parse_args()
    for record in SOURCES:
        if args.family and record["id"] not in args.family:
            continue
        license_bytes = fetch(record, "license", args.local_inputs)
        license_text = license_bytes.decode("utf-8-sig")
        source = fetch(record, "font", args.local_inputs)
        directory = ROOT / "fonts/modeler" / record["id"]
        directory.mkdir(parents=True, exist_ok=True)
        (directory / "OFL.txt").write_bytes(license_bytes)
        for variant, weight in record["weights"].items():
            font = TTFont(BytesIO(source))
            if "fvar" in font:
                axes = {axis.axisTag: axis.defaultValue for axis in font["fvar"].axes}
                if "wght" in axes:
                    axes["wght"] = weight
                instantiateVariableFont(font, axes, inplace=True)
            data = write_font(font, record["name"], license_text)
            filename = record.get("filenames", {}).get(variant, record["id"] + "-" + variant)
            target = directory / (filename + ".json")
            target.write_bytes((json.dumps(data, ensure_ascii=False, separators=(",", ":")) + "\n").encode())
            print(target.relative_to(ROOT), hashlib.sha256(target.read_bytes()).hexdigest())


if __name__ == "__main__":
    main()
