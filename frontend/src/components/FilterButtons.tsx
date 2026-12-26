/** Round buttons of which one is on. */
export function FilterButtons<Id extends string>({
  options,
  chosen,
  onChoose,
}: {
  options: { id: Id; label: string }[];
  chosen: Id;
  onChoose: (id: Id) => void;
}) {
  return (
    <div role="group" aria-label="Filter" className="flex flex-wrap gap-2">
      {options.map(({ id, label }) => (
        <button
          key={id}
          type="button"
          aria-pressed={id === chosen}
          onClick={() => onChoose(id)}
          className={`min-h-11 rounded-full border px-4.5 font-semibold ${id === chosen ? "border-ink bg-ink text-(--bg)" : "glass border-fline"}`}
        >
          {label}
        </button>
      ))}
    </div>
  );
}
