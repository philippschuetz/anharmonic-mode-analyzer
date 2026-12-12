# Changelog

## 1.1.0 (unreleased)

First public release. Changes since 1.0.5, the internal AG version.

### For everyone

- **Examples:** built-in example calculations on the start page, for trying AMA without
  your own Gaussian output.
- **Getting started:** a guide and a glossary under **?**; the start page explains what AMA
  does. The language follows the browser on first start.
- **Clearer messages when a file cannot be read:** ORCA, Q-Chem and NWChem output, binary
  files, `freq=HPModes`, error terminations and truncated logs are each recognised and
  explained.
- **Phase view in 3D:** marks which bonds stretch in phase and which against each other.
  - Readable in a still picture and print-safe: magenta/green, distinguishable in
    greyscale.
  - Optional values on each bond and a pinnable sign anchor for figure series.
  - Displacement arrows show the same half-cycle as the marks.
- **3D stage follows the theme:** a white stage in the light theme, with print colours.
- **PNG export:** optionally without background, with a key strip under the picture and
  larger text for print.
- **Phase pattern as CSV:** the per-bond coefficients behind the phase view.
- **Band and Δ window derived from the data:** it used to be fixed at 1800–2150 cm⁻¹, which
  dropped strongly shifted C–O bands.

### Series and solvent comparison (opt-in, Preferences)

- **Grid:** isomer × solvent per solvation model, with the gas phase as the shared
  reference.
- **Band IDs** that follow the same band across all logs of an isomer.
- **VPT2 resonance comparison**, per band.
- **Trends tab:** band frequency, anharmonicity or Δᵢⱼ against solvent descriptors, with
  fits.
- **Long-format CSV export** (`bands.csv`, `couplings.csv`, `metadata.csv`) for pandas.
- **Isomers are recognised from the structure** when the file name carries no tag: same
  atom order and bonds, geometry within 0.3 Å RMSD. Positional isomers stay apart.
- **Different levels of theory** become separate series.

### Under the hood

- Version number shown in the app and stored in sessions and `metadata.csv`.
- Licence texts of all embedded libraries, in the app and in `THIRD_PARTY_NOTICES.md`.
- Content-Security-Policy without the unused CDN fallback.
- Stale extracted copies of parser and runtime removed from `src/`.
- Tests in `tests/`.
