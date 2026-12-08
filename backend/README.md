# Backend Python · Kanou phase de test

API FastAPI qui valide les inscriptions, applique les quotas (20 H / 30 F) et écrit dans un Google Sheet (ou un JSON local).

## Endpoints

| Méthode | Chemin | Rôle |
|---------|--------|------|
| `GET` | `/api/compteurs` | Compteurs et places restantes |
| `POST` | `/api/inscriptions` | Inscription `{ pseudo, whatsapp, email, genre }` |
| `POST` | `/api/telechargement` | Confirme le téléchargement (`telecharger=true`) |
| `GET` | `/health` | Santé + mode de stockage |

Colonnes Sheet : `timestamp | pseudo | whatsapp | email | genre | statut | telecharger`.  
À l’inscription, `telecharger` vaut `FALSE`. Au clic « Télécharger l’APK », l’API le passe à `TRUE`.

Réponses alignées sur le front et sur Apps Script (`ok`, `error`, `message`, compteurs).

## Lancer (local)

Front + API d’un coup (depuis `page_dowloard`) :

```powershell
npm run dev:all
```

API seule :

```bash
cd page_dowloard/backend
python -m venv .venv
# Windows
.venv\Scripts\activate
pip install -r requirements.txt
copy .env.example .env
uvicorn app.main:app --reload --host 127.0.0.1 --port 8000
```

Sans credentials Google, les données vont dans `data/inscriptions.json`.

## Front

Dans `page_dowloard/.env` :

```env
VITE_API_URL=http://127.0.0.1:8000
VITE_APK_URL=#
```

`VITE_API_URL` a priorité sur `VITE_APPS_SCRIPT_URL`.

## Google Sheet

1. Créer un Sheet et noter l’ID dans l’URL.
2. Créer un compte de service Google Cloud (API Sheets + Drive).
3. Partager le Sheet en éditeur avec l’e-mail du compte de service.
4. Dans `.env` :

```env
GOOGLE_SHEET_ID=…
GOOGLE_SHEET_TAB=inscriptions
GOOGLE_SERVICE_ACCOUNT_FILE=C:\chemin\service-account.json
```

Colonnes : `timestamp | pseudo | whatsapp | email | genre | statut | telecharger`.

## Tests

```bash
.\.venv\Scripts\python scripts\smoke_test.py
.\.venv\Scripts\python scripts\export_openapi.py
```

Collection Postman : `../postman/kanou-phase-test.postman_collection.json`.
