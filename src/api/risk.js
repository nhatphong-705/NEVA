import { authorized, base } from "./client";
const riskBase = (process.env.EXPO_PUBLIC_RISK_URL || base).replace(/\/$/, "");
export function getPriceHistory(symbol, period, signal) {
  return authorized(riskBase + "/" + symbol + "/" + period, { signal }).then(
    (response) => (response.ok ? response.json() : Promise.reject()),
  );
}
export async function requestAnalysis(url, method) {
  const response = await authorized(riskBase + "/risk/jobs/" + url, {
    method,
  });
  const data = await response.json();
  if (!response.ok)
    throw Error(data.message || "Không thể kết nối dịch vụ phân tích.");
  return data;
}
