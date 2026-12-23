import React, { useState } from "react";
import { View, useWindowDimensions } from "react-native";
import { Activity, Search, Clock, Mail } from "lucide-react-native";
import { T, B, Logo, row, spread, white, muted, border } from "../../ui";
import { green, red } from "../../ui/format";
import { amber, card, rule, Heading, money, pct, shade } from "./RiskUI";

import MarketRail from "./MarketRail";
import PriceStudy from "./PriceStudy";
import { useRiskAnalysis } from "./useRiskAnalysis";
import RiskReport from "./RiskReport";
export default function RiskScreen({
  asset,
  chooseAsset,
  quotes,
  select,
  live,
}) {
  const { width } = useWindowDimensions(),
    stack = width < 980,
    compact = width < 760;
  const {
    job,
    index,
    setIndex,
    busy,
    start,
    supported,
    report,
    sessionDay,
    mail,
    delivery,
  } = useRiskAnalysis(asset);
  const [price, showPrice] = useState(false);
  const q = quotes.find((v) => v.id === asset.id) || asset,
    day = q.session,
    wide = width >= 1200;
  const market = (
    <View style={{ ...card, gap: 12 }}>
      <View style={{ ...spread, gap: 10, flexWrap: "wrap" }}>
        <B
          label="Tìm mã cổ phiếu"
          on={chooseAsset}
          style={{ padding: 0, maxWidth: "100%" }}
        >
          <Logo a={q} size={38} />
          <View style={{ gap: 3, flexShrink: 1 }}>
            <T s={20} f="heavy">
              {q.id}
            </T>
            <T s={12} c={muted}>
              {q.name}
            </T>
          </View>
          <Search size={16} color={muted} />
        </B>
        <View style={{ ...row, gap: 8 }}>
          <T f="heavy" s={24}>
            {money(q.p)}
          </T>
          <T f="bold" c={shade(q)}>
            {pct(q)}
          </T>
        </View>
        <B
          on={
            busy || !supported
              ? undefined
              : () => {
                  showPrice(false);
                  start();
                }
          }
          style={{
            backgroundColor: busy || !supported ? border : green,
            padding: 12,
            ...(compact ? { width: "100%" } : {}),
          }}
        >
          <Activity size={17} color="#071a17" />
          <T f="bold" c="#071a17">
            {busy ? "Đang phân tích…" : "Tiến hành phân tích"}
          </T>
        </B>
      </View>
      <View style={{ ...row, ...rule, flexWrap: "wrap", rowGap: 11 }}>
        {[
          ["IEX · USD", live ? "Kết nối" : "Ngoại tuyến", live ? green : muted],
          ["Mở cửa", money(day?.o)],
          ["Cao nhất", money(day?.h), green],
          ["Thấp nhất", money(day?.l), red],
          ["Khối lượng", day?.v?.toLocaleString("vi-VN") || "—"],
          ["Đóng trước", money(q.prev)],
        ].map(([name, value, color]) => (
          <View
            key={name}
            style={{ width: compact ? "33.33%" : "16.66%", gap: 5 }}
          >
            <T s={11} c={muted}>
              {name}
            </T>
            <T f="bold" s={compact ? 12 : 14} c={color || white}>
              {value}
            </T>
          </View>
        ))}
      </View>
      {supported && (
        <View style={{ ...row, ...rule, flexWrap: "wrap", gap: 8 }}>
          <Clock size={15} color={sessionDay ? green : muted} />
          <T s={13} c={muted}>
            {sessionDay
              ? job?.day && !job?.report && !busy
                ? "Báo cáo đã lưu"
                : "Phiên phân tích"
              : "Tự động chọn phiên gần nhất đủ dữ liệu"}
          </T>
          {!!sessionDay && (
            <T s={13} f="bold" c={green}>
              {sessionDay.split("-").reverse().join("/")} · Giờ New York
            </T>
          )}
        </View>
      )}
      {(!supported || busy || (job?.message && !job.report?.analysis)) && (
        <T s={13} c={amber}>
          {supported ? job.message : "Chọn cổ phiếu để phân tích."}
        </T>
      )}
      {!busy && delivery && (
        <View style={{ ...row, gap: 8 }}>
          <Mail size={16} color={mail === "sent" ? green : amber} />
          <T s={13} c={mail === "sent" ? green : muted} style={{ flex: 1 }}>
            {delivery}
          </T>
        </View>
      )}
    </View>
  );
  const tabs = (
    <View style={{ ...spread, gap: 6, flexWrap: "wrap" }}>
      <View style={{ ...row, flexWrap: "wrap", gap: 3 }}>
        <B
          active={!!report && !price}
          on={() => {
            showPrice(false);
          }}
        >
          <T s={13} c={!price && report ? green : muted}>
            Tín hiệu phiên
          </T>
        </B>
        <B active={price || !report} on={() => showPrice(true)}>
          <T s={13} c={price || !report ? green : muted}>
            Biểu đồ giá
          </T>
        </B>
      </View>
    </View>
  );
  const shell = (content) => (
    <View
      style={{
        flexDirection: wide ? "row" : "column",
        alignItems: wide ? "flex-start" : "stretch",
        gap: 12,
      }}
    >
      <MarketRail {...{ quotes, asset, select, wide }} />
      <View style={{ ...(wide ? { flex: 1, minWidth: 0 } : {}), gap: 10 }}>
        {market}
        {tabs}
        {content}
      </View>
    </View>
  );
  if (!report || price)
    return shell(
      <>
        <PriceStudy {...{ asset, compact }} />
        <View style={card}>
          <Heading icon={Clock} title="Giao dịch gần nhất">
            <T s={12} c={muted}>
              {q.time ? new Date(q.time).toLocaleString("vi-VN") : "—"}
            </T>
          </Heading>
          <View style={spread}>
            {[
              ["Giá mua", q.bid, green],
              ["Chênh lệch", q.ask - q.bid, white],
              ["Giá bán", q.ask, red],
            ].map(([k, v, c]) => (
              <View key={k} style={{ gap: 5 }}>
                <T s={12} c={muted}>
                  {k}
                </T>
                <T s={17} f="bold" c={c}>
                  {money(v)}
                </T>
              </View>
            ))}
          </View>
          {!report && !busy && (
            <T s={13} c={muted} style={rule}>
              {asset.id} chưa có báo cáo đã lưu.
            </T>
          )}
        </View>
      </>,
    );
  return shell(<RiskReport {...{ report, index, setIndex, compact, stack }} />);
}
