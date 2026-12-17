import React, { useEffect, useState } from "react";
import {
  View,
  Platform,
  Pressable,
  ScrollView,
  TextInput,
  useWindowDimensions,
} from "react-native";
import Svg, { Path, Circle, Text as Label } from "react-native-svg";
import {
  Activity,
  ChevronLeft,
  ChevronRight,
  Search,
  ShieldCheck,
  Clock,
  TriangleAlert,
  Mail,
} from "lucide-react-native";
import { T, B, Logo, row, spread, box, white, muted, border, tint } from "./ui";
import { green, red } from "./Chart";
import { authorized, base } from "./client";

import { stocks } from "./market";

const amber = "#ffc367";
const card = { ...box, borderRadius: 12, padding: 16, gap: 15 },
  rule = { borderTopWidth: 1, borderColor: border, paddingTop: 12 };
const fmt = (n) => n.toFixed(6);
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
const signed = (n) => (n > 0 ? "+" : "") + fmt(n);
function riskUrl() {
  return (
    (process.env.EXPO_PUBLIC_RISK_URL || base).replace(/\/$/, "") +
    "/risk/jobs/"
  );
}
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
function Plot({ points, index, setIndex, compact }) {
  const [w, resize] = useState(0);
  const h = compact ? 202 : 260,
    W = w - 43,
    H = h - 42;
  const hi = Math.ceil(
    Math.max(...points.map((p) => Math.max(p.energy, p.threshold))),
  );
  const lo = Math.floor(
    Math.min(...points.map((p) => Math.min(p.energy, p.threshold))),
  );
  const x = (i) => 12 + (i * W) / (points.length - 1),
    y = (n) => 12 + (H * (hi - n)) / (hi - lo || 1);
  const line = (k) =>
    points.map((p, i) => (i ? "L" : "M") + x(i) + " " + y(p[k])).join("");
  const pick = (px) =>
    setIndex(
      Math.max(
        0,
        Math.min(
          points.length - 1,
          Math.round(((px - 12) / W) * (points.length - 1)),
        ),
      ),
    );
  const events =
    Platform.OS === "web"
      ? {
          onClick: (e) =>
            pick(e.clientX - e.currentTarget.getBoundingClientRect().left),
        }
      : { onTouchEnd: (e) => pick(e.nativeEvent.locationX) };
  const p = points[index];
  return (
    <View
      onLayout={(e) => resize(e.nativeEvent.layout.width)}
      style={{
        height: h,
        ...(Platform.OS === "web" ? { cursor: "crosshair" } : {}),
      }}
      {...events}
    >
      {W > 0 && (
        <Svg width={w} height={h} pointerEvents="none">
          {Array.from({ length: hi - lo + 1 }, (_, i) => hi - i).map((n) => (
            <React.Fragment key={n}>
              <Path
                d={"M12 " + y(n) + "h" + W}
                stroke={n === 0 ? "#40516a" : border}
                strokeDasharray="4 4"
              />
              <Label
                x={w - 3}
                y={y(n) + 4}
                textAnchor="end"
                fill={muted}
                fontSize={11}
              >
                {n}
              </Label>
            </React.Fragment>
          ))}
          {(compact
            ? [0, 119, 239, 389]
            : [0, 59, 119, 179, 239, 299, 359, 389]
          )
            .filter((i) => i < points.length)
            .map((i) => (
              <Label
                key={i}
                x={Math.max(17, x(i))}
                y={h - 5}
                textAnchor="middle"
                fontSize={11}
                fill={muted}
              >
                {points[i].time}
              </Label>
            ))}
          <Path
            d={
              line("energy") +
              points
                .map((_, j) => points.length - 1 - j)
                .map((i) => "L" + x(i) + " " + y(points[i].threshold))
                .join("") +
              "Z"
            }
            fill="#7d9cce"
            opacity={0.12}
          />
          <Path
            d={line("threshold")}
            fill="none"
            stroke={amber}
            strokeWidth={1.6}
            strokeLinejoin="round"
          />
          <Path
            d={line("energy")}
            fill="none"
            stroke={green}
            strokeWidth={2}
            strokeLinejoin="round"
          />
          <Path
            d={"M" + x(index) + " 6V" + (H + 14)}
            stroke={white}
            strokeDasharray="3 4"
          />
          {points.map((pt, i) =>
            pt.alert && (!points[i - 1]?.alert || i === index) ? (
              <Circle
                key={i}
                cx={x(i)}
                cy={y(pt.energy)}
                r={6}
                fill={red}
                stroke={white}
                strokeWidth={1.5}
              />
            ) : null,
          )}
          {!p.alert && (
            <>
              <Circle cx={x(index)} cy={y(p.energy)} r={4} fill={green} />
              <Circle cx={x(index)} cy={y(p.threshold)} r={4} fill={amber} />
            </>
          )}
        </Svg>
      )}
    </View>
  );
}
const money = (n) => (Number.isFinite(n) ? n.toFixed(2) : "—");
const pct = (q) =>
  Number.isFinite(q.change)
    ? (q.change > 0 ? "+" : "") + money(q.change) + "%"
    : "—";
const shade = (q) => (q.change > 0 ? green : q.change < 0 ? red : muted);
function MarketRail({ quotes, asset, select, wide }) {
  const [sort, setSort] = useState(false);
  const list = quotes.slice(0, 12);
  if (sort) list.sort((a, b) => (b.change || 0) - (a.change || 0));
  const buttons = list.map((q) => (
    <B
      key={q.id}
      label={"Chọn " + q.id}
      on={() => select(q)}
      style={{
        borderRadius: 6,
        padding: wide ? 10 : 8,
        backgroundColor: q.id === asset.id ? tint : "transparent",
        borderLeftWidth: 3,
        borderLeftColor: q.id === asset.id ? green : "transparent",
        gap: 8,
      }}
    >
      <Logo a={q} size={wide ? 26 : 22} />
      <View style={{ flex: wide ? 1 : undefined, gap: 3 }}>
        <T f="bold" s={13}>
          {q.id}
        </T>
        {!wide && (
          <T s={11} c={shade(q)}>
            {pct(q)}
          </T>
        )}
      </View>
      {wide && (
        <View style={{ alignItems: "flex-end", gap: 2 }}>
          <T f="bold" s={13}>
            {money(q.p)}
          </T>
          <T s={11} c={shade(q)}>
            {pct(q)}
          </T>
        </View>
      )}
    </B>
  ));
  return wide ? (
    <View style={{ ...box, width: 228, borderRadius: 10, padding: 8, gap: 3 }}>
      <View style={{ ...spread, padding: 6 }}>
        <T f="bold">Cổ phiếu Mỹ</T>
        <B on={() => setSort(!sort)}>
          <T s={11} c={green}>
            {sort ? "Mặc định" : "% giảm dần"}
          </T>
        </B>
      </View>
      {buttons}
    </View>
  ) : (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      style={{ flexGrow: 0 }}
      contentContainerStyle={{ gap: 4 }}
    >
      {buttons}
    </ScrollView>
  );
}
function PriceStudy({ asset, compact }) {
  const [period, change] = useState(3),
    [series, set] = useState(null),
    [w, size] = useState(0);
  useEffect(() => {
    const abort = new AbortController();
    set(null);
    authorized(
      riskUrl().replace(/risk\/jobs\/$/, "") + asset.id + "/" + period,
      {
        signal: abort.signal,
      },
    )
      .then((r) => (r.ok ? r.json() : Promise.reject()))
      .then((b) => {
        if (!abort.signal.aborted) set(b);
      })
      .catch(() => {
        if (!abort.signal.aborted) set([]);
      });
    return () => abort.abort();
  }, [asset.id, period]);
  const bars = series || [],
    n = bars.length,
    h = compact ? 214 : 285;
  const top = Math.max(...bars.map((b) => b.h)),
    bottom = Math.min(...bars.map((b) => b.l)),
    maxV = Math.max(1, ...bars.map((b) => b.v));
  const step = (w - 57) / n,
    y = (v) => 10 + ((top - v) * (h - 78)) / (top - bottom || 1);
  return (
    <View style={card}>
      <Heading icon={Activity} title="Giá và khối lượng">
        <View style={row}>
          {[
            ["1 tháng", 2],
            ["3 tháng", 3],
            ["1 năm", 4],
          ].map(([name, i]) => (
            <B key={i} on={() => change(i)} active={i === period}>
              <T s={12} c={i === period ? green : muted}>
                {name}
              </T>
            </B>
          ))}
        </View>
      </Heading>
      <View
        onLayout={(e) => size(e.nativeEvent.layout.width)}
        style={{ height: h, justifyContent: "center" }}
      >
        {n && w > 60 ? (
          <Svg width={w} height={h}>
            {[0, 1, 2, 3, 4].map((i) => {
              const price = top - ((top - bottom) * i) / 4;
              return (
                <React.Fragment key={i}>
                  <Path d={"M0 " + y(price) + "H" + (w - 54)} stroke={border} />
                  <Label x={w - 48} y={y(price) + 4} fill={muted} fontSize={11}>
                    {money(price)}
                  </Label>
                </React.Fragment>
              );
            })}
            {bars.map((b, i) => {
              const x = step * (i + 0.5),
                color = b.c >= b.o ? green : red;
              return (
                <React.Fragment key={b.t}>
                  <Path
                    d={"M" + x + " " + y(b.h) + "V" + y(b.l)}
                    stroke={color}
                    strokeWidth={Math.min(1, step)}
                  />
                  <Path
                    d={
                      "M" +
                      x +
                      " " +
                      y(Math.max(b.o, b.c)) +
                      "V" +
                      Math.max(y(Math.max(b.o, b.c)) + 1, y(Math.min(b.o, b.c)))
                    }
                    stroke={color}
                    strokeWidth={step * 0.72}
                  />
                  <Path
                    d={"M" + x + " " + (h - 19) + "v-" + (40 * b.v) / maxV}
                    stroke={color}
                    opacity={0.56}
                    strokeWidth={step * 0.72}
                  />
                  {i % Math.ceil(n / (compact ? 4 : 7)) === 0 && (
                    <Label x={x} y={h - 3} fill={muted} fontSize={10}>
                      {b.t.slice(5, 10).split("-").reverse().join("/")}
                    </Label>
                  )}
                </React.Fragment>
              );
            })}
          </Svg>
        ) : (
          <T c={muted}>
            {series ? "Chưa có dữ liệu giá IEX" : "Đang tải biểu đồ…"}
          </T>
        )}
      </View>
      {n > 0 && (
        <View style={{ ...spread, flexWrap: "wrap", gap: 8 }}>
          <T c={muted} s={12}>
            IEX · USD
          </T>
          <T c={green} s={12}>
            Cao {money(top)}
          </T>
          <T c={red} s={12}>
            Thấp {money(bottom)}
          </T>
          <T s={12}>
            Biến động {pct({ change: 100 * (bars[n - 1].c / bars[0].o - 1) })}
          </T>
        </View>
      )}
    </View>
  );
}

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
  const [job, setJob] = useState(null);
  const [index, setIndex] = useState(0);

  const busy = job && !job.done;

  async function request(url, method) {
    const response = await authorized(riskUrl() + url, {
      method,
    });
    const data = await response.json();
    if (!response.ok)
      throw Error(data.message || "Không thể kết nối dịch vụ phân tích.");
    return data;
  }
  async function start() {
    setIndex(0);
    setJob({ message: "Đang gửi yêu cầu…" });
    try {
      setJob(await request(asset.id, "POST"));
    } catch (e) {
      setJob({ done: true, message: e.message });
    }
  }
  useEffect(() => {
    if (!job?.id || job.done) return;
    let active = true;
    const timer = setTimeout(
      () =>
        request(job.id, "GET")
          .then((data) => {
            if (active) setJob(data);
          })
          .catch(() => {
            if (active)
              setJob({
                ...job,
                done: true,
                message: "Mất kết nối. Yêu cầu có thể vẫn đang xử lý.",
              });
          }),
      1500,
    );
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [job]);
  const supported = stocks.slice(0, 12).some((s) => s.id === asset.id);
  const [archive, setArchive] = useState(null);
  const [archiveMail, setArchiveMail] = useState();
  useEffect(() => {
    let active = true;
    if (supported)
      request("latest/" + asset.id, "GET")
        .then((data) => {
          if (active && data.report?.summary?.symbol === asset.id) {
            setArchive(data.report);
            setArchiveMail(data.mail);
          }
        })
        .catch(() => {});
    return () => {
      active = false;
    };
  }, [asset.id, supported]);
  const report = job?.report || (busy ? null : archive);
  const sessionDay = busy ? job.day : report?.summary?.day;
  const mail = job ? job.mail : archiveMail;
  const delivery = {
    sent: "Đã gửi báo cáo đến email tài khoản.",
    failed: "Chưa gửi được email. Bấm Tiến hành phân tích để thử lại.",
    unconfigured: "Báo cáo đã sẵn sàng. Máy chủ chưa cấu hình gửi email.",
    sending: "Đang gửi báo cáo qua email…",
  }[mail];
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
  return shell(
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
    </>,
  );
}
