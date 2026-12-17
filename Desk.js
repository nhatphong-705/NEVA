import {
  positionMargin,
  orderMargin,
  validLeverage,
  execution,
  liquidation,
  leverageOf,
} from "./market";
import React, { useState } from "react";
import { View, TextInput } from "react-native";
import Svg, { Circle } from "react-native-svg";
import {
  ArrowUpRight,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Minus,
  Plus,
  ShieldCheck,
  Wallet,
  ArrowRight,
  Layers,
} from "lucide-react-native";
import {
  T,
  B,
  Logo,
  Action,
  row,
  spread,
  box,
  input,
  bg,
  white,
  muted,
  border,
  tint,
} from "./ui";
import { money, tone, green, red } from "./Chart";
const surface = { ...box, borderRadius: 12, padding: 16, gap: 13 },
  rule = { borderTopWidth: 1, borderColor: border, paddingTop: 12 };
const usd = (n) => "$" + money(n),
  signed = (n) => (n > 0 ? "+" : "") + money(n),
  count = (n) => n.toLocaleString("en-US");
const blue = "#72a9ff",
  amber = "#ffc367";
function Stat({ half, name, value, color = white, size = 14 }) {
  return (
    <View style={{ gap: 5, width: half ? "45%" : undefined }}>
      <T c={muted} s={12}>
        {name}
      </T>
      <T s={size} c={color} f="bold">
        {value}
      </T>
    </View>
  );
}
function Pair({ name, value, color = white }) {
  return (
    <View style={spread}>
      <T s={13} c={muted}>
        {name}
      </T>
      <T f="bold" s={13} c={color}>
        {value}
      </T>
    </View>
  );
}
function Tabs({ labels, tab, on }) {
  return (
    <View
      style={{ ...row, gap: 18, borderBottomWidth: 1, borderColor: border }}
    >
      {labels.map((name, i) => (
        <B
          key={name}
          style={{
            paddingHorizontal: 0,
            paddingTop: 1,
            paddingBottom: 11,
            borderRadius: 0,
            borderBottomWidth: 2,
            borderColor: i === tab ? green : "transparent",
          }}
          on={() => on(i)}
        >
          <T f="bold" s={14} c={i === tab ? green : muted}>
            {name}
          </T>
        </B>
      ))}
    </View>
  );
}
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
function Ticket({
  deskWeb,
  a,
  side,
  direction,
  qty,
  quantity,
  leverageText,
  setLeverageText,
  msg,
  note,
  ask,
  account,
  free,
}) {
  const color = tone(side),
    n = Number(qty),
    size = account.positions[a.id]?.size || 0,
    leverage = Number(leverageText.replace(",", ".")),
    old = account.positions[a.id];
  const price = execution(a, side);
  const {
    opened,
    delta: cost,
    after,
  } = orderMargin(old, side, n, price, leverage);
  const nextSize = size + n * side;
  const liq = liquidation({
    perp: a.perp,
    size: nextSize,
    margin: after,
    avg: !opened
      ? old?.avg
      : opened === Math.abs(nextSize)
        ? price
        : ((old?.avg || 0) * Math.abs(size) + price * n) / Math.abs(nextSize),
  });
  const valid = !opened || validLeverage(leverage);
  function adjust(value) {
    setLeverageText(value);
    note("");
  }
  function change(q) {
    quantity(
      String(q)
        .replace(/[^0-9]/g, "")
        .slice(0, 6),
    );
    note("");
  }
  return (
    <View
      style={{
        ...surface,
        ...(deskWeb
          ? { gap: 9, padding: 14, borderRadius: 8, flex: 1 }
          : { gap: 12 }),
        justifyContent: "space-between",
      }}
    >
      <View style={spread}>
        <T s={17} f="bold">
          Đặt lệnh {a.id}
        </T>
        <T s={12} c={amber}>
          Trade Demo
        </T>
      </View>
      <View
        style={{ ...row, backgroundColor: bg, borderRadius: 8, padding: 3 }}
      >
        {["Mua / Long", "Bán / Short"].map((t, i) => (
          <B
            key={t}
            on={() => {
              direction(i ? -1 : 1);
              note("");
            }}
            style={{
              flex: 1,
              backgroundColor: side === (i ? -1 : 1) ? color + "2a" : bg,
              paddingVertical: deskWeb ? 7 : 10,
            }}
          >
            <T f="bold" c={side === (i ? -1 : 1) ? color : muted}>
              {t}
            </T>
          </B>
        ))}
      </View>
      <Pair name="Khả dụng" value={usd(free)} />
      <Pair
        name={
          a.perp ? (side > 0 ? "Giá mua · Ask" : "Giá bán · Bid") : "Giá IEX"
        }
        value={usd(price)}
      />
      {old?.perp && (
        <Pair
          name="Thanh lý hiện tại"
          value={usd(liquidation(old))}
          color={amber}
        />
      )}
      <View
        style={{
          ...row,
          backgroundColor: bg,
          borderColor: border,
          borderWidth: 1,
          borderRadius: 9,
          padding: 3,
        }}
      >
        <B label="Giảm số lượng" on={() => change(Math.max(1, n - 1))}>
          <Minus size={18} color={white} />
        </B>
        <TextInput
          accessibilityLabel="Số hợp đồng"
          style={{
            ...input,
            minWidth: 0,
            width: 0,
            flex: 1,
            padding: 6,
            borderWidth: 0,
            textAlign: "center",
          }}
          keyboardType="number-pad"
          value={qty}
          onChangeText={change}
        />
        <T s={12} c={muted}>
          HĐ
        </T>
        <B label="Tăng số lượng" on={() => change(Math.min(100000, n + 1))}>
          <Plus size={18} color={white} />
        </B>
      </View>
      <View style={{ ...row, gap: 6 }}>
        {[1, 5, 10, 25, 50].map((q) => (
          <B
            key={q}
            style={{
              flex: 1,
              padding: 6,
              backgroundColor: n === q ? tint : "#202d3d",
            }}
            on={() => change(q)}
          >
            <T s={12} c={n === q ? green : white}>
              {q}
            </T>
          </B>
        ))}
      </View>
      <View
        style={{ ...rule, gap: deskWeb ? 7 : 10, paddingTop: deskWeb ? 8 : 12 }}
      >
        <View style={spread}>
          <T f="bold" s={14}>
            Đòn bẩy
          </T>
          <View
            style={{
              ...row,
              backgroundColor: bg,
              borderColor: valid ? border : red,
              borderWidth: 1,
              borderRadius: 8,
              paddingRight: 10,
            }}
          >
            <TextInput
              accessibilityLabel="Đòn bẩy"
              keyboardType="decimal-pad"
              selectTextOnFocus
              value={leverageText}
              onChangeText={(v) => {
                if (/^\d*[.,]?\d*$/.test(v)) adjust(v);
              }}
              placeholder="Nhập"
              placeholderTextColor={muted}
              style={{
                ...input,
                textAlign: "right",
                borderWidth: 0,
                width: 82,
                padding: 8,
                color: valid ? green : red,
                fontFamily: "bold",
              }}
            />
            <T c={muted}>×</T>
          </View>
        </View>
        <View style={{ ...row, gap: 5 }}>
          {[1, 2, 5, 10, 20].map((l) => (
            <B
              key={l}
              label={"Đòn bẩy " + l + "×"}
              on={() => adjust(String(l))}
              style={{
                flex: 1,
                paddingHorizontal: 0,
                paddingVertical: deskWeb ? 6 : 8,
                borderWidth: 1,
                borderColor: leverage === l ? green : border,
                backgroundColor: leverage === l ? tint : bg,
              }}
            >
              <T s={13} f="bold" c={leverage === l ? green : muted}>
                {l}×
              </T>
            </B>
          ))}
        </View>
        {!valid ? (
          <T s={12} c={red}>
            Nhập đòn bẩy từ 1×.
          </T>
        ) : !opened && n > 0 ? (
          <T s={12} c={muted}>
            Giảm vị thế theo ký quỹ hiện có.
          </T>
        ) : (
          validLeverage(leverage) && (
            <Pair name="Ký quỹ mỗi HĐ" value={usd(price / leverage)} />
          )
        )}
      </View>
      <View
        style={{ ...rule, gap: deskWeb ? 6 : 9, paddingTop: deskWeb ? 8 : 12 }}
      >
        <Pair name="Giá trị lệnh" value={usd(price * n)} />
        {valid && Number.isFinite(liq) && (
          <Pair name="Thanh lý dự kiến" value={usd(liq)} color={amber} />
        )}
        <Pair
          name="Thay đổi ký quỹ"
          value={valid ? signed(cost) + " USD" : "—"}
        />
        <Pair
          name="Vị thế sau lệnh"
          value={count(size + n * side) + " HĐ"}
          color={tone(size + n * side)}
        />
      </View>
      <Action title="Xem lại lệnh" color={color} on={() => ask()} />
      {!!msg && (
        <T s={13} c={red}>
          {msg}
        </T>
      )}
      {!!size && (
        <B on={() => ask(-Math.sign(size), Math.abs(size))}>
          <T c={white}>Đóng vị thế ({size})</T>
        </B>
      )}
      <View style={{ ...row, gap: 6 }}>
        <ShieldCheck color={muted} size={15} />
        <T s={11} c={muted}>
          Mô phỏng, không dùng tiền thật
        </T>
      </View>
    </View>
  );
}

function Ledger({
  positions,
  account,
  open,
  mobile,
  all,
  watch,
  portfolio = false,
}) {
  const latest = account.history[0];
  const [selection, change] = useState(null),
    [sort, order] = useState(false),
    [limit, more] = useState(10);
  const tab = selection ?? (portfolio && !positions.length && latest ? 1 : 0);
  const held = [...positions].sort((a, b) =>
    sort
      ? (b.p - b.avg) * b.size - (a.p - a.avg) * a.size
      : a.id.localeCompare(b.id),
  );
  const rows =
    tab === 1
      ? account.history.slice(0, limit)
      : tab === 2
        ? all.filter((s) => watch.includes(s.id))
        : held;
  const heads = [
    [
      "Hợp đồng",
      "Vị thế",
      "Giá vốn",
      "Giá hiện tại",
      "Ký quỹ",
      "Lãi/lỗ ($)",
      "Tỷ suất",
    ],
    [
      "Mã",
      "Thời gian",
      "Chiều",
      "Số HĐ",
      "Giá khớp",
      "Giá trị ($)",
      "Đã chốt ($)",
    ],
    ["Mã", "Tên công ty", "Giá ($)", "Thay đổi", "Giá trước ($)"],
  ][tab];
  function cell(i) {
    return {
      flex: i === 0 ? 1.15 : i === 1 && tab ? 1.8 : 1,
      textAlign: i ? "right" : "left",
    };
  }
  return (
    <View
      style={{
        ...surface,
        ...(!portfolio
          ? { borderRadius: 8, paddingVertical: 12, gap: 10 }
          : {}),
        flex: portfolio && !mobile ? 1 : undefined,
      }}
    >
      <Tabs
        labels={[
          "Vị thế (" + positions.length + ")",
          "Lịch sử",
          ...(portfolio ? ["Theo dõi"] : []),
        ]}
        tab={tab}
        on={change}
      />
      {portfolio && tab === 0 && latest && (
        <B
          on={() => change(1)}
          style={{
            ...spread,
            flexWrap: "wrap",
            gap: 8,
            backgroundColor: bg,
            padding: 12,
          }}
        >
          <View style={{ gap: 4 }}>
            <T s={12} c={muted}>
              Lệnh khớp gần nhất
            </T>
            <T s={13} f="bold">
              {latest.id} · {latest.kind || (latest.side > 0 ? "Mua" : "Bán")}{" "}
              {count(latest.qty)} × {usd(latest.price)}
            </T>
          </View>
          <View style={{ ...row, gap: 8 }}>
            <T s={13} c={latest.realized ? tone(latest.realized) : muted}>
              Đã chốt {signed(latest.realized)} USD
            </T>
            <ArrowRight size={15} color={green} />
          </View>
        </B>
      )}
      {!mobile && rows.length > 0 && (
        <View style={{ ...row, gap: 5, paddingHorizontal: 4 }}>
          {heads.map((h, i) => (
            <T key={h} style={cell(i)} s={12} c={muted}>
              {h}
            </T>
          ))}
          <View style={{ width: 24 }} />
        </View>
      )}
      {!rows.length && !portfolio && (
        <View
          style={{
            ...row,
            justifyContent: "center",
            gap: 10,
            paddingVertical: 7,
            flexWrap: "wrap",
          }}
        >
          <Layers color={muted} size={17} />
          <T c={muted} s={13}>
            {tab === 0 ? "Chưa có vị thế mở" : "Chưa có lệnh khớp"}
          </T>
          {tab === 0 && !!latest && (
            <B on={() => change(1)} style={{ padding: 3 }}>
              <T c={green} s={13}>
                Xem lịch sử
              </T>
              <ArrowRight color={green} size={14} />
            </B>
          )}
        </View>
      )}
      {!rows.length && portfolio && (
        <View
          style={{
            ...rule,
            alignItems: "center",
            paddingVertical: 16,
            gap: 10,
          }}
        >
          <Layers color={muted} size={24} />
          <T c={muted} s={13}>
            {
              [
                "Chưa có vị thế mở",
                "Chưa có lệnh khớp",
                "Chưa chọn mã theo dõi",
              ][tab]
            }
          </T>
          {portfolio && !(tab === 0 && latest) && (
            <B on={() => open()} style={{ backgroundColor: tint }}>
              <T c={green} s={13}>
                Mở Trade demo
              </T>
              <ArrowRight color={green} size={15} />
            </B>
          )}
        </View>
      )}
      {rows.map((p, j) => {
        const a = all.find((s) => s.id === p.id),
          gain = (p.p - p.avg) * p.size,
          up = p.size > 0;
        const values =
          tab === 0
            ? [
                p.id + (p.perp ? " · PERP" : " · IEX"),
                (up ? "Long " : "Short ") +
                  count(Math.abs(p.size)) +
                  " · " +
                  Number(leverageOf(p).toFixed(2)) +
                  "×",
                money(p.avg),
                money(p.p),
                money(positionMargin(p)),
                signed(gain),
                signed((gain * 100) / positionMargin(p)) + "%",
              ]
            : tab === 1
              ? [
                  p.id + (p.perp ? " · PERP" : " · IEX"),
                  new Date(p.time).toLocaleString("vi-VN"),
                  p.kind ||
                    (p.side > 0 ? "Mua" : "Bán") +
                      " · " +
                      Number((p.leverage ?? 5).toFixed(2)) +
                      "×",
                  count(p.qty),
                  money(p.price),
                  money(p.qty * p.price),
                  signed(p.realized),
                ]
              : [
                  a.id,
                  a.name,
                  money(a.p),
                  signed(a.change) + "%",
                  money(a.p / (1 + a.change / 100)),
                ];
        const col = (i) =>
          tab === 0
            ? i === 1
              ? tone(p.size)
              : i >= 5
                ? tone(gain)
                : white
            : tab === 1
              ? i === 2
                ? tone(p.side)
                : i === 6
                  ? tone(p.realized)
                  : white
              : i === 3
                ? tone(a.change)
                : white;
        return (
          <B
            key={j}
            label={tab === 0 ? p.id + " × " + p.size : "Giao dịch " + a.id}
            on={() => open(a)}
            style={{
              ...rule,
              paddingHorizontal: 4,
              paddingBottom: 1,
              borderRadius: 0,
              flexDirection: mobile ? "column" : "row",
              alignItems: mobile ? "stretch" : "center",
              gap: 5,
            }}
          >
            {mobile ? (
              <>
                <View style={spread}>
                  <View style={{ ...row, gap: 8 }}>
                    <Logo a={a} size={26} />
                    <T f="bold">{values[0]}</T>
                  </View>
                  <T c={col(1)} s={12}>
                    {values[1]}
                  </T>
                </View>
                <View
                  style={{
                    ...spread,
                    flexWrap: "wrap",
                    rowGap: 8,
                    paddingTop: 5,
                  }}
                >
                  {values.slice(2).map((v, i) => (
                    <View key={i} style={{ width: "33%" }}>
                      <Stat
                        name={heads[i + 2]}
                        value={v}
                        color={col(i + 2)}
                        size={12}
                      />
                    </View>
                  ))}
                </View>
              </>
            ) : (
              <>
                <View style={{ ...row, flex: 1.15, gap: 6 }}>
                  <Logo a={a} size={25} />
                  <T s={13} f="bold">
                    {values[0]}
                  </T>
                </View>
                {values.slice(1).map((v, i) => (
                  <T key={i} s={12} style={cell(i + 1)} c={col(i + 1)}>
                    {v}
                  </T>
                ))}
                <ArrowUpRight
                  size={16}
                  color={muted}
                  style={{ marginHorizontal: 4 }}
                />
              </>
            )}
          </B>
        );
      })}
      {tab === 1 && account.history.length > limit && (
        <B on={() => more(limit + 20)}>
          <T c={green}>Xem thêm</T>
        </B>
      )}
      {tab === 0 && positions.length > 1 && (
        <B on={() => order(!sort)}>
          <T s={12} c={green}>
            {sort ? "Sắp xếp theo mã" : "Xếp theo lãi/lỗ"}
          </T>
        </B>
      )}
    </View>
  );
}
function Allocation({ free, margin, balance, positions }) {
  const long = positions.reduce(
    (n, p) => n + (p.size > 0 ? positionMargin(p) : 0),
    0,
  );
  const parts = [Math.max(0, free), long, Math.max(0, margin - long)];
  const total = parts.reduce((s, v) => s + v, 0) || 1;
  const colors = [green, blue, amber];
  let start = 0;
  return (
    <View style={{ ...surface, justifyContent: "space-between" }}>
      <T f="bold" s={17}>
        Phân bổ vốn
      </T>
      <View style={{ ...row, gap: 16 }}>
        <View style={{ alignItems: "center", justifyContent: "center" }}>
          <Svg width={116} height={116} viewBox="0 0 116 116">
            <Circle
              cx={58}
              cy={58}
              r={49}
              fill="none"
              stroke={border}
              strokeWidth={12}
            />
            {parts.map((v, i) => {
              const length = (v / total) * 2 * Math.PI * 49,
                offset = start;
              start += length;
              return v > 0 ? (
                <Circle
                  key={i}
                  cx={58}
                  cy={58}
                  r={49}
                  strokeWidth={12}
                  stroke={colors[i]}
                  fill="none"
                  strokeDasharray={[length, 2 * Math.PI * 49]}
                  strokeDashoffset={-offset}
                  transform="rotate(-90 58 58)"
                />
              ) : null;
            })}
          </Svg>
          <View style={{ position: "absolute", alignItems: "center" }}>
            <T f="heavy" s={18}>
              {balance > 0 ? ((margin / balance) * 100).toFixed(1) + "%" : "—"}
            </T>
            <T c={muted} s={11}>
              Ký quỹ
            </T>
          </View>
        </View>
        <View style={{ flex: 1, gap: 12 }}>
          {["Khả dụng", "Long", "Short"].map((l, i) => (
            <View key={l} style={{ ...spread, flexWrap: "wrap" }}>
              <View style={{ ...row, gap: 6 }}>
                <View
                  style={{
                    width: 8,
                    height: 8,
                    borderRadius: 4,
                    backgroundColor: colors[i],
                  }}
                />
                <T c={muted} s={12}>
                  {l}
                </T>
              </View>
              <T s={13}>{usd(i ? parts[i] : free)}</T>
            </View>
          ))}
        </View>
      </View>
      <Pair name="Tổng ký quỹ" value={usd(margin)} />
    </View>
  );
}
export function Portfolio(props) {
  const { balance, account, pnl, open, stack } = props;
  const realized = account.cash - 100000,
    gain = balance - 100000;
  return (
    <>
      <View style={{ flexDirection: stack ? "column" : "row", gap: 14 }}>
        <View
          style={{
            ...surface,
            flex: stack ? undefined : 1,
            padding: 22,
            justifyContent: "space-between",
          }}
        >
          <View style={spread}>
            <View style={{ ...row, gap: 9 }}>
              <Wallet color={green} size={20} />
              <T c={muted}>Tài sản ròng (USD)</T>
            </View>
            <B on={() => open()} style={{ backgroundColor: tint }}>
              <T s={12} c={green}>
                Giao dịch
              </T>
              <ArrowUpRight size={15} color={green} />
            </B>
          </View>
          <View style={{ ...row, gap: 12, flexWrap: "wrap" }}>
            <T f="heavy" s={32}>
              {usd(balance)}
            </T>
            <T c={tone(gain)}>{signed(gain / 1000)}%</T>
          </View>
          <View style={{ ...spread, ...rule, flexWrap: "wrap", gap: 16 }}>
            {["Vốn ban đầu", "Lãi/lỗ đã chốt", "Lãi/lỗ mở", "Tổng lãi/lỗ"].map(
              (name, i) => (
                <Stat
                  key={name}
                  half={props.w < 610}
                  name={name}
                  value={i ? signed([0, realized, pnl, gain][i]) : usd(100000)}
                  color={i ? tone([0, realized, pnl, gain][i]) : white}
                />
              ),
            )}
          </View>
        </View>
        <View style={{ width: stack ? "100%" : "36%" }}>
          <Allocation {...props} />
        </View>
      </View>
      <View style={{ flexDirection: stack ? "column" : "row", gap: 14 }}>
        <Ledger {...props} portfolio mobile={stack} />
      </View>
    </>
  );
}
export function Trade(props) {
  const { chart, big, stack, w, a, deskWeb } = props;
  if (big) return chart;
  const wide = w >= 1120;
  if (deskWeb)
    return (
      <View style={{ gap: 10 }}>
        <View
          style={{
            flexDirection: "row",
            gap: 10,
            minHeight: Math.min(740, Math.max(0, props.h - 287)),
          }}
        >
          {wide ? (
            chart
          ) : (
            <View style={{ flex: 1, minWidth: 0, gap: 10 }}>
              {chart}
              <Depth a={a} compact />
            </View>
          )}
          {wide && (
            <View
              style={{
                width: Math.min(290, Math.max(230, w * 0.18)),
                flexDirection: "row",
              }}
            >
              <Depth a={a} compact={false} />
            </View>
          )}
          <View
            style={{
              width: Math.max(286, Math.min(w * 0.225, 366)),
              flexDirection: "row",
            }}
          >
            <Ticket {...props} />
          </View>
        </View>
        <Ledger {...props} mobile={w < 960} />
      </View>
    );
  return (
    <View style={{ flexDirection: stack ? "column" : "row", gap: 12 }}>
      <View style={{ flex: stack ? undefined : 1, gap: 12 }}>
        <View style={{ flexDirection: wide ? "row" : "column", gap: 12 }}>
          {chart}
          <Depth key={String(wide)} a={a} compact={!wide} />
        </View>
        {!stack && <Ledger {...props} mobile={w < 1180} />}
      </View>
      <View style={{ width: stack ? "100%" : 314 }}>
        <Ticket {...props} />
      </View>
      {stack && <Ledger {...props} mobile />}
    </View>
  );
}
