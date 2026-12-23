import { Platform, NativeModules, TurboModuleRegistry } from "react-native";
const source =
  Platform.OS === "web" ? null : TurboModuleRegistry.get("SourceCode");
const script =
  source?.getConstants?.()?.scriptURL ?? NativeModules.SourceCode?.scriptURL;
const host =
  Platform.OS === "web"
    ? window.location.hostname
    : script?.match(/^https?:\/\/([^:/]+)/)?.[1];
export const base = (
  process.env.EXPO_PUBLIC_MARKET_URL ||
  (Platform.OS === "web" &&
  (!__DEV__ ||
    window.location.protocol === "https:" ||
    window.location.port === "8787")
    ? window.location.origin
    : "http://" + (host || "127.0.0.1") + ":8787")
).replace(/\/$/, "");
let token = "",
  expire;
export function session(value, onExpire) {
  token = value;
  expire = onExpire;
}
export function protocols() {
  return ["neva", token];
}
export async function authorized(url, opts = {}) {
  const current = token;
  const res = await fetch(url, {
    ...opts,
    headers: {
      ...opts.headers,
      ...(current ? { Authorization: "Bearer " + current } : {}),
    },
  });
  if (res.status === 401 && current && current === token) expire?.();
  return res;
}
export async function api(route, data) {
  const r = await authorized(
    base + "/api/" + route,
    data
      ? {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(data),
        }
      : {},
  );
  const value = await r.json().catch(() => null);
  if (!value)
    throw Object.assign(
      Error("Máy chủ không trả về dữ liệu NEVA (HTTP " + r.status + ")."),
      { status: r.status },
    );
  if (!r.ok)
    throw Object.assign(Error(value.message || "Không thể xử lý yêu cầu."), {
      status: r.status,
    });
  return value;
}
