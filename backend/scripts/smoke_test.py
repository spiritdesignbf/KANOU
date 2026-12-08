"""Smoke test local de l'API (sans Sheet Google)."""

from __future__ import annotations

import json
import sys
import uuid
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))

from fastapi.testclient import TestClient  # noqa: E402

from app.main import app  # noqa: E402


def main() -> int:
    client = TestClient(app)
    health = client.get('/health')
    assert health.status_code == 200, health.text
    assert health.json()['status'] == 'ok'

    counts = client.get('/api/compteurs')
    assert counts.status_code == 200, counts.text
    body = counts.json()
    for key in (
        'hommes',
        'femmes',
        'maxHommes',
        'maxFemmes',
        'restantsHommes',
        'restantsFemmes',
    ):
        assert key in body, key

    suffix = uuid.uuid4().hex[:8]
    payload = {
        'pseudo': f'Test.{suffix}',
        'whatsapp': f'+22670{suffix[:6]}',
        'email': f'test.{suffix}@exemple.com',
        'genre': 'homme',
    }
    created = client.post('/api/inscriptions', json=payload)
    assert created.status_code == 200, created.text
    created_body = created.json()
    assert created_body['ok'] is True, created_body
    assert created_body.get('telecharger') is False, created_body

    dl = client.post(
        '/api/telechargement',
        json={'email': payload['email']},
    )
    assert dl.status_code == 200, dl.text
    dl_body = dl.json()
    assert dl_body['ok'] is True, dl_body
    assert dl_body.get('telecharger') is True, dl_body

    dup = client.post('/api/inscriptions', json=payload)
    assert dup.status_code == 200, dup.text
    assert dup.json()['error'] == 'doublon'

    bad = client.post(
        '/api/inscriptions',
        json={'pseudo': '', 'whatsapp': '1', 'email': 'x', 'genre': ''},
    )
    assert bad.status_code == 200, bad.text
    assert bad.json()['error'] == 'invalide'

    print(json.dumps({'ok': True, 'compteurs': client.get('/api/compteurs').json()}))
    return 0


if __name__ == '__main__':
    raise SystemExit(main())
