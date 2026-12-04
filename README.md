# Weihnachtskaraoke — „Weihnachten im Büro“

Mobiler Karaoke-Player für **Weihnachten im Büro** von Plankton.

**Live:** https://343max.github.io/karaoke-weihnachten/

- Zwei Stems (Instrumental + Gesang), Crossfader mit drei Rastpunkten: Instrumental / Mix / Gesang
- Songtext läuft synchron mit, Wort für Wort hervorgehoben
- Play/Pause, Scrubber, 15 Sekunden zurück, von vorne starten
- Festliches Theme, Schnee, `prefers-reduced-motion` respektiert

## Starten

```bash
bun install
bun run dev --host        # dann http://<mac-ip>:5173 auf dem Handy öffnen
```

Für einen statischen Build:

```bash
bun run build             # → dist/
bun run preview --host
```

`dist/` ist komplett statisch und lässt sich überall hosten.

## Aufbau

```
public/
  audio/instrumental.mp3   192 kbps, Demucs-Stem ohne Gesang
  audio/vocals.mp3         192 kbps, nur Gesang (für den Crossfader)
  lyrics.json              Zeilen + Wort-Timings
src/
  App.tsx                  Layout, Lyrics-Ansicht, Controls
  useKaraoke.ts            Web-Audio-Engine (zwei Buffer, Gain-Crossfade)
  lyrics.ts                Typen, Laden, aktive Zeile
  components/Snow.tsx      Schnee-Canvas
assets/source/             WAV-Stems, YouTube-Auto-Captions (Rohmaterial)
assets/transcription/      Whisper-Rohtranskript
```

### Wie der Crossfader funktioniert

Beide Stems werden mit demselben `AudioContext`-Takt gestartet und laufen
sample-genau synchron. Der Fader regelt zwei `GainNode`s mit einer
Equal-Power-Kurve (`sin`/`cos`), damit die Lautstärke in der Mitte nicht
einbricht. Die Mitte hat einen weichen Rastpunkt (±0,04), damit sich
„Mix“ (50/50) exakt treffen lässt: links nur Instrumental (Karaoke), rechts
das Original mit Gesang.

### Songtext

Das Video hat keine Untertitel von Hand, nur YouTube-Auto-Captions. Die sind
für Gesang unbrauchbar („Pam keiner im Büro“), deshalb wurde der isolierte
Vocal-Stem neu transkribiert:

```bash
uvx --python 3.12 --from mlx-whisper mlx_whisper assets/source/vocals.wav \
  --model ~/Models/whisper-large-v3-turbo --language de \
  --word-timestamps True --output-format json --output-dir assets/transcription
```

Das Rohergebnis liegt in `assets/transcription/vocals.json`. Daraus wurde
`public/lyrics.json` gebaut und von Hand nachgearbeitet: Zeilen umgebrochen,
klare ASR-Fehler korrigiert (`Batch-Datei`, `Tatort-Tour`), Ausreißer und
Halluzinationen am Ende entfernt.

`public/lyrics.json` ist die einzige Quelle für den Text — jede Zeile hat
`start`, `end`, `text` und `words[]`. Timings dort direkt anpassen, kein
Rebuild nötig (Vite liefert die Datei aus `public/`).

Bekannte Unsicherheiten: einige Zeilen sind ASR-Näherungen (z. B. „Für meinen
Schiss danach“, „Ja darf ich, kann ich nicht leiden“). Wer den Songtext genau
kennt, kann sie in `lyrics.json` überschreiben — die Wort-Timings bleiben
dabei erhalten.
