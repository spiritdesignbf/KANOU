/**
 * Kanou, phase de test
 * Coller dans Extensions → Apps Script du Google Sheet.
 *
 * Onglet attendu : « inscriptions »
 * Colonnes : timestamp | pseudo | whatsapp | email | genre | statut
 *
 * Déployer : Déployer → Nouvelle application web
 * - Exécuter en tant que : Moi
 * - Qui a accès : Tout le monde
 * Puis coller l’URL /exec dans VITE_APPS_SCRIPT_URL
 */

var SHEET_NAME = 'inscriptions';
var MAX = { homme: 20, femme: 30 };

function doGet() {
  return json_(compteurs_());
}

function doPost(e) {
  try {
    var data = JSON.parse(e.postData.contents);
    var pseudo = String(data.pseudo || '').trim();
    var whatsapp = String(data.whatsapp || '').trim();
    var email = String(data.email || '').trim().toLowerCase();
    var genre = String(data.genre || '').trim().toLowerCase();

    if (!pseudo || pseudo.length < 2) {
      return json_({
        ok: false,
        error: 'invalide',
        message: 'Pseudo requis (pas de vrai nom).',
      });
    }
    if (!whatsapp || whatsapp.replace(/\s/g, '').length < 8) {
      return json_({ ok: false, error: 'invalide', message: 'Numéro WhatsApp invalide.' });
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return json_({ ok: false, error: 'invalide', message: 'E-mail invalide.' });
    }
    if (genre !== 'homme' && genre !== 'femme') {
      return json_({ ok: false, error: 'invalide', message: 'Choisissez un genre.' });
    }

    var sheet = sheet_();
    var rows = sheet.getDataRange().getValues();
    var phoneNorm = whatsapp.replace(/\s/g, '');
    var pseudoNorm = pseudo.toLowerCase();

    for (var i = 1; i < rows.length; i++) {
      var rPseudo = String(rows[i][1] || '').trim().toLowerCase();
      var rPhone = String(rows[i][2] || '').replace(/\s/g, '');
      var rEmail = String(rows[i][3] || '').trim().toLowerCase();
      var rStatut = String(rows[i][5] || '').toLowerCase();
      if (rStatut !== 'ok') continue;
      if (rPhone === phoneNorm || rEmail === email || rPseudo === pseudoNorm) {
        return json_({
          ok: false,
          error: 'doublon',
          message: 'Déjà inscrit avec ces infos.',
        });
      }
    }

    var c = compteurs_();
    var restants = genre === 'homme' ? c.restantsHommes : c.restantsFemmes;
    if (restants <= 0) {
      var msgClos =
        genre === 'homme' ? 'Places hommes closes.' : 'Places femmes closes.';
      return json_({
        ok: false,
        error: 'quota_atteint',
        message: msgClos,
        hommes: c.hommes,
        femmes: c.femmes,
        maxHommes: c.maxHommes,
        maxFemmes: c.maxFemmes,
        restantsHommes: c.restantsHommes,
        restantsFemmes: c.restantsFemmes,
      });
    }

    sheet.appendRow([new Date().toISOString(), pseudo, whatsapp, email, genre, 'ok']);
    c = compteurs_();
    return json_({
      ok: true,
      hommes: c.hommes,
      femmes: c.femmes,
      maxHommes: c.maxHommes,
      maxFemmes: c.maxFemmes,
      restantsHommes: c.restantsHommes,
      restantsFemmes: c.restantsFemmes,
    });
  } catch (err) {
    return json_({ ok: false, error: 'serveur', message: 'Erreur. Réessayez.' });
  }
}

function sheet_() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var sh = ss.getSheetByName(SHEET_NAME);
  if (!sh) {
    sh = ss.insertSheet(SHEET_NAME);
    sh.appendRow(['timestamp', 'pseudo', 'whatsapp', 'email', 'genre', 'statut']);
  }
  return sh;
}

function compteurs_() {
  var sheet = sheet_();
  var rows = sheet.getDataRange().getValues();
  var hommes = 0;
  var femmes = 0;
  for (var i = 1; i < rows.length; i++) {
    if (String(rows[i][5] || '').toLowerCase() !== 'ok') continue;
    var g = String(rows[i][4] || '').toLowerCase();
    if (g === 'homme') hommes++;
    if (g === 'femme') femmes++;
  }
  return {
    hommes: hommes,
    femmes: femmes,
    maxHommes: MAX.homme,
    maxFemmes: MAX.femme,
    restantsHommes: Math.max(0, MAX.homme - hommes),
    restantsFemmes: Math.max(0, MAX.femme - femmes),
  };
}

function json_(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(
    ContentService.MimeType.JSON,
  );
}
