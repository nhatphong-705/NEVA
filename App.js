import OrderReview from "./OrderReview";
import Profile, { Avatar } from "./Profile";
import { Market } from "./MarketScreen";
import RiskScreen from "./RiskScreen";
import NewsScreen, { NewsStrip, useNews } from "./NewsScreen";

import React, { useState, useEffect } from "react";
import {
  View,
  Text,
  ScrollView,
  Pressable,
  TextInput,
  Modal,
  useWindowDimensions,
  StatusBar,
  Platform,
} from "react-native";
import { SafeAreaProvider, SafeAreaView } from "react-native-safe-area-context";
import Svg, { Path, Rect } from "react-native-svg";
import Access from "./Access";
import { api } from "./client";
import {
  useFonts,
  BeVietnamPro_400Regular,
  BeVietnamPro_500Medium,
  BeVietnamPro_600SemiBold,
  BeVietnamPro_700Bold,
} from "@expo-google-fonts/be-vietnam-pro";
import {
  ChartNoAxesCombined,
  ArrowLeftRight,
  Wallet,
  Newspaper,
  Star,
  Search,
  Plus,
  X,
  ChartCandlestick,
  ChartLine,
  Maximize,
  Minimize,
  RefreshCw,
  ChevronDown,
  ArrowUpRight,
  ArrowDownRight,
  ShieldCheck,
  TrendingUp,
  Info,
  ChevronRight,
} from "lucide-react-native";
import {
  stocks,
  trade,
  positionMargin,
  orderMargin,
  leverageOf,
  perpIds,
  execution,
  freshPerp,
  liquidation,
} from "./market";
import Chart from "./liveChart";
import { useMarket } from "./useMarket";
import { green, red, money, tone } from "./Chart";
import {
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
} from "./ui";
import { Portfolio, Trade, Stats, Ticker } from "./Desk";
const fonts = {
  regular: BeVietnamPro_400Regular,
  medium: BeVietnamPro_500Medium,
  bold: BeVietnamPro_600SemiBold,
  heavy: BeVietnamPro_700Bold,
};
const tabs = ["Thị trường", "Trade demo", "Danh mục", "Rủi ro", "Tin tức"],
  icons = [ChartNoAxesCombined, ArrowLeftRight, Wallet, ShieldCheck, Newspaper];
const initialTicket = { qty: "10", leverage: "1", side: 1 };
const messages = {
  missing_keys: "Chưa cấu hình khóa Alpaca",
  offline: "Mất kết nối máy chủ giá",
  connecting: "Đang kết nối Alpaca",
  rejected: "Alpaca từ chối kết nối",
  loading: "Đang tải giá IEX",
  online: "Alpaca IEX",
};
export default function App() {
  const [loaded, error] = useFonts(fonts);
  return (
    <SafeAreaProvider>
      <SafeAreaView style={{ flex: 1, backgroundColor: bg }}>
        <StatusBar barStyle="light-content" />
        {(loaded || error) && (
          <Access>
            {(user, logout) => <Home user={user} logout={logout} />}
          </Access>
        )}
      </SafeAreaView>
    </SafeAreaProvider>
  );
}
function CloseNotice({ fill, mobile, dismiss }) {
  const amount = Math.round(Math.abs(fill.realized) * 100) / 100;
  const loss = fill.realized < 0;
  const color = !amount ? white : loss ? red : green;
  return (
    <View
      accessibilityRole="alert"
      accessibilityLiveRegion="polite"
      style={{
        position: "absolute",
        bottom: mobile ? 78 : 24,
        right: mobile ? 12 : 24,
        ...(mobile ? { left: 12 } : { width: 340 }),
        zIndex: 10,
        elevation: 8,
        backgroundColor: panel,
        borderRadius: 16,
        padding: 16,
        gap: 5,
        borderWidth: 1,
        borderColor: border,
        borderLeftWidth: 4,
        borderLeftColor: color,
      }}
    >
      <View style={spread}>
        <T f="bold" s={14}>
          {fill.id} · {fill.partial ? "Đã giảm vị thế" : "Đã đóng vị thế"}
        </T>
        <B label="Ẩn kết quả" on={dismiss} style={{ padding: 4 }}>
          <X size={18} color={muted} />
        </B>
      </View>
      <T f="heavy" s={28} c={color}>
        {amount ? (loss ? "−" : "+") : ""}${money(amount)}
      </T>
      <T s={12} c={muted}>
        {amount ? (loss ? "Lỗ đã chốt" : "Lãi đã chốt") : "Hòa vốn"} ·{" "}
        {fill.closed} HĐ × ${money(fill.price)}
      </T>
    </View>
  );
}
function Home({ user, logout }) {
  const [receipt, setReceipt] = useState(null);
  useEffect(() => {
    if (!receipt) return;
    const timer = setTimeout(() => setReceipt(null), 5000);
    return () => clearTimeout(timer);
  }, [receipt]);
  const [riskAsset, setRiskAsset] = useState(
    stocks.find((s) => s.id === "MSFT"),
  );

  const { width: w, height: h } = useWindowDimensions(),
    mobile = w < 760,
    stack = w < 1000,
    pad = mobile ? 15 : 24;
  const [page, go] = useState(0),
    [id, select] = useState("NVDA"),
    [r, range] = useState(0),
    [line, setLine] = useState(false),
    [big, expand] = useState(false),
    [modal, show] = useState(""),
    [query, search] = useState(""),
    [qty, quantity] = useState(initialTicket.qty),
    [leverageText, setLeverageText] = useState(initialTicket.leverage),
    [side, direction] = useState(initialTicket.side),
    [msg, note] = useState(""),
    [portfolio, update] = useState(user),
    [ready, start] = useState(true),
    [tick, refresh] = useState(0),
    [order, confirm] = useState(null);
  const scroll = React.useRef();
  const news = useNews();
  const [article, selectArticle] = useState(null);
  const jump = (p, story = null) => {
    if (p === 4) selectArticle(story);
    go(p);
    expand(false);
    note("");
    scroll.current?.scrollTo({ y: 0, animated: false });
  };
  const { account, watch, version } = portfolio;
  const previousPositions = React.useRef(account.positions);
  useEffect(() => {
    const wasOpen = previousPositions.current[id]?.size;
    previousPositions.current = account.positions;
    if (!wasOpen || account.positions[id]?.size) return;
    quantity(initialTicket.qty);
    setLeverageText(initialTicket.leverage);
    direction(initialTicket.side);
    note("");
    confirm(null);
    show((current) => (current === "order" ? "" : current));
  }, [account.positions, id]);
  const writing = React.useRef(false);
  async function mutate(route, body) {
    if (writing.current) return;
    writing.current = true;
    start(false);
    try {
      const next = await api(route, { ...body, version });
      update(next);
      return next;
    } catch (e) {
      if (e.status === 409) update(await api("me"));
      throw e;
    } finally {
      writing.current = false;
      start(true);
    }
  }
  const legacy = (key) =>
    !!account.positions[key]?.size && !account.positions[key].perp;
  const perp = page === 1 && !legacy(id);
  const deskWeb = page === 1 && !mobile && !big && Platform.OS === "web";
  const { feed, perps, data, status, error } = useMarket(id, r, tick, perp);
  const spots = stocks.map(({ id, name, color }) => ({
    id,
    name,
    color,
    ...feed?.quotes[id],
  }));
  const contracts = spots
    .filter((s) => perpIds.includes(s.id) || legacy(s.id))
    .map((s) =>
      legacy(s.id)
        ? s
        : { ...stocks.find((x) => x.id === s.id), ...perps[s.id], perp: true },
    );
  const all = page === 1 ? contracts : spots;
  const a = all.find((s) => s.id === id) || { id };
  const live = perp ? freshPerp(a) : status === "online" && !!feed;
  const fresh = () =>
    perp
      ? freshPerp(a)
      : live &&
        Date.now() - feed.time < 5000 &&
        Date.now() - Date.parse(a.time) < 60000 &&
        Date.parse(a.time) <= Date.now() + 3000;
  const pick = (s) => {
    if (page === 3) {
      setRiskAsset(s);

      search("");
      show("");
      jump(3);
      return;
    }
    select(s.id);
    show("");
    search("");
    jump(page >= 2 ? 0 : page);
  };
  const toggle = (s) =>
    mutate("watch", { id: s.id }).catch(() => show("storage"));
  const positions = contracts
    .filter((s) => account.positions[s.id]?.size)
    .map((s) => ({ ...s, ...account.positions[s.id] }));
  const priced = positions.every((p) => p.p > 0);
  const pnl = positions.reduce(
    (sum, p) => sum + ((p.p ?? p.avg) - p.avg) * p.size,
    0,
  );
  const hasPerps = positions.some((p) => p.perp);
  useEffect(() => {
    if (!hasPerps) return;
    const timer = setInterval(async () => {
      if (writing.current) return;
      try {
        const next = await api("me");
        update((old) => (next.version > old.version ? next : old));
      } catch {}
    }, 4000);
    return () => clearInterval(timer);
  }, [hasPerps]);
  const margin = positions.reduce((sum, p) => sum + positionMargin(p), 0);
  const balance = account.cash + pnl,
    free = balance - margin;
  const ask = (sign = side, n = Number(qty)) => {
    try {
      if (!ready) throw Error("Chưa tải được tài khoản.");
      if (!fresh()) throw Error("Đang chờ báo giá mới để đặt lệnh.");
      const old = account.positions[id],
        requested = Number(leverageText.replace(",", "."));
      const px = execution(a, sign);
      const { opened } = orderMargin(old, sign, n, px, requested);
      if (!perp && opened)
        throw Error("Vị thế IEX cũ chỉ được giảm hoặc đóng.");
      const leverage = opened ? requested : leverageOf(old);
      const next = trade(
        account,
        id,
        sign,
        n,
        px,
        Math.min(0, pnl + (a.p - px) * n * sign),
        leverage,
        perp,
      ).positions[id];
      if (next.perp && (a.p - liquidation(next)) * next.size <= 0)
        throw Error("Giá đánh dấu đã chạm ngưỡng thanh lý. Hãy giảm đòn bẩy.");
      confirm({ sign, n, p: px, id, leverage, opened, perp });
      show("order");
      note("");
    } catch (e) {
      note(e.message);
    }
  };
  const submit = async () => {
    try {
      if (!fresh() || order.id !== id || order.perp !== perp)
        throw Error("Giá đã thay đổi. Vui lòng xem lại lệnh.");
      const result = await mutate("trade", {
        product: perp ? "xyz" : "iex",
        id,
        sign: order.sign,
        qty: order.n,
        leverage: order.leverage,
      });
      if (!result) return;
      const fill = result.account.history[0];
      const size = account.positions[id]?.size || 0;
      const closed =
        size * order.sign < 0 ? Math.min(Math.abs(size), fill.qty) : 0;
      setReceipt(
        closed ? { ...fill, closed, partial: closed < Math.abs(size) } : null,
      );
      confirm(null);
      note("");
    } catch (e) {
      note(e.message);
    }
    show("");
  };
  const nav = (
    <View
      style={{
        ...row,
        gap: mobile ? 0 : w < 1140 ? 3 : 12,
        ...(mobile
          ? {
              backgroundColor: panel,
              borderTopColor: border,
              borderTopWidth: 1,
            }
          : { height: 74 }),
      }}
    >
      {tabs.map((name, i) => {
        const Icon = icons[i],
          color = i === page ? green : muted;
        return (
          <B
            key={name}
            on={() => jump(i)}
            style={{
              height: mobile ? 65 : 74,
              borderRadius: 0,
              ...(mobile
                ? {
                    flex: 1,
                    flexDirection: "column",
                    gap: 3,
                    paddingHorizontal: 1,
                  }
                : {
                    paddingHorizontal: w < 1140 ? 5 : 14,
                    borderBottomColor: color,
                    borderBottomWidth: i === page ? 2 : 0,
                  }),
            }}
          >
            {(mobile || w >= 875) && (
              <Icon size={mobile ? 21 : 18} color={color} />
            )}
            <T c={color} s={mobile ? (w < 365 ? 9 : 11) : 14} f="bold">
              {name}
            </T>
          </B>
        );
      })}
    </View>
  );
  const stockRow = (s, searching = false) => (
    <B
      key={s.id}
      on={() => pick(s)}
      style={{
        ...row,
        paddingVertical: 11,
        paddingHorizontal: 10,
        gap: 10,
        backgroundColor: s.id === id ? "#1a3034" : "transparent",
        borderRadius: 10,
      }}
    >
      <Logo a={s} size={34} />
      <View style={{ flex: 1, gap: 3 }}>
        <T f="bold">{s.id}</T>
        <T s={11} c={muted}>
          {s.name}
        </T>
      </View>
      <T f="bold" s={14}>
        {s.p ? money(s.p) : "—"}
      </T>
      {searching ? (
        <B label="Theo dõi" on={() => toggle(s)}>
          <Star
            size={19}
            color={watch.includes(s.id) ? "#ffc457" : muted}
            fill={watch.includes(s.id) ? "#ffc457" : "none"}
          />
        </B>
      ) : (
        <Change a={s} pill />
      )}
    </B>
  );
  const chart = a.p > 0 && (
    <View
      style={{
        ...box,
        borderRadius: deskWeb ? 8 : 12,
        padding: mobile ? 12 : deskWeb ? 14 : 16,
        flex: deskWeb ? 1 : stack || big || (page && w < 1160) ? undefined : 1,
        minWidth: 0,
        gap: deskWeb ? 9 : 11,
      }}
    >
      <View style={{ ...spread, flexWrap: "wrap", gap: 6 }}>
        <View style={{ ...row, gap: 9 }}>
          <Logo a={a} size={deskWeb ? 34 : 42} />
          <Pressable onPress={() => show("search")}>
            <View style={{ ...row, gap: 6 }}>
              <T s={19} f="heavy">
                {id}
                {perp ? " · PERP" : ""}
              </T>
              <ChevronDown color={muted} size={16} />
            </View>
            <T s={12} c={muted}>
              {a.name}
            </T>
          </Pressable>
          <B label="Theo dõi mã" on={() => toggle(a)}>
            <Star
              size={18}
              color="#ffc457"
              fill={watch.includes(id) ? "#ffc457" : "none"}
            />
          </B>
        </View>
        {!mobile && (
          <View style={{ ...row, gap: 10 }}>
            <T s={deskWeb && w < 850 ? 20 : 24} f="heavy">
              ${money(a.p)}
            </T>
            <Change a={a} />
          </View>
        )}
        {page === 0 && !mobile && (
          <Action title="Giao dịch thử" on={() => jump(1)} />
        )}
      </View>
      {mobile && (
        <View style={{ ...row, gap: 10, flexWrap: "wrap" }}>
          <T f="heavy" s={mobile ? 26 : 32}>
            ${money(a.p)}
          </T>
          <Change a={a} />
          <T c={tone(a.change)} s={13}>
            {a.change > 0 ? "+" : ""}
            {money(a.p - a.p / (1 + a.change / 100))} USD
          </T>
        </View>
      )}
      {data && <Stats data={data} />}
      <View style={spread}>
        <View style={row}>
          {["1D", "1W", "1M", "3M", "1Y"].map((t, i) => (
            <B
              key={t}
              active={r === i}
              on={() => range(i)}
              style={{ paddingHorizontal: mobile ? 7 : 14 }}
            >
              <T c={r === i ? green : muted} s={13}>
                {t}
              </T>
            </B>
          ))}
        </View>
        <View style={row}>
          {[ChartCandlestick, ChartLine, big ? Minimize : Maximize].map(
            (Icon, i) => (
              <B
                key={i}
                label={["Nến", "Đường", big ? "Thu nhỏ" : "Phóng to"][i]}
                active={i === Number(line)}
                on={() => (i === 2 ? expand(!big) : setLine(!!i))}
                style={{ padding: mobile ? 5 : 8 }}
              >
                <Icon size={18} color={i === Number(line) ? green : muted} />
              </B>
            ),
          )}
        </View>
      </View>
      {data ? (
        <Chart
          key={id}
          data={data}
          line={line}
          r={r}
          height={
            deskWeb
              ? "fill"
              : big
                ? Math.max(380, h - 360)
                : mobile
                  ? page
                    ? 236
                    : 286
                  : page
                    ? Math.min(470, Math.max(310, h - 560))
                    : Math.max(286, Math.min(430, h - 620))
          }
        />
      ) : (
        <T c={muted}>
          {error
            ? "Không tải được lịch sử giá. Thử lại sau."
            : "Đang tải biểu đồ " + id + "…"}
        </T>
      )}
      {mobile && !page && <Action title="Giao dịch thử" on={() => jump(1)} />}
    </View>
  );
  const desk = {
    chart,
    big,
    stack: deskWeb ? false : stack,
    h,
    w,
    deskWeb,
    account,
    balance,
    pnl,
    margin,
    free,
    a,
    all: spots,
    watch,
    positions,
    side,
    direction,
    qty,
    quantity,
    leverageText,
    setLeverageText,
    msg,
    note,
    ask,
    open: (s) => {
      if (s) select(s.id);
      jump(1);
    },
  };
  const frame = {
    width: "100%",
    maxWidth: 1800,
    paddingHorizontal: mobile ? 10 : 20,
    alignSelf: "center",
  };
  return (
    <>
      <View style={{ borderBottomWidth: 1, borderColor: border }}>
        <View style={{ ...frame, ...spread, height: mobile ? 60 : 74 }}>
          <B on={() => jump(0)} style={{ padding: 0, gap: 9 }}>
            <Svg width={34} height={33} viewBox="0 0 36 34">
              <Path
                fill={green}
                d="M1 32V10L9 2v22zM12 2h7l6 12V7l8-6v30h-7L12 10z"
              />
              <Path fill="#2aa58f" d="M12 15l8 12-8 6z" />
            </Svg>
            <T f="heavy" s={25} style={{ letterSpacing: -1 }}>
              Neva
            </T>
          </B>
          {!mobile && nav}
          <View style={{ ...row, gap: mobile ? 10 : 18 }}>
            <B
              label="Tìm kiếm"
              on={() => show("search")}
              style={{
                backgroundColor: panel,
                borderColor: border,
                borderWidth: 1,
                paddingHorizontal: 12,
                height: 39,
              }}
            >
              <Search color={muted} size={18} />
              {w > 1140 && (
                <T c={muted} s={13} style={{ width: 150 }}>
                  {page === 1 ? "Tìm hợp đồng..." : "Tìm mã cổ phiếu..."}
                </T>
              )}
            </B>
            <B
              label="Hồ sơ cá nhân"
              on={() => show("account")}
              style={{ padding: 2, borderRadius: 24 }}
            >
              <Avatar email={user.email} profile={portfolio.profile} />
            </B>{" "}
          </View>
        </View>
      </View>
      <NewsStrip
        frame={frame}
        mobile={mobile}
        items={news.items}
        open={(story) => jump(4, story)}
      />
      <ScrollView
        ref={scroll}
        contentContainerStyle={{
          paddingBottom: deskWeb || page === 4 ? 12 : 36,
        }}
      >
        <View
          style={{
            ...frame,
            gap: deskWeb ? 9 : 12,
            paddingTop: deskWeb ? 9 : 14,
          }}
        >
          {page === 4 ? (
            <NewsScreen
              news={news}
              watch={watch}
              go={pick}
              selected={article}
              select={(story) => jump(4, story)}
            />
          ) : (
            <>
              <View style={{ ...spread, flexWrap: "wrap", gap: 6 }}>
                {page === 1 && !mobile ? (
                  <View style={{ flex: 1, marginRight: 16 }}>
                    <Ticker
                      all={all.filter((s) => s.p > 0)}
                      pick={pick}
                      selected={id}
                    />
                  </View>
                ) : (
                  page !== 0 && (
                    <T
                      s={mobile ? 21 : 27}
                      f="bold"
                      style={{ letterSpacing: -0.65 }}
                    >
                      {page === 3 ? "Dấu hiệu thao túng giá" : tabs[page]}
                    </T>
                  )
                )}
                {page === 3 ? (
                  <View style={{ ...row, gap: 7 }}>
                    <View
                      style={{
                        width: 7,
                        height: 7,
                        borderRadius: 4,
                        backgroundColor: "#ffc367",
                      }}
                    />
                    <T s={12} c={muted}>
                      Theo phiên
                    </T>
                  </View>
                ) : (
                  <B on={() => show("info")} style={{ padding: 3 }}>
                    <View
                      style={{
                        width: 7,
                        height: 7,
                        borderRadius: 5,
                        backgroundColor: live ? green : "#f7bf61",
                      }}
                    />
                    <T s={12} c={muted}>
                      {perp ? "XYZ · Hyperliquid" : messages[status]}
                    </T>
                    <Info color={muted} size={15} />
                  </B>
                )}
              </View>
              {page < 2 && a.time && (!deskWeb || !fresh()) && (
                <T c={fresh() ? muted : "#ffc367"} s={12}>
                  {perp
                    ? "Mark · XYZ"
                    : live
                      ? "IEX"
                      : "Đã ngắt kết nối · Giá cuối"}{" "}
                  · {id} · {new Date(a.time).toLocaleString("vi-VN")}{" "}
                  {!fresh() && page === 1 ? " · Tạm khóa đặt lệnh" : ""}
                </T>
              )}
              {page === 3 ? (
                <RiskScreen
                  key={riskAsset.id}
                  asset={riskAsset}
                  chooseAsset={() => show("search")}
                  quotes={all}
                  select={setRiskAsset}
                  live={live}
                />
              ) : page === 1 && perp && !perpIds.includes(id) ? (
                <View style={{ ...box, padding: 20, gap: 14 }}>
                  <T>{id} chưa có hợp đồng vĩnh cửu trên XYZ.</T>
                  <Action title="Chọn hợp đồng" on={() => show("search")} />
                </View>
              ) : (page === 1 || page === 2) &&
                (!priced ||
                  (page === 1 &&
                    !(a.p > 0 && a.ask > 0 && a.bid > 0) &&
                    perp)) ? (
                <View style={{ ...box, padding: 20, gap: 14 }}>
                  <T>Đang chờ báo giá để định giá vị thế và hợp đồng…</T>
                  <Action title="Chọn mã" on={() => show("search")} />
                </View>
              ) : !feed && !perp ? (
                <View style={{ ...box, padding: 22, gap: 16 }}>
                  <T f="bold" s={19}>
                    Chưa có giá thị trường
                  </T>
                  <T c={muted}>
                    {status === "missing_keys"
                      ? "Thêm khóa Alpaca vào .env trên máy chủ và khởi động lại API."
                      : "Kiểm tra kết nối và máy chủ giá (npm run api)."}
                  </T>
                  <Action title="Kết nối lại" on={() => refresh(tick + 1)} />
                </View>
              ) : page === 2 ? (
                <Portfolio {...desk} />
              ) : page === 1 ? (
                <Trade {...desk} />
              ) : (
                <Market {...desk} {...{ id, pick, toggle }} />
              )}
            </>
          )}
        </View>
      </ScrollView>
      {mobile && nav}
      {receipt && (
        <CloseNotice
          fill={receipt}
          mobile={mobile}
          dismiss={() => setReceipt(null)}
        />
      )}
      {modal === "account" && (
        <Profile
          email={user.email}
          portfolio={portfolio}
          close={() => show("")}
          save={(body) => mutate("profile", body)}
          logout={logout}
          value={!priced ? null : balance}
          goPortfolio={() => {
            show("");
            jump(2);
          }}
        />
      )}
      <Modal
        transparent
        animationType="none"
        visible={!!modal && modal !== "account"}
        onRequestClose={() => show("")}
      >
        <View
          style={{
            flex: 1,
            alignItems: "center",
            justifyContent: "center",
            padding: 14,
            backgroundColor: "#030811bf",
          }}
        >
          <Pressable
            style={{ position: "absolute", inset: 0 }}
            onPress={() => show("")}
          />
          <View
            style={{
              ...box,
              width: "100%",
              maxWidth: 480,
              maxHeight: modal === "order" ? "96%" : "82%",
              padding: 18,
              gap: 16,
            }}
          >
            <View style={spread}>
              <T s={18} f="bold">
                {
                  {
                    search: page === 1 ? "Chọn hợp đồng" : "Tìm cổ phiếu",
                    info: "Nguồn dữ liệu",

                    order: "Xác nhận lệnh thử",
                    storage: "Lỗi lưu dữ liệu",
                  }[modal]
                }
              </T>
              <B label="Đóng" on={() => show("")}>
                <X color={white} size={20} />
              </B>
            </View>
            {modal === "search" && (
              <>
                <TextInput
                  autoFocus
                  value={query}
                  onChangeText={search}
                  placeholder="Mã hoặc tên công ty"
                  placeholderTextColor={muted}
                  style={input}
                />
                <ScrollView keyboardShouldPersistTaps="handled">
                  {all
                    .filter((s) =>
                      (s.id + " " + s.name)
                        .toLowerCase()
                        .includes(query.trim().toLowerCase()),
                    )
                    .map((s) => stockRow(s, true))
                    .concat(
                      <T key="end" c={muted} s={12}>
                        Chọn ngôi sao để thay đổi danh sách theo dõi.
                      </T>,
                    )}
                </ScrollView>
              </>
            )}
            {modal === "order" && (!a.p || (perp && (!a.bid || !a.ask))) && (
              <T>Đang chờ báo giá hợp đồng…</T>
            )}
            {modal === "order" &&
              order &&
              a.p > 0 &&
              (!perp || (a.bid > 0 && a.ask > 0)) && (
                <OrderReview
                  {...{ a, order, account, margin, free, ready, submit }}
                  fresh={fresh()}
                  edit={() => show("")}
                />
              )}
            {modal === "storage" && (
              <T>
                Không lưu được thay đổi. Vui lòng kiểm tra kết nối và thử lại.
              </T>
            )}
            {modal === "info" && perp && (
              <T>
                XYZ · Hyperliquid. Nến theo giao dịch hợp đồng, lãi/lỗ mở theo
                giá đánh dấu. Lệnh thử mua ở giá chào bán và bán ở giá chào mua,
                chưa mô phỏng trượt giá hoặc phí giao dịch. Ký quỹ duy trì bằng
                0,5% giá trị vị thế. Funding mô phỏng theo tỷ lệ tại đầu giờ khi
                máy chủ có dữ liệu.
              </T>
            )}
            {modal === "info" && !perp && (
              <>
                <T>
                  {messages[status]}
                  {feed
                    ? " · Giá khớp cuối " +
                      new Date(a.time).toLocaleString("vi-VN")
                    : ""}
                  . WebSocket cập nhật mỗi giây khi phát sinh giao dịch. Dữ liệu
                  chỉ gồm IEX.{" "}
                </T>
                <T c={muted}>
                  Tăng mạnh xếp theo % thay đổi trong nhóm 12 cổ phiếu. Chỉ dùng
                  để luyện tập.
                </T>
                {
                  <Action
                    title="Tải lại"
                    on={() => {
                      refresh(tick + 1);
                      show("");
                    }}
                  />
                }
              </>
            )}
          </View>
        </View>
      </Modal>
    </>
  );
}
