import React from "react";
import { View, Text, Pressable, Platform } from "react-native";
import Svg, { Path, Rect } from "react-native-svg";
import { ArrowUpRight, ArrowDownRight } from "lucide-react-native";
import { green, tone } from "./format";
import logos from "./logos.json";
const bg = "#0b1018",
  panel = "#121a25",
  border = "#24303e",
  white = "#f2f6fa",
  muted = "#99a9be",
  tint = "#193737";
const row = { flexDirection: "row", alignItems: "center" },
  spread = { ...row, justifyContent: "space-between" },
  box = {
    backgroundColor: panel,
    borderWidth: 1,
    borderColor: "#202b39",
    borderRadius: 17,
  },
  input = {
    color: white,
    fontSize: 16,
    fontFamily: "medium",
    padding: 12,
    backgroundColor: bg,
    borderRadius: 9,
    borderColor: border,
    borderWidth: 1,
  };
function T({ children, s = 14, c = white, f = "medium", style }) {
  return (
    <Text
      style={[
        { color: c, fontFamily: f, fontSize: s, fontVariant: ["tabular-nums"] },
        style,
      ]}
    >
      {children}
    </Text>
  );
}
function B({ children, on, style, label, active = false }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={on}
      style={({ hovered, pressed, focused }) => [
        {
          ...row,
          justifyContent: "center",
          gap: 7,
          borderRadius: 8,
          padding: 8,
        },
        active && { backgroundColor: tint },
        style,
        hovered && { opacity: 0.86 },
        pressed && { opacity: 0.7 },
        focused && Platform.OS === "web" && { outlineColor: green },
      ]}
    >
      {children}
    </Pressable>
  );
}
function Logo({ a, size = 36 }) {
  const color =
    {
      AMZN: "#141820",
      GOOGL: "#4285f4",
      META: "#0866ff",
      NFLX: "#e50914",
      AAPL: "#121419",
    }[a.id] || white;
  return (
    <View
      style={{
        width: size,
        height: size,
        borderRadius: size / 2,
        backgroundColor: a.color,
        alignItems: "center",
        justifyContent: "center",
      }}
    >
      {logos[a.id] ? (
        <Svg width={size * 0.63} height={size * 0.63} viewBox="0 0 24 24">
          {a.id === "MSFT" ? (
            ["#f25022", "#7fba00", "#00a4ef", "#ffb900"].map((fill, i) => (
              <Rect
                key={fill}
                x={(i % 2) * 12.5}
                y={i > 1 ? 12.5 : 0}
                width={11.5}
                height={11.5}
                fill={fill}
              />
            ))
          ) : (
            <Path d={logos[a.id]} fill={color} />
          )}
        </Svg>
      ) : (
        <T s={11} c={a.id === "PLTR" ? bg : white}>
          {a.id.slice(0, 3)}
        </T>
      )}
    </View>
  );
}
function Change({ a, pill = false }) {
  if (!Number.isFinite(a.change)) return <T c={muted}>—</T>;
  const color = tone(a.change),
    Up = a.change >= 0 ? ArrowUpRight : ArrowDownRight;
  return (
    <View
      style={{
        ...row,
        gap: 2,
        ...(pill
          ? {
              backgroundColor: color + "18",
              borderRadius: 7,
              paddingVertical: 5,
              minWidth: 72,
              justifyContent: "center",
            }
          : {}),
      }}
    >
      {!pill && <Up size={15} color={color} />}
      <T s={13} f="bold" c={color}>
        {a.change >= 0 ? "+" : ""}
        {a.change.toFixed(2)}%
      </T>
    </View>
  );
}
function Action({ title, on, color = green }) {
  return (
    <B
      on={on}
      style={{
        backgroundColor: color,
        paddingVertical: 12,
        paddingHorizontal: 16,
        borderRadius: 10,
      }}
    >
      <T c={bg} f="heavy">
        {title}
      </T>
    </B>
  );
}
export {
  T,
  B,
  Logo,
  Action,
  Change,
  row,
  spread,
  box,
  input,
  bg,
  white,
  muted,
  border,
  panel,
  tint,
};
