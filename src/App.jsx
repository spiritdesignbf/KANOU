import { useEffect, useState } from 'react'
import fondPlisse from './assets/fond-plisse-violet.png'
import logoKanou from './assets/kanou-mark.png'
import screenMain from './assets/screens/01-main.png'
import screenInscription from './assets/screens/03-inscription.png'
import screenDecouvrir from './assets/screens/06-decouvrir.png'
import {
  APK_URL,
  confirmerTelechargement,
  fetchCompteurs,
  inscrire,
  isDemoMode,
} from './api'
import './App.css'

function emptyCounts() {
  return {
    hommes: 0,
    femmes: 0,
    maxHommes: 20,
    maxFemmes: 30,
    restantsHommes: 20,
    restantsFemmes: 30,
  }
}

export default function App() {
  const [counts, setCounts] = useState(emptyCounts)
  const [pseudo, setPseudo] = useState('')
  const [whatsapp, setWhatsapp] = useState('')
  const [email, setEmail] = useState('')
  const [genre, setGenre] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState('')
  const [apiHint, setApiHint] = useState('')
  const [done, setDone] = useState(false)
  const [inscritGenre, setInscritGenre] = useState('')
  const [downloaded, setDownloaded] = useState(false)
  const [confirmingDownload, setConfirmingDownload] = useState(false)
  const [fieldErrors, setFieldErrors] = useState({})

  useEffect(() => {
    let cancelled = false
    ;(async () => {
      const delays = [0, 400, 900, 1600]
      for (let i = 0; i < delays.length; i += 1) {
        if (delays[i] > 0) {
          await new Promise((r) => setTimeout(r, delays[i]))
        }
        if (cancelled) return
        try {
          const data = await fetchCompteurs()
          if (cancelled) return
          setCounts({ ...emptyCounts(), ...data })
          setApiHint('')
          return
        } catch {
          /* nouvelle tentative */
        }
      }
      if (!cancelled && !isDemoMode()) {
        setApiHint(
          'Serveur indisponible. Lancez npm run dev:all puis rechargez.',
        )
      }
    })()
    return () => {
      cancelled = true
    }
  }, [])

  const hommePlein = counts.restantsHommes <= 0
  const femmePlein = counts.restantsFemmes <= 0
  const genrePlein =
    genre === 'homme' ? hommePlein : genre === 'femme' ? femmePlein : false

  function messageGenreClos(g) {
    if (g === 'homme') return 'Places hommes closes.'
    if (g === 'femme') return 'Places femmes closes.'
    return 'Places closes pour ce genre.'
  }

  function validate() {
    const next = {}
    const cleanPseudo = pseudo.trim()
    if (!cleanPseudo || cleanPseudo.length < 2) {
      next.pseudo = 'Pseudo requis (pas de vrai nom).'
    } else if (/\s{2,}/.test(cleanPseudo) || cleanPseudo.split(/\s+/).length > 2) {
      next.pseudo = 'Pseudo court, ex. Amina.K'
    }
    const phone = whatsapp.replace(/\s/g, '')
    if (!phone || phone.length < 8) {
      next.whatsapp = 'Numéro WhatsApp invalide.'
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      next.email = 'E-mail invalide.'
    }
    if (genre !== 'homme' && genre !== 'femme') {
      next.genre = 'Choisissez un genre.'
    }
    setFieldErrors(next)
    return Object.keys(next).length === 0
  }

  async function onSubmit(e) {
    e.preventDefault()
    setError('')
    if (!validate()) return
    if (genrePlein) {
      setError(messageGenreClos(genre))
      return
    }

    setSubmitting(true)
    try {
      const res = await inscrire({
        pseudo: pseudo.trim(),
        whatsapp,
        email,
        genre,
      })
      if (res.hommes != null) {
        setCounts((c) => ({ ...c, ...res }))
      }
      if (!res.ok) {
        setError(
          res.error === 'quota_atteint'
            ? messageGenreClos(genre)
            : res.message || 'Inscription impossible.',
        )
        return
      }
      setInscritGenre(genre)
      setDownloaded(false)
      setDone(true)
      setError('')
    } catch (err) {
      const offline =
        err instanceof TypeError ||
        (typeof err?.message === 'string' &&
          /failed to fetch|network|load failed/i.test(err.message))
      setError(
        offline
          ? 'Serveur indisponible. Lancez npm run dev:all puis réessayez.'
          : err?.message || 'Erreur. Réessayez.',
      )
    } finally {
      setSubmitting(false)
    }
  }

  async function onConfirmDownload() {
    if (confirmingDownload || downloaded) return
    setConfirmingDownload(true)
    setError('')
    try {
      const res = await confirmerTelechargement({
        email,
        whatsapp,
        pseudo: pseudo.trim(),
      })
      if (!res.ok) {
        setError(res.message || 'Confirmation impossible.')
        return
      }
      setDownloaded(true)
    } catch (err) {
      setError(err?.message || 'Confirmation impossible. Réessayez.')
    } finally {
      setConfirmingDownload(false)
    }
  }

  return (
    <div
      className="page"
      style={{ backgroundImage: `url(${fondPlisse})` }}
    >
      <div className="page__veil" aria-hidden="true" />
      <div className="page__glow page__glow--a" aria-hidden="true" />
      <div className="page__glow page__glow--b" aria-hidden="true" />

      <div className="shell">
        <header className="hero">
          <img
            className="hero__logo"
            src={logoKanou}
            alt="Kanou, un couple souriant dans le cœur du K"
            width={280}
            height={280}
          />
          <p className="hero__wordmark">Kanou</p>
          <p className="hero__tagline">Rencontres pour la vie</p>
          <p className="hero__eyebrow">Test · Android · 18+</p>
          <h1 className="hero__title">Phase de test</h1>
          <p className="hero__lead">APK Android. Accès limité.</p>
        </header>

        <main className="main">
          <section className="legal" aria-labelledby="legal-title">
            <p className="overline legal__eyebrow">Cadre légal</p>
            <h2 id="legal-title" className="legal__title">
              Avant de télécharger
            </h2>
            <ul className="legal__list">
              <li>
                <span className="legal__icon" aria-hidden="true">
                  <IconCalendar />
                </span>
                <div>
                  <strong>18 ans ou plus</strong>
                  <p>Interdit aux mineurs.</p>
                </div>
              </li>
              <li>
                <span className="legal__icon" aria-hidden="true">
                  <IconLock />
                </span>
                <div>
                  <strong>Données privées</strong>
                  <p>Pas de vrai nom. Infos de test non publiques.</p>
                </div>
              </li>
              <li>
                <span className="legal__icon" aria-hidden="true">
                  <IconShield />
                </span>
                <div>
                  <strong>Respect et pudeur</strong>
                  <p>Pas de nudité ni propos déplacés.</p>
                </div>
              </li>
              <li>
                <span className="legal__icon" aria-hidden="true">
                  <IconFile />
                </span>
                <div>
                  <strong>Android uniquement</strong>
                  <p>Fichier .apk. Pas d’iPhone pour le moment.</p>
                </div>
              </li>
            </ul>
          </section>

          <section className="glass" aria-labelledby="join-title">
            <div className="glass__rim" aria-hidden="true" />
            <div className={`glass__body${done ? ' glass__body--success' : ''}`}>
              <p className="overline">
                {done ? 'Bienvenue' : 'Accès anticipé'}
              </p>
              <h2 id="join-title" className="glass__title">
                {done ? 'Vous êtes inscrit' : 'Télécharger (Android)'}
              </h2>
              <p className="glass__copy">
                {done
                  ? 'Il ne reste plus qu’à installer l’application.'
                  : 'Pseudo, WhatsApp, e-mail, genre.'}
              </p>

              {done ? (
                <div className="success">
                  <div className="success__badge" aria-hidden="true">
                    <svg width="26" height="26" viewBox="0 0 24 24" fill="none">
                      <path
                        d="M5 13l4 4L19 7"
                        stroke="currentColor"
                        strokeWidth="2.4"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      />
                    </svg>
                  </div>
                  <p className="success__title">Inscription confirmée</p>
                  <p className="success__text">
                    WhatsApp et e-mail restent privés.
                  </p>
                  <div className="download-stack">
                    {APK_URL && APK_URL !== '#' ? (
                      <a
                        className="btn btn--action"
                        href={APK_URL}
                        download
                        onClick={() => {
                          void onConfirmDownload()
                        }}
                      >
                        {confirmingDownload
                          ? 'Confirmation…'
                          : downloaded
                            ? 'Télécharger à nouveau'
                            : 'Télécharger l’APK'}
                      </a>
                    ) : (
                      <button
                        type="button"
                        className="btn btn--action"
                        disabled={confirmingDownload}
                        onClick={async () => {
                          await onConfirmDownload()
                          setError((prev) =>
                            prev || 'Lien APK bientôt disponible.',
                          )
                        }}
                      >
                        {confirmingDownload
                          ? 'Confirmation…'
                          : downloaded
                            ? 'Téléchargement noté'
                            : 'Télécharger l’APK'}
                      </button>
                    )}
                    {downloaded && (
                      <p className="download-noted" role="status">
                        Téléchargement confirmé. Merci.
                      </p>
                    )}
                    <GenreCountBadge
                      genre={inscritGenre || genre}
                      counts={counts}
                    />
                  </div>
                  {error && (
                    <p className="form__error" role="alert">
                      {error}
                    </p>
                  )}
                  <p className="hint">Installez uniquement depuis cette page.</p>
                </div>
              ) : (
                <form className="form" onSubmit={onSubmit} noValidate>
                  <label className="field">
                    <span className="field__label">Pseudo</span>
                    <input
                      className="field__input"
                      type="text"
                      name="pseudo"
                      autoComplete="nickname"
                      placeholder="Amina.K"
                      value={pseudo}
                      onChange={(e) => setPseudo(e.target.value)}
                      aria-invalid={Boolean(fieldErrors.pseudo)}
                      maxLength={24}
                    />
                    <span className="field__hint">
                      Pas de vrai nom. Ex. Amina.K
                    </span>
                    {fieldErrors.pseudo && (
                      <span className="field__error">{fieldErrors.pseudo}</span>
                    )}
                  </label>

                  <label className="field">
                    <span className="field__label">Numéro WhatsApp</span>
                    <input
                      className="field__input"
                      type="tel"
                      name="whatsapp"
                      inputMode="tel"
                      autoComplete="tel"
                      placeholder="+226 70 00 00 00"
                      value={whatsapp}
                      onChange={(e) => setWhatsapp(e.target.value)}
                      aria-invalid={Boolean(fieldErrors.whatsapp)}
                    />
                    {fieldErrors.whatsapp && (
                      <span className="field__error">
                        {fieldErrors.whatsapp}
                      </span>
                    )}
                  </label>

                  <label className="field">
                    <span className="field__label">E-mail</span>
                    <input
                      className="field__input"
                      type="email"
                      name="email"
                      autoComplete="email"
                      placeholder="vous@exemple.com"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      aria-invalid={Boolean(fieldErrors.email)}
                    />
                    {fieldErrors.email && (
                      <span className="field__error">{fieldErrors.email}</span>
                    )}
                  </label>

                  <fieldset className="field field--genre">
                    <legend className="field__label">Genre</legend>
                    <div className="genre" role="radiogroup" aria-label="Genre">
                      <GenreOption
                        value="homme"
                        selected={genre === 'homme'}
                        disabled={hommePlein}
                        closed={hommePlein}
                        onSelect={setGenre}
                      >
                        Homme
                      </GenreOption>
                      <GenreOption
                        value="femme"
                        selected={genre === 'femme'}
                        disabled={femmePlein}
                        closed={femmePlein}
                        onSelect={setGenre}
                      >
                        Femme
                      </GenreOption>
                    </div>
                    {fieldErrors.genre && (
                      <span className="field__error">{fieldErrors.genre}</span>
                    )}
                    {hommePlein && (
                      <p className="quota-msg" role="status">
                        Places hommes closes.
                      </p>
                    )}
                    {femmePlein && (
                      <p className="quota-msg" role="status">
                        Places femmes closes.
                      </p>
                    )}
                  </fieldset>

                  {apiHint && (
                    <p className="form__error" role="status">
                      {apiHint}
                    </p>
                  )}
                  {error && (
                    <p className="form__error" role="alert">
                      {error}
                    </p>
                  )}

                  <button
                    type="submit"
                    className="btn btn--action"
                    disabled={submitting || genrePlein || Boolean(apiHint)}
                  >
                    {submitting ? 'Enregistrement…' : 'Continuer'}
                  </button>
                </form>
              )}

              {import.meta.env.DEV && isDemoMode() && (
                <p className="demo-note">
                  Mode démo. Branchez l’API via <code>VITE_API_URL</code>.
                </p>
              )}
            </div>
          </section>

          <section className="showcase" aria-label="Aperçu de l’application">
            <p className="overline showcase__eyebrow">Dans l’application</p>
            <h2 className="showcase__title">Profils sérieux</h2>
            <p className="showcase__lead">
              Numéro privé jusqu&apos;au oui mutuel.
            </p>

            <div className="phones">
              <PhoneFrame
                src={screenInscription}
                alt="Écran d’inscription Kanou"
                className="phones__item phones__item--left"
              />
              <PhoneFrame
                src={screenMain}
                alt="Écran d’accueil Kanou"
                className="phones__item phones__item--center"
                featured
              />
              <PhoneFrame
                src={screenDecouvrir}
                alt="Écran Découvrir Kanou"
                className="phones__item phones__item--right"
              />
            </div>
          </section>
        </main>

        <footer className="footer">
          <p>Kanou. Des rencontres pour la vie</p>
          <p className="footer__legal">
            Android · 18+ · Données confidentielles · Burkina Faso
          </p>
        </footer>
      </div>
    </div>
  )
}

function GenreOption({ value, selected, disabled, closed, onSelect, children }) {
  return (
    <button
      type="button"
      className={`genre__opt${selected ? ' is-selected' : ''}${disabled ? ' is-disabled' : ''}`}
      aria-pressed={selected}
      disabled={disabled}
      onClick={() => onSelect(value)}
    >
      <span className="genre__dot" aria-hidden="true" />
      <span className="genre__name">{children}</span>
      {closed && <span className="genre__closed">Clos</span>}
    </button>
  )
}

function GenreCountBadge({ genre, counts }) {
  if (genre !== 'homme' && genre !== 'femme') return null
  const isHomme = genre === 'homme'
  const value = isHomme ? counts.hommes : counts.femmes
  const max = isHomme
    ? (counts.maxHommes ?? 20)
    : (counts.maxFemmes ?? 30)
  const restants = Math.max(0, max - value)
  const pct = max > 0 ? Math.min(100, Math.round((value / max) * 100)) : 0
  const label = isHomme ? 'Places hommes' : 'Places femmes'
  const restLabel =
    restants === 0
      ? 'Complet pour ce genre'
      : restants === 1
        ? '1 place encore disponible'
        : `${restants} places encore disponibles`

  return (
    <div
      className="quota-card"
      aria-live="polite"
      aria-label={`${label} : ${value} sur ${max}. ${restLabel}.`}
    >
      <div
        className="quota-card__fill"
        style={{ width: `${pct}%` }}
        aria-hidden="true"
      />
      <div className="quota-card__row">
        <span className="quota-card__label">{label}</span>
        <span className="quota-card__frac">
          <strong>{value}</strong>
          <span className="quota-card__of"> sur {max}</span>
        </span>
      </div>
      <p className="quota-card__rest">{restLabel}</p>
    </div>
  )
}

function PhoneFrame({ src, alt, className, featured = false }) {
  return (
    <figure className={className}>
      <div className={`phone${featured ? ' phone--featured' : ''}`}>
        <img src={src} alt={alt} loading="lazy" draggable={false} />
      </div>
    </figure>
  )
}

function IconCalendar() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <rect x="3" y="5" width="18" height="16" rx="2" stroke="currentColor" strokeWidth="2" />
      <path d="M3 10h18M8 3v4M16 3v4" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
    </svg>
  )
}

function IconLock() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <rect x="5" y="11" width="14" height="10" rx="2" stroke="currentColor" strokeWidth="2" />
      <path d="M8 11V8a4 4 0 118 0v3" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
    </svg>
  )
}

function IconShield() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path
        d="M12 3l8 3v6c0 5-3.5 8.5-8 10-4.5-1.5-8-5-8-10V6l8-3z"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinejoin="round"
      />
      <path d="M9 12l2 2 4-4" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  )
}

function IconFile() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path
        d="M14 3H7a2 2 0 00-2 2v14a2 2 0 002 2h10a2 2 0 002-2V8l-5-5z"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinejoin="round"
      />
      <path d="M14 3v5h5M9 13h6M9 17h6" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
    </svg>
  )
}
