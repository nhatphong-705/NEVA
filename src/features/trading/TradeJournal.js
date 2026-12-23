import React, { useState } from "react";
import { TextInput, View } from "react-native";
import { BookOpen, Trash2 } from "lucide-react-native";
import { B, T, input, muted, row, spread } from "../../ui";
import { green, red } from "../../ui/format";
import { surface } from "./TradingUI";

export function TradeJournal({ store, account }) {
  const [draft, setDraft] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const latest = account.history[0];

  async function save() {
    const text = draft.trim();
    if (!text || busy) return;
    setBusy(true);
    setError("");
    try {
      await store.replace(
        [
          {
            id: String(Date.now()),
            symbol: latest?.id || "",
            tradeTime: latest?.time || null,
            createdAt: Date.now(),
            text,
          },
          ...store.items,
        ].slice(0, 100),
      );
      setDraft("");
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  }

  async function remove(id) {
    setError("");
    try {
      await store.replace(store.items.filter((entry) => entry.id !== id));
    } catch (e) {
      setError(e.message);
    }
  }

  return (
    <View style={surface}>
      <View style={{ ...row, gap: 8 }}>
        <BookOpen size={18} color={green} />
        <T f="bold" s={17}>
          Nhật ký giao dịch
        </T>
      </View>
      <T s={12} c={muted}>
        {latest
          ? "Ghi chú sẽ gắn với giao dịch gần nhất: " +
            latest.id +
            ". Chỉ lưu trên thiết bị này."
          : "Chưa có giao dịch. Bạn vẫn có thể lưu ghi chú cá nhân trên thiết bị này."}
      </T>
      <TextInput
        accessibilityLabel="Ghi chú nhật ký giao dịch"
        multiline
        maxLength={1200}
        placeholder="Kế hoạch, lý do vào lệnh hoặc điều cần rút kinh nghiệm…"
        placeholderTextColor={muted}
        value={draft}
        onChangeText={setDraft}
        style={{ ...input, minHeight: 84, textAlignVertical: "top" }}
      />
      <B
        active
        on={busy || store.loading || !draft.trim() ? undefined : save}
        style={{ alignSelf: "flex-start" }}
      >
        <T c={green} f="bold">
          {busy ? "Đang lưu…" : "Lưu ghi chú"}
        </T>
      </B>
      {(error || store.error) && (
        <T c={red} s={12}>
          {error || store.error}
        </T>
      )}
      {store.loading ? (
        <T c={muted} s={13}>
          Đang tải nhật ký…
        </T>
      ) : (
        store.items.slice(0, 5).map((entry) => (
          <View
            key={entry.id}
            style={{
              ...spread,
              alignItems: "flex-start",
              borderTopWidth: 1,
              borderColor: "#263345",
              paddingTop: 10,
              gap: 10,
            }}
          >
            <View style={{ flex: 1, gap: 5 }}>
              <T s={11} c={muted}>
                {entry.symbol ? entry.symbol + " · " : ""}
                {new Date(entry.createdAt).toLocaleString("vi-VN")}
              </T>
              <T s={13} style={{ lineHeight: 20 }}>
                {entry.text}
              </T>
            </View>
            <B
              label="Xóa ghi chú"
              on={() => remove(entry.id)}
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
