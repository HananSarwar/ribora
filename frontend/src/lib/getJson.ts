/** An answer from a public database, or null if it does not have this. */
export async function getJson<Answer>(
  url: string,
  database: string,
  signal: AbortSignal,
  /** Gets what came along with the answer. */
  onHeaders?: (headers: Headers) => void,
): Promise<Answer | null> {
  let response: Response;
  try {
    response = await fetch(url, { signal });
  } catch (problem) {
    if (signal.aborted) throw problem;
    throw new Error(`${database} did not answer. Check your internet and try again.`);
  }
  if (response.status === 404) return null;
  if (!response.ok) throw new Error(`${database} is busy right now. Please try again in a minute.`);
  onHeaders?.(response.headers);
  try {
    return (await response.json()) as Answer;
  } catch (problem) {
    if (signal.aborted) throw problem;
    throw new Error(`${database} sent an answer we could not read.`);
  }
}
