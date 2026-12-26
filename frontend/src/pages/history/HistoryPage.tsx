import { useCallback, useState } from "react";

import { FilterButtons } from "../../components/FilterButtons";
import { Body, Hero } from "../../components/Hero";
import { api, type HistoryFilter } from "../../lib/api";
import { groupByDay } from "../../lib/history";
import { usePages } from "../../lib/usePages";
import { EventRow } from "./EventRow";

const FILTERS: { id: HistoryFilter; label: string }[] = [
  { id: "all", label: "All" },
  { id: "ai", label: "Done by AI" },
  { id: "user", label: "Done by me" },
  { id: "failed", label: "Needs fixing" },
];

export function HistoryPage() {
  const [show, setShow] = useState<HistoryFilter>("all");
  const load = useCallback(
    (page: { limit: number; after?: string }) => api.history({ show, ...page }),
    [show],
  );
  const { items: events, hasMore, loadMore, error } = usePages(load);
  return (
    <>
      <Hero
        crumbs={[{ label: "Home", to: "/" }, { label: "History" }]}
        title="History"
        intro="Everything you and the AI have run, with the settings used. Open it again or run it again with one change."
        vivid
      />
      <Body>
        <FilterButtons options={FILTERS} chosen={show} onChoose={setShow} />
        {groupByDay(events ?? [], new Date()).map(({ day, events: ofDay }) => (
          <section key={day} className="flex flex-col gap-3">
            <h2 className="font-display text-2xl leading-tight font-semibold">{day}</h2>
            <ol className="flex flex-col gap-2.5">
              {ofDay.map((event) => (
                <EventRow key={event.id} event={event} />
              ))}
            </ol>
          </section>
        ))}
        {events?.length === 0 && <p className="text-lg">Nothing here yet.</p>}
        {error && (
          <p role="alert" className="font-semibold text-bad">
            {error}
          </p>
        )}
        {hasMore && (
          <button type="button" onClick={loadMore} className="button-outline glass self-start">
            Show more
          </button>
        )}
      </Body>
    </>
  );
}
