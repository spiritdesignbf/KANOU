import logging

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from .config import get_settings
from .models import Compteurs, InscriptionIn, InscriptionOut, TelechargementIn
from .storage import build_storage, empty_compteurs

logging.basicConfig(
    level=logging.INFO,
    format='%(levelname)s:%(name)s:%(message)s',
)

settings = get_settings()
storage = build_storage(settings)

app = FastAPI(
    title='Kanou · phase de test',
    version='1.0.0',
    description='Inscriptions APK (pseudo, WhatsApp, e-mail, genre) et quotas.',
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origin_list,
    allow_credentials=False,
    allow_methods=['GET', 'POST', 'OPTIONS'],
    allow_headers=['*'],
)


def _safe_compteurs() -> dict[str, int]:
    try:
        return storage.compteurs()
    except Exception:
        logging.getLogger(__name__).exception('Lecture compteurs impossible')
        return empty_compteurs(settings)


def _error_payload(error: str, message: str) -> InscriptionOut:
    return InscriptionOut(
        ok=False,
        error=error,
        message=message,
        **_safe_compteurs(),
    )


@app.get('/health')
def health() -> dict[str, str]:
    return {'status': 'ok', 'storage': getattr(storage, 'mode', 'unknown')}


@app.get('/api/compteurs', response_model=Compteurs)
def get_compteurs() -> Compteurs:
    return Compteurs(**_safe_compteurs())


@app.post('/api/inscriptions', response_model=InscriptionOut)
def post_inscription(body: InscriptionIn) -> InscriptionOut:
    try:
        result = storage.inscrire(body.model_dump())
        if 'hommes' not in result:
            result = {**_safe_compteurs(), **result}
        return InscriptionOut(**result)
    except Exception:
        logging.getLogger(__name__).exception('Inscription échouée')
        return _error_payload('serveur', 'Erreur. Réessayez.')


@app.post('/api/telechargement', response_model=InscriptionOut)
def post_telechargement(body: TelechargementIn) -> InscriptionOut:
    try:
        result = storage.confirmer_telechargement(body.model_dump())
        if 'hommes' not in result:
            result = {**_safe_compteurs(), **result}
        return InscriptionOut(**result)
    except Exception:
        logging.getLogger(__name__).exception('Confirmation téléchargement échouée')
        return _error_payload('serveur', 'Erreur. Réessayez.')
