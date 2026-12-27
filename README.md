# Bewerbungs-Cockpit

**Behalte den Überblick über deine Bewerbungen und erstelle mit einem Klick den Nachweis für das Jobcenter oder die Agentur für Arbeit.**

Das Bewerbungs-Cockpit ist ein Programm für deinen Computer. Du trägst dort ein, wo du dich beworben hast, und die App erinnert dich an Fristen, zeigt dir deinen Fortschritt und erstellt am Monatsende die Liste deiner Eigenbemühungen als PDF.

Alle Daten bleiben auf deinem Rechner. Es gibt kein Konto, keine Anmeldung und keine Cloud.

---

## Inhalt

- [Was kann die App?](#was-kann-die-app)
- [Installation](#installation)
- [Erste Schritte](#erste-schritte)
- [Die Bereiche im Überblick](#die-bereiche-im-überblick)
- [Den Nachweis erstellen](#den-nachweis-erstellen)
- [Tipps und Tastenkürzel](#tipps-und-tastenkürzel)
- [Wo liegen meine Daten? (Sicherung)](#wo-liegen-meine-daten-sicherung)
- [Häufige Fragen](#häufige-fragen)
- [Für Entwickler](#für-entwickler)

---

## Was kann die App?

- **Bewerbungen festhalten:** Firma, Stelle, Link zur Anzeige, Datum, Fundstelle, Kennziffer, Gehalt, Arbeitsort, Notizen und eigene Schlagworte (Tags).
- **Status verfolgen:** Von „Geplant“ über „Beworben“ und „Vorstellungsgespräch“ bis „Angebot“, „Eingestellt“ oder „Absage erhalten“. Jeder Wechsel wird mit Datum gespeichert.
- **Fristen nicht verpassen:** Bewerbungsschluss, Nachfass-Termine, Rückmeldefristen bei Vermittlungsvorschlägen und Gesprächstermine erscheinen im Dashboard. Fällige Punkte meldet die App zusätzlich als Benachrichtigung auf dem Desktop.
- **Nachweis für das Amt:** Bewerbungen eines Zeitraums als PDF (im Stil des Vordrucks „Nachweis über Eigenbemühungen“) oder als Excel-Liste (CSV) speichern.
- **Dashboard mit Monatsziel:** Wie viele Bewerbungen sind offen, wie viele hast du diese Woche verschickt, wie oft kommt eine Antwort oder Einladung? Lege fest, wie viele Bewerbungen du pro Monat schaffen willst, und sieh deinen Fortschritt.
- **Firmen und Ansprechpartner:** Anschrift der Firma, Kontakte mit E-Mail, Telefon und LinkedIn. Ein Kontakt kann zu mehreren Bewerbungen gehören, zum Beispiel eine Recruiterin, die mehrere Stellen betreut.
- **Aktivitäten:** Telefoninterview, Vorstellungsgespräch, Assessment, Nachfassen und mehr, jeweils mit Ort oder Link, Teilnehmern und Ergebnis. Termine lassen sich als Kalenderdatei (`.ics`) für Outlook, Google Kalender oder das Handy speichern.
- **Dokumente:** Anschreiben, Lebenslauf, Stellenanzeige oder Zeugnisse direkt an die Bewerbung hängen, auch per Drag-and-drop. Den Text der Stellenanzeige kannst du zusätzlich hineinkopieren, falls die Anzeige später offline geht.
- **Suchen und Filtern:** Nach Firma, Stelle, Notizen oder Tags suchen, nach Status, Zeitraum oder Fundstelle filtern und erledigte Bewerbungen archivieren.
- **Detailansicht mit Zeitstrahl:** Ein Klick auf eine Bewerbung zeigt alles auf einen Blick, inklusive eines Zeitstrahls aller Ereignisse.
- **Datensicherung und Import:** Alle Daten samt Dokumenten in einer Datei sichern und wiederherstellen, bestehende Excel-Listen als CSV übernehmen.
- **E-Mail-Vorlagen:** Fertige Texte zum Kopieren, vom Nachfassen über den Dank nach dem Gespräch bis zur Absage eines Angebots.
- **Auswertung:** Im Dashboard siehst du, aus welchen Fundstellen deine Bewerbungen stammen und wie sie sich auf die Arten verteilen. Unter **Aktivitäten** zählt die App die Einträge je Art.
- **Helles und dunkles Design:** Standard ist Dunkel. Wer will, stellt „Hell“ oder „Wie System“ ein.

---

## Installation

Du musst nichts programmieren und nichts zusätzlich installieren.

1. Öffne die Seite **[Releases](https://github.com/SaschaB88/Bewerbungs-Cockpit/releases)** (rechts auf der GitHub-Seite des Projekts).
2. Lade beim obersten (neuesten) Eintrag die Datei für dein System herunter:
   - Windows: `Bewerbungs-Cockpit-Setup-X.Y.Z.exe` (empfohlen, Installer mit automatischen Updates)
   - Windows ohne Installation: `Bewerbungs-Cockpit-Portable-X.Y.Z.zip` (kein automatisches Update)

   Für macOS und Linux gibt es derzeit keinen fertigen Download.
3. **Installer:** Datei doppelklicken, fertig. Vorher zeigt der Installer die Lizenz der App (GPL-3.0) und fragt, ob du sie akzeptierst. Die App wird für deinen Benutzer installiert (ohne Administratorrechte) und startet danach von selbst; im Startmenü und auf dem Desktop liegt eine Verknüpfung.
   **ZIP:** an einen Ort deiner Wahl entpacken, zum Beispiel in `Dokumente\Bewerbungs-Cockpit` (Rechtsklick auf die Datei, dann „Alle extrahieren …“), und `Bewerbungs-Cockpit.exe` doppelklicken.

**Warnhinweis beim ersten Start?** Die App ist nicht kostenpflichtig signiert, deshalb warnt Windows beim ersten Öffnen des Installers oder der ZIP-Version („Der Computer wurde durch Windows geschützt“). Auf **Weitere Informationen** und dann **Trotzdem ausführen** klicken. Spätere automatische Updates zeigen diese Warnung nicht noch einmal.

**Neue Versionen:** Mit dem Installer musst du nichts mehr herunterladen. Die App sucht beim Start im Hintergrund nach einer neuen Version und lädt sie. Sobald sie bereit ist, erscheint ein Hinweis mit **Jetzt neu starten**; ohne Klick wird sie beim nächsten Beenden installiert. Unter **Einstellungen → Updates** siehst du die Version, kannst von Hand suchen oder die Suche beim Start ausschalten (gilt nur für diesen Rechner). Dabei werden keine persönlichen Daten gesendet, die App fragt nur die öffentliche Release-Seite von GitHub ab. Deine Daten liegen getrennt vom Programm und bleiben bei Updates erhalten (siehe [Wo liegen meine Daten?](#wo-liegen-meine-daten-sicherung)).

**Von der ZIP-Version auf den Installer wechseln:** Einmal den Installer ausführen. Die Daten bleiben erhalten, weil sie im selben Benutzerordner liegen; den alten ZIP-Ordner kannst du danach löschen. Die ZIP-Version selbst aktualisiert sich nicht: neue ZIP-Datei herunterladen und entpacken.

---

## Erste Schritte

1. **Deine Angaben eintragen:** Links auf **Nachweis** klicken und Name, Kundennummer und BG-Nummer eintragen. Sie erscheinen oben auf dem PDF-Nachweis.
2. **Erste Bewerbung eintragen:** Auf **Bewerbung eintragen** klicken (oder `Strg+N` drücken). Pflicht ist nur der Firmenname, alles andere kannst du später ergänzen.
3. **Monatsziel festlegen (optional):** Im **Dashboard** bei „Monatsziel“ auf **Ziel festlegen** klicken, zum Beispiel 5 Bewerbungen pro Monat.
4. **Status aktuell halten:** Kommt eine Antwort, änderst du den Status direkt in der Liste. Das Datum wird automatisch gespeichert.

> Tipp: Eine Bewerbung, die du erst vorhast, legst du mit dem Status **Geplant** an. Sobald du sie auf einen anderen Status setzt, trägt die App das heutige Datum als „Beworben am“ ein.

---

## Die Bereiche im Überblick

Links in der Seitenleiste findest du die Bereiche. Die Einstellungen öffnest du über den Eintrag **Einstellungen**; das Design stellst du unten in der Seitenleiste ein. Mit dem Pfeil oben in der Seitenleiste klappst du sie auf eine Symbolleiste ein. Das Fenster lässt sich bis 900 px Breite verkleinern; Größe, Position und „maximiert“ merkt sich die App auf diesem Rechner.

### Dashboard
Deine Startseite mit
- **Kennzahlen:** offene Bewerbungen, diese Woche beworben, Antwortquote, Einladungsquote und durchschnittliche Tage bis zur Antwort.
- **Als Nächstes:** alles, was überfällig ist, heute ansteht oder in den nächsten 7 Tagen fällig wird. Dazu kommt ein Hinweis **„Nachfassen?“** für Bewerbungen, die seit 14 Tagen ohne Rückmeldung und ohne Aktivität sind. Termine lassen sich hier direkt als `.ics` speichern. Nachfass-Erinnerungen und -Hinweise lassen sich abhaken (**Erledigt** legt die Aktivität „Nachfassen“ an und leert das Datum) oder mit **+3 Tage** / **+1 Woche** ab heute verschieben. Hast du einen Abgabetermin festgelegt, steht hier auch der fällige Nachweis; ein Klick öffnet ihn mit dem passenden Monat. Vor Vorstellungsgesprächen erinnert die App an den **Antrag auf Reisekosten**, siehe [Bewerbungskosten](#bewerbungskosten).
- **Monatsziel** mit Fortschrittsbalken.
- **Offen nach Status** und **Verlauf aller Bewerbungen** als Übersicht.
- **Auswertung nach Fundstelle und Art:** wo du dich am häufigsten beworben hast und welche Bewerbungsarten vorkommen.

### Bewerbungen
Die Liste aller Bewerbungen.
- Oben suchen (`Strg+F`) und filtern: nach Status, Zeitraum („Beworben von/bis“), Fundstelle und Tags. „Archivierte ausblenden“ blendet erledigte Bewerbungen aus. **Filter zurücksetzen** zeigt wieder alles.
- Spaltenüberschrift anklicken, um zu sortieren.
- Den **Status** direkt in der Tabelle ändern.
- **Nächster Schritt** zeigt Frist, Termin oder Nachfass-Hinweis, **Fundstelle** die Quelle. Das kleine Symbol neben der Firma öffnet die Anzeige.
- Wechselst du den Status auf einen Endstand (Eingestellt, Absage erhalten, Zurückgezogen), kannst du die Bewerbung mit dem Häkchen **Archivieren** im selben Schritt archivieren, auch für mehrere ausgewählte Bewerbungen.
- In der Zeile kannst du bearbeiten, duplizieren und **archivieren** (mit „Rückgängig“). Löschen geht über die Detailansicht.
- Wartet eine Bewerbung seit mindestens 6 Wochen ohne Antwort und ohne Aktivität, schlägt die App **„Keine Rückmeldung?“** vor. Ein Klick setzt den Status entsprechend.
- Ein Klick auf eine Zeile öffnet die **Detailansicht** mit Zeitstrahl, Kontakten, Firma, weiteren Bewerbungen bei derselben Firma, allen Nachweis-Angaben und den Dokumenten. Oben in der Detailansicht kannst du die Bewerbung bearbeiten, duplizieren, archivieren oder löschen. Dokumente hängst du über „Datei anhängen…“ an oder ziehst sie aus dem Explorer in die Detailansicht; sie bekommen die Art, die im Abschnitt „Dokumente“ ausgewählt ist.

### Firmen
Firmen entstehen automatisch, sobald du eine Bewerbung einträgst. Hier ergänzt du Website und **Anschrift**. Die Anschrift wird für den Nachweis verwendet, wenn an der Bewerbung keine abweichende Adresse (zum Beispiel einer Niederlassung) steht.

### Kontakte
Ansprechpartner mit Position, E-Mail, Telefon und LinkedIn. Jeder Kontakt gehört zu einer Firma und kann mit mehreren Bewerbungen verknüpft werden.

### Aktivitäten
Alles, was nach dem Abschicken passiert: Eingangsbestätigung, Telefoninterview, Vorstellungsgespräch, Assessment, Nachfassen, Absage oder etwas Eigenes (zum Beispiel „Probearbeit“). Mit Datum, Uhrzeit, Ort oder Videocall-Link, Teilnehmern und Ergebnis. Über **.ics** speicherst du einen Termin für deinen Kalender.

**Gesprächsvorbereitung:** Zu Vorstellungsgesprächen gibt es einen Dialog **Vorbereitung** mit Fragen an die Firma, Gehaltsvorstellung, Anfahrt und einer kleinen Checkliste (mit Vorschlag für Standardpunkte). Du erreichst ihn aus „Als Nächstes“ (mit Stand der Checkliste, z. B. „2/5“) und aus der Aktivitätenliste. Die Angaben gehören zur Aktivität und sind damit Teil von Papierkorb, Sicherung und automatischer Sicherung.

### Nachweis
Hier erstellst du die Liste für das Amt, siehe nächster Abschnitt.

### Bewerbungskosten
Porto, Bewerbungsfotos, Fahrten zum Gespräch und andere Kosten mit Datum, Betrag und auf Wunsch der passenden Bewerbung.
- **Erstattung:** Zu jedem Eintrag hältst du fest, ob er nicht beantragt, beantragt, erstattet oder abgelehnt ist. Die Summen dazu stehen über der Tabelle.
- **Liste als PDF:** speichert genau die Einträge, die du mit Zeitraum und Erstattung ausgewählt hast, mit Summe und deinen Angaben (Name, Kundennummer, BG-Nummer). Die Liste ersetzt keinen Antrag und keine Belege.
- **Fahrten:** Die App rechnet keine Kilometerpauschale aus, weil dein Amt über die Höhe entscheidet. Trage den Betrag selbst ein und die Strecke in die Beschreibung.
- **Erst beantragen, dann ausgeben:** Die Agentur für Arbeit oder das Jobcenter kann solche Kosten aus dem [Vermittlungsbudget](https://www.arbeitsagentur.de/vermittlungsbudget) (§ 44 SGB III) übernehmen, in der Regel aber nur, wenn der Antrag vorher gestellt ist. Einen Rechtsanspruch gibt es nicht.
- **Erinnerung:** Sobald ein Vorstellungsgespräch oder Assessment eingetragen ist, steht es unter „Als Nächstes“ bei „Vor dem Termin beantragen“, dazu kommt eine Desktop-Benachrichtigung. Mit **Beantragt** oder **Nicht nötig** verschwindet die Erinnerung; ändern kannst du das später an der Aktivität. Steht beim Termin als Ort nur ein Link, gilt er als Videocall ohne Fahrt. Ganz abschalten lässt sich die Erinnerung unter **Einstellungen → Ziele, Fristen und Erinnerungen**.
- Löschst du eine Bewerbung, bleiben ihre Kosten in der Liste.

### E-Mail-Vorlagen
Fertige Texte für typische E-Mails, geordnet nach **Bewerbung**, **Vorstellungsgespräch**, **Angebot** und **Nach einer Absage**. Vorlage auswählen, **Betreff kopieren** und **Text kopieren**, in dein E-Mail-Programm einfügen und die Stellen in eckigen Klammern ersetzen, zum Beispiel `[Stelle]`. Deinen Namen setzt die App ein, wenn er unter **Deine Angaben** steht. Die App öffnet kein E-Mail-Programm und verschickt nichts.

### Papierkorb
- **Löschen ist rückgängig zu machen:** Eine gelöschte Bewerbung kommt in den Papierkorb (eigener Eintrag in der Navigation, mit der Anzahl daneben) und bleibt dort 30 Tage mit Aktivitäten, Dokumenten und Tags erhalten. Direkt nach dem Löschen bietet ein Hinweis 10 Sekunden lang **Rückgängig** an. Im Papierkorb kannst du Bewerbungen wiederherstellen, einzeln endgültig löschen oder den Papierkorb leeren. Er ist Teil jeder Sicherung (auch der automatischen) und wird beim Wiederherstellen einer Sicherung mit zurückgespielt.

### Datensicherung
- **Sicherung erstellen:** schreibt alle Daten und angehängten Dokumente (auch die des Papierkorbs) in eine einzige Datei (`Bewerbungs-Cockpit-Sicherung_<Datum>.zip`). Sicherungen aus früheren Versionen (`.json`) lassen sich weiter wiederherstellen.
- **Automatische Sicherung:** legt regelmäßig dieselbe vollständige Sicherung (mit Dokumenten) in einem Ordner deiner Wahl ab, zum Beispiel OneDrive, USB-Stick oder Netzlaufwerk. Du stellst Zielordner, Intervall (täglich oder wöchentlich) und die Zahl der aufzubewahrenden Stände ein. Die App prüft beim Start und danach stündlich, ob eine Sicherung fällig ist. Unter den Einstellungen siehst du die letzte erfolgreiche Sicherung; ist der Ordner nicht erreichbar (z. B. Stick abgezogen), erscheint eine Fehlermeldung und die App versucht es stündlich erneut. Mit **Jetzt sichern** startest du sie von Hand. Ältere Stände löscht die App nur, wenn sie wie `Bewerbungs-Cockpit-Auto_<Datum>.zip` (oder aus früheren Versionen `.json`) heißen; andere Dateien im Ordner bleiben unberührt. Fehlen Dokumentdateien, warnt die App, löscht keine älteren Stände und überschreibt keinen Stand desselben Tages (die unvollständige Datei bekommt dann den Zusatz `_unvollstaendig`).
- **Autostart und Tray:** Unter den Einstellungen gibt es zwei Schalter, beide standardmäßig aus. **Mit Windows starten (minimiert)** trägt die App im Autostart ein (nur in der installierten App) und startet sie dann im Hintergrund, erreichbar über das Tray-Symbol. **Schließen minimiert in den Tray** versteckt das Fenster beim Schließen, statt die App zu beenden. Das Tray-Symbol öffnet die App per Klick; mit dem Tray-Menü **Beenden** oder **Strg+Q** wird sie immer wirklich beendet. Die Schalter gelten nur für diesen Rechner. Beim allerersten Start erscheint einmal ein Willkommens-Dialog, in dem du beides gleich einstellen kannst. Wählst du **Später entscheiden**, zeigt ein kurzer Hinweis, dass du die Schalter unter **Einstellungen → Start und Schließen** findest. Dass der Dialog schon gezeigt wurde, steht in `device-settings.json`.
- **Sicherung wiederherstellen:** ersetzt alle aktuellen Daten und Dokumente durch den Stand einer Sicherung. Vorher zeigt die App, was in der Datei steckt, und hebt den bisherigen Stand auf (`apptracker.json.before-restore-<Zeitstempel>` und Ordner `documents.before-restore-<Zeitstempel>`, jeweils die letzten drei; eine Datenbankkopie bleibt zusätzlich liegen, solange es den passenden Dokumentordner gibt). Du kannst auch eine reine Datenbankdatei wählen (`.bak1` bis `.bak5`, Tages- und Wochenkopien über „Alle Dateien“): dann werden nur die Daten ersetzt, die Dokumente bleiben erhalten. Bringt die Datei eine inzwischen zurückgeholte Bewerbung wieder in den Papierkorb, beginnen dort die 30 Tage neu. Um die Dokumente von vor einer vollständigen Wiederherstellung zurückzuholen, benenne bei beendeter App den passenden Ordner `documents.before-restore-…` wieder in `documents` um (den aktuellen vorher umbenennen) und stelle die Datenbankkopie mit demselben Zeitstempel wieder her.
- **Bewerbungen aus CSV importieren:** für eine Liste, die du bisher in Excel geführt hast. In Excel „Speichern unter“ → „CSV (Trennzeichen-getrennt)“ wählen. Die erste Zeile braucht Überschriften wie „Firma“, „Stelle“, „Datum“, „Status“, „Art der Bewerbung“, „Fundstelle“, „Link“ oder „Notizen“. Auch „CSV UTF-8“ funktioniert. Spalten, die die App nicht kennt, landen in den Notizen. Vor dem Import siehst du eine Vorschau mit allen Zeilen; fehlerhafte Zeilen und Bewerbungen, die es schon gibt, werden übersprungen.

### Hilfe
Kurzanleitung, Tastenkürzel und die Links **Fehler melden**, **Idee vorschlagen** und **Frage stellen**. Sie öffnen ein Formular auf GitHub in deinem Browser; dafür brauchst du ein kostenloses GitHub-Konto. Mitgegeben wird nur die Version der App. Was du dort schreibst, ist öffentlich: bitte keine echten Namen, Firmen, Kundennummern, Sicherungen oder Nachweise. Kurzanleitung und **Fehler melden** findest du auch im Menü **Hilfe**.

Unten in der Seitenleiste stellst du unter **Darstellung** das Design ein: „Wie System“, „Dunkel“ oder „Hell“.

---

## Den Nachweis erstellen

1. Links auf **Nachweis** klicken.
2. Einmalig **Deine Angaben** (Name, Kundennummer, BG-Nummer) eintragen und speichern.
3. Den **Zeitraum** wählen. Schnellauswahl: **Dieser Monat**, **Letzter Monat** oder **Letzte 3 Monate**.
4. In der **Vorschau** prüfen, ob alles stimmt.
5. **PDF** oder **CSV** (für Excel) wählen und den Speicherort aussuchen.

Gut zu wissen:
- Maßgeblich ist das Datum „Beworben am“. Fehlt es bei einer abgeschickten Bewerbung, nennt die Nachweis-Seite sie über den Export-Knöpfen, und in der Liste steht **Datum fehlt**.
- Bewerbungen mit dem Status „Geplant“ erscheinen nicht, denn sie sind noch keine Eigenbemühung.
- Archivierte Bewerbungen erscheinen trotzdem, damit der Nachweis vollständig ist.
- Jeder Export wird unter **Bisher erstellte Nachweise** festgehalten (Zeitraum, Datum, Format, Anzahl, enthaltene Bewerbungen). Eingereichte Bewerbungen tragen das Kennzeichen „Im Nachweis vom …“. Wer eine solche Bewerbung löscht oder ihr Bewerbungsdatum ändert, bekommt eine Warnung, und das Dashboard weist auf Monate hin, für die noch kein Nachweis erstellt wurde.
- **Abgabetermin:** Musst du den Nachweis jeden Monat bis zu einem festen Tag abgeben, trage ihn unter **Einstellungen → Ziele, Fristen und Erinnerungen** ein, zum Beispiel 5. Die App erinnert dann unter „Als Nächstes“ und am Termin mit einer Desktop-Benachrichtigung an den Nachweis für den Vormonat. Hat ein Monat weniger Tage, zählt sein letzter Tag. Die Erinnerung verschwindet, sobald du den Nachweis erstellt hast; abgeben musst du ihn selbst.
- Hast du die Bewerbung über einen **Vermittlungsvorschlag** der Agentur oder des Jobcenters bekommen, setze in der Bewerbung den Haken dafür und trage die VV-Nummer und die Rückmeldefrist ein. Die App erinnert dich dann an die Frist.

---

## Tipps und Tastenkürzel

| Taste | Wirkung |
|---|---|
| `Strg+N` | Neue Bewerbung eintragen, von überall in der App |
| `Strg+F` | In die Suche der Bewerbungsliste springen |
| `F1` | Hilfe mit Kurzanleitung öffnen |
| `Strg+Q` | App beenden |
| `Esc` | Dialog oder Detailansicht schließen |

- **Erinnerungen:** Solange die App geöffnet ist, prüft sie stündlich, ob etwas fällig ist, und meldet sich mit einer Desktop-Benachrichtigung. Ist sie geschlossen, siehst du alles beim nächsten Start unter „Als Nächstes“.
- **Rechtsklick in Textfeldern:** Ausschneiden, Kopieren, Einfügen, Rückgängig und Vorschläge zur Rechtschreibung (in der Sprache deines Systems).
- **Tags** wie `remote`, `Wunschfirma` oder `Quereinstieg` helfen beim späteren Filtern.
- **Stellenanzeige sichern:** In der Detailansicht kannst du den Text der Anzeige einfügen oder die Anzeige als PDF anhängen, bevor sie offline geht.
- **Archivieren statt löschen:** Erledigte Bewerbungen archivieren. Sie verschwinden aus der Liste, bleiben aber im Nachweis.

---

## Wo liegen meine Daten? (Sicherung)

Alle Daten liegen in einem Ordner auf deinem Rechner, getrennt vom Programm:

| System | Ordner |
|---|---|
| Windows | `%APPDATA%\Bewerbungs-Cockpit` (in die Adresszeile des Explorers eingeben) |

Darin findest du:
- `apptracker.json`: alle Bewerbungen, Firmen, Kontakte, Aktivitäten, Bewerbungskosten und Einstellungen.
- `apptracker.json.bak1` bis `.bak5`: automatische Sicherungen der letzten Sitzungen.
- Ordner `documents`: Kopien deiner angehängten Dateien.
- `auto-backup.json`: Einstellung der automatischen Sicherung (Zielordner, Intervall); gilt nur für diesen Rechner und steht nicht in Sicherungen.

**Sicherung:** Am einfachsten über **Datensicherung → Sicherung erstellen**, das erfasst auch alle Dokumente. Alternativ den ganzen Ordner kopieren, zum Beispiel auf einen USB-Stick. Die automatischen `.bak`-Dateien sichern nur die Daten, nicht die angehängten Dokumente; beim Wiederherstellen einer solchen Datei bleiben die vorhandenen Dokumente liegen.

**Umzug auf einen neuen Rechner:** App dort installieren, die Sicherungsdatei mitnehmen und unter **Datensicherung → Sicherung wiederherstellen** einspielen.

---

## Häufige Fragen

**Brauche ich Internet?**
Nein. Die App arbeitet komplett offline. Internet brauchst du nur, um Links zu Stellenanzeigen oder Firmen-Websites zu öffnen.

**Werden meine Daten irgendwohin geschickt?**
Nein. Alles bleibt auf deinem Rechner.

**Wo melde ich einen Fehler?**
In der App unter **Hilfe → Fehler melden** oder direkt über die [Formulare auf GitHub](https://github.com/SaschaB88/Bewerbungs-Cockpit/issues/new/choose).

**Die App meldet beim Start, dass die Datei beschädigt war oder fehlt. Was nun?**
Die App hat eine beschädigte Datei beiseitegelegt (`apptracker.json.corrupt-…`) und automatisch die letzte funktionierende Sicherung geladen. Das gilt auch, wenn `apptracker.json` fehlt oder etwas anderes darin steht. Einzelne unlesbare Einträge werden nicht geladen; die App nennt ihre Zahl und hebt die ursprüngliche Datei auf. Prüfe kurz, ob deine letzten Einträge da sind.

**Bei einem Dokument steht „Datei fehlt“.**
Die Datei liegt nicht mehr im Ordner `documents`, zum Beispiel nach dem Wiederherstellen einer alten Sicherung. Hänge sie in der Detailansicht neu an.

**Welche Dateien kann ich anhängen?**
PDF, Word, OpenDocument, Text, Bilder und gespeicherte Webseiten, je Datei höchstens 25 MB. Programme und Dokumente mit Makros sind aus Sicherheitsgründen nicht erlaubt.

**Wie öffne ich die CSV-Datei?**
Per Doppelklick in Excel oder LibreOffice. Die Spalten und Umlaute werden direkt richtig angezeigt.

---

## Lizenz

Bewerbungs-Cockpit ist freie Software unter der [GNU General Public License Version 3](LICENSE) (GPL-3.0). © 2026 SaschaB88.

Die enthaltenen Open-Source-Pakete (React, React DOM, electron-updater und weitere) stehen unter eigenen Lizenzen. Ihre Lizenztexte liegen im **Programmordner**, also neben `Bewerbungs-Cockpit.exe` (bei der Installation `%LOCALAPPDATA%\Programs\bewerbungs-cockpit`, im Portable-ZIP der entpackte Ordner), und nicht im Datenordner unter `%APPDATA%`:

- `LICENSE`: die GPL-3.0 dieser App
- `THIRD_PARTY_LICENSES.txt`: Lizenztexte der enthaltenen Pakete, beim Build automatisch erzeugt (`npm run licenses`)
- `LICENSE.electron.txt` und `LICENSES.chromium.html`: Electron und Chromium

In der App öffnet **Hilfe → Lizenzen anzeigen** (oder die Schaltfläche im Über-Dialog) die Datei `THIRD_PARTY_LICENSES.txt`.

---

## Für Entwickler

Ab hier geht es um den Quellcode. Zum Benutzen der App brauchst du diesen Teil nicht.

### Technik
- Oberfläche: React (Vite), Desktop-Hülle: Electron
- Datenspeicher: eine JSON-Datei, keine Datenbank und keine nativen Module
- Tests: eingebauter Test-Runner von Node.js (`node --test`) für die Logik, Vitest + Testing Library für die React-Formulare, Playwright für einen E2E-Rundgang durch die Electron-App

### Voraussetzungen
- Node.js (die Release-Builds laufen mit Node 24) und npm
- Git

### Befehle
```
npm install              # Abhängigkeiten installieren
npm test                 # Logik- und Formular-Tests (test:unit + test:ui)
npm run test:unit        # nur node --test (test/)
npm run test:ui          # nur Vitest (renderer/__tests__/)
npm run test:e2e         # Oberfläche bauen, dann Playwright-Rundgang (e2e/)
npm run coverage         # Unit- und UI-Tests mit Abdeckung und Zusammenfassung
npm run typecheck        # Typen prüfen (TypeScript über JavaScript mit JSDoc)

npm run dev              # Vite-Dev-Server nur für die Oberfläche
npm run start:electron   # Electron-Fenster starten (vorher build:renderer, sonst Ersatzseite)

npm run build:renderer   # Oberfläche nach dist/ bauen
npm run build            # Oberfläche bauen und Electron-App paketieren (Ausgabe in release/)
```
Entwicklungsläufe (`electron .`) verwenden einen eigenen Datenordner mit der Endung `-dev`, damit Testdaten nicht in der Datenbank der installierten App landen.

Der E2E-Rundgang startet die App jedes Mal mit einem frischen Datenordner im Temp-Verzeichnis (Umgebungsvariable `BEWERBUNGS_COCKPIT_USER_DATA`, wirkt nur ungepackt) und löscht ihn danach. Echte Daten und das `-dev`-Profil bleiben unberührt. Falls Electron nach `npm install` nicht entpackt ist (z. B. unter neueren Node-Versionen), einmal `node node_modules/electron/install.js` ausführen.

`npm run typecheck` prüft ohne Umbau auf TypeScript die JSDoc-Typen (`tsconfig.json`, `checkJs`, ohne Ausgabe), auch in der CI. Geprüft werden bisher `src/storage/` und die Module, die es einbindet; das Datenformat steht in `src/storage/types.d.ts`. Fehlende Typangaben an Parametern meldet die Prüfung noch nicht (`noImplicitAny` ist aus), weil die eingebundenen Module außerhalb von `storage/` noch keine haben.

Die CI misst bei Unit- und UI-Tests die Abdeckung, zeigt sie in der Job Summary des Laufs und schlägt unter diesen Schwellen fehl (damit auch ein Release):

| Tests | Zeilen | Zweige | Funktionen | Anweisungen |
| --- | ---: | ---: | ---: | ---: |
| Unit (`scripts/coverage-unit.js`; nur Dateien, die ein Test lädt) | 94 % | 88 % | 81 % | – |
| UI (`vitest.config.mjs`; ganz `renderer/`) | 69 % | 57 % | 64 % | 68 % |

E2E-Tests zählen nicht mit. Die Berichte liegen in `coverage/` (nicht versioniert).

### Projektaufbau
- `electron/main.js`: verbindet beim Start die Module in `electron/`: Fenster (`window.js`), Menü, Tray, Autostart, Datenbank, Design, Benachrichtigungen (`notifications.js`), Zeitpläne (`scheduler.js`), Updates, Linkschutz (`navigation.js`), PDF-Druck (`pdf.js`), Berechtigungen (`permissions.js`). `channels.js` enthält alle IPC-Kanalnamen; der Preload läuft in der Sandbox und bekommt sie als Startargument
- `electron/ipc/`: Schnittstelle zur Oberfläche, je Bereich eine Datei. Der Wrapper (`handle.js`) lässt nur die eigene, gebaute Oberfläche aufrufen und prüft, ob die Datenbank geöffnet ist
- `preload/index.js`: sichere Brücke zwischen Oberfläche und Main-Prozess (keine Node-APIs im Renderer)
- `renderer/api/`: Zugriff der Oberfläche auf den Main-Prozess, je Bereich eine Datei; `window.api` wird nur dort benutzt (ESLint-Regel)
- `renderer/`: React-Oberfläche
  - `App.jsx`: Rahmen und Navigation; Tastenkürzel, Toasts und der Dialog „Neue Bewerbung“ liegen in Hooks
  - `pages/`: eine Datei je Seite (`DashboardPage`, `ApplicationsPage`, `CompaniesPage`, `ContactsPage`, `ActivitiesPage`, `ProofPage`, `ExpensesPage`, `TrashPage`, `DataPage` für Datensicherung, `SettingsPage`, `HelpPage`)
  - `components/`: Dialog (`Modal.jsx` mit Fokusfalle, `ConfirmDialog.jsx` für Lösch-Rückfragen), Detailseite, Statusauswahl, Dokumente, „Als Nächstes“, Monatsziel usw.; die Teile größerer Bereiche liegen in Unterordnern (`applications/`, `detail/`, `data/`, `proof/`, `settings/` …)
  - `forms/`: ein Formular je Datentyp, Anlegen und Bearbeiten gemeinsam; Feldgruppen und Fußzeile in `forms/fields/`
  - `hooks/`: Zustand und Abläufe der Oberfläche (Laden, Speichern, Löschen), Auswahllisten per IPC (`options.js`), Zustand über Seitenwechsel hinweg (`useSessionState.js`)
  - `lib/`: Helfer ohne React: Anzeige (`format.js`: Anschrift, Aktivitätstyp usw.), Formularwerte, Zählwörter
  - `DataStore.jsx`: gemeinsamer Datenstore (Context + `useReducer`); nach einer Änderung werden nur die betroffenen Listen neu geladen
  - `appContext.js`: app-weite Kontexte für Toasts und „Neue Bewerbung“
  - `style.css`: bindet die Stile aus `styles/` ein (je Bereich eine Datei, die Reihenfolge bestimmt die Kaskade)
- `src/domain/`: Fachfunktionen je Bereich (`applications.js`, `companies.js`, `contacts.js`, `activities.js`, `documents.js`, `tags.js`, `trash.js`, `settings.js`, `proofs.js`, `expenses.js`); ohne Electron und Dateisystem. `index.js` ist die Schnittstelle für den Rest der App
  - `input/`: Eingabeprüfung, eine Stelle je Bereich; prüft und normalisiert, ändert nichts (Ausnahme: eine neu genannte Firma wird angelegt)
- `src/shared/input.js`: Bausteine der Eingabeprüfung ohne Fachwissen
- `src/storage/`: der JSON-Speicher selbst: Dateiformat und Prüfung (`schema.js`, `rows.js`, `settings.js`, `integrity.js`), Umstellung alter Stände (`migrations.js`), atomares Schreiben (`atomicFile.js`), Backups `.bak1` bis `.bak5` sowie tägliche und wöchentliche (`backupRotation.js`), Wiederherstellung bei beschädigter Datei (`recovery.js`), Speichern und Transaktionen (`database.js`), Typen des Datenformats (`types.d.ts`, nur für die Typprüfung)
- `src/statusOptions.json`: alle Status mit ihren Eigenschaften (abgeschickt, Endstand, Antwort, Funnel-Stufe usw.); ein neuer Status wird hier eingetragen, sein Farbpunkt in `renderer/styles/dialogs-status.css`
- `src/statusRules.mjs`: die daraus abgeleiteten Statuslisten (Main-Prozess und Renderer)
- `src/statusWorkflow.js`: Statusschlüssel, Statushistorie und der Vorschlag „Keine Rückmeldung“
- `src/httpUrl.mjs`: eine Prüfung für http(s)-Links in Renderer und Main-Prozess
- `src/reminders.js`: Fristen, „Als Nächstes“, Desktop-Benachrichtigungen, `.ics`-Export
- `src/proofDeadline.js`: Abgabetermin für den Nachweis; `src/currentReminders.js` führt ihn mit den übrigen Erinnerungen zusammen
- `src/expenses.mjs`, `src/expenseExport.js`, `src/costRequest.js`: Bewerbungskosten (Arten, Beträge, Filter), ihre Liste als PDF und die Erinnerung an den Reisekosten-Antrag
- `src/reminderActions.js`: Erinnerungen abhaken und verschieben
- `src/proofExport.js`: Nachweis als PDF (HTML für `printToPDF`) und CSV (Semikolon, UTF-8 mit BOM, Schutz vor CSV-Injection)
- `src/dashboardStats.js`, `src/monthlyGoal.js`: Kennzahlen und Monatsziel
- `src/sourceStats.js`: Auswertung nach Fundstelle und Art (Anzeige in `renderer/components/SourceStatsPanel.jsx`)
- `src/interviewPrep.mjs`: Gesprächsvorbereitung (Notizen und Checkliste zu Vorstellungsgesprächen)
- `src/feedback.mjs`: Links zu Anleitung und Rückmeldung; die Formulare liegen unter `.github/ISSUE_TEMPLATE/` und gelten auf GitHub erst, wenn sie auf `master` sind
- `src/appMenu.js`: Menü der Electron-App (Deutsch), `src/updater.js`: Zustand der automatischen Aktualisierung
- `src/applicationFilter.mjs`, `src/applicationTimeline.mjs`: Suche/Filter/Sortierung und Zeitstrahl
- `src/applicationFields.js`, `src/applicationForm.mjs`, `src/activityTypes.js`: Felder und Pflichtfeld-Prüfung der Bewerbung, feste Aktivitätstypen
- `src/dataStore.mjs`: Logik des Renderer-Datenstores (welche Änderung welche Listen betrifft), ohne React und daher per `node --test` prüfbar
- `src/focusTrap.mjs`, `src/shortcuts.mjs`: Fokusbehandlung in Dialogen (Tab bleibt im Dialog) und Tastenkürzel
- `src/toasts.mjs`, `src/userMessage.mjs`, `src/dateFormat.mjs`, `src/theme.mjs`: Toasts, deutsche Fehlermeldungen, Datumsanzeige (de-DE) und helles/dunkles Design
- `src/htmlSafety.js`, `src/rendererCsp.mjs`: HTML-Escaping im Main-Prozess und Content-Security-Policy des Fensters
- `src/deleteImpact.js`: Warntext beim Löschen einer Bewerbung
- `src/documentStore.js`, `src/documentService.js`: Dokumentablage unter `userData/documents/<Bewerbungs-ID>/`; geöffnet wird nur über `shell.openPath` auf geprüfte Pfade
- `src/backup.js`: Sicherung als ZIP mit `daten.json` und allen Dokumenten (SHA-256 je Datei), liest auch das frühere JSON-Format, Prüfung und Wiederherstellen mit Vorher-Kopie und Rücktausch bei Fehlern
- `src/autoBackup.js`: automatische Sicherung in einen eigenen Ordner (Einstellung und letzter Lauf in `userData/auto-backup.json`, nicht in `apptracker.json`; Fälligkeit, Rotation nur eigener Dateien, Fehlerstatus)
- `src/deviceSettings.js`, `src/trayIcon.js`: gerätebezogene Einstellungen für Autostart und Tray (`userData/device-settings.json`, nicht in `apptracker.json`) und das Tray-Symbol
- `src/csvImport.js`: CSV-Import (UTF-8/Windows-1252, `;`/`,`/Tab), Spaltenzuordnung über Überschriften, Vorschau mit Probelauf, Import als Transaktion (`runInTransaction` in `src/storage/database.js`)
- `src/dashboard.js`: Ersatzseite, falls `dist/` nicht gebaut ist
- `test/`: Tests für die Logik (`node --test`)
- `renderer/__tests__/`: Komponententests der Formulare (Vitest, jsdom, `window.api` gemockt)
- `e2e/`: Playwright-Rundgang durch die Electron-App mit eigenem Testprofil

### Branches, Versionen und Releases
- Entwickelt wird auf `dev`. Releases entstehen über einen Pull Request von `dev` nach `master`.
- Die Tests (`.github/workflows/ci.yml`) laufen automatisch bei Pull Requests nach `dev` und `master`; nach dem Merge laufen sie nicht noch einmal (das Release ruft sie vor dem Bauen selbst auf). Der Workflow `.github/workflows/release.yml` läuft nur manuell: auf GitHub unter Actions „Build and Release“ → „Run workflow“ mit Branch `master`. Ein Merge nach `master` löst kein Release mehr aus. Er baut Windows und legt ein GitHub-Release mit dem Installer (`Bewerbungs-Cockpit-Setup-X.Y.Z.exe`), der `.blockmap`, `latest.yml` und der portablen ZIP-Datei an. `latest.yml` und der Installer müssen im Release liegen, sonst findet die automatische Aktualisierung (electron-updater, GitHub-Provider, Repository öffentlich, kein Token nötig) nichts; die Dateinamen enthalten bewusst keine Leerzeichen, weil GitHub sie sonst umbenennt. macOS und Linux werden derzeit nicht gebaut.
- Version: Jeder Push auf `master`, direkt oder über einen gemergten Pull Request, erhöht die Patch-Version in `package.json` und `package-lock.json` (`0.9.0` → `0.9.1`). Das erledigt `.github/workflows/version.yml` mit einem eigenen Commit auf `master`. Ändert der Push die Version selbst, zum Beispiel auf `1.0.0`, bleibt sie so stehen. Das Release übernimmt die Version aus `package.json` unverändert und bricht ab, wenn sie nicht höher als der letzte Release-Tag ist.
- Der Versions-Workflow braucht das Repository-Secret `VERSION_BUMP_TOKEN`: ein Fine-grained Personal Access Token eines Admins, nur für dieses Repository, mit „Contents: Read and write“. Das eingebaute `GITHUB_TOKEN` darf nicht auf den geschützten Branch pushen. Läuft das Token ab, schlägt der Workflow fehl und das Secret muss erneuert werden.
- Nach einem Merge nach `master` den Versions-Commit nach `dev` holen: `git merge --ff-only origin/master`.
- Ein Push mit `[skip ci]` in der Commit-Nachricht erhöht auch die Version nicht.
- Die Builds sind nicht signiert (`CSC_IDENTITY_AUTO_DISCOVERY=false`).

### Daten im Detail
- Pfad unter Electron: `app.getPath('userData')/apptracker.json`, außerhalb von Electron `./data/apptracker.json`.
- Vor dem ersten Speichern jeder Sitzung wird der letzte gültige Stand als `apptracker.json.bak1` gesichert, ältere rücken bis `.bak5` nach. Scheitert das (z. B. gesperrte Datei), wird trotzdem gespeichert und die App meldet es. Ist `apptracker.json` beschädigt, lädt sie das neueste gültige Backup.
- Ist `apptracker.json` beim Start unlesbar, wird sie als `apptracker.json.corrupt-<Zeitstempel>` gesichert und das jüngste gültige Backup geladen.
- Das Design (hell/dunkel) liegt im `localStorage` des Renderers, nicht in der JSON-Datei.
