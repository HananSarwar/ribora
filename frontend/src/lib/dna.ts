const PAIRS: Record<string, string> = { A: "T", T: "A", G: "C", C: "G" };
const BASES = "TCAG";
/** The standard genetic code: amino acids for TTT, TTC, TTA, TTG, TCT and so on. */
const AMINO_ACIDS = "FFLLSSSSYY**CC*WLLLLPPPPHHQQRRRRIIIMTTTTNNKKSSRRVVVVAAAADDEEGGGG";

/** Capital letters without spaces, or null if something else than A, T, G and C is in it. */
export function cleanDna(text: string): string | null {
  const dna = text.replace(/\s/g, "").toUpperCase();
  return /^[ATGC]+$/.test(dna) ? dna : null;
}

/** Per cent of the letters that are G or C, with one decimal. */
export function gcContent(dna: string): number {
  const count = dna.replace(/[AT]/g, "").length;
  return Math.round((1000 * count) / dna.length) / 10;
}

export function reverseComplement(dna: string): string {
  return [...dna]
    .toReversed()
    .map((base) => PAIRS[base])
    .join("");
}

/** The protein, read from the first letter. "*" is a stop. Letters left at the end do not count. */
export function translate(dna: string): string {
  let protein = "";
  for (let i = 0; i + 3 <= dna.length; i += 3) {
    const codon = dna.slice(i, i + 3);
    const [first, second, third] = [...codon].map((base) => BASES.indexOf(base));
    protein += AMINO_ACIDS[16 * first! + 4 * second! + third!];
  }
  return protein;
}
