import React, { useState } from "react";
import { View } from "react-native";
import { ChevronLeft, ChevronRight } from "lucide-react-native";
import { T, B, row, spread, white, muted } from "../../ui";
import { money, tone, green, red } from "../../ui/format";
import { signed, count, Stat } from "./TradingUI";

export function Ticker({ all, pick, selected }) {
  const [width, resize] = useState(0);
  const [offset, move] = useState(0);
  const cells = Math.max(1, Math.floor((width - 60) / 168));
  const more = all.length > cells;
  const shift = (delta) =>
    move((prev) => (prev + delta + all.length) % all.length);
  const visible = Array.from(
    { length: Math.min(cells, all.length) },
    (_, i) => all[(offset + i) % all.length],
  );
  return (
    <View
      style={{ ...row, minHeight: 28 }}
      onLayout={(e) => resize(e.nativeEvent.layout.width)}
    >
      {more && (
        <B label="Mã trước" on={() => shift(-1)} style={{ padding: 5 }}>
          <ChevronLeft size={17} color={muted} />
        </B>
      )}
      {visible.map((s) => (
        <B
          active={selected === s.id}
          key={s.id}
          on={() => pick(s)}
          style={{ flex: 1, padding: 5, gap: 7, borderRadius: 5 }}
        >
          <T s={12} f="bold" c={selected === s.id ? green : white}>
            {s.id}
          </T>
          <T s={12} c={muted}>
            {money(s.p)}
          </T>
          <T s={12} c={tone(s.change)}>
            {signed(s.change)}%
          </T>
        </B>
      ))}
      {more && (
        <B label="Mã tiếp theo" on={() => shift(1)} style={{ padding: 5 }}>
          <ChevronRight size={17} color={muted} />
        </B>
      )}
    </View>
  );
}
export function Stats({ data }) {
  const high = Math.max(...data.map((b) => b.h)),
    low = Math.min(...data.map((b) => b.l)),
    vol = data.reduce((v, b) => v + b.v, 0);
  return (
    <View style={{ ...spread, gap: 6, flexWrap: "wrap" }}>
      {["Mở cửa", "Cao nhất", "Thấp nhất", "Khối lượng"].map((name, i) => (
        <Stat
          key={name}
          size={12}
          name={name}
          value={i === 3 ? count(vol) : money([data[0].o, high, low][i])}
          color={[white, green, red, white][i]}
        />
      ))}
    </View>
  );
}
