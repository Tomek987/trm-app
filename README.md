# TRM

Umsatz, Provision und Bestand als Offline-Web-App. Alle Daten bleiben auf dem Gerät.

## Stand
- Zugangscode mit 4 Ziffern (Sperrbildschirm, keine Verschlüsselung der Daten)
- Einträge mit automatischer Provision, Entwurf wird bei jeder Eingabe gespeichert
- Kundennummern statt Namen, fortlaufend ab 0001
- Eingabe brutto, Versicherungsteuer je Sparte wird herausgerechnet
- Bei Sach: Art wählen (Hausrat, Wohngebäude, Feuer) für die passende Steuer
- Sondersätze je Gesellschaft und Sparte, Vorschlagsliste mit Versicherern
- Provision bei einzelnen Verträgen frei eintragbar
- Übersicht pro Monat und Jahr, Bestand gesamt und je Sparte
- Sätze in der App änderbar, alte Einträge behalten ihren Satz
- Provisionsziele für Monat und Jahr, Vergleich zum Vorzeitraum
- Verlauf der zwölf Monate als Diagramm und Tabelle
- Backup als JSON-Datei, Export als Excel-Datei

Später: Stornoreserve, Staffeln, Bestandsprovision

## Für Entwickler
```
npm install
npm test
npm run dev
npm run build
```
`npm run build` erzeugt den Ordner `docs/`, den GitHub Pages veröffentlicht. Nach jeder Änderung neu bauen und mit committen.
