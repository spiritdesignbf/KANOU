# Kanou · page de téléchargement (phase de test)

Landing React/Vite pour collecter pseudo, WhatsApp, e-mail et genre, puis proposer le téléchargement de l’APK. Quotas : **20 hommes** / **30 femmes**.

## Lancer front + API

```powershell
cd page_dowloard
npm install
npm run dev:all
```

Ou double-clic / terminal : `dev.cmd`.

Front seul : `npm run dev` · API seule : voir ci-dessous.
## Configuration

Copier `.env.example` vers `.env` :

```env
VITE_API_URL=http://127.0.0.1:8000
VITE_APK_URL=https://…/kanou-test.apk
```

Priorité : `VITE_API_URL` (Python) → sinon `VITE_APPS_SCRIPT_URL` → sinon mode démo localStorage.

## Backend Python (recommandé)

```bash
cd page_dowloard/backend
python -m venv .venv
.venv\Scripts\activate
pip install -r requirements.txt
copy .env.example .env
uvicorn app.main:app --reload --host 127.0.0.1 --port 8000
```

Smoke test API : `backend\.venv\Scripts\python backend\scripts\smoke_test.py`  
Contrat : `postman/kanou-phase-test.postman_collection.json` et `postman/openapi.json`.
Détails Sheet / JSON local : `backend/README.md`.

## Apps Script (optionnel)

1. Créer un Sheet avec un onglet `inscriptions`.
2. Coller `apps-script/Code.gs` dans Extensions → Apps Script.
3. Déployer comme application web.
4. Mettre l’URL `/exec` dans `VITE_APPS_SCRIPT_URL` (et laisser `VITE_API_URL` vide).

## Design

- Couleurs et voix du design system Kanou.
- Composition verticale (pas de split côte à côte).
- Aperçu : maquettes `01-Main`, `03-Inscription`, `06-Decouvrir`.
