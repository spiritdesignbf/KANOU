const API_URL = (import.meta.env.VITE_API_URL || '').replace(/\/$/, '')
const SCRIPT_URL = import.meta.env.VITE_APPS_SCRIPT_URL || ''
const MAX = { homme: 20, femme: 30 }
const STORAGE_KEY = 'kanou_beta_signups'

function readLocal() {
  try {
    return JSON.parse(localStorage.getItem(STORAGE_KEY) || '[]')
  } catch {
    return []
  }
}

function writeLocal(rows) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(rows))
}

function countsFrom(rows) {
  const hommes = rows.filter((r) => r.genre === 'homme').length
  const femmes = rows.filter((r) => r.genre === 'femme').length
  return {
    hommes,
    femmes,
    maxHommes: MAX.homme,
    maxFemmes: MAX.femme,
    restantsHommes: Math.max(0, MAX.homme - hommes),
    restantsFemmes: Math.max(0, MAX.femme - femmes),
  }
}

export function isDemoMode() {
  return !API_URL && !SCRIPT_URL
}

async function readJson(res, fallbackMessage) {
  let data
  try {
    data = await res.json()
  } catch {
    data = undefined
  }
  if (!res.ok) {
    const message =
      (data && (data.message || data.detail)) || fallbackMessage
    const err = new Error(
      typeof message === 'string' ? message : fallbackMessage,
    )
    err.status = res.status
    err.data = data
    throw err
  }
  return data
}

export async function fetchCompteurs() {
  if (API_URL) {
    const res = await fetch(`${API_URL}/api/compteurs`)
    return readJson(res, 'Impossible de charger les places restantes.')
  }

  if (!SCRIPT_URL) {
    return countsFrom(readLocal())
  }

  const res = await fetch(SCRIPT_URL)
  return readJson(res, 'Impossible de charger les places restantes.')
}

export async function inscrire({ pseudo, whatsapp, email, genre }) {
  const payload = {
    pseudo: String(pseudo || '').trim(),
    whatsapp: whatsapp.trim(),
    email: email.trim().toLowerCase(),
    genre,
  }

  if (API_URL) {
    const res = await fetch(`${API_URL}/api/inscriptions`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    })
    return readJson(res, 'Inscription impossible. Réessayez.')
  }

  if (!SCRIPT_URL) {
    const rows = readLocal()
    const counts = countsFrom(rows)
    const phone = payload.whatsapp.replace(/\s/g, '')
    const dup = rows.some(
      (r) =>
        r.whatsapp.replace(/\s/g, '') === phone ||
        r.email === payload.email ||
        (r.pseudo &&
          r.pseudo.toLowerCase() === payload.pseudo.toLowerCase()),
    )
    if (dup) {
      return {
        ok: false,
        error: 'doublon',
        message: 'Déjà inscrit avec ces infos.',
      }
    }
    const restants =
      genre === 'homme' ? counts.restantsHommes : counts.restantsFemmes
    if (restants <= 0) {
      const message =
        genre === 'homme' ? 'Places hommes closes.' : 'Places femmes closes.'
      return {
        ok: false,
        error: 'quota_atteint',
        message,
        ...counts,
      }
    }
    rows.push({
      ...payload,
      at: new Date().toISOString(),
      telecharger: false,
    })
    writeLocal(rows)
    const next = countsFrom(rows)
    return { ok: true, telecharger: false, ...next }
  }

  const res = await fetch(SCRIPT_URL, {
    method: 'POST',
    body: JSON.stringify(payload),
  })
  if (!res.ok) throw new Error('inscription')
  return res.json()
}

export async function confirmerTelechargement({
  email,
  whatsapp,
  pseudo,
} = {}) {
  const payload = {
    email: String(email || '').trim().toLowerCase(),
    whatsapp: String(whatsapp || '').trim(),
    pseudo: String(pseudo || '').trim(),
  }

  if (API_URL) {
    const res = await fetch(`${API_URL}/api/telechargement`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    })
    return readJson(res, 'Confirmation impossible. Réessayez.')
  }

  if (!SCRIPT_URL) {
    const rows = readLocal()
    const phone = payload.whatsapp.replace(/\s/g, '')
    const idx = rows.findIndex(
      (r) =>
        (payload.email && r.email === payload.email) ||
        (phone && r.whatsapp.replace(/\s/g, '') === phone) ||
        (payload.pseudo &&
          r.pseudo &&
          r.pseudo.toLowerCase() === payload.pseudo.toLowerCase()),
    )
    if (idx < 0) {
      return {
        ok: false,
        error: 'introuvable',
        message: 'Inscription introuvable.',
      }
    }
    rows[idx] = { ...rows[idx], telecharger: true }
    writeLocal(rows)
    return {
      ok: true,
      telecharger: true,
      message: 'Téléchargement confirmé.',
      ...countsFrom(rows),
    }
  }

  const res = await fetch(SCRIPT_URL, {
    method: 'POST',
    body: JSON.stringify({ ...payload, action: 'telechargement' }),
  })
  return readJson(res, 'Confirmation impossible. Réessayez.')
}

export const APK_URL = import.meta.env.VITE_APK_URL || '#'
