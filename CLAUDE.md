# BonVoyage – Projektanweisungen für Claude Code

BonVoyage ist eine kostenlose Web-App (PWA) zum Erfassen und Auswerten von Reiseausgaben. Sie wird auf dem iPhone über Safari › „Zum Home-Bildschirm“ installiert und muss vollständig offline funktionieren. Erster Einsatz: eine mehrwöchige Fernreise mit zwei Personen (beide iPhone).

Sprache der App: Deutsch. Sprache im Code (Bezeichner, Kommentare): Englisch.

## Harte Rahmenbedingungen

- **0 € Kosten.** Keine kostenpflichtigen Dienste, keine API-Schlüssel, kein Apple Developer Program.
- **Offline zuerst.** Erfassen, Bearbeiten und Auswerten müssen ohne Netz funktionieren. Netz ist nur für Wechselkurse und (später) Sync nötig.
- **Kein Datenverlust.** Dauerhaften Speicher anfordern (`navigator.storage.persist()`), Export/Import als JSON, Backup-Erinnerung.
- **Erfassung in unter 10 Sekunden:** Betrag, Beschreibung, Speichern. Alles andere wird vorgeschlagen.
- **Jede Ausgabe ist nachträglich vollständig änderbar,** auch der Wechselkurs.

## Technik

- Vite + React + TypeScript (strict)
- Speicher: IndexedDB über Dexie, alle IDs als UUID (`crypto.randomUUID()`)
- PWA: `vite-plugin-pwa` (Service Worker, Manifest, `display: standalone`, apple-touch-icon)
- Routing: HashRouter (GitHub Pages kennt keine SPA-Fallbacks)
- Hosting: GitHub Pages über GitHub Actions; Vite `base` = `/<repo-name>/`
- Styling: eigenes CSS mit CSS-Variablen (Tokens unten), keine UI-Bibliothek
- Diagramme: eigene SVG-Komponenten, keine Chart-Bibliothek
- Tests: Vitest für die gesamte Rechenlogik (Pflicht)
- Wechselkurse: Frankfurter-API, EZB-Referenzkurse, ohne Schlüssel. Basis: `https://api.frankfurter.dev/v2/rates?base=EUR&quotes=THB&providers=ECB` (historisch mit `date=YYYY-MM-DD`). Antwortformat vor der Umsetzung einmal abrufen und prüfen. Kurse lokal cachen; ohne Netz gilt der letzte bekannte Kurs und die Ausgabe wird als „Kurs vorläufig“ markiert, bis sie sich aktualisieren lässt.
- Sync (erst Meilenstein 4): Firebase Firestore, kostenloser Spark-Tarif, mit Offline-Persistenz. Bis dahin keine Firebase-Abhängigkeit im Code.

### iOS-PWA-Besonderheiten

- Safe Areas beachten: `env(safe-area-inset-top/bottom)`, `viewport-fit=cover`
- Eingabefelder mindestens 16 px Schrift, sonst zoomt iOS beim Fokus
- Zahleneingabe über eigenes Ziffernfeld (wie im Design), nicht über die Systemtastatur
- Keine Push-Nachrichten; Warnungen erscheinen in der App
- Touch-Ziele mindestens 44 × 44 px

## Geld und Rechnen – verbindliche Regeln

- **Beträge als Ganzzahl in der kleinsten Einheit** speichern (Cent, Satang). Nie mit Float-Summen rechnen.
- Kurs als „Fremdwährung pro 1 EUR“ speichern, z. B. 37,50 THB. Jede Ausgabe speichert ihren eigenen Kurs plus `rateIsManual`.
- EUR-Betrag = Betrag ÷ Kurs × (1 + Kartenaufschlag). Der Aufschlag (Prozent je Reise, optional) gilt nur bei Zahlungsart Karte.
- Rundung erst bei der Anzeige; Aufteilungen so verteilen, dass die Summe der Anteile exakt dem Betrag entspricht (Restcent dem Zahler zuschlagen).

### Zeiträume, Abos, Tagesmieten

- Modus „Gesamtbetrag“: Tagesanteil = Betrag ÷ Anzahl Tage.
- Modus „Tagessatz“: Gesamtbetrag = Tagessatz × Anzahl Tage.
- Jeder Tagesanteil zählt an seinem Tag und zu dem Ort, in dessen Zeitraum der Tag fällt.
- Tagesliste: am Buchungstag voll, an Folgetagen als grauer Tagesanteil („Nacht 5 von 8“).

### Orte

- Eine Ausgabe gehört standardmäßig zu dem Ort, in dessen Zeitraum ihr Datum fällt.
- Explizite Ortsanteile haben Vorrang, z. B. Fahrt Bangkok → Koh Chang 50/50. Beliebig viele Orte und frei wählbare Prozente.
- Ändern sich Ortszeiträume, wird die automatische Zuordnung neu berechnet; explizite Anteile bleiben.

### Mein Anteil

- Mein Anteil = Betrag × meine Quote aus der Aufteilung. Ohne Aufteilung: 100 %, wenn ich teilnehme.
- Budget, Prognose und Analysen nutzen standardmäßig „Mein Anteil“; Umschalter „Gruppe gesamt“.

### Budget und Prognose

- Budget je Reise: als Gesamtbetrag oder als Tagesbudget × Reisetage, jederzeit änderbar. Optional Budget je Ort und je Kategorie.
- Vorab-Kosten (Flug, Impfung, Versicherung) zählen zum Gesamtbudget, nicht zum Tagesdurchschnitt vor Ort. Neue Belege mit Datum vor Reisebeginn sind automatisch „Vorab“ (abschaltbar).
- Analyse zeigt Vorab-Kosten standardmäßig mit (Ring, Summe, Kennzahlen), auch schon vor Reisebeginn; Tagesbalken und Ø pro Tag bleiben ohne Vorab. Auch Belege vor Reisebeginn ohne Vorab-Haken und bereits gebuchte künftige Tage (z. B. Hotelnächte) zählen dort mit. Umschalter „Vorab & Gebuchtes: Mit | Ohne“, nur bei „Ganze Reise“.
- Bisher = Summe meiner Tagesanteile bis einschließlich heute, ohne Vorab.
- Fix künftig = bereits erfasste Tagesanteile nach heute.
- Variabel pro Tag = Bisher ohne Zeitraum-Posten ÷ vergangene Tage.
- Prognose = Vorab + Bisher + Fix künftig + Variabel pro Tag × Resttage.
- Heute noch verfügbar = (Budget − Vorab − Bisher bis gestern − Fix künftig) ÷ Resttage inkl. heute − heute bereits ausgegeben.
- Warnung gelb ab Prognose ≥ 90 % des Budgets, rot ab ≥ 100 %. Einsparbedarf pro Tag = (Prognose − Budget) ÷ Resttage.
- In den ersten 2 Reisetagen Prognose als „vorläufig“ kennzeichnen.

### Geteilte Kosten und Salden

- Teilnehmer je Reise; Personen liegen in einem Adressbuch und sind für spätere Reisen wieder wählbar. Personen ohne App sind normale Einträge.
- Jede Ausgabe: Zahler + Aufteilung (gleich / Prozent / Beträge, einzelne Personen ausnehmbar).
- Standard-Aufteilung je Reise und je Kategorie (z. B. Unterkunft und Transport geteilt, Massage und Shopping nur ich).
- Privat-Haken: Ausgabe nur für mich sichtbar (wird später nicht synchronisiert).
- Saldo je Person = bezahlt − eigener Anteil − erhaltene Ausgleiche + geleistete Ausgleiche. Positiv = bekommt Geld.
- Jeder offene Anteil hat einen Haken „beglichen“; der Haken erzeugt eine Ausgleichszahlung über genau diesen Betrag. Teilzahlungen möglich.
- Ausgleichsvorschlag: größter Schuldner zahlt an größten Gläubiger, bis alle Salden null sind. Salden-Seite zeigt ihn als „So gleicht ihr aus“ in Sätzen („Anna zahlt dir 20 €“), je Zeile „Als bezahlt markieren“ (bucht Ausgleich über den vollen Betrag) und „Erinnern“.

### Geldabheben

Automatenabhebung ist eine Umbuchung Karte → Bargeld, keine Ausgabe. Nur die Automatengebühr wird als Ausgabe gebucht.

### Reisekarte (Entscheidung 13.12.2026)

- Eigene Atlas-Karte als SVG, kein Kartendienst und kein Netzaufruf: Ländergrenzen aus Natural Earth 1:50m (`world-atlas`, ISC, Daten gemeinfrei), Städte aus GeoNames cities15000 (CC BY 4.0, aufbereitet mit `scripts/build-cities.py` nach `src/data/cities.txt`). Beides lädt erst bei Bedarf, Quellenhinweis auf der Karte.
- Ort-Position (`Place.lat/lon`): Vorschlag aus dem Offline-Verzeichnis oder Punkt auf der Karte antippen; exakte Namenstreffer werden automatisch gesetzt.
- Zuhause (nur Stadt, Einstellung `homePlace`) als Start/Ende von Hin- und Rückreise.
- Einstieg über 🌍 im Reiter „Tage“. Orte = nummerierte Pins (aktuell pulsierend, künftige umrandet), Strecken = Linien (Flug gestrichelter Bogen), Tipp öffnet Details.

## Datenmodell

| Objekt | Felder |
| --- | --- |
| Trip | id, name, startDate, endDate, homeCurrency (EUR), budgetMode (total/daily), budgetAmount, cardFeePct, participantIds, defaultSplit, archived |
| Place | id, tripId, name, from, to, budget?, color |
| Person | id, name, isMe, accountId? (später) |
| Expense | id, tripId, date, description, amountMinor, currency, rate, rateIsManual, rateIsProvisional, categoryId, categorySource (auto/manual/rule), paymentMethod (cash/card), isPrepaid, isPrivate, placeShares [{placeId, pct}]?, payerId, split {mode, shares [{personId, value, settled}]}, period {start, days, mode (total/daily)}?, note, createdAt, updatedAt, createdBy, deletedAt? |
| Settlement | id, tripId, fromPersonId, toPersonId, amountMinor, currency, date, note, expenseId? |
| Category | id, name, emoji, color, keywords[], order, hiddenInTripIds[], defaultSplit? |
| RateCache | date, currency, rate |
| LearnedRule | term, categoryId |

Gelöschte Ausgaben 30 Tage im Papierkorb (`deletedAt`).

## Kategorien (Standard, alle umbenennbar, ausblendbar, erweiterbar)

| Emoji | Kategorie | Typische Begriffe |
| --- | --- | --- |
| 🏠 | Unterkunft | Hotel, Hostel, Airbnb, Bungalow, Resort |
| 🍜 | Restaurants & Cafés | Pad Thai, Dinner, Lunch, Café, Streetfood |
| 🛒 | Lebensmittel & Supermarkt | 7-Eleven, Family Mart, Wasser, Snacks, Obst |
| 🍹 | Getränke & Nightlife | Bier, Chang, Leo, Cocktail, Bar |
| ⛴️ | Fernverkehr | Flug, Fähre, Nachtzug, Bus, Speedboat |
| 🛺 | Lokaler Transport | Grab, Bolt, Tuk-Tuk, Taxi, Songthaew, BTS, MRT |
| 🛵 | Mietfahrzeuge & Sprit | Vespa, Roller, Scooter, Benzin, Tankstelle |
| 🤿 | Aktivitäten & Touren | Tour, Schnorcheln, Tauchen, Kochkurs, Ausflug |
| 🎟️ | Eintritte | Tempel, Wat, Nationalpark, Museum, Eintritt |
| 💆 | Massage & Wellness | Massage, Spa, Thai Massage, Pediküre |
| 💉 | Gesundheit | Impfung, Apotheke, Arzt, Medikament, Mosquito |
| 🛡️ | Versicherung | Reiseversicherung, Auslandskranken |
| 🛂 | Visa & Gebühren | Visum, Einreise, Gebühr |
| 📶 | SIM & Internet | SIM, eSIM, AIS, True, dtac, Datenvolumen |
| 🛍️ | Shopping & Souvenirs | Markt, Kleidung, Souvenir, Geschenk |
| 🧴 | Drogerie & Hygiene | Sonnencreme, Shampoo, Zahnpasta |
| 🧺 | Wäscherei | Laundry, Wäsche |
| 🙏 | Trinkgeld | Tip, Trinkgeld |
| 🏧 | Bank- & Automatengebühren | ATM, Gebühr, Fee |
| 📦 | Sonstiges | alles Übrige |

Automatische Zuordnung, offline und in dieser Reihenfolge:
1. Gelernte Regeln aus Korrekturen (Vorrang)
2. Wörterbuch (~400 Begriffe DE/EN/Thai-Umschrift, tippfehlertolerant)
3. Kontext (Uhrzeit, Betragshöhe), sonst „Sonstiges“

Der Vorschlag erscheint beim Tippen als Chip; Antippen ändert ihn und speichert eine Regel.
Eigene Kategorien: Name, Emoji (Vorschläge oder iOS-Emoji-Tastatur), Farbe, Begriffe. Anlegbar in Einstellungen und direkt aus der Schnelleingabe. Nach dem Anlegen anbieten, passende bisherige Ausgaben umzusortieren. Beim Löschen/Zusammenführen Zielkategorie wählen.

## Design

Referenz-Screenshots liegen in `design/` (Übersicht, Schnelleingabe, Tagesliste, Analyse, Salden, Kategorien). Diese genau umsetzen.

- Schrift: Inter (400/500/600/700), selbst gehostet über `@fontsource/inter`, damit sie offline lädt
- Hintergrund `#F4F5F7`, Karten `#FFFFFF`, Text `#111418`, Sekundärtext `#5B6470`, Linien `#E3E6EA` / `#F0F1F3`
- Akzent `#0F766E` (Petrol), dunkle Hero-Karte `#111418` mit Akzent `#5EEAD4`
- Warnung: Hintergrund `#FFF1E6`, Text `#7C2D12` / `#9A3412`; Schulden-Orange `#C2410C`
- Radien: Karten 18 px, Hero 22 px, Buttons 12–16 px, Chips voll rund
- Unten Tab-Leiste: Übersicht, Tage, zentrales schwarzes Plus (Schnelleingabe), Analyse, Salden
- Kategorien zeigen Emoji in getöntem 36-px-Quadrat; Analyse nutzt Farbpunkte
- Keine Verläufe, keine Schatten außer am Plus-Button

### Speicher-Animation „Bon? … Voyage!“ (ca. 2 s)

1. 0–0,45 s: Kassenbon springt mit leichter Drehung herein, „Bon?“ blendet ein.
2. 0,95 s: Bon faltet sich zusammen (schrumpft, dreht, blendet aus).
3. 1,0 s: „… Voyage!“ springt in Petrol auf; 1,1 s: Papierflieger fliegt nach rechts oben davon.
4. 2,1 s: Bestätigungskarte mit Betrag, Kategorie, „dein Anteil“, Buttons „Noch eine“ und „Zur Tagesliste“.

Antippen überspringt zur Bestätigung. Bei `prefers-reduced-motion` nur die Bestätigung. In den Einstellungen abschaltbar.

## Meilensteine

- [x] **M1 Grundgerüst:** Projekt, PWA, Deploy auf GitHub Pages, Dexie-Schema, Reisen und Orte anlegen/bearbeiten, Schnelleingabe mit Ziffernfeld, Tagesliste, Bearbeiten/Löschen, Wechselkurse mit Cache, Speicher-Animation. Ergebnis: auf dem iPhone installierbar.
- [x] **M2 Logik:** Kategorien inkl. Emojis und Auto-Zuordnung, Zeiträume/Tagessätze, Ortsanteile, Aufteilung und Salden, Budget mit Prognose und Warnungen. Vollständige Vitest-Abdeckung der Rechenlogik.
- [x] **M3 Auswertung und Sicherheit:** Analyse (Ring, Tagesbalken, Ortsvergleich, Filter, Mein Anteil/Gruppe, Kennzahlen), Export JSON/CSV, Import, Backup-Erinnerung alle 3 Tage, Papierkorb.
- [ ] **Feinschliff vor M4** (Nutzerwunsch 13.12.2026): erst App „fertig“ machen, dann M4. Kopfzeile ☰ = Reise (Orte, Strecken, Hin-/Rückreise, Budgets), ⚙ = Einstellungen; Strecken, Hin- und Rückreise als Etappen-Liste (beliebig viele, je Etappe Verkehrsmittel, Nummer, Abfahrt, Ankunft, Zwischenstopp-Ort); nächster Meilenstein auf der Übersicht; Einführung als Hinweise in der App.
- [ ] **M4 Gemeinsam:** Firebase-Sync, Einladung per Link, Anmeldung (Apple/Google/E-Mail), Verknüpfung mit Person, „erfasst von“, Privat-Ausgaben bleiben lokal.
- [ ] **Später:** Reisevergleich, Foto vom Beleg, Alltagsmodus mit Monatsbudget und Abos.

## Arbeitsweise

- Pro Meilenstein erst einen kurzen Plan zeigen, dann umsetzen.
- Nach jedem Meilenstein: Tests grün, `npm run build` fehlerfrei, deployen, der Nutzer testet auf dem iPhone.
- Kleine, nachvollziehbare Commits mit deutschen Commit-Nachrichten.
- Bei Unklarheiten fragen statt raten, vor allem bei Rechenregeln.
