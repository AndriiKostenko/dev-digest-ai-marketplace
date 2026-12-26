import { useEffect, useState } from "react";
import { BASE } from "../site.config.ts";
import { createSearch } from "../search/engine.ts";

type Search = ReturnType<typeof createSearch>;

let loaded: Search | undefined;
let loading: Promise<Search> | undefined;

async function load() {
  // Pages lets browsers reuse files for 10 minutes. After a deploy, old data would then meet a new page.
  const response = await fetch(`${BASE}search.json`, { cache: "no-cache" });
  if (!response.ok) throw new Error(`search.json: ${response.status}`);
  return (loaded = createSearch(await response.json()));
}

/** Loads the search data once per visit. Until then `search` is undefined. */
export function useSearch() {
  const [search, setSearch] = useState<Search | undefined>(() => loaded);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    if (search) return;
    loading ??= load();
    loading.then(
      (result) => setSearch(() => result),
      () => {
        // The next visit to the page tries again.
        loading = undefined;
        setFailed(true);
      },
    );
  }, [search]);

  return { search, failed };
}
