import { stocks } from "../../../shared/instruments";
import { positionMargin, freshPerp } from "../../../shared/trading";

export function portfolioSnapshot({
  watch,
  id,
  directory,
  feed,
  perps,
  legacy,
  page,
  perp,
  status,
  account,
}) {
  const extraIds = [...new Set([...watch, id])].filter(
    (key) => !stocks.some((s) => s.id === key),
  );
  const extras = extraIds.map(
    (key) => directory?.get(key) || { id: key, name: key },
  );
  const spots = [...stocks, ...extras].map(
    ({ id, name, color = "#34475b" }) => ({
      id,
      name,
      color,
      ...feed?.quotes[id],
    }),
  );
  const hasContract = Object.hasOwn(perps, id);
  const contract = (key) => ({
    id: key,
    name: directory?.get(key)?.name || key,
    color: "#34475b",
    ...stocks.find((s) => s.id === key),
    ...perps[key],
    perp: true,
  });
  const contracts = [
    ...Object.keys(perps)
      .filter((key) => !legacy(key))
      .map(contract),
    ...spots.filter((s) => legacy(s.id)),
  ];
  const all = page === 1 ? contracts : spots;
  const a = all.find((s) => s.id === id) || { id };
  const live = perp ? freshPerp(a) : status === "online" && !!feed;
  const fresh = () =>
    perp
      ? freshPerp(a)
      : live &&
        Date.now() - feed.time < 5000 &&
        Date.now() - Date.parse(a.time) < 60000 &&
        Date.parse(a.time) <= Date.now() + 3000;
  const positions = Object.entries(account.positions)
    .filter(([, pos]) => pos.size)
    .map(([key, pos]) => ({
      id: key,
      ...(pos.perp ? contract(key) : spots.find((s) => s.id === key)),
      ...pos,
    }));
  const priced = positions.every((p) => p.p > 0);
  const pnl = positions.reduce(
    (sum, p) => sum + ((p.p ?? p.avg) - p.avg) * p.size,
    0,
  );
  const margin = positions.reduce((sum, p) => sum + positionMargin(p), 0);
  const balance = account.cash + pnl,
    free = balance - margin;
  return {
    spots,
    hasContract,
    all,
    a,
    live,
    fresh,
    positions,
    priced,
    pnl,
    margin,
    balance,
    free,
  };
}
