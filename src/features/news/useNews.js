import { useEffect, useState } from "react";
import { readNews } from "../../api/news";
export function useNews() {
  const [data, set] = useState({ items: [], loading: true });
  const [version, refresh] = useState(0);
  useEffect(() => {
    let active = true,
      timer;
    async function load() {
      let delay = 60000;
      try {
        const next = await readNews("");
        if (!active) return;
        set(next);
        if (next.translating) delay = 5000;
      } catch {
        if (!active) return;
        set((prev) => ({ ...prev, stale: true, loading: false }));
        delay = 20000;
      }
      timer = setTimeout(load, delay);
    }
    load();
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [version]);
  return { ...data, refresh: () => refresh((n) => n + 1) };
}
