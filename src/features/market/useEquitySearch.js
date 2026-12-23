import React, { useEffect, useState } from "react";
import { authorized, base } from "../../api/client";

export function useEquitySearch(equitySearch, query) {
  const [directory, setDirectory] = useState(null);
  const [directoryError, setDirectoryError] = useState(false);
  useEffect(() => {
    if (!equitySearch || directory) return;
    const controller = new AbortController();
    setDirectoryError(false);
    authorized(base + "/equities", { signal: controller.signal })
      .then(async (res) => {
        if (!res.ok) throw Error();
        const rows = await res.json();
        if (!controller.signal.aborted)
          setDirectory(new Map(rows.map((s) => [s.id, s])));
      })
      .catch(() => {
        if (!controller.signal.aborted) setDirectoryError(true);
      });
    return () => controller.abort();
  }, [equitySearch, directory]);
  const term = query.trim().toLowerCase();
  const results = React.useMemo(() => {
    if (!equitySearch || !directory || !term) return null;
    const prefix = [],
      names = [];
    for (const s of directory.values()) {
      if (s.id.toLowerCase().startsWith(term)) prefix.push(s);
      else if (
        s.id.toLowerCase().includes(term) ||
        s.name.toLowerCase().includes(term)
      )
        names.push(s);
    }
    prefix.sort(
      (a, b) => a.id.length - b.id.length || a.id.localeCompare(b.id),
    );
    return prefix.concat(names).slice(0, 60);
  }, [term, equitySearch, directory]);
  return { directory, directoryError, results };
}
