# RetroAchievements

## Überblick

Diese Integration verfolgt die **RetroAchievements**-Konten deiner Wahl (deins, die deiner Freunde, deiner Kinder): Hardcore- und Softcore-Punkte, RetroPoints, Rang auf der Seite, das gerade gespielte Spiel und seine Spielaktivität („Level 3, 2 lives“), den letzten Erfolg, die in den letzten 24 Stunden freigeschalteten Erfolge sowie gemeisterte, abgeschlossene und durchgespielte Spiele. Jeder Benutzer wird ein Gladys-Gerät, ein Dashboard-Widget zeigt die letzten Erfolge mit ihren Abzeichen, und Szenen-Auslöser lassen Gladys auf einen neuen Erfolg oder ein gemeistertes Spiel reagieren.

Die Integration liest die **offizielle Web-API von RetroAchievements** mit deinem kostenlosen Web-API-Schlüssel, nur lesend: an deinem Konto wird nie etwas geändert. Nicht verbunden mit RetroAchievements.org.

Ohne RetroAchievements-Konto zur Hand entwickelt, gegen einen falschen Server, der der API-Dokumentation treu folgt: Rückmeldungen sind willkommen.

## Voraussetzungen

- Gladys Assistant 5.1.0 oder neuer.
- Ein kostenloses **RetroAchievements-Konto** und sein **Web-API-Schlüssel**: melde dich auf [retroachievements.org](https://retroachievements.org) an, öffne deine Einstellungen und kopiere den Schlüssel im Abschnitt „Keys“.
- Die zu verfolgenden Benutzernamen: jedes RetroAchievements-Profil kann mit deinem Schlüssel verfolgt werden.

## Konfiguration

In Gladys, **Integrationen**, **RetroAchievements**, **Konfiguration**:

| Feld                            | Inhalt                                                                                                                              |
| ------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------- |
| Dein Benutzername               | Das Konto des Schlüssels. Es wird auch verfolgt.                                                                                    |
| Web-API-Schlüssel               | Der Schlüssel im Abschnitt „Keys“ deiner Einstellungen. In der Gladys-Konfiguration gespeichert, nie in die Protokolle geschrieben. |
| Weitere zu verfolgende Benutzer | Freunde oder Familie, durch Kommas getrennt, höchstens 9 zusätzlich zu deinem Konto. Leer: nur dein Konto.                          |
| Aktualisierungsintervall        | 5, 10, 15 oder 30 Minuten (standardmäßig 5).                                                                                        |
| Sprache der Funktionsnamen      | Englisch, Französisch (Standard), Deutsch oder Spanisch: die Namen der Funktionen bei der Erstellung und die Texte an die Szenen.   |

Öffne dann den Reiter **Entdecken** und füge die gewünschten Benutzer als Geräte hinzu. Die Schaltfläche **Benutzer prüfen** unter der Konfiguration prüft den Schlüssel und sucht jeden eingegebenen Benutzer.

## Geräte

Ein Gerät pro Benutzer, benannt „RetroAchievements“ gefolgt vom Benutzernamen. Ein Benutzer wird an der dauerhaften Kennung erkannt, die RetroAchievements dem Konto gibt (ULID): eine Umbenennung des Kontos behält das Gerät. Alle Funktionen sind schreibgeschützt.

| Funktion                         | Typ    | Inhalt                                                                          |
| -------------------------------- | ------ | ------------------------------------------------------------------------------- |
| Hardcore-Punkte                  | Zähler | Im Hardcore-Modus erzielte Punkte.                                              |
| Softcore-Punkte                  | Zähler | Im Softcore-Modus erzielte Punkte.                                              |
| RetroPoints                      | Zähler | Die gewichteten Punkte der Seite („white points“).                              |
| Rang auf der Seite               | Zähler | Rang unter allen Benutzern; für einen Benutzer ohne Rang nicht veröffentlicht.  |
| Im Spiel                         | Binär  | 1, solange die Spielaktivität in den letzten 10 Minuten aktualisiert wurde.     |
| Aktuelles Spiel                  | Text   | Das Spiel und seine Konsole, sonst „Keins“.                                     |
| Spielaktivität                   | Text   | Was das Spiel über den Spieler sagt („Level 3, 2 lives“), sonst „Spielt nicht“. |
| Letzter Erfolg                   | Text   | Der letzte Erfolg und sein Spiel.                                               |
| Erfolge (24 Std.)                | Zähler | In den letzten 24 Stunden freigeschaltete Erfolge.                              |
| Gemeisterte Spiele               | Zähler | Gemeisterte Spiele (alle Erfolge im Hardcore-Modus).                            |
| Abgeschlossene Spiele (Softcore) | Zähler | Abgeschlossene Spiele (alle Erfolge im Softcore-Modus).                         |
| Durchgespielte Spiele            | Zähler | Durchgespielte Spiele, Hardcore und Softcore.                                   |

Die Zähler und „Im Spiel“ lassen sich in den Szenenbedingungen von Gladys nutzen („Erfolge (24 Std.)“ über 10, „Im Spiel“ gleich 1).

## Widget

**RetroAchievements**: für einen Benutzer (Einstellung; leer: dein Konto) vier Kacheln (Hardcore-Punkte, Erfolge der letzten 24 Stunden, gemeisterte Spiele, Rang), was er gerade spielt mit der Spielaktivität, und ein Raster der in den letzten 24 Stunden freigeschalteten Erfolge mit ihren **Abzeichen** und Punkten (Gold für Hardcore). Ein Tippen auf ein Abzeichen zeigt Beschreibung, Spiel, Datum und einen Link zur Seite des Erfolgs. Zwei Einstellungen blenden die Kacheln und das aktuelle Spiel aus. Das Widget zeigt die letzte Aktualisierung; nur die Abzeichenbilder werden bei Bedarf geladen und dann zwischengespeichert.

## Szenen-Auslöser

Jeder Auslöser lässt sich auf einen Benutzer einschränken (leer: beliebiger Benutzer) und gibt den Benutzernamen an die Szenenaktionen weiter. Die erste Aktualisierung nach einem Start der Integration erfasst nur die Lage: sie löst nichts aus. Ein Ereignis wird bei der nächsten Aktualisierung erkannt (standardmäßig 5 Minuten).

| Auslöser                            | Wann                                                                                                                                | Weitergegebene Informationen                                                                  |
| ----------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------- |
| Erfolg freigeschaltet               | Ein verfolgter Benutzer schaltet einen Erfolg frei. Optionaler Filter: Hardcore oder Softcore. Höchstens 10 pro Benutzer und Abruf. | Benutzername, Erfolg, Beschreibung, Punkte, Spiel, Konsole, Modus, Adresse des Abzeichenbilds |
| Spiel gemeistert oder durchgespielt | Ein verfolgter Benutzer meistert, schließt ab oder spielt ein Spiel durch. Optionaler Filter: die Art der Auszeichnung.             | Benutzername, Auszeichnung, Spiel, Konsole                                                    |

## Szenenaktion

**RetroAchievements-Benutzer lesen** gibt den nächsten Schritten der Szene den Benutzernamen, im Spiel (ja/nein), das aktuelle Spiel, die Spielaktivität, die Hardcore- und Softcore-Punkte, den Rang (0 ohne Rang), die Erfolge der letzten 24 Stunden, den letzten Erfolg und die gemeisterten Spiele. Die Aktion liest die letzte Aktualisierung, ohne RetroAchievements abzufragen.

## Konfigurationsaktion

**Benutzer prüfen** prüft den Web-API-Schlüssel und antwortet für jeden eingegebenen Benutzer mit seinen Hardcore-Punkten oder dem Grund, warum er nicht gefunden wurde.

## Szenenbeispiele

- **Erfolgsfanfare**: Auslöser „Erfolg freigeschaltet“ auf deinem Konto, dann die Wohnzimmerlichter golden blinken lassen und „[Erfolg] in [Spiel] freigeschaltet“ auf dem Lautsprecher ansagen.
- **Meisterfeier**: Auslöser „Spiel gemeistert oder durchgespielt“ mit der Auszeichnung „Gemeistert (Hardcore)“, dann dir die Nachricht „[Spiel] gemeistert!“ schicken und einen Siegesjingle abspielen.
- **Schlafenszeit**: an jedem Schultag um 21:00 „RetroAchievements-Benutzer lesen“ auf dem Konto deines Kindes, „Nur fortfahren, wenn“ im Spiel wahr ist, dann eine Erinnerung an den Familienlautsprecher schicken.

## Aktualisierung und Kontingente von RetroAchievements

Die Integration aktualisiert sich selbst im gewählten Intervall (sie hängt nicht von der Abfrage durch Gladys ab). Pro Benutzer und Aktualisierung stellt sie zwei Anfragen (Zusammenfassung, Erfolge der letzten 24 Stunden); die Auszeichnungen werden beim Start, nach neuen Erfolgen und alle 6 Stunden gelesen. Mit dem Standardintervall und zwei Benutzern sind das etwa 1.200 Anfragen am Tag. RetroAchievements wendet eine Ratenbegrenzung an, ohne ihre Zahlen zu veröffentlichen, und bittet die API-Nutzer um Zurückhaltung: antwortet es mit „zu viele Anfragen“ (HTTP 429), pausiert die Integration 15 Minuten und meldet das im Konfigurationsbildschirm. Wähle ein längeres Intervall, wenn du viele Benutzer verfolgst.

## Fehlerbehebung

- **„RetroAchievements hat den Web-API-Schlüssel abgelehnt“** im Konfigurationsbildschirm: kopiere den Schlüssel erneut aus dem Abschnitt „Keys“ deiner Einstellungen (32 Zeichen, ohne Leerzeichen). Ihn dort zurückzusetzen macht den alten ungültig.
- **Ein Benutzer fehlt im Reiter Entdecken**: prüfe die Schreibweise mit „Benutzer prüfen“; es ist der Name aus der Profiladresse (retroachievements.org/user/Name).
- **„Im Spiel“ bleibt beim Spielen auf 0**: der Emulator muss RetroAchievements aktiviert haben und das Spiel muss eine Spielaktivität (Rich Presence) haben; eine Offline-Sitzung wird erst nach der Synchronisierung erkannt.
- **RetroAchievements antwortet nicht**: die Integration behält die letzten bekannten Zustände und versucht es in jedem Intervall erneut; der Konfigurationsbildschirm meldet es.
- **Mehr Details**: setze die Umgebungsvariable `LOG_LEVEL=debug` am Container. Die normalen Protokolle enthalten nur Starts, Fehler und Wiederherstellungen.

## Grenzen

- Nur lesend: auf RetroAchievements ändert sich nichts.
- „Im Spiel“ wird aus der Spielaktivität abgeleitet (von den Emulatoren etwa alle 2 Minuten aktualisiert): ein Spiel ohne Spielaktivität oder eine Offline-Sitzung erscheint womöglich nicht als im Spiel.
- Erfolge werden bei der nächsten Aktualisierung erkannt, nie sofort; mehr als 10 auf einmal für einen Benutzer lösen nur die 10 neuesten aus.
- Eine Auszeichnung, die der Benutzer in seinem Profil ausgeblendet hat, wird gezählt, löst aber nichts aus.
- Höchstens 10 Benutzer (dein Konto und 9 weitere).
- Ohne RetroAchievements-Konto zur Hand entwickelt: Rückmeldungen sind im Gladys-Forum willkommen.
