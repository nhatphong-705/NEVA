import React, { useState } from "react";
import { Platform, TextInput, View } from "react-native";
import Constants from "expo-constants";
import * as Notifications from "expo-notifications";
import { ArrowDown, ArrowUp, Bell, Trash2 } from "lucide-react-native";
import { Action, B, T, input, muted, row, spread, tint } from "../../ui";
import { green, red } from "../../ui/format";
import { surface } from "./TradingUI";

function projectId() {
  return (
    process.env.EXPO_PUBLIC_EAS_PROJECT_ID ||
    Constants.easConfig?.projectId ||
    Constants.expoConfig?.extra?.eas?.projectId
  );
}

export default function PriceAlerts({ symbol, quote, portfolio, mutate }) {
  const [target, setTarget] = useState(quote > 0 ? String(quote) : "");
  const [direction, setDirection] = useState("above");
  const [ready, setReady] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const alerts = portfolio.priceAlerts || [];
  const active = alerts.filter((alert) => alert.status === "active");

  async function enable() {
    if (busy) return;
    setBusy(true);
    setError("");
    try {
      if (Platform.OS === "web")
        throw Error("Đăng ký thông báo giá cần ứng dụng iOS hoặc Android.");
      const id = projectId();
      if (!id)
        throw Error(
          "Chưa cấu hình EAS project ID. Hãy thiết lập EXPO_PUBLIC_EAS_PROJECT_ID và tạo development build.",
        );
      if (Platform.OS === "android")
        await Notifications.setNotificationChannelAsync("price-alerts", {
          name: "Cảnh báo giá",
          importance: Notifications.AndroidImportance.HIGH,
          sound: "default",
        });
      let permission = await Notifications.getPermissionsAsync();
      if (permission.status !== "granted")
        permission = await Notifications.requestPermissionsAsync();
      if (permission.status !== "granted")
        throw Error("Bạn chưa cấp quyền nhận thông báo trên thiết bị.");
      const token = await Notifications.getExpoPushTokenAsync({
        projectId: id,
      });
      if (!(await mutate("push-token", { token: token.data })))
        throw Error("Tài khoản đang cập nhật. Hãy thử lại.");
      setReady(true);
    } catch (e) {
      setError(e.message || "Không thể bật thông báo trên thiết bị.");
    } finally {
      setBusy(false);
    }
  }

  async function add() {
    const price = Number(target.replace(/,/g, ""));
    if (!Number.isFinite(price) || price <= 0) {
      setError("Nhập mức giá lớn hơn 0.");
      return;
    }
    if (!ready) {
      setError("Hãy bật thông báo trên thiết bị này trước.");
      return;
    }
    setBusy(true);
    setError("");
    try {
      if (
        !(await mutate("price-alerts", {
          action: "add",
          id: symbol,
          direction,
          target: price,
        }))
      )
        throw Error("Tài khoản đang cập nhật. Hãy thử lại.");
      setTarget(quote > 0 ? String(quote) : "");
    } catch (e) {
      setError(e.message || "Không thể tạo cảnh báo giá.");
    } finally {
      setBusy(false);
    }
  }

  async function remove(alertId) {
    setBusy(true);
    setError("");
    try {
      if (!(await mutate("price-alerts", { action: "remove", alertId })))
        throw Error("Tài khoản đang cập nhật. Hãy thử lại.");
    } catch (e) {
      setError(e.message || "Không thể xóa cảnh báo giá.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <View style={surface}>
      <View style={{ ...row, gap: 8 }}>
        <Bell color={green} size={18} />
        <T f="bold" s={17}>
          Cảnh báo giá · {symbol}
        </T>
      </View>
      <T s={12} c={muted}>
        Theo dõi giá cổ phiếu khi ứng dụng đóng. Máy chủ kiểm tra khoảng 30
        giây/lần; cần khóa Alpaca và EAS development build. Expo Go không hỗ trợ
        push từ xa trên Android.
      </T>
      {!ready ? (
        <Action
          title={busy ? "Đang bật…" : "Bật thông báo trên thiết bị này"}
          on={busy ? undefined : enable}
        />
      ) : (
        <T s={12} c={green}>
          Thiết bị này đã đăng ký nhận thông báo.
        </T>
      )}
      <View style={{ ...row, gap: 7, flexWrap: "wrap" }}>
        <TextInput
          accessibilityLabel="Mức giá cảnh báo"
          value={target}
          onChangeText={setTarget}
          keyboardType="decimal-pad"
          placeholder="Mức giá (USD)"
          placeholderTextColor={muted}
          style={{ ...input, flex: 1, minWidth: 120 }}
        />
        {["above", "below"].map((item) => {
          const Icon = item === "above" ? ArrowUp : ArrowDown;
          return (
            <B
              key={item}
              active={direction === item}
              on={() => setDirection(item)}
              style={{ backgroundColor: direction === item ? tint : undefined }}
            >
              <Icon size={15} color={direction === item ? green : muted} />
              <T s={12} c={direction === item ? green : muted}>
                {item === "above" ? "Từ mức trở lên" : "Từ mức trở xuống"}
              </T>
            </B>
          );
        })}
      </View>
      <B
        active
        on={busy || !ready ? undefined : add}
        style={{ alignSelf: "flex-start", backgroundColor: tint }}
      >
        <T c={green} f="bold">
          {busy ? "Đang lưu…" : "Tạo cảnh báo"}
        </T>
      </B>
      {!!error && (
        <T c={red} s={12}>
          {error}
        </T>
      )}
      {!active.length &&
      !alerts.some((alert) => alert.status === "triggered") ? (
        <T c={muted} s={13}>
          Chưa có cảnh báo giá.
        </T>
      ) : (
        alerts.slice(0, 20).map((alert) => (
          <View
            key={alert.id}
            style={{
              ...spread,
              borderTopWidth: 1,
              borderColor: "#263345",
              paddingTop: 9,
              gap: 8,
            }}
          >
            <View style={{ flex: 1, gap: 3 }}>
              <T s={13} f="bold">
                {alert.symbol} {alert.direction === "above" ? "≥" : "≤"} $
                {Number(alert.target).toLocaleString("en-US")}
              </T>
              <T s={11} c={alert.status === "active" ? green : muted}>
                {alert.status === "active"
                  ? "Đang bật"
                  : "Đã kích hoạt" +
                    (alert.triggeredPrice
                      ? " · $" +
                        Number(alert.triggeredPrice).toLocaleString("en-US")
                      : "")}
              </T>
            </View>
            <B
              label="Xóa cảnh báo"
              on={busy ? undefined : () => remove(alert.id)}
              style={{ padding: 5 }}
            >
              <Trash2 size={15} color={red} />
            </B>
          </View>
        ))
      )}
    </View>
  );
}
