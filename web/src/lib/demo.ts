// Small helpers for everything a visitor can try without an account.

/** A copy in random order (Fisher-Yates). */
export function shuffled<T>(list: T[], random: () => number = Math.random): T[] {
  const out = [...list];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

/** Average marks of one guess when some of the four options are ruled out: +1 if right, −0.5 if wrong. */
export function guessValue(ruledOut: number): number {
  const chance = 1 / (4 - ruledOut);
  return Math.round((chance - (1 - chance) / 2) * 1000) / 1000 + 0; // rounding keeps 0 a clean 0, and "+ 0" turns -0 into 0
}
