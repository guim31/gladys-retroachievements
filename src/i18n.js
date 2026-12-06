// -----------------------------------------------------------------------------
// Every text the container produces, in the four languages of the Gladys
// interface. German says "du", Spanish "usted" (test/i18n.test.js checks it).
// Feature names and states follow the `language` of the configuration (a
// device integration does not receive the user's language); widget contents
// follow the language of the dashboard request. "Hardcore", "softcore" and
// "RetroPoints" are RetroAchievements terms, kept as they are.
// -----------------------------------------------------------------------------

/** Feature names, fixed by Gladys when the device is created. */
export const NAMES = {
  en: {
    points_hardcore: 'Hardcore points',
    points_softcore: 'Softcore points',
    retropoints: 'RetroPoints',
    rank: 'Site rank',
    in_game: 'In game',
    game: 'Current game',
    rich_presence: 'Rich presence',
    last_achievement: 'Last achievement',
    achievements_24h: 'Achievements (24 h)',
    mastered_games: 'Mastered games',
    completed_games: 'Completed games (softcore)',
    beaten_games: 'Beaten games',
  },
  fr: {
    points_hardcore: 'Points hardcore',
    points_softcore: 'Points softcore',
    retropoints: 'RetroPoints',
    rank: 'Rang sur le site',
    in_game: 'En jeu',
    game: 'Jeu en cours',
    rich_presence: 'Activité en jeu',
    last_achievement: 'Dernier succès',
    achievements_24h: 'Succès (24 h)',
    mastered_games: 'Jeux maîtrisés',
    completed_games: 'Jeux complétés (softcore)',
    beaten_games: 'Jeux terminés',
  },
  de: {
    points_hardcore: 'Hardcore-Punkte',
    points_softcore: 'Softcore-Punkte',
    retropoints: 'RetroPoints',
    rank: 'Rang auf der Seite',
    in_game: 'Im Spiel',
    game: 'Aktuelles Spiel',
    rich_presence: 'Spielaktivität',
    last_achievement: 'Letzter Erfolg',
    achievements_24h: 'Erfolge (24 Std.)',
    mastered_games: 'Gemeisterte Spiele',
    completed_games: 'Abgeschlossene Spiele (Softcore)',
    beaten_games: 'Durchgespielte Spiele',
  },
  es: {
    points_hardcore: 'Puntos hardcore',
    points_softcore: 'Puntos softcore',
    retropoints: 'RetroPoints',
    rank: 'Rango en el sitio',
    in_game: 'Jugando',
    game: 'Juego actual',
    rich_presence: 'Actividad en el juego',
    last_achievement: 'Último logro',
    achievements_24h: 'Logros (24 h)',
    mastered_games: 'Juegos dominados',
    completed_games: 'Juegos completados (softcore)',
    beaten_games: 'Juegos superados',
  },
};

/** Award kinds (scene trigger filter and variable), by kind. */
export const AWARD_LABELS = {
  en: {
    mastered: 'Mastered',
    completed: 'Completed',
    beaten_hardcore: 'Beaten (hardcore)',
    beaten_softcore: 'Beaten (softcore)',
  },
  fr: {
    mastered: 'Maîtrisé',
    completed: 'Complété',
    beaten_hardcore: 'Terminé (hardcore)',
    beaten_softcore: 'Terminé (softcore)',
  },
  de: {
    mastered: 'Gemeistert',
    completed: 'Abgeschlossen',
    beaten_hardcore: 'Durchgespielt (Hardcore)',
    beaten_softcore: 'Durchgespielt (Softcore)',
  },
  es: {
    mastered: 'Dominado',
    completed: 'Completado',
    beaten_hardcore: 'Superado (hardcore)',
    beaten_softcore: 'Superado (softcore)',
  },
};

/** Short texts: feature states and widget parts. */
export const TEXT = {
  noGame: { en: 'None', fr: 'Aucun', de: 'Keins', es: 'Ninguno' },
  notPlaying: {
    en: 'Not playing',
    fr: 'Ne joue pas',
    de: 'Spielt nicht',
    es: 'No está jugando',
  },
  unknown: { en: 'Unknown', fr: 'Inconnu', de: 'Unbekannt', es: 'Desconocido' },
  points: { en: 'Points', fr: 'Points', de: 'Punkte', es: 'Puntos' },
  rank: { en: 'Rank', fr: 'Rang', de: 'Rang', es: 'Rango' },
  last24h: { en: 'Last 24 h', fr: 'Dernières 24 h', de: 'Letzte 24 Std.', es: 'Últimas 24 h' },
  mastered: { en: 'Mastered', fr: 'Maîtrisés', de: 'Gemeistert', es: 'Dominados' },
  notConfigured: {
    en: 'Enter your RetroAchievements user name and Web API key in the integration configuration.',
    fr: "Saisissez votre nom d'utilisateur RetroAchievements et votre clé d'API Web dans la configuration de l'intégration.",
    de: 'Gib deinen RetroAchievements-Benutzernamen und deinen Web-API-Schlüssel in der Konfiguration der Integration ein.',
    es: 'Introduzca su nombre de usuario de RetroAchievements y su clave de API web en la configuración de la integración.',
  },
  waiting: {
    en: 'Waiting for the first answer from RetroAchievements…',
    fr: 'En attente de la première réponse de RetroAchievements…',
    de: 'Warte auf die erste Antwort von RetroAchievements…',
    es: 'Esperando la primera respuesta de RetroAchievements…',
  },
  unreachable: {
    en: 'RetroAchievements does not answer, last known data shown.',
    fr: 'RetroAchievements ne répond pas, dernières données connues affichées.',
    de: 'RetroAchievements antwortet nicht, letzte bekannte Daten angezeigt.',
    es: 'RetroAchievements no responde, se muestran los últimos datos conocidos.',
  },
  noUnlock: {
    en: 'No achievement unlocked in the last 24 hours.',
    fr: 'Aucun succès débloqué ces dernières 24 heures.',
    de: 'Kein Erfolg in den letzten 24 Stunden freigeschaltet.',
    es: 'Ningún logro desbloqueado en las últimas 24 horas.',
  },
  pickUser: {
    en: 'Choose a RetroAchievements user in the widget settings.',
    fr: 'Choisissez un utilisateur RetroAchievements dans les réglages du widget.',
    de: 'Wähle einen RetroAchievements-Benutzer in den Einstellungen des Widgets.',
    es: 'Elija un usuario de RetroAchievements en los ajustes del widget.',
  },
};

/** Connection statuses and action messages (≤ 200 characters). */
export const MESSAGES = {
  initFailed: {
    en: 'Initialization failed, check the integration logs.',
    fr: "L'initialisation a échoué, consultez les journaux de l'intégration.",
    de: 'Die Initialisierung ist fehlgeschlagen, sieh in den Protokollen der Integration nach.',
    es: 'La inicialización ha fallado, consulte los registros de la integración.',
  },
  notConfigured: TEXT.notConfigured,
  invalidKey: {
    en: 'RetroAchievements refused the Web API key: copy it again from your control panel on retroachievements.org.',
    fr: "RetroAchievements a refusé la clé d'API Web : recopiez-la depuis votre panneau de contrôle sur retroachievements.org.",
    de: 'RetroAchievements hat den Web-API-Schlüssel abgelehnt: kopiere ihn erneut aus deinem Kontrollzentrum auf retroachievements.org.',
    es: 'RetroAchievements ha rechazado la clave de API web: cópiela de nuevo desde su panel de control en retroachievements.org.',
  },
  unreachable: {
    en: 'RetroAchievements does not answer for now: the integration keeps trying.',
    fr: "RetroAchievements ne répond pas pour l'instant : l'intégration réessaie.",
    de: 'RetroAchievements antwortet gerade nicht: die Integration versucht es weiter.',
    es: 'RetroAchievements no responde por ahora: la integración sigue intentándolo.',
  },
  rateLimited: {
    en: 'RetroAchievements asks to slow down (too many requests): the integration pauses, then resumes.',
    fr: "RetroAchievements demande de ralentir (trop de requêtes) : l'intégration fait une pause, puis reprend.",
    de: 'RetroAchievements bittet ums Bremsen (zu viele Anfragen): die Integration pausiert und macht dann weiter.',
    es: 'RetroAchievements pide reducir el ritmo (demasiadas solicitudes): la integración hace una pausa y luego continúa.',
  },
  noUserFound: {
    en: 'None of the users entered exists on RetroAchievements: check the user names.',
    fr: "Aucun des utilisateurs saisis n'existe sur RetroAchievements : vérifiez les noms d'utilisateur.",
    de: 'Keiner der eingegebenen Benutzer existiert auf RetroAchievements: prüfe die Benutzernamen.',
    es: 'Ninguno de los usuarios introducidos existe en RetroAchievements: compruebe los nombres de usuario.',
  },
  unknownUser: {
    en: 'Unknown RetroAchievements user: pick one of the integration devices.',
    fr: "Utilisateur RetroAchievements inconnu : choisissez l'un des appareils de l'intégration.",
    de: 'Unbekannter RetroAchievements-Benutzer: wähle eines der Geräte der Integration.',
    es: 'Usuario de RetroAchievements desconocido: elija uno de los dispositivos de la integración.',
  },
  noDataYet: {
    en: 'No answer from RetroAchievements yet for this user.',
    fr: 'Pas encore de réponse de RetroAchievements pour cet utilisateur.',
    de: 'Noch keine Antwort von RetroAchievements für diesen Benutzer.',
    es: 'Todavía no hay respuesta de RetroAchievements para este usuario.',
  },
};

/** Lines of the "Check the users" action report, one per user entry. */
export const REPORT = {
  en: {
    found: (name, points) => `${name}: ${points} hardcore points`,
    notFound: (input) => `${input}: not found on RetroAchievements`,
    unresolved: (input) => `${input}: could not be checked now`,
  },
  fr: {
    found: (name, points) => `${name} : ${points} points hardcore`,
    notFound: (input) => `${input} : introuvable sur RetroAchievements`,
    unresolved: (input) => `${input} : impossible à vérifier pour l'instant`,
  },
  de: {
    found: (name, points) => `${name}: ${points} Hardcore-Punkte`,
    notFound: (input) => `${input}: auf RetroAchievements nicht gefunden`,
    unresolved: (input) => `${input}: gerade nicht prüfbar`,
  },
  es: {
    found: (name, points) => `${name}: ${points} puntos hardcore`,
    notFound: (input) => `${input}: no encontrado en RetroAchievements`,
    unresolved: (input) => `${input}: no se puede comprobar ahora`,
  },
};

/**
 * @param {Record<string, string>} texts a multi-language object
 * @param {string} language
 */
export function pick(texts, language) {
  return texts[language] ?? texts.en;
}

/** An action failure: Gladys shows the multi-language message in red. */
export class ActionFailure extends Error {
  /** @param {{ en: string, fr: string, de: string, es: string }} text */
  constructor(text) {
    super(text.en);
    this.message = text;
  }
}
