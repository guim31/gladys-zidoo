# Zidoo

Verfolge und steuere deine **Zidoo**-Mediaplayer (Z9X, Z10, Z1000, UHD3000, UHD5000, UHD8000…) aus Gladys, in
deinem lokalen Netzwerk, über die Zidoo-Steuerungs-API: aktuelle Wiedergabe, Ein/Aus mit Wake-on-LAN,
Fernbedienungstasten, Szenen, wenn ein Film oder Musik beginnt oder endet.

> Ohne die Hardware entwickelt, nach der Dokumentation der Zidoo-API: Rückmeldungen im Gladys-Forum willkommen.

## Was du bekommst

Ein Gerät pro Player, mit:

- **Ein/Aus**: an / aus. Ausschalten versetzt den Player in Standby (oder schaltet ihn komplett aus, siehe
  Konfiguration); Einschalten weckt ihn per Wake-on-LAN über Gladys und mit der Ein-Taste, wenn er noch antwortet.
- **Aktivität**: Video-Wiedergabe, Musik-Wiedergabe, keine Wiedergabe oder aus (antwortet nicht).
- **Musik-Player von Gladys 5.3**: Wiedergabe (Abspielen, Pause, Stopp), Titel, Interpret, Album, Dauer und
  Position (Springen), für den Video- und den Musik-Player des Zidoo. Die Box „Musik“ im Dashboard zeigt ihn wie
  jeden Player.
- **Fernbedienungstasten** als Schaltflächen: Abspielen, Pause, Stopp, zurück, weiter, Rücklauf, Vorlauf,
  Pfeiltasten, OK, Zurück-Taste, Menü, Kontextmenü, lauter, leiser und stumm.

Die Player werden alle 5 Sekunden abgefragt (einstellbar); nur Änderungen gehen an Gladys.

## Konfiguration

1. Lies auf jedem Player seine IP-Adresse unter **Einstellungen → Netzwerk** ab und reserviere sie am besten in
   deinem Router (DHCP).
2. Öffne in Gladys die **Konfiguration** der Integration und gib die Adresse von bis zu drei Playern ein. Der Port
   ist 9529, der der Zidoo-API; gib `Adresse:Port` nur ein, wenn deiner abweicht.
3. Die **MAC-Adresse** ist optional: Die Integration liest sie beim ersten Antworten vom Player und merkt sie sich.
   Gib sie ein, wenn der Player beim Einrichten aus ist. Wake-on-LAN funktioniert nur über Kabel und muss bei
   manchen Modellen in den Einstellungen des Players erlaubt werden.
4. Wähle das **Abfrageintervall**, was **Ausschalten** tut (Standby oder komplett aus) und die **Sprache der Namen**
   (Funktionen, Texte) und speichere. Klicke auf **Player testen**.
5. Füge die Player unter **Entdecken** zu Gladys hinzu.

Nichts einzuschalten und kein Konto: Die API braucht kein Passwort. Bei der Installation bittet Gladys dich,
**Wake-on-LAN** zu erlauben: Das Magic Packet sendet Gladys, der Container der Integration kann nicht per Broadcast
in dein Netzwerk senden.

## Aktionen

- **Player testen**: fragt jeden eingerichteten Player nach Modell und Firmware oder zeigt, welche nicht antworten.

## Szenen

Auslöser:

- **Wiedergabe gestartet**: Der Player startet ein Video oder Musik oder geht zum nächsten Stück. Filter nach
  Player und Medium (Video, Musik). Variablen: Titel, Medium, Player-Name.
- **Wiedergabe beendet**: Der Player verlässt die Wiedergabe (Ende, Stopp, zurück zum Menü, ausgeschaltet).
  Gleiche Filter und Variablen.

Aktionen:

- **Taste drücken**: sendet eine Taste der Zidoo-Fernbedienung (Einschalten per Wake-on-LAN, Standby, Ausschalten,
  Startseite, Untertitel, Tonspur, Farbtasten, Film- oder Musik-App…).
- **App öffnen**: öffnet eine auf dem Player installierte Android-App über ihren Paketnamen, z. B.
  `com.netflix.ninja` für Netflix.

## Dashboard

Das Widget **Zidoo** zeigt, was der Player abspielt, die Position und vier Schaltflächen nach Priorität:
Abspielen/Pause und Stopp während einer Wiedergabe, dann leiser und lauter, dann Ein/Aus. Die Lautstärke- und
Ein/Aus-Tasten lassen sich in den Widget-Einstellungen ausblenden.

## Grenzen

- Die API liefert für den Video-Player keinen Lautstärkepegel: Lautstärke und Stumm sind Tasten, kein Regler.
- Kein Cover, kein Durchsuchen der Mediathek, keine Suche, keine Wiedergabe einer Datei aus Gladys.
- Der Status einer Streaming-App (Netflix, YouTube…) wird nicht gemeldet: nur der Video- und Musik-Player des
  Zidoo.
- Der Player meldet nichts von sich aus: Änderungen sieht man bei der nächsten Abfrage.
- Per Passwort geschützte Player (API-Authentifizierung) werden nicht unterstützt.

## Fehlerbehebung

- **Aus (antwortet nicht)**: Der Player ist aus, im Standby, ausgesteckt oder seine Adresse hat sich geändert.
  Prüfe sie unter **Einstellungen → Netzwerk** und in der Konfiguration.
- **Einschalten tut nichts**: Prüfe die MAC-Adresse (die des Kabelanschlusses), dass der Player per Kabel verbunden
  ist und dass Wake-on-LAN in seinen Einstellungen erlaubt ist. Ältere Modelle (Z9S) lassen sich nicht über das
  Netzwerk wecken.
- **„MAC-Adresse unbekannt“**: Der Player hat seit dem Start der Integration nie geantwortet: Gib seine MAC-Adresse
  in der Konfiguration ein.
- **Eine Taste tut nichts**: Manche Tasten wirken nur auf bestimmten Bildschirmen oder Modellen.
- Mehr Details in den Logs: Starte die Integration mit `LOG_LEVEL=debug`.
