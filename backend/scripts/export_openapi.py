"""Exporte OpenAPI vers postman/openapi.json (contrat Git)."""

from __future__ import annotations

import json
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
REPO = ROOT.parent
sys.path.insert(0, str(ROOT))

from app.main import app  # noqa: E402


def main() -> int:
    out = REPO / 'postman' / 'openapi.json'
    out.parent.mkdir(parents=True, exist_ok=True)
    out.write_text(
        json.dumps(app.openapi(), ensure_ascii=False, indent=2),
        encoding='utf-8',
    )
    print(out)
    return 0


if __name__ == '__main__':
    raise SystemExit(main())
