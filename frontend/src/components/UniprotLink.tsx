/** A UniProt ID that opens its entry. */
export function UniprotLink({ accession }: { accession: string }) {
  return (
    <a
      href={`https://www.uniprot.org/uniprotkb/${accession}`}
      target="_blank"
      rel="noreferrer"
      className="text-me underline underline-offset-3"
    >
      {accession}
    </a>
  );
}
