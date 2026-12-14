# 🎄 Wer bietet mehr? – Christmas Edition

Zwei Teams mit je drei Spielern, fünf Hauptspiele aus einem Katalog mit 30 Hauptspielen / 150 Kategorien, jeweils fünf Unterrunden, geheime Antwortabgabe, serverseitig bestimmter Zeit-Tiebreaker, automatische Recherche mit Webquellen und Siegerehrung.

## Start: erste Vorschau

1. Lade **alle Dateien** aus diesem Ordner als ZIP herunter, entpacke sie und lade die Dateien einschließlich Unterordner in dein GitHub-Repository hoch (GitHub → **Add file** → **Upload files**).
2. GitHub-Repository → **Settings** → **Pages** → **Build and deployment** → **Deploy from a branch** → **main**, Ordner **/(root)** → **Save**.
3. Anschließend unter `https://gcoberlin.github.io/christmas-gameshow/` testen. Der Link funktioniert erst nach der Veröffentlichung.
4. **Ohne Supabase** synchronisieren verschiedene Tabs **desselben Browsers** (BroadcastChannel/localStorage). Unterschiedliche Geräte sind erst nach Backend-Setup verbunden. Im Vorschau-Modus werden keine Werte erfunden; eine automatische Ergebnisauswertung ist noch nicht möglich.

## Live-Spiel und KI einschalten (Supabase + OpenAI API)

**Achtung:** Die folgende Einrichtung ist noch nicht durchgeführt. Es entsteht ggf. API-Verbrauch. Stelle ein Kostenlimit/Budget ein. Teile niemals geheime Schlüssel.

1. Supabase-Projekt auf [supabase.com](https://supabase.com) erstellen.
2. In **SQL Editor** `supabase/schema.sql` vollständig ausführen. Die Tabelle ist durch RLS abgeschottet; ausschließlich die RPC-Funktionen mit langen Team-/Host-Tokens greifen auf sie zu.
3. In `config.js` `supabaseUrl` (Project URL) und `supabaseKey` (**Publishable/anon key, öffentlich!**) eintragen. **Niemals** Service-Role/Secret Key oder OpenAI-Key in `config.js` oder GitHub hinterlegen.
4. Supabase → **Edge Functions** → neue Function `judge` → Code aus `supabase/functions/judge/index.ts` einfügen und deployen. Für diese Function **Verify JWT deaktivieren**, weil sie den hochzufälligen geheimen Host-Token separat in der Datenbank verifiziert. (In Supabase per Dashboard oder CLI möglich.)
5. Unter Supabase **Edge Function Secrets** `OPENAI_API_KEY` mit deinem *privaten* OpenAI-API-Schlüssel hinterlegen. Optional `OPENAI_MODEL` auf ein Modell mit Websuche stellen (Standard: `gpt-4.1-mini`). Server-Service-Keys stellt Supabase in Edge Functions bereit. Niemals einen Secret Key in den Browser kopieren.
6. Neue `config.js` committen und die Webseite neu laden. **LIVE-MODUS** erscheint oben rechts.
7. Im Host-Browser ein Spiel erstellen; Teams scannen die QR-Codes auf dem Bildschirm. Beide Geräte können jetzt unabhängig ihre Antworten senden. Der Host startet nach beiden Einsendungen die KI-Webrecherche, prüft die Belege und bestätigt das Ergebnis. Die Seite rechnet Punkte, Tiebreaker, Zwischenstände und Gesamtsieger automatisch aus.

### Spielregeln

- Zwei Teams, je 3 Spieler. Die Teams dürfen sich zur Spielerwahl beraten, danach keine Zahl eingeben: Stattdessen einen zur Kategorie passenden Begriff.
- Jedes Team setzt in jedem Hauptspiel alle drei Spieler mindestens einmal ein. Das wird gegen Ende des Hauptspiels erzwungen.
- Nach dem Abschicken ist eine Antwort gesperrt; ungültige Antworten erhalten einen Korrekturversuch, unprüfbare brauchen eine Ersatzantwort.
- Bei gleichen recherchierten Werten erhält das **früher einreichende** Team **+1 Einheit** für die Hauptspielsumme. Erfasst wird die Abgabezeit am Datenbankserver, nicht die Geräteuhr.
- Fünf Werte werden je Hauptspiel addiert. Das Team mit der höheren Summe erhält 1 Hauptspielpunkt; exakter Gleichstand je 0,5.
- Nach 25 Duellen erscheint die große Weihnachts-Siegerehrung.

### Sicherheit und Grenzen

- Die Website ist **eine erste funktionsfähige Implementierung, noch nicht als fertiges Produkt auf drei realen Geräten getestet**. Das Ergebnis des KI-Schiedsrichters muss der Host anhand der tatsächlichen Quellen prüfen.
- Die KI kann trotz Websuche Fehler machen. Fehlen Quellen, wird **unverifiable** angezeigt und keine Zahl frei erfunden.
- GitHub Pages ist nur für die statische Oberfläche zuständig. Datenbank, Zeitmessung und Geheimhaltung der Antworten liegen bei Supabase; OpenAI-API-Zugriff liegt ausschließlich in einer Edge Function.
- Der QR-Link ist ein geheimer Team-Zugang. Nicht öffentlich posten. Der Host-Link bleibt auf dem Host-Gerät gespeichert. Die öffentliche Supabase-URL/Publishable-Key dürfen im Frontend stehen, **niemals** Secret Keys.
- Öffentliche RPC-Funktionen sollten bei größerem Einsatz um Rate-Limits, CAPTCHA für Spielraumerstellung, Aufbewahrungsregeln und Abuse Monitoring ergänzt werden.
- Bei einer ungültigen Antwort ist ein Korrekturversuch vorgesehen. Host kann bei unbelegbarer Antwort eine neue Antwort ermöglichen.
- Automatische Recherche benötigt einen separat eingerichteten, kostenpflichtigen OpenAI-API-Zugang. Ein ChatGPT-Abonnement ersetzt den API-Schlüssel nicht.

## Dateien

- `index.html`, `styles.css`, `catalog.js`, `app.js`, `config.js` — Frontend.
- `supabase/schema.sql` — Tabelle + RPC mit Zugangsprüfung.
- `supabase/functions/judge/index.ts` — API-geschützte Webrecherche.

Das Repo ist komplett statisch; kein npm-Build erforderlich.
