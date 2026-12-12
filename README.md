# Anharmonic Mode Analyzer (AMA)

*Deutsch weiter unten.*

AMA reads Gaussian 09/16 frequency calculations and shows what the normal modes do:

- an animated 3D structure with displacement arrows and a phase view, which shows which
  bonds stretch together and which against each other, also in a still picture;
- IR spectra (harmonic and VPT2);
- the anharmonicity (Δ) matrix and predicted 2D-IR cross peaks;
- a comparison across several molecules, or of one molecule in several solvents.

It is developed in AG Horch at Freie Universität Berlin.

## Use

1. Download `AMA-vX.Y.Z.html` (one file, no installation).
2. Open it in a current browser (Chrome, Edge, Firefox, Safari) by double-clicking it.
3. Drop Gaussian `.log`/`.out` files on the window. No output at hand? Start with one of
   the built-in examples.

Supported input:

- `freq`
- `freq=anharm` (VPT2)
- `opt`
- `opt=modredundant` scans
- single points

The tabs adapt to what a file contains. **Getting started** and a glossary are under the
**?** button.

**Your data stay on your computer.** Everything runs in the browser. AMA makes no network
requests, and log files are never uploaded. Sessions are kept either in the browser's
local storage or as an `.amaz.json` file that you save yourself. That file contains the
original log text, so it opens in any later AMA version.

**Values are read, not corrected.** AMA shows what Gaussian printed and applies no scaling
factors. The analysis parameters are saved with each session, and **About → Copy methods
text** writes a paragraph for a methods section.

## Citing

Please cite the version you used. See `CITATION.cff`, or use the **Copy methods text**
button in the app.

## License

See `LICENSE`. AMA embeds React, 3Dmol.js and Recharts, among others. Their notices are in
`THIRD_PARTY_NOTICES.md` and inside the app (Preferences → About).

## Development

The whole app is `src/index.html`: one file, no build step. How it is organised, how to
edit it and how to test it is described in `CLAUDE.md`. Tests are in `tests/`.

---

## Deutsch

AMA liest Gaussian-09/16-Frequenzrechnungen und zeigt, was die Normalmoden tun:

- animierte 3D-Struktur mit Auslenkungspfeilen und Phasenansicht; sie zeigt, welche
  Bindungen gleichphasig und welche gegenphasig schwingen, auch im Standbild;
- IR-Spektren (harmonisch und VPT2);
- die Anharmonizitäts-(Δ-)Matrix und vorhergesagte 2D-IR-Kreuzpeaks;
- einen Vergleich über mehrere Moleküle oder über ein Molekül in mehreren Lösungsmitteln.

Entwickelt in der AG Horch, Freie Universität Berlin.

**Benutzung:**

1. `AMA-vX.Y.Z.html` herunterladen.
2. Per Doppelklick in einem aktuellen Browser öffnen.
3. Gaussian-`.log`/`.out`-Dateien ins Fenster ziehen, oder eines der eingebauten
   Beispiele laden.

„Erste Schritte“ und ein Glossar stehen unter **?**.

**Daten bleiben auf dem Rechner.** Alles läuft im Browser. Es gibt keine
Netzwerkzugriffe, Logdateien werden nie hochgeladen.

**Zitieren:** siehe `CITATION.cff` oder **Über → Methodenangaben kopieren** in der App.
