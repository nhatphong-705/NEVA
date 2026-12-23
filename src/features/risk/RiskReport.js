import React from "react";
import { View, Pressable } from "react-native";
import {
  Activity,
  ChevronLeft,
  ChevronRight,
  ShieldCheck,
  Clock,
  TriangleAlert,
} from "lucide-react-native";
import { T, B, row, spread, white, muted, border } from "../../ui";
import { green, red } from "../../ui/format";
import { amber, card, rule, fmt, signed, Heading, Pair } from "./RiskUI";
import Plot from "./EnergyPlot";

// Reports saved before version 3 included minute counts in the narrative.
function reportText(report) {
  if (report.analysis_version >= 3) return report.analysis;
  return report.analysis
    .replace(/\s+(?:tại|trong)\s+\d+(?:\s*\/\s*\d+)?\s+phút theo dõi/gi, "")
    .replace(
      /(?:Tổng )?Số phút (?:có cảnh báo|vượt ngưỡng)\s*:\s*\d+\s*\/\s*\d+;\s*tức là toàn bộ/gi,
      "Toàn bộ",
    )
    .replace(
      /(?:Tổng )?Số phút (?:có cảnh báo|vượt ngưỡng)\s*:\s*\d+\s*\/\s*\d+\.\s*/gi,
      "",
    );
}
export default function RiskReport({
  report,
  index,
  setIndex,
  compact,
  stack,
}) {
  const { points, summary } = report,
    last = points.length - 1,
    cursor = Math.min(index, last),
    p = points[cursor];
  const peak = points.reduce(
    (best, pt, i) => (pt.margin > points[best].margin ? i : best),
    0,
  );
  const blocks = Array.from(
    { length: Math.ceil(points.length / 15) },
    (_, i) => {
      const group = points.slice(i * 15, i * 15 + 15);
      const pos = group.reduce(
        (best, pt, j) => (pt.margin > group[best].margin ? j : best),
        0,
      );
      return {
        i: i * 15 + pos,
        max: group[pos].margin,
        count: group.filter((pt) => pt.alert).length,
      };
    },
  );
  const stats = [
    [
      "Tín hiệu trong phiên",
      summary.alert_minutes ? "Có cảnh báo" : "Không có cảnh báo",
      summary.alert_minutes ? red : green,
    ],
    ["Độ lệch lớn nhất", signed(points[peak].margin), white],
    ["Thời điểm đỉnh", points[peak].time, white],
    [
      "Đóng cửa",
      summary.close_alert ? "Vượt ngưỡng" : "Dưới ngưỡng",
      summary.close_alert ? red : green,
    ],
  ];
  const layout = { gap: 12, flexDirection: stack ? "column" : "row" },
    left = stack ? {} : { flex: 1 },
    right = stack ? {} : { width: "32%" };
  return (
    <>
      <View style={{ ...card, backgroundColor: "#111f30" }}>
        <View style={{ ...spread, flexWrap: "wrap", gap: 8 }}>
          <T f="bold" s={16}>
            {summary.symbol} {summary.day.split("-").reverse().join("/")}
          </T>
          <T c={muted} s={12}>
            09:30 – {points[last].time} / New York
          </T>
        </View>
        <View style={{ ...row, flexWrap: "wrap", rowGap: 16 }}>
          {stats.map(([label, value, color], i) => (
            <View
              key={label}
              style={{
                width: compact ? "50%" : "25%",
                gap: 6,
                paddingLeft: i % (compact ? 2 : 4) ? 12 : 0,
                borderLeftColor: border,
                borderLeftWidth: i % (compact ? 2 : 4) ? 1 : 0,
              }}
            >
              <T c={muted} s={12}>
                {label}
              </T>
              <T c={color} f="bold" s={compact ? 16 : 22}>
                {value}
              </T>
            </View>
          ))}
        </View>
      </View>
      {summary.alert_minutes === points.length && (
        <View
          style={{
            ...row,
            gap: 10,
            padding: 12,
            backgroundColor: "#2b251f",
            borderRadius: 8,
          }}
        >
          <TriangleAlert color={amber} size={19} />
          <T style={{ flex: 1, lineHeight: 20 }} c={amber} s={13}>
            Cả phiên vượt ngưỡng. Cần kiểm định lại ngưỡng năm 2020 trước khi
            diễn giải tín hiệu này. Chưa đủ cơ sở kết luận thao túng giá.
          </T>
        </View>
      )}
      <View style={layout}>
        <View style={{ ...card, ...left }}>
          <Heading icon={Activity} title="Diễn biến bất thường">
            <View
              style={{
                ...row,
                gap: compact ? 6 : 12,
                flexWrap: "wrap",
                maxWidth: "100%",
              }}
            >
              {[
                ["Năng lượng", green],
                ["Ngưỡng", amber],
                ["Vượt ngưỡng", red],
              ].map(([name, c]) => (
                <View key={name} style={{ ...row, gap: 5 }}>
                  <View
                    style={{
                      backgroundColor: c,
                      width: 8,
                      height: 8,
                      borderRadius: 4,
                    }}
                  />
                  <T c={muted} s={12}>
                    {name}
                  </T>
                </View>
              ))}
            </View>
          </Heading>
          <Plot {...{ points, index: cursor, setIndex, compact }} />
          <View style={{ gap: 6 }}>
            <View style={{ ...spread, flexWrap: "wrap", gap: 6 }}>
              <T c={muted} s={12}>
                Tín hiệu theo 15 phút
              </T>
              <B on={() => setIndex(peak)} style={{ padding: 3 }}>
                <T c={green} s={12}>
                  Đến đỉnh {points[peak].time}
                </T>
              </B>
            </View>
            <View style={{ ...row, gap: 3 }}>
              {blocks.map((v, i) => (
                <Pressable
                  key={i}
                  accessibilityRole="button"
                  accessibilityLabel={"Đỉnh khoảng " + points[v.i].time}
                  onPress={() => setIndex(v.i)}
                  style={({ focused }) => ({
                    flex: 1,
                    height: 32,
                    justifyContent: "center",
                    borderBottomWidth: 3,
                    borderColor:
                      focused || Math.floor(cursor / 15) === i
                        ? white
                        : "transparent",
                  })}
                >
                  <View
                    style={{
                      height: 16,
                      borderRadius: 3,
                      backgroundColor: v.count ? red : "#47abcf",
                      opacity: v.count
                        ? 1
                        : 0.23 + 0.72 / (1 + Math.abs(v.max)),
                    }}
                  />
                </Pressable>
              ))}
            </View>
            <T s={11} c={muted}>
              Ô đỏ có cảnh báo. Chọn một ô để xem phút gần ngưỡng nhất hoặc vượt
              ngưỡng cao nhất.
            </T>
          </View>
          <View style={{ ...spread, flexWrap: "wrap", gap: 6 }}>
            <View style={row}>
              <B label="Phút trước" on={() => setIndex(Math.max(0, index - 1))}>
                <ChevronLeft size={18} color={index ? white : muted} />
              </B>
              <T f="bold">{p.time}</T>
              <B
                label="Phút sau"
                on={() => setIndex(Math.min(last, index + 1))}
              >
                <ChevronRight
                  size={18}
                  color={index === last ? muted : white}
                />
              </B>
            </View>
            <B active={index === last} on={() => setIndex(last)}>
              <T c={green} s={13}>
                Đóng cửa {points[last].time}
              </T>
            </B>
          </View>
        </View>
        <View style={{ ...card, ...right, justifyContent: "space-between" }}>
          <Heading icon={Clock} title={"Chi tiết lúc " + p.time} />
          <View style={{ gap: 6 }}>
            <T s={compact ? 26 : 31} f="heavy" c={p.alert ? red : white}>
              {signed(p.margin)}
            </T>
            <T c={p.alert ? red : muted}>
              {p.alert ? "Vượt ngưỡng cảnh báo" : "Không vượt ngưỡng"}
            </T>
          </View>
          <Pair name="Năng lượng" value={fmt(p.energy)} color={green} />
          <Pair
            name="Ngưỡng theo phút"
            value={fmt(p.threshold)}
            color={amber}
          />
          <T style={{ ...rule, lineHeight: 19 }} c={muted} s={12}>
            Chênh lệch bằng năng lượng trừ ngưỡng tại phút đã chọn. Giá trị
            dương kích hoạt cảnh báo.
          </T>
        </View>
      </View>
      {report.analysis && (
        <View
          style={{ ...card, borderLeftWidth: 3, borderLeftColor: "#82a8ff" }}
        >
          <Heading icon={ShieldCheck} title="Nhận định sau phiên">
            <T c="#a6c2ff" s={13}>
              GPT-OSS 120B
            </T>
          </Heading>
          <View style={{ flexDirection: stack ? "column" : "row", gap: 16 }}>
            {reportText(report)
              .split(/\n\n+/)
              .map((part, i) => (
                <T
                  key={i}
                  style={{ lineHeight: 23, ...(stack ? {} : { flex: 1 }) }}
                >
                  {part}
                </T>
              ))}
          </View>
        </View>
      )}
    </>
  );
}
