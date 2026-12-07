// -----------------------------------------------------------------------------
// Texts the container produces, in the four languages of the Gladys interface
// (German says "du", Spanish "usted"). The feature names are fixed when the
// user adds the device: the `language` setting chooses them.
// -----------------------------------------------------------------------------

/** An error whose message Gladys shows in red, in the user's language. */
export class ActionFailure extends Error {
  constructor(text) {
    super(text.en);
    this.name = 'ActionFailure';
    this.message = text;
  }
}

export const pick = (table, language) => table[language] ?? table.en;

/** Feature names, by feature key. */
export const NAMES = {
  en: {
    power: 'Power',
    mode: 'Activity',
    playback_state: 'Playback',
    title: 'Title',
    artist: 'Artist',
    album: 'Album',
    duration: 'Duration',
    position: 'Position',
    play: 'Play',
    pause: 'Pause',
    stop: 'Stop',
    previous: 'Previous',
    next: 'Next',
    rewind: 'Rewind',
    forward: 'Fast forward',
    up: 'Up',
    down: 'Down',
    left: 'Left',
    right: 'Right',
    enter: 'OK',
    return: 'Back',
    menu: 'Menu',
    tools: 'Pop-up menu',
    volume_up: 'Volume +',
    volume_down: 'Volume −',
    volume_mute: 'Mute',
  },
  fr: {
    power: 'Marche',
    mode: 'Activité',
    playback_state: 'Lecture',
    title: 'Titre',
    artist: 'Artiste',
    album: 'Album',
    duration: 'Durée',
    position: 'Position',
    play: 'Lire',
    pause: 'Pause',
    stop: 'Stop',
    previous: 'Précédent',
    next: 'Suivant',
    rewind: 'Retour rapide',
    forward: 'Avance rapide',
    up: 'Haut',
    down: 'Bas',
    left: 'Gauche',
    right: 'Droite',
    enter: 'OK',
    return: 'Retour',
    menu: 'Menu',
    tools: 'Menu contextuel',
    volume_up: 'Volume +',
    volume_down: 'Volume −',
    volume_mute: 'Muet',
  },
  de: {
    power: 'Ein/Aus',
    mode: 'Aktivität',
    playback_state: 'Wiedergabe',
    title: 'Titel',
    artist: 'Interpret',
    album: 'Album',
    duration: 'Dauer',
    position: 'Position',
    play: 'Abspielen',
    pause: 'Pause',
    stop: 'Stopp',
    previous: 'Zurück',
    next: 'Weiter',
    rewind: 'Rücklauf',
    forward: 'Vorlauf',
    up: 'Hoch',
    down: 'Runter',
    left: 'Links',
    right: 'Rechts',
    enter: 'OK',
    return: 'Zurück-Taste',
    menu: 'Menü',
    tools: 'Kontextmenü',
    volume_up: 'Lauter',
    volume_down: 'Leiser',
    volume_mute: 'Stumm',
  },
  es: {
    power: 'Encendido',
    mode: 'Actividad',
    playback_state: 'Reproducción',
    title: 'Título',
    artist: 'Artista',
    album: 'Álbum',
    duration: 'Duración',
    position: 'Posición',
    play: 'Reproducir',
    pause: 'Pausa',
    stop: 'Detener',
    previous: 'Anterior',
    next: 'Siguiente',
    rewind: 'Retroceso rápido',
    forward: 'Avance rápido',
    up: 'Arriba',
    down: 'Abajo',
    left: 'Izquierda',
    right: 'Derecha',
    enter: 'OK',
    return: 'Volver',
    menu: 'Menú',
    tools: 'Menú contextual',
    volume_up: 'Volumen +',
    volume_down: 'Volumen −',
    volume_mute: 'Silencio',
  },
};

/** The `mode` text: which player of the Zidoo plays, or that it does not answer. */
export const MODE_LABELS = {
  en: {
    video: 'Playing a video',
    music: 'Playing music',
    idle: 'No playback',
    offline: 'Off (not answering)',
  },
  fr: {
    video: "Lecture d'une vidéo",
    music: 'Lecture de musique',
    idle: 'Aucune lecture',
    offline: 'Éteint (ne répond pas)',
  },
  de: {
    video: 'Video-Wiedergabe',
    music: 'Musik-Wiedergabe',
    idle: 'Keine Wiedergabe',
    offline: 'Aus (antwortet nicht)',
  },
  es: {
    video: 'Reproduciendo un vídeo',
    music: 'Reproduciendo música',
    idle: 'Sin reproducción',
    offline: 'Apagado (no responde)',
  },
};

/** Error messages (shown in red), by code. `{name}`: the player. */
export const ERRORS = {
  unknown_device: {
    en: 'This Zidoo player is not configured in the integration anymore.',
    fr: "Ce lecteur Zidoo n'est plus configuré dans l'intégration.",
    de: 'Dieser Zidoo-Player ist in der Integration nicht mehr eingerichtet.',
    es: 'Este reproductor Zidoo ya no está configurado en la integración.',
  },
  unreachable: {
    en: '{name} does not answer: check that it is on and its address.',
    fr: '{name} ne répond pas : vérifiez qu’il est allumé et son adresse.',
    de: '{name} antwortet nicht: prüfe, ob er eingeschaltet ist, und seine Adresse.',
    es: '{name} no responde: compruebe que está encendido y su dirección.',
  },
  invalid: {
    en: '{name} answers, but not like a Zidoo player: check the address and the port.',
    fr: '{name} répond, mais pas comme un lecteur Zidoo : vérifiez l’adresse et le port.',
    de: '{name} antwortet, aber nicht wie ein Zidoo-Player: prüfe Adresse und Port.',
    es: '{name} responde, pero no como un reproductor Zidoo: compruebe la dirección y el puerto.',
  },
  failed: {
    en: '{name} refused the command (nothing playing, or not supported by this model).',
    fr: '{name} a refusé la commande (rien en lecture, ou non gérée par ce modèle).',
    de: '{name} hat den Befehl abgelehnt (keine Wiedergabe oder von diesem Modell nicht unterstützt).',
    es: '{name} rechazó el comando (nada en reproducción, o no admitido por este modelo).',
  },
  busy: {
    en: '{name} is switching media: try again in a moment.',
    fr: '{name} change de média : réessayez dans un instant.',
    de: '{name} wechselt gerade das Medium: versuche es gleich noch einmal.',
    es: '{name} está cambiando de medio: inténtelo de nuevo en un momento.',
  },
  nothing_playing: {
    en: 'Nothing is playing on {name}.',
    fr: "Rien n'est en lecture sur {name}.",
    de: 'Auf {name} läuft gerade nichts.',
    es: 'No se reproduce nada en {name}.',
  },
  cannot_wake: {
    en: '{name} does not answer and its MAC address is unknown: type it in the configuration for Wake-on-LAN.',
    fr: '{name} ne répond pas et son adresse MAC est inconnue : saisissez-la dans la configuration pour le réveil par le réseau.',
    de: '{name} antwortet nicht und seine MAC-Adresse ist unbekannt: gib sie für Wake-on-LAN in der Konfiguration ein.',
    es: '{name} no responde y su dirección MAC es desconocida: introdúzcala en la configuración para el encendido por red.',
  },
  no_player: {
    en: 'No Zidoo player is configured: type its address in the configuration.',
    fr: 'Aucun lecteur Zidoo configuré : saisissez son adresse dans la configuration.',
    de: 'Kein Zidoo-Player eingerichtet: gib seine Adresse in der Konfiguration ein.',
    es: 'No hay ningún reproductor Zidoo configurado: introduzca su dirección en la configuración.',
  },
  missing_app: {
    en: 'Type the package name of the application, e.g. com.netflix.ninja.',
    fr: "Saisissez le nom de paquet de l'application, ex. com.netflix.ninja.",
    de: 'Gib den Paketnamen der App ein, z. B. com.netflix.ninja.',
    es: 'Introduzca el nombre de paquete de la aplicación, p. ej. com.netflix.ninja.',
  },
  unknown_key: {
    en: 'Unknown remote control key.',
    fr: 'Touche de télécommande inconnue.',
    de: 'Unbekannte Fernbedienungstaste.',
    es: 'Tecla del mando a distancia desconocida.',
  },
  none_answered: {
    en: 'No Zidoo player answered: {details}.',
    fr: 'Aucun lecteur Zidoo n’a répondu : {details}.',
    de: 'Kein Zidoo-Player hat geantwortet: {details}.',
    es: 'Ningún reproductor Zidoo respondió: {details}.',
  },
};

/** Success messages (shown in green). */
export const DONE = {
  tested: {
    en: 'Answered: {details}.',
    fr: 'Ont répondu : {details}.',
    de: 'Geantwortet haben: {details}.',
    es: 'Respondieron: {details}.',
  },
  some_failed: {
    en: 'Answered: {details}. Not answering: {failed}.',
    fr: 'Ont répondu : {details}. Ne répondent pas : {failed}.',
    de: 'Geantwortet haben: {details}. Antworten nicht: {failed}.',
    es: 'Respondieron: {details}. No responden: {failed}.',
  },
  done: {
    en: 'Sent to {name}.',
    fr: 'Envoyé à {name}.',
    de: 'An {name} gesendet.',
    es: 'Enviado a {name}.',
  },
  waking: {
    en: 'Wake-up sent to {name}: it takes a few seconds.',
    fr: 'Réveil envoyé à {name} : il faut quelques secondes.',
    de: 'Wecksignal an {name} gesendet: das dauert ein paar Sekunden.',
    es: 'Encendido enviado a {name}: tarda unos segundos.',
  },
};

/** Connection status shown in the Configuration screen. */
export const STATUS = {
  invalid_address: {
    en: 'Address not understood for player {slots}: type an IP address, e.g. 192.168.1.50.',
    fr: 'Adresse non comprise pour le lecteur {slots} : saisissez une adresse IP, ex. 192.168.1.50.',
    de: 'Adresse für Player {slots} nicht verstanden: gib eine IP-Adresse ein, z. B. 192.168.1.50.',
    es: 'Dirección no comprendida para el reproductor {slots}: introduzca una dirección IP, p. ej. 192.168.1.50.',
  },
  invalid_mac: {
    en: 'MAC address not understood for player {slots}: six pairs of hexadecimal digits, e.g. 80:0a:80:12:34:56.',
    fr: 'Adresse MAC non comprise pour le lecteur {slots} : six paires de chiffres hexadécimaux, ex. 80:0a:80:12:34:56.',
    de: 'MAC-Adresse für Player {slots} nicht verstanden: sechs Paare Hexadezimalziffern, z. B. 80:0a:80:12:34:56.',
    es: 'Dirección MAC no comprendida para el reproductor {slots}: seis pares de dígitos hexadecimales, p. ej. 80:0a:80:12:34:56.',
  },
};

/**
 * Fills `{name}`-style placeholders in every language.
 *
 * @param {Record<string, string>} text A multi-language text.
 * @param {Record<string, string>} values The values.
 * @returns {Record<string, string>} The filled text.
 */
export function fill(text, values = {}) {
  return Object.fromEntries(
    Object.entries(text).map(([lang, value]) => [
      lang,
      value.replace(/\{(\w+)\}/g, (whole, key) => values[key] ?? whole),
    ]),
  );
}
