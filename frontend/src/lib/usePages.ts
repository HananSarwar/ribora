import { useCallback, useEffect, useState } from "react";

export const PER_PAGE = 20;

/**
 * A list that loads page by page. `load` gets the last item of the page before.
 * A new `load` starts from the beginning, so keep it the same between renders.
 */
export function usePages<Item extends { id: string }>(
  load: (page: { limit: number; after?: string }) => Promise<Item[]>,
) {
  // Undefined until the first page is there.
  const [items, setItems] = useState<Item[]>();
  const [hasMore, setHasMore] = useState(false);
  const [error, setError] = useState<string>();

  useEffect(() => {
    let current = true;
    setItems(undefined);
    setHasMore(false);
    setError(undefined);
    load({ limit: PER_PAGE }).then(
      (page) => {
        if (!current) return;
        setItems(page);
        setHasMore(page.length === PER_PAGE);
      },
      (problem: Error) => current && setError(problem.message),
    );
    return () => {
      current = false;
    };
  }, [load]);

  const loadMore = useCallback(async () => {
    setError(undefined);
    try {
      const page = await load({ limit: PER_PAGE, after: items?.at(-1)?.id });
      setItems((shown = []) => [...shown, ...page]);
      setHasMore(page.length === PER_PAGE);
    } catch (problem) {
      setError((problem as Error).message);
    }
  }, [load, items]);

  return { items, setItems, hasMore, loadMore, error };
}
