export const green = "#46E1BC",
  red = "#FF687F";
export const money = (n) =>
  !Number.isFinite(n)
    ? "—"
    : n.toLocaleString("en-US", {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
      });
export const tone = (n) => (n >= 0 ? green : red);
