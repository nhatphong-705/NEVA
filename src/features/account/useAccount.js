import React, { useState, useEffect } from "react";
import { api } from "../../api/client";

export function useAccount(user) {
  const [portfolio, update] = useState(user),
    [ready, start] = useState(true);
  const { account, watch, version } = portfolio;
  const writing = React.useRef(false);
  async function mutate(route, body) {
    if (writing.current) return;
    writing.current = true;
    start(false);
    try {
      const next = await api(route, { ...body, version });
      update(next);
      return next;
    } catch (e) {
      if (e.status === 409) update(await api("me"));
      throw e;
    } finally {
      writing.current = false;
      start(true);
    }
  }
  const hasPerps = Object.values(account.positions).some(
    (p) => p.size && p.perp,
  );
  useEffect(() => {
    if (!hasPerps) return;
    const timer = setInterval(async () => {
      if (writing.current) return;
      try {
        const next = await api("me");
        update((old) => (next.version > old.version ? next : old));
      } catch {}
    }, 4000);
    return () => clearInterval(timer);
  }, [hasPerps]);
  return { portfolio, account, watch, ready, mutate };
}
