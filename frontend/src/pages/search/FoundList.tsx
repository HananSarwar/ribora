import { useState } from "react";
import { Link } from "react-router";

import { StepTitle } from "../../components/Table";
import { MAX_LETTERS } from "../../lib/fasta";
import type { FoundProtein, SearchAnswer } from "../../lib/uniprot";

// The server compares at most this many.
const MOST_CHOSEN = 20;

/** What a search found. Some of it can be chosen to compare. */
export function FoundList({ found, total }: SearchAnswer) {
  const [chosen, setChosen] = useState<string[]>([]);

  function flip(accession: string) {
    setChosen(
      chosen.includes(accession)
        ? chosen.filter((one) => one !== accession)
        : [...chosen, accession],
    );
  }

  return (
    <section aria-label="Results" className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <StepTitle>{total === 1 ? "1 match" : `${total.toLocaleString("en")} matches`}</StepTitle>
          {total > found.length && (
            <p className="text-mut2">
              These are the best {found.length}. Choose a species or a longer name to see fewer.
            </p>
          )}
        </div>
        {chosen.length < 2 ? (
          <p className="text-mut2">Tick two or more to compare them.</p>
        ) : (
          <Link
            to={`/tools/compare?ids=${chosen.join(",")}`}
            className="fill-me flex min-h-12 items-center rounded-[10px] px-5 font-semibold"
          >
            Compare these {chosen.length}
          </Link>
        )}
      </div>
      <ul className="flex flex-col gap-3">
        {found.map((protein) => (
          <FoundRow
            key={protein.accession}
            protein={protein}
            isChosen={chosen.includes(protein.accession)}
            isFull={chosen.length >= MOST_CHOSEN}
            onFlip={() => flip(protein.accession)}
          />
        ))}
      </ul>
    </section>
  );
}

function FoundRow({
  protein: { accession, name, species, gene, letters, job },
  isChosen,
  isFull,
  onFlip,
}: {
  protein: FoundProtein;
  isChosen: boolean;
  isFull: boolean;
  onFlip: () => void;
}) {
  const isTooLong = letters > MAX_LETTERS;
  return (
    <li
      className={`panel glass flex items-start gap-1 p-4 pl-2 ${isChosen ? "border-me!" : ""}`}
    >
      <label
        className="flex size-11 flex-none cursor-pointer items-center justify-center"
        title={isTooLong ? `Too long to compare. The most is ${MAX_LETTERS} letters.` : undefined}
      >
        <input
          type="checkbox"
          aria-label={`Compare ${name} from ${species}`}
          checked={isChosen}
          disabled={isTooLong || (isFull && !isChosen)}
          onChange={onFlip}
          className="size-5 accent-me"
        />
      </label>
      <div className="flex min-w-0 flex-col gap-1 pt-1.5">
        <Link
          to={`/tools/search/${accession}`}
          className="text-[19px] leading-tight font-semibold text-me underline-offset-3 hover:underline"
        >
          {name}
        </Link>
        <p className="text-mut2">
          {[species, gene && `gene ${gene}`, `${letters} letters`, accession]
            .filter(Boolean)
            .join(" · ")}
        </p>
        {job && <p className="line-clamp-2 max-w-[80ch]">{job}</p>}
      </div>
    </li>
  );
}
