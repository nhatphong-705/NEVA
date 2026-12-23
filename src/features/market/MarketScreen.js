import React, { useState } from "react";
import { View, ScrollView } from "react-native";
import {
  Star,
  ArrowUpDown,
  ArrowDown,
  ArrowUp,
  ArrowUpRight,
} from "lucide-react-native";
import {
  B,
  T,
  Logo,
  Change,
  row,
  spread,
  box,
  white,
  muted,
  border,
  tint,
} from "../../ui";
import { green, red, money, tone } from "../../ui/format";

const surface = { ...box, borderRadius: 12 };
const signed = (n) => (n > 0 ? "+" : "") + money(n);
function daily(s) {
  const stats = s.session;
  const prev = s.p / (1 + s.change / 100);
  return { ...s, ...stats, prev, delta: s.p - prev };
}
function Funds({ funds, id, pick, w }) {
  const width = Math.min(1800, w);
  return (
    <View style={{ ...surface, overflow: "hidden" }}>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={{ flexGrow: 1 }}
      >
        {funds.map((s, i) => (
          <B
            key={s.id}
            label={"Xem " + s.id}
            on={() => pick(s)}
            style={{
              ...spread,
              borderRadius: 0,
              flex: 1,
              backgroundColor: s.id === id ? tint : undefined,
              borderLeftWidth: i ? 1 : 0,
              borderColor: border,
              paddingHorizontal: 15,
              paddingVertical: 12,
              minWidth: 229,
            }}
          >
            <View style={{ gap: 5 }}>
              <View style={{ ...row, gap: 7 }}>
                <T f="bold" s={13}>
                  {s.id}
                </T>
                <T s={12} c={muted}>
                  {s.name.replace(" ETF", "")}
                </T>
              </View>
              <View style={{ ...row, gap: 8 }}>
                <T s={17} f="bold">
                  {money(s.p)}
                </T>
                <Change a={s} />
              </View>
            </View>
            <ArrowUpRight color={muted} size={18} />
          </B>
        ))}
      </ScrollView>
    </View>
  );
}
function Heat({ stocks, id, pick, stack, w }) {
  const up = stocks.filter((s) => s.change > 0).length,
    down = stocks.filter((s) => s.change < 0).length;
  const counts = [up, stocks.length - up - down, down];
  const cols = stack && w >= 590 ? 6 : 3;
  return (
    <View
      style={{
        ...surface,
        width: stack ? "100%" : "34%",
        padding: w < 380 ? 10 : 16,
        gap: 13,
      }}
    >
      <View style={spread}>
        <T f="bold" s={17}>
          Bản đồ nhiệt
        </T>
        <T s={12} c={muted}>
          {stocks.length} cổ phiếu
        </T>
      </View>
      <View style={{ gap: 8 }}>
        <View style={{ ...row, gap: 3 }}>
          {counts.map((v, i) =>
            v ? (
              <View
                key={i}
                style={{
                  flex: v,
                  height: 6,
                  backgroundColor: [green, muted, red][i],
                  borderRadius: 4,
                }}
              />
            ) : null,
          )}
        </View>
        <View style={spread}>
          {counts.map((n, i) => (
            <T key={i} c={[green, muted, red][i]} s={12}>
              {n} {["tăng", "đứng giá", "giảm"][i]}
            </T>
          ))}
        </View>
      </View>
      <View style={{ gap: 4, flex: stack ? undefined : 1 }}>
        {Array.from({ length: stocks.length / cols }, (_, i) => (
          <View
            key={i}
            style={{
              flexDirection: "row",
              gap: 4,
              flex: stack ? undefined : 1,
            }}
          >
            {stocks.slice(i * cols, (i + 1) * cols).map((s) => {
              const positive = s.change >= 0,
                level = Math.min(4, Math.floor(Math.abs(s.change)));
              const color = (
                positive
                  ? ["#193d39", "#155047", "#116052", "#0a715e", "#078169"]
                  : ["#432631", "#5f2937", "#793043", "#93384d", "#a73c52"]
              )[level];
              return (
                <B
                  key={s.id}
                  label={"Biểu đồ " + s.id}
                  on={() => pick(s)}
                  style={{
                    flex: 1,
                    minHeight: stack ? 66 : 68,
                    borderRadius: 6,
                    flexDirection: "column",
                    gap: 3,
                    backgroundColor: s.change ? color : border,
                    borderColor: id === s.id ? white : "transparent",
                    borderWidth: 1.5,
                  }}
                >
                  <T f="heavy" s={w < 370 ? 13 : 15}>
                    {s.id}
                  </T>
                  <T s={13} c={positive ? "#cbfff2" : "#ffe2e7"}>
                    {signed(s.change)}%
                  </T>
                </B>
              );
            })}
          </View>
        ))}
      </View>
      <View style={spread}>
        <T c={muted} s={11}>
          So với phiên trước
        </T>
        <View style={{ ...row, gap: 3 }}>
          <T s={11} c={muted}>
            −4%
          </T>
          {[
            "#a73c52",
            "#793043",
            "#432631",
            border,
            "#193d39",
            "#116052",
            "#078169",
          ].map((c) => (
            <View
              key={c}
              style={{
                backgroundColor: c,
                width: w < 380 ? 10 : 14,
                height: 9,
                borderRadius: 2,
              }}
            />
          ))}
          <T s={11} c={muted}>
            +4%
          </T>
        </View>
      </View>
    </View>
  );
}
const headings = {
  id: "Mã",
  p: "Giá ($)",
  delta: "+/- ($)",
  change: "Thay đổi",
  prev: "Giá trước",
  o: "Mở cửa",
  h: "Cao nhất",
  l: "Thấp nhất",
  v: "Khối lượng",
};
function Board({ stocks, all, id, pick, toggle, watch, w }) {
  const [tab, filter] = useState(0),
    [sort, setSort] = useState(["", -1]);
  const [field, dir] = sort;
  const mobile = w < 760;
  const keys = mobile
    ? ["id", "p", "change", ...(w >= 370 ? ["v"] : [])]
    : Object.keys(headings).filter(
        (k) => w >= 1050 || !["o", "prev"].includes(k),
      );
  const data = [
    stocks,
    all.filter((s) => watch.includes(s.id)),
    stocks.filter((s) => s.change > 0),
    stocks.filter((s) => s.change < 0),
    stocks.filter((s) => s.v != null),
  ][tab].slice();
  if (field)
    data.sort((a, b) =>
      a[field] == null
        ? 1
        : b[field] == null
          ? -1
          : dir *
            (field === "id" ? a.id.localeCompare(b.id) : a[field] - b[field]),
    );
  const value = (s, k) =>
    s[k] == null
      ? "—"
      : k === "v"
        ? mobile
          ? (s.v / 1e6).toFixed(2) + "M"
          : s.v.toLocaleString("en-US")
        : k === "change"
          ? signed(s[k]) + "%"
          : k === "delta"
            ? signed(s[k])
            : money(s[k]);
  const flex = (k) =>
    k === "id" ? (mobile ? 1.35 : 2.25) : k === "v" ? 1.25 : 1;
  return (
    <View style={{ ...surface, padding: mobile ? 8 : 16, gap: 5 }}>
      <View
        style={{ ...row, borderBottomWidth: 1, borderColor: border, gap: 22 }}
      >
        {!mobile && (
          <T f="bold" s={17} style={{ paddingBottom: 10 }}>
            Bảng giá
          </T>
        )}
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={{ gap: mobile ? 16 : 22 }}
        >
          {[
            "Tất cả",
            "Theo dõi",
            "Tăng mạnh",
            "Giảm mạnh",
            "Khối lượng cao",
          ].map((name, i) => (
            <B
              key={i}
              on={() => {
                filter(i);
                setSort([
                  ["", "", "change", "change", "v"][i],
                  i === 3 ? 1 : -1,
                ]);
              }}
              style={{
                paddingHorizontal: 2,
                paddingTop: 5,
                paddingBottom: 13,
                borderRadius: 0,
                borderBottomWidth: 2,
                borderColor: i === tab ? green : "transparent",
              }}
            >
              <T s={13} c={i === tab ? green : muted} f="bold">
                {name}
              </T>
            </B>
          ))}
        </ScrollView>
      </View>
      <View style={{ ...row, paddingRight: 8, paddingLeft: mobile ? 30 : 42 }}>
        {keys.map((k) => {
          const Icon =
            k !== field ? ArrowUpDown : dir === 1 ? ArrowUp : ArrowDown;
          return (
            <B
              key={k}
              label={"Sắp xếp " + headings[k]}
              on={() => setSort([k, field === k ? -dir : k === "id" ? 1 : -1])}
              style={{
                flex: flex(k),
                paddingHorizontal: 0,
                gap: 3,
                justifyContent: k === "id" ? "flex-start" : "flex-end",
              }}
            >
              <T s={mobile ? 11 : 12} c={k === field ? green : muted}>
                {mobile && k === "v" ? "KL" : headings[k]}
              </T>
              {(!mobile || field === k) && (
                <Icon size={11} color={field === k ? green : muted} />
              )}
            </B>
          );
        })}
      </View>
      {data.map((s) => (
        <View
          key={s.id}
          style={{
            ...row,
            backgroundColor: s.id === id ? "#193036" : undefined,
            borderRadius: 8,
          }}
        >
          <B
            label={"Theo dõi " + s.id}
            on={() => toggle(s)}
            style={{ width: mobile ? 30 : 42, height: 42 }}
          >
            <Star
              size={16}
              color={watch.includes(s.id) ? "#ffc457" : muted}
              fill={watch.includes(s.id) ? "#ffc457" : "none"}
            />
          </B>
          <B
            label={"Chọn " + s.id}
            on={() => pick(s)}
            style={{ flex: 1, paddingLeft: 0, gap: 0 }}
          >
            <View style={{ ...row, flex: flex("id"), gap: 7 }}>
              {w >= 390 && <Logo a={s} size={mobile ? 21 : 28} />}
              <View style={{ flex: 1 }}>
                <T s={13} f="bold">
                  {s.id}
                </T>
                {w >= 1100 && (
                  <T s={11} c={muted}>
                    {s.name}
                  </T>
                )}
              </View>
            </View>
            {keys.slice(1).map((k) => (
              <T
                key={k}
                style={{ flex: flex(k), textAlign: "right" }}
                s={mobile ? 12 : 13}
                f={k === "p" ? "bold" : "medium"}
                c={
                  ["delta", "change"].includes(k)
                    ? tone(s.change)
                    : ["p", "v"].includes(k)
                      ? white
                      : muted
                }
              >
                {value(s, k)}
              </T>
            ))}
          </B>
        </View>
      ))}
      {!data.length && (
        <T c={muted} style={{ padding: 16 }}>
          {tab === 1
            ? "Chọn ngôi sao ở bảng Tất cả để theo dõi mã."
            : "Chưa có mã phù hợp."}
        </T>
      )}
    </View>
  );
}
export function Market({ all, chart, big, stack, w, watch, pick, toggle, id }) {
  if (big) return chart;
  const quotes = all.map(daily),
    stocks = quotes.slice(0, 12);
  return (
    <>
      <Funds funds={quotes.slice(12, 16)} id={id} pick={pick} w={w} />
      <View style={{ flexDirection: stack ? "column" : "row", gap: 12 }}>
        {chart}
        <Heat {...{ stocks, id, pick, stack, w }} />
      </View>
      <Board {...{ stocks, id, pick, toggle, watch, w }} all={quotes} />
    </>
  );
}
