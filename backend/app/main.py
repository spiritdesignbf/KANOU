from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from .config import get_settings
from .models import Compteurs, InscriptionIn, InscriptionOut
from .storage import build_storage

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


def _error_payload(error: str, message: str) -> InscriptionOut:
    return InscriptionOut(
        ok=False,
        error=error,
        message=message,
        **storage.compteurs(),
    )


@app.get('/health')
def health() -> dict[str, str]:
    mode = 'google_sheet' if settings.use_google_sheet else 'local_json'
    return {'status': 'ok', 'storage': mode}


@app.get('/api/compteurs', response_model=Compteurs)
def get_compteurs() -> Compteurs:
    return Compteurs(**storage.compteurs())


@app.post('/api/inscriptions', response_model=InscriptionOut)
def post_inscription(body: InscriptionIn) -> InscriptionOut:
    try:
        result = storage.inscrire(body.model_dump())
        if 'hommes' not in result:
            result = {**storage.compteurs(), **result}
        return InscriptionOut(**result)
    except Exception:
        return _error_payload('serveur', 'Erreur. Réessayez.')

