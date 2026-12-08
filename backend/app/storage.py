from __future__ import annotations

import json
import logging
import re
import threading
from abc import ABC, abstractmethod
from datetime import datetime, timezone
from pathlib import Path
from typing import Any, cast

from .config import Settings

logger = logging.getLogger(__name__)

try:
    import gspread  # pyright: ignore[reportMissingImports]
    from google.oauth2.service_account import (  # pyright: ignore[reportMissingImports]
        Credentials,
    )
except ImportError:  # pragma: no cover
    gspread = None  # type: ignore[assignment]
    Credentials = None  # type: ignore[assignment,misc]

EMAIL_RE = re.compile(r'^[^\s@]+@[^\s@]+\.[^\s@]+$')
HEADERS = [
    'timestamp',
    'pseudo',
    'whatsapp',
    'email',
    'genre',
    'statut',
    'telecharger',
]
_lock = threading.Lock()


def as_bool(value: Any) -> bool:
    if isinstance(value, bool):
        return value
    return str(value or '').strip().lower() in {
        '1',
        'true',
        'vrai',
        'yes',
        'oui',
    }


def sheet_bool(value: bool) -> str:
    return 'TRUE' if value else 'FALSE'


def normalize_phone(value: str) -> str:
    return re.sub(r'\s+', '', value or '')


def normalize_email(value: str) -> str:
    return (value or '').strip().lower()


def normalize_pseudo(value: str) -> str:
    return (value or '').strip()


def empty_compteurs(settings: Settings) -> dict[str, int]:
    max_h = settings.max_hommes
    max_f = settings.max_femmes
    return {
        'hommes': 0,
        'femmes': 0,
        'maxHommes': max_h,
        'maxFemmes': max_f,
        'restantsHommes': max_h,
        'restantsFemmes': max_f,
    }


def validate_payload(data: dict[str, Any]) -> str | None:
    pseudo = normalize_pseudo(str(data.get('pseudo', '') or ''))
    whatsapp = str(data.get('whatsapp') or '').strip()
    email = normalize_email(str(data.get('email', '') or ''))
    genre = str(data.get('genre') or '').strip().lower()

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
    mode: str = 'unknown'

    def __init__(self, settings: Settings) -> None:
        self.settings = settings

    def compteurs(self) -> dict[str, int]:
        rows = self.list_ok()
        hommes = sum(1 for r in rows if r.get('genre') == 'homme')
        femmes = sum(1 for r in rows if r.get('genre') == 'femme')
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

        pseudo = normalize_pseudo(str(payload.get('pseudo', '') or ''))
        whatsapp = str(payload.get('whatsapp') or '').strip()
        email = normalize_email(str(payload.get('email', '') or ''))
        genre = str(payload.get('genre') or '').strip().lower()
        phone = normalize_phone(whatsapp)
        pseudo_l = pseudo.lower()

        with _lock:
            rows = self.list_ok()
            for row in rows:
                if (
                    normalize_phone(row.get('whatsapp', '')) == phone
                    or normalize_email(row.get('email', '')) == email
                    or normalize_pseudo(row.get('pseudo', '')).lower() == pseudo_l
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
                    'telecharger': 'FALSE',
                }
            )
            return {'ok': True, 'telecharger': False, **self.compteurs()}

    def confirmer_telechargement(self, payload: dict[str, Any]) -> dict[str, Any]:
        email = normalize_email(str(payload.get('email', '') or ''))
        whatsapp = normalize_phone(str(payload.get('whatsapp', '') or ''))
        pseudo = normalize_pseudo(str(payload.get('pseudo', '') or '')).lower()

        if not email and len(whatsapp) < 8 and len(pseudo) < 2:
            return {
                'ok': False,
                'error': 'invalide',
                'message': 'Identifiant manquant.',
            }

        with _lock:
            updated = self.mark_telecharger(
                email=email or None,
                phone=whatsapp or None,
                pseudo=pseudo or None,
            )
            if not updated:
                return {
                    'ok': False,
                    'error': 'introuvable',
                    'message': 'Inscription introuvable.',
                    **self.compteurs(),
                }
            return {
                'ok': True,
                'telecharger': True,
                'message': 'Téléchargement confirmé.',
                **self.compteurs(),
            }

    @abstractmethod
    def list_ok(self) -> list[dict[str, str]]:
        raise NotImplementedError

    @abstractmethod
    def append_ok(self, row: dict[str, str]) -> None:
        raise NotImplementedError

    @abstractmethod
    def mark_telecharger(
        self,
        *,
        email: str | None,
        phone: str | None,
        pseudo: str | None,
    ) -> bool:
        raise NotImplementedError


class LocalJsonStorage(Storage):
    mode = 'local_json'

    def __init__(self, settings: Settings) -> None:
        super().__init__(settings)
        self.path = Path(settings.local_data_file)
        self.path.parent.mkdir(parents=True, exist_ok=True)
        if not self.path.exists():
            self.path.write_text('[]', encoding='utf-8')

    def _read(self) -> list[dict[str, str]]:
        try:
            data = json.loads(self.path.read_text(encoding='utf-8'))
            if not isinstance(data, list):
                return []
            return [cast(dict[str, str], r) for r in data if isinstance(r, dict)]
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
        next_row = dict(row)
        next_row['telecharger'] = sheet_bool(
            as_bool(next_row.get('telecharger', False)),
        )
        rows.append(next_row)
        self.path.write_text(
            json.dumps(rows, ensure_ascii=False, indent=2),
            encoding='utf-8',
        )

    def mark_telecharger(
        self,
        *,
        email: str | None,
        phone: str | None,
        pseudo: str | None,
    ) -> bool:
        rows = self._read()
        changed = False
        for row in rows:
            if str(row.get('statut', '')).lower() != 'ok':
                continue
            match = (
                (email and normalize_email(row.get('email', '')) == email)
                or (phone and normalize_phone(row.get('whatsapp', '')) == phone)
                or (
                    pseudo
                    and normalize_pseudo(row.get('pseudo', '')).lower() == pseudo
                )
            )
            if match:
                row['telecharger'] = 'TRUE'
                changed = True
                break
        if changed:
            self.path.write_text(
                json.dumps(rows, ensure_ascii=False, indent=2),
                encoding='utf-8',
            )
        return changed


class GoogleSheetStorage(Storage):
    mode = 'google_sheet'

    def __init__(self, settings: Settings) -> None:
        super().__init__(settings)
        if gspread is None or Credentials is None:
            raise RuntimeError(
                'Dépendances Google absentes. '
                'Dans page_dowloard/backend : pip install -r requirements.txt'
            )

        sa_path = Path(settings.google_service_account_file)
        if not sa_path.is_file():
            raise FileNotFoundError(
                f'Fichier compte de service introuvable : {sa_path}'
            )

        scopes = [
            'https://www.googleapis.com/auth/spreadsheets',
            'https://www.googleapis.com/auth/drive',
        ]
        creds = Credentials.from_service_account_file(
            str(sa_path),
            scopes=scopes,
        )
        client = gspread.authorize(creds)
        spreadsheet = client.open_by_key(settings.google_sheet_id)
        try:
            worksheet = spreadsheet.worksheet(settings.google_sheet_tab)
        except gspread.WorksheetNotFound:
            worksheet = spreadsheet.add_worksheet(
                title=settings.google_sheet_tab,
                rows=200,
                cols=len(HEADERS),
            )
            worksheet.append_row(HEADERS)

        # gspread stubs incomplets : on conserve un handle typé souple.
        self.worksheet: Any = worksheet
        self._ensure_headers()

    def _ensure_headers(self) -> None:
        values = self.worksheet.get_all_values()
        if not values:
            self.worksheet.append_row(HEADERS)
            return
        header = list(values[0])
        while len(header) < len(HEADERS):
            header.append('')
        changed = False
        for idx, name in enumerate(HEADERS):
            if str(header[idx]).strip().lower() != name:
                header[idx] = name
                changed = True
        if changed:
            self.worksheet.update('A1:G1', [HEADERS])

    def list_ok(self) -> list[dict[str, str]]:
        values = self.worksheet.get_all_values()
        if len(values) <= 1:
            return []
        out: list[dict[str, str]] = []
        for row in values[1:]:
            padded = (list(row) + [''] * len(HEADERS))[: len(HEADERS)]
            item = {
                'timestamp': str(padded[0]),
                'pseudo': str(padded[1]),
                'whatsapp': str(padded[2]),
                'email': str(padded[3]),
                'genre': str(padded[4]).lower(),
                'statut': str(padded[5]).lower(),
                'telecharger': sheet_bool(as_bool(padded[6])),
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
                sheet_bool(as_bool(row.get('telecharger', False))),
            ]
        )

    def mark_telecharger(
        self,
        *,
        email: str | None,
        phone: str | None,
        pseudo: str | None,
    ) -> bool:
        values = self.worksheet.get_all_values()
        if len(values) <= 1:
            return False
        for index, row in enumerate(values[1:], start=2):
            padded = (list(row) + [''] * len(HEADERS))[: len(HEADERS)]
            if str(padded[5]).lower() != 'ok':
                continue
            match = (
                (email and normalize_email(padded[3]) == email)
                or (phone and normalize_phone(padded[2]) == phone)
                or (pseudo and normalize_pseudo(padded[1]).lower() == pseudo)
            )
            if match:
                self.worksheet.update_cell(index, 7, 'TRUE')
                return True
        return False


def build_storage(settings: Settings) -> Storage:
    if settings.use_google_sheet:
        try:
            storage = GoogleSheetStorage(settings)
            logger.info(
                'Stockage Google Sheet prêt (id=%s, tab=%s)',
                settings.google_sheet_id,
                settings.google_sheet_tab,
            )
            return storage
        except Exception:
            logger.exception(
                'Google Sheet indisponible. Bascule vers JSON local. '
                'Vérifiez GOOGLE_SHEET_ID, le partage Éditeur avec le '
                'compte de service, et GOOGLE_SERVICE_ACCOUNT_FILE.'
            )
            return LocalJsonStorage(settings)
    return LocalJsonStorage(settings)
