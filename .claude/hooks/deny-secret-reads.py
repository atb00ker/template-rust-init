"""Reject direct reads of secret files while allowing example configuration."""

import json
from pathlib import Path
import sys


def is_secret(path):
    name = path.name.lower()
    if name in {".env.example", ".env.sample"}:
        return False
    return name.startswith(".env") or path.suffix.lower() in {".env", ".pem", ".key"}


def main():
    request = json.load(sys.stdin)
    file_path = request.get("tool_input", {}).get("file_path")
    if not file_path:
        return 0
    candidate = Path(file_path)
    if is_secret(candidate) or is_secret(candidate.resolve()):
        print("Read an example configuration file instead of a secret file.", file=sys.stderr)
        return 2
    return 0


if __name__ == "__main__":
    sys.exit(main())
