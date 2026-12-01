import { existsSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { ACCUEIL_PRELOAD } from "../lib/vitrine/preload.js";

// Accueil v4 (D-400) : la vignette du lieu et les visages de la carte « C'est un match », visibles au premier écran,
// sont préchargés avec la page ; la photo du haut l'est par next/image (priority).
describe("préchargement de l'accueil", () => {
  it("garde la première image de la carte du haut", () => {
    expect(ACCUEIL_PRELOAD[0]).toBe("/vitrine/blocks/proposition-1.webp");
  });

  it("précharge les visages d'Alice et Ben", () => {
    expect(ACCUEIL_PRELOAD).toEqual(expect.arrayContaining(["/vitrine/blocks/proposition-5.webp", "/vitrine/blocks/proposition-6.webp"]));
  });

  it("ne cite que des fichiers présents, sans doublon", () => {
    expect(new Set(ACCUEIL_PRELOAD).size).toBe(ACCUEIL_PRELOAD.length);
    for (const src of ACCUEIL_PRELOAD) expect(existsSync(`public${src}`), src).toBe(true);
  });
});
