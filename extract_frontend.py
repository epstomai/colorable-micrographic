#!/usr/bin/env python3
"""Extract brotli-compressed frontend assets from Tauri binary."""

import hashlib
import re
import sys
from pathlib import Path

import brotli

BINARY = Path(r"Z:\colorable-micrographic\extracted\Micrographic.app\Contents\MacOS\micrographic")
OUT_DIR = Path(r"Z:\colorable-micrographic\extracted\frontend")

TARGETS = [
    {
        "name": "app.js",
        "offset": 0x003D4FE4,
        "compressed_size": 18890,
        "sha256": "9e5f0ce55406f47447f8e7628579800d15f823975104785fbec7727d3294f93e",
    },
    {
        "name": "index.html",
        "offset": 0x003D99B9,
        "compressed_size": 1686,
        "sha256": "5b150683fdb0e61eb9b3e18fd15fdfecf95b18ea2f849ee2cd3fe0969e275ee6",
    },
    {
        "name": "styles.css",
        "offset": 0x003DA05A,
        "compressed_size": 2196,
        "sha256": "f6d9268580e1bc151b74d5a381ed5c12feb7cd1d024777446c065e53abab27d2",
    },
]

TOLERANCE = 64


def sha256_hex(data: bytes) -> str:
    return hashlib.sha256(data).hexdigest()


def try_decompress(blob: bytes, expected_sha: str) -> tuple[bytes | None, int | None]:
    """Try decompressing blob; return (data, used_size) on SHA256 match."""
    for size in range(len(blob), max(0, len(blob) - TOLERANCE) - 1, -1):
        try:
            data = brotli.decompress(blob[:size])
        except Exception:
            continue
        if sha256_hex(data) == expected_sha:
            return data, size
    for size in range(len(blob) + 1, len(blob) + TOLERANCE + 1):
        try:
            data = brotli.decompress(blob[:size])
        except Exception:
            continue
        if sha256_hex(data) == expected_sha:
            return data, size
    return None, None


def extract_names(js_text: str) -> list[str]:
    names: set[str] = set()

    patterns = [
        r"function\s+([A-Za-z_$][\w$]*)",
        r"export\s+function\s+([A-Za-z_$][\w$]*)",
        r"export\s+default\s+function\s+([A-Za-z_$][\w$]*)",
        r"export\s+const\s+([A-Za-z_$][\w$]*)",
        r"export\s+let\s+([A-Za-z_$][\w$]*)",
        r"export\s+var\s+([A-Za-z_$][\w$]*)",
        r"export\s+async\s+function\s+([A-Za-z_$][\w$]*)",
        r"export\s*\{\s*([^}]+)\}",
        r"export\s+default\s+([A-Za-z_$][\w$]*)",
        r"const\s+([A-Za-z_$][\w$]*)\s*=\s*(?:async\s+)?\([^)]*\)\s*=>",
        r"const\s+([A-Za-z_$][\w$]*)\s*=\s*(?:async\s+)?function",
        r"let\s+([A-Za-z_$][\w$]*)\s*=\s*(?:async\s+)?\([^)]*\)\s*=>",
        r"var\s+([A-Za-z_$][\w$]*)\s*=\s*(?:async\s+)?function",
        r"class\s+([A-Za-z_$][\w$]*)",
        r"export\s+class\s+([A-Za-z_$][\w$]*)",
    ]

    for pat in patterns:
        for m in re.finditer(pat, js_text):
            if pat == r"export\s*\{\s*([^}]+)\}":
                block = m.group(1)
                for part in block.split(","):
                    part = part.strip()
                    if not part:
                        continue
                    if " as " in part:
                        names.add(part.split(" as ")[-1].strip())
                    else:
                        names.add(part.split()[0])
            else:
                names.add(m.group(1))

    return sorted(names)


def main() -> int:
    OUT_DIR.mkdir(parents=True, exist_ok=True)

    if not BINARY.is_file():
        print(f"ERROR: binary not found: {BINARY}", file=sys.stderr)
        return 1

    data = BINARY.read_bytes()
    results = []

    for t in TARGETS:
        offset = t["offset"]
        base_size = t["compressed_size"]
        window = data[offset : offset + base_size + TOLERANCE]

        decompressed, used = try_decompress(window, t["sha256"])
        if decompressed is None:
            # also try smaller window from base_size - TOLERANCE
            start = max(0, base_size - TOLERANCE)
            window2 = data[offset : offset + base_size + TOLERANCE]
            for try_size in range(base_size - TOLERANCE, base_size + TOLERANCE + 1):
                if try_size <= 0:
                    continue
                chunk = data[offset : offset + try_size]
                try:
                    dec = brotli.decompress(chunk)
                except Exception:
                    continue
                if sha256_hex(dec) == t["sha256"]:
                    decompressed, used = dec, try_size
                    break

        if decompressed is None:
            results.append(
                {
                    "name": t["name"],
                    "bytes": 0,
                    "sha256_match": False,
                    "sha256": "",
                    "used_compressed": None,
                }
            )
            print(f"FAIL: {t['name']} - could not decompress with matching SHA256")
            continue

        out_path = OUT_DIR / t["name"]
        out_path.write_bytes(decompressed)
        match = sha256_hex(decompressed) == t["sha256"]
        results.append(
            {
                "name": t["name"],
                "bytes": len(decompressed),
                "sha256_match": match,
                "sha256": sha256_hex(decompressed),
                "used_compressed": used,
            }
        )
        status = "PASS" if match else "FAIL"
        print(f"{t['name']}: {status} (compressed={used} bytes, decompressed={len(decompressed)} bytes)")

        if t["name"] == "app.js" and match:
            text = decompressed.decode("utf-8", errors="replace")
            lines = text.splitlines()
            print(f"\n=== app.js: total lines = {len(lines)} ===\n")
            print("--- first 40 lines ---")
            for i, line in enumerate(lines[:40], 1):
                print(f"{i:4d}| {line}")
            print("\n--- function/export names ---")
            names = extract_names(text)
            for n in names:
                print(n)
            print(f"\n(total: {len(names)} names)\n")

    print("\n=== Verification Summary ===")
    print(f"{'文件名':<14} {'字节数':>10} {'SHA256匹配':>12}")
    print("-" * 40)
    all_pass = True
    for r in results:
        yn = "是" if r["sha256_match"] else "否"
        print(f"{r['name']:<14} {r['bytes']:>10} {yn:>12}")
        if not r["sha256_match"]:
            all_pass = False

    return 0 if all_pass else 1


if __name__ == "__main__":
    sys.exit(main())