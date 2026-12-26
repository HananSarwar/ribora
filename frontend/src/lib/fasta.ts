import type { Item } from "./api";

/** The server has the same limits. */
const MAX_SEQUENCES = 20;
const MAX_LETTERS = 1500;

// UniProt IDs always hold a digit, so letters of a sequence never look like one.
const UNIPROT_ID = /^([OPQ][0-9][A-Z0-9]{3}[0-9]|[A-NR-Z][0-9]([A-Z][A-Z0-9]{2}[0-9]){1,2})$/i;

type Entry = { id: string } | { name: string; letters: string };

export type Reading = {
  items: Item[];
  /** What to change before this can run. */
  problem?: string;
  /** Text with the problem taken out, and the name of the button that does it. */
  fix?: { label: string; text: string };
};

/** Read sequences written as ">name" and letters, and UniProt IDs on their own line. */
export function read(text: string): Reading {
  const stop = (problem: string, label?: string, entries?: Entry[]): Reading => ({
    items: [],
    problem,
    fix: label && entries ? { label, text: write(entries) } : undefined,
  });

  const entries: Entry[] = [];
  let open: { name: string; letters: string } | undefined;
  for (const raw of text.split(/\r\n|\r|\n/)) {
    const line = raw.trim();
    const words = line.split(/[\s,;]+/).filter(Boolean);
    if (words.length === 0) continue;
    if (line.startsWith(">")) {
      open = { name: line.slice(1).trim() || "unnamed", letters: "" };
      entries.push(open);
    } else if (words.every((word) => UNIPROT_ID.test(word))) {
      // A name right above an ID is not needed: UniProt knows the name.
      if (open && !open.letters) entries.pop();
      open = undefined;
      entries.push(...words.map((word) => ({ id: word.toUpperCase() })));
    } else if (open) {
      // "-" and "." are gaps from an older alignment.
      open.letters += line.replace(/[\s.-]/g, "").toUpperCase();
    } else if (/^\w*\d\w*$/.test(line)) {
      return stop(`${shorten(line)} is not a UniProt ID. An ID looks like P01308.`);
    } else if (entries.length === 0) {
      return stop("The first line needs a name. Start it with > like >Human.");
    } else {
      return stop(`${shorten(line)} needs a name above it. Start it with > like >Human.`);
    }
  }
  if (entries.length === 0) return stop("Paste your sequences, or press Use example.");

  const seen = new Set<string>();
  for (const entry of entries) {
    const others = entries.filter((other) => other !== entry);
    if ("id" in entry) {
      if (seen.has(entry.id)) return stop(`${entry.id} is there twice.`, "Remove one", others);
      seen.add(entry.id);
      continue;
    }
    const name = shorten(readName(entry.name));
    const letters = entry.letters.replace(/\*$/, "");
    if (!letters) return stop(`${name} has no letters under its name.`, `Leave out ${name}`, others);
    const wrong = /[^A-Z]/u.exec(letters);
    if (wrong) {
      const clean = { name: entry.name, letters: letters.replace(/[^A-Z]/gu, "") };
      return stop(
        `${name} has a character that is not a letter: ${wrong[0]}`,
        "Remove it for me",
        entries.map((other) => (other === entry ? clean : other)),
      );
    }
    if (letters.length > MAX_LETTERS) {
      return stop(`${name} has ${letters.length} letters. The most we can take is ${MAX_LETTERS}.`);
    }
  }
  if (entries.length < 2) return stop("Add at least one more sequence to compare.");
  if (entries.length > MAX_SEQUENCES) {
    return stop(`These are ${entries.length} sequences. The most we can take is ${MAX_SEQUENCES}.`);
  }
  return {
    items: entries.map((entry) =>
      "id" in entry
        ? { accession: entry.id }
        : { name: readName(entry.name), residues: entry.letters },
    ),
  };
}

/** The opposite of `read`. */
export function write(entries: Entry[]): string {
  return entries
    .map((entry) => ("id" in entry ? entry.id : `>${entry.name}\n${entry.letters}`))
    .join("\n");
}

function readName(header: string): string {
  // Downloaded from UniProt: "sp|P01308|INS_HUMAN Insulin OS=Homo sapiens ...".
  const uniprot = /^(?:sp|tr)\|[^|]*\|(\S+)/.exec(header);
  return uniprot ? uniprot[1]! : header.replaceAll("_", " ").trim().slice(0, 100) || "unnamed";
}

function shorten(text: string): string {
  return text.length > 24 ? `${text.slice(0, 23)}…` : text;
}
