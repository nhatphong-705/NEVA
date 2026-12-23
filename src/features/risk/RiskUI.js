import React from "react";
import { View } from "react-native";
import { T, row, spread, box, white, muted, border } from "../../ui";
import { green, red } from "../../ui/format";

const amber = "#ffc367";
const card = { ...box, borderRadius: 12, padding: 16, gap: 15 },
  rule = { borderTopWidth: 1, borderColor: border, paddingTop: 12 };
const fmt = (n) => n.toFixed(6);
const signed = (n) => (n > 0 ? "+" : "") + fmt(n);
function Heading({ icon: Icon, title, children }) {
  return (
    <View style={{ ...spread, flexWrap: "wrap", gap: 8 }}>
      <View style={{ ...row, gap: 8 }}>
        <Icon color={green} size={18} />
        <T s={16} f="bold">
          {title}
        </T>
      </View>
      {children}
    </View>
  );
}
function Pair({ name, value, color = white }) {
  return (
    <View style={{ ...spread, gap: 6, flexWrap: "wrap" }}>
      <T s={13} c={muted}>
        {name}
      </T>
      <T s={14} c={color} f="bold">
        {value}
      </T>
    </View>
  );
}
const money = (n) => (Number.isFinite(n) ? n.toFixed(2) : "—");
const pct = (q) =>
  Number.isFinite(q.change)
    ? (q.change > 0 ? "+" : "") + money(q.change) + "%"
    : "—";
const shade = (q) => (q.change > 0 ? green : q.change < 0 ? red : muted);
export { amber, card, rule, fmt, signed, Heading, Pair, money, pct, shade };
