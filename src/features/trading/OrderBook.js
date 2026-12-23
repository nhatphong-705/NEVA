import React, { useState } from "react";
import { View } from "react-native";
import { ChevronDown, ChevronUp } from "lucide-react-native";
import { T, B, row, spread, muted, border } from "../../ui";
import { money, tone, green, red } from "../../ui/format";
import { surface, rule, usd, count, Pair } from "./TradingUI";

function Book({ a, compact }) {
  const [expanded, toggle] = useState(false);
  const [bids, asks] = a.book;
  const max = Math.max(...bids.concat(asks).map((l) => l.size));
  const total = (side) => side.reduce((n, l) => n + l.size, 0);
  const share = total(bids) / (total(bids) + total(asks));
  const levels = (side, color) =>
    side.map((level) => (
      <View
        key={level.price}
        style={{ ...spread, flex: 1, minHeight: 21, paddingHorizontal: 6 }}
      >
        <View
          style={{
            position: "absolute",
            right: 0,
            top: 1,
            bottom: 1,
            width: (level.size / max) * 100 + "%",
            backgroundColor: color + "20",
          }}
        />
        <T s={13} c={color} f="bold">
          {money(level.price)}
        </T>
        <T s={12}>{count(level.size)}</T>
      </View>
    ));
  const header = (
    <>
      <T s={15} f="bold">
        Sổ lệnh
      </T>
      {compact ? (
        <View style={{ ...row, gap: 8 }}>
          <T c={green} s={13}>
            {money(a.bid)}
          </T>
          <T c={red} s={13}>
            {money(a.ask)}
          </T>
          {expanded ? (
            <ChevronUp size={16} color={muted} />
          ) : (
            <ChevronDown size={16} color={muted} />
          )}
        </View>
      ) : (
        <T s={11} c={muted}>
          {new Date(a.quoteTime).toLocaleTimeString("vi-VN")}
        </T>
      )}
    </>
  );
  return (
    <View
      style={{
        ...surface,
        padding: 13,
        gap: 10,
        borderRadius: 8,
        ...(!compact ? { flex: 1 } : {}),
      }}
    >
      {compact ? (
        <B on={() => toggle((v) => !v)} style={{ ...spread, padding: 0 }}>
          {header}
        </B>
      ) : (
        <View style={spread}>{header}</View>
      )}
      {(!compact || expanded) && (
        <>
          <View style={{ ...spread, paddingHorizontal: 6 }}>
            <T s={11} c={muted}>
              Giá (USD)
            </T>
            <T s={11} c={muted}>
              Khối lượng
            </T>
          </View>
          <View style={compact ? {} : { flex: 1, minHeight: 126 }}>
            {levels([...asks].reverse(), red)}
          </View>
          <View
            style={{
              ...spread,
              borderTopWidth: 1,
              borderBottomWidth: 1,
              borderColor: border,
              paddingVertical: 8,
            }}
          >
            <View style={{ gap: 2 }}>
              <T c={muted} s={11}>
                Giá đánh dấu
              </T>
              <T f="heavy" s={19}>
                {money(a.p)}
              </T>
            </View>
            <View style={{ gap: 3, alignItems: "flex-end" }}>
              <T c={muted} s={11}>
                Chênh lệch
              </T>
              <T s={13}>{money(a.ask - a.bid)}</T>
            </View>
          </View>
          <View style={compact ? {} : { flex: 1, minHeight: 126 }}>
            {levels(bids, green)}
          </View>
          <View style={{ gap: 6 }}>
            <View style={{ ...row, gap: 3 }}>
              <View
                style={{
                  flex: share,
                  height: 4,
                  borderRadius: 2,
                  backgroundColor: green,
                }}
              />
              <View
                style={{
                  flex: 1 - share,
                  height: 4,
                  borderRadius: 2,
                  backgroundColor: red,
                }}
              />
            </View>
            <View style={spread}>
              <T s={11} c={green}>
                Mua {(share * 100).toFixed(1)}%
              </T>
              <T s={11} c={red}>
                Bán {((1 - share) * 100).toFixed(1)}%
              </T>
            </View>
          </View>
        </>
      )}
      <View style={{ ...rule, paddingTop: 9, gap: 7 }}>
        <Pair
          name="Funding / giờ"
          value={(a.funding * 100).toFixed(5) + "%"}
          color={tone(-a.funding)}
        />
        {(!compact || expanded) && (
          <>
            <Pair name="Giá oracle" value={usd(a.oracle)} />
            <Pair name="HĐ mở" value={count(Math.round(a.oi))} />
          </>
        )}
      </View>
    </View>
  );
}
function Depth({ a, compact }) {
  if (a.perp && a.book?.[0]?.length && a.book?.[1]?.length)
    return <Book a={a} compact={compact} />;
  return (
    <View style={{ ...surface, ...(!compact ? { width: 230 } : {}), gap: 17 }}>
      <T s={16} f="bold">
        {a.perp ? "XYZ · PERP" : "IEX · Chỉ đóng"}
      </T>
      <Pair name="Chào bán" value={a.ask > 0 ? usd(a.ask) : "—"} color={red} />
      <Pair
        name="Chào mua"
        value={a.bid > 0 ? usd(a.bid) : "—"}
        color={green}
      />
      <Pair
        name="Chênh lệch"
        value={a.ask > 0 && a.bid > 0 ? usd(a.ask - a.bid) : "—"}
      />
      <View style={{ ...rule, gap: 8 }}>
        <T c={muted} s={12}>
          {a.perp ? "Giá đánh dấu" : "Khớp gần nhất"}
        </T>
        <T f="heavy" s={22}>
          ${money(a.p)}
        </T>
        <T c={muted} s={12}>
          {new Date(a.time).toLocaleString("vi-VN")}
        </T>
      </View>
      {a.perp && (
        <>
          <Pair name="Giá oracle" value={usd(a.oracle)} />
          <Pair
            name="Funding / giờ"
            value={(a.funding * 100).toFixed(5) + "%"}
            color={tone(-a.funding)}
          />
          <Pair name="HĐ mở" value={count(Math.round(a.oi))} />
        </>
      )}
      <T s={12} c={muted}>
        {a.quoteTime
          ? "Báo giá lúc " + new Date(a.quoteTime).toLocaleTimeString("vi-VN")
          : "Chưa có báo giá mới"}
      </T>
    </View>
  );
}

export { Book, Depth };
