from __future__ import annotations

import json
import re
import threading
from abc import ABC, abstractmethod
from datetime import datetime, timezone
from pathlib import Path
from typing import Any

from .config import Settings

EMAIL_RE = re.compile(r'^[^\s@]+@[^\s@]+\.[^\s@]+$')
HEADERS = ['timestamp', 'pseudo', 'whatsapp', 'email', 'genre', 'statut']
_lock = threading.Lock()


def normalize_phone(value: str) -> str:
    return re.sub(r'\s+', '', value or '')


def normalize_email(value: str) -> str:
    return (value or '').strip().lower()


def normalize_pseudo(value: str) -> str:
    return (value or '').strip()


def validate_payload(data: dict[str, Any]) -> str | None:
    pseudo = normalize_pseudo(data.get('pseudo', ''))
    whatsapp = (data.get('whatsapp') or '').strip()
    email = normalize_email(data.get('email', ''))
    genre = (data.get('genre') or '').strip().lower()

    if not pseudo or len(pseudo) < 2:
        return 'Pseudo requis (pas de vrai nom).'
    if len(pseudo.split()) > 2 or '  ' in pseudo:
        return 'Pseudo court, ex. Amina.K'
    if len(normalize_phone(whatsapp)) < 8:
        return 'Numéro WhatsApp invalide.'
    if not EMAIL_RE.match(email):
        return 'E-mail invalide.'
    if genre not in ('homme', 'femme'):
        return 'Choisissez un genre.'
    return None


class Storage(ABC):
    def __init__(self, settings: Settings) -> None:
        self.settings = settings

    def compteurs(self) -> dict[str, int]:
        rows = self.list_ok()
        hommes = sum(1 for r in rows if r['genre'] == 'homme')
        femmes = sum(1 for r in rows if r['genre'] == 'femme')
        max_h = self.settings.max_hommes
        max_f = self.settings.max_femmes
        return {
            'hommes': hommes,
            'femmes': femmes,
            'maxHommes': max_h,
            'maxFemmes': max_f,
            'restantsHommes': max(0, max_h - hommes),
            'restantsFemmes': max(0, max_f - femmes),
        }

    def inscrire(self, payload: dict[str, Any]) -> dict[str, Any]:
        err = validate_payload(payload)
        if err:
            return {'ok': False, 'error': 'invalide', 'message': err}

        pseudo = normalize_pseudo(payload['pseudo'])
        whatsapp = (payload['whatsapp'] or '').strip()
        email = normalize_email(payload['email'])
        genre = (payload['genre'] or '').strip().lower()
        phone = normalize_phone(whatsapp)
        pseudo_l = pseudo.lower()

        with _lock:
            rows = self.list_ok()
            for row in rows:
                if (
                    normalize_phone(row['whatsapp']) == phone
                    or normalize_email(row['email']) == email
                    or normalize_pseudo(row['pseudo']).lower() == pseudo_l
                ):
                    return {
                        'ok': False,
                        'error': 'doublon',
                        'message': 'Déjà inscrit avec ces infos.',
                    }

            counts = self.compteurs()
            restants = (
                counts['restantsHommes']
                if genre == 'homme'
                else counts['restantsFemmes']
            )
            if restants <= 0:
                msg = (
                    'Places hommes closes.'
                    if genre == 'homme'
                    else 'Places femmes closes.'
                )
                return {
                    'ok': False,
                    'error': 'quota_atteint',
                    'message': msg,
                    **counts,
                }

            self.append_ok(
                {
                    'timestamp': datetime.now(timezone.utc).isoformat(),
                    'pseudo': pseudo,
                    'whatsapp': whatsapp,
                    'email': email,
                    'genre': genre,
                    'statut': 'ok',
                }
            )
            return {'ok': True, **self.compteurs()}

    @abstractmethod
    def list_ok(self) -> list[dict[str, str]]:
        raise NotImplementedError

    @abstractmethod
    def append_ok(self, row: dict[str, str]) -> None:
        raise NotImplementedError


class LocalJsonStorage(Storage):
    def __init__(self, settings: Settings) -> None:
        super().__init__(settings)
        self.path = Path(settings.local_data_file)
        self.path.parent.mkdir(parents=True, exist_ok=True)
        if not self.path.exists():
            self.path.write_text('[]', encoding='utf-8')

    def _read(self) -> list[dict[str, str]]:
        try:
            data = json.loads(self.path.read_text(encoding='utf-8'))
            return data if isinstance(data, list) else []
        except (OSError, json.JSONDecodeError):
            return []

    def list_ok(self) -> list[dict[str, str]]:
        return [
            r
            for r in self._read()
            if str(r.get('statut', '')).lower() == 'ok'
        ]

    def append_ok(self, row: dict[str, str]) -> None:
        rows = self._read()
        rows.append(row)
        self.path.write_text(
            json.dumps(rows, ensure_ascii=False, indent=2),
            encoding='utf-8',
        )


class GoogleSheetStorage(Storage):
    def __init__(self, settings: Settings) -> None:
        super().__init__(settings)
        import gspread
        from google.oauth2.service_account import Credentials

        scopes = [
            'https://www.googleapis.com/auth/spreadsheets',
            'https://www.googleapis.com/auth/drive',
        ]
        creds = Credentials.from_service_account_file(
            settings.google_service_account_file,
            scopes=scopes,
        )
        client = gspread.authorize(creds)
        spreadsheet = client.open_by_key(settings.google_sheet_id)
        try:
            self.worksheet = spreadsheet.worksheet(settings.google_sheet_tab)
        except gspread.WorksheetNotFound:
            self.worksheet = spreadsheet.add_worksheet(
                title=settings.google_sheet_tab,
                rows=200,
                cols=len(HEADERS),
            )
            self.worksheet.append_row(HEADERS)

        values = self.worksheet.get_all_values()
        if not values:
            self.worksheet.append_row(HEADERS)

    def list_ok(self) -> list[dict[str, str]]:
        values = self.worksheet.get_all_values()
        if len(values) <= 1:
            return []
        out: list[dict[str, str]] = []
        for row in values[1:]:
            padded = (row + [''] * 6)[:6]
            item = {
                'timestamp': padded[0],
                'pseudo': padded[1],
                'whatsapp': padded[2],
                'email': padded[3],
                'genre': padded[4].lower(),
                'statut': padded[5].lower(),
            }
            if item['statut'] == 'ok':
                out.append(item)
        return out

    def append_ok(self, row: dict[str, str]) -> None:
        self.worksheet.append_row(
            [
                row['timestamp'],
                row['pseudo'],
                row['whatsapp'],
                row['email'],
                row['genre'],
                row['statut'],
            ]
        )


def build_storage(settings: Settings) -> Storage:
    if settings.use_google_sheet:
        return GoogleSheetStorage(settings)
    return LocalJsonStorage(settings)
