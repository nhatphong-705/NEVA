import React, { useEffect, useRef, useState } from "react";
import {
  View,
  ScrollView,
  TextInput,
  Text,
  Animated,
  Easing,
  AccessibilityInfo,
  Platform,
  Linking,
  useWindowDimensions,
} from "react-native";
import {
  Newspaper,
  Pause,
  Play,
  Search,
  ArrowLeft,
  ChevronLeft,
  ChevronRight,
  History,
  ArrowUpRight,
  RefreshCw,
  ChartNoAxesCombined,
  Languages,
  Star,
} from "lucide-react-native";
import { authorized, base } from "./client";
import {
  B,
  T,
  Logo,
  row,
  spread,
  box,
  input,
  bg,
  border,
  white,
  muted,
  tint,
} from "./ui";
import { green } from "./Chart";
import { stocks } from "./market";

const stock = (id) => stocks.find((s) => s.id === id);
const time = (date) =>
  new Date(date).toLocaleTimeString("vi-VN", {
    hour: "2-digit",
    minute: "2-digit",
  });
const dateLabel = (date) =>
  new Date(date).toLocaleDateString("vi-VN", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  });
const clean = (s) =>
  s
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/đ/g, "d");
async function read(path) {
  const response = await authorized(base + "/news" + path);
  if (!response.ok) throw Error("news");
  return response.json();
}
export function useNews() {
  const [data, set] = useState({ items: [], loading: true });
  const [version, refresh] = useState(0);
  useEffect(() => {
    let active = true,
      timer;
    async function load() {
      let delay = 60000;
      try {
        const next = await read("");
        if (!active) return;
        set(next);
        if (next.translating) delay = 5000;
      } catch {
        if (!active) return;
        set((prev) => ({ ...prev, stale: true, loading: false }));
        delay = 20000;
      }
      timer = setTimeout(load, delay);
    }
    load();
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [version]);
  return { ...data, refresh: () => refresh((n) => n + 1) };
}

export function NewsStrip({ items, open, mobile, frame }) {
  const offset = useRef(new Animated.Value(0)).current;
  const [width, resize] = useState(0),
    [paused, pause] = useState(false),
    [hover, hold] = useState(false);
  const titles = items.slice(0, 7);
  const first = titles[0]?.id;
  useEffect(() => {
    let active = true;
    AccessibilityInfo.isReduceMotionEnabled().then((reduce) => {
      if (active && reduce) pause(true);
    });
    const sub = AccessibilityInfo.addEventListener(
      "reduceMotionChanged",
      pause,
    );
    return () => {
      active = false;
      sub.remove();
    };
  }, []);
  useEffect(() => {
    offset.setValue(0);
  }, [first, width]);
  useEffect(() => {
    if (!width || paused || hover) return;
    let running = true;
    function run(from) {
      if (!running) return;
      Animated.timing(offset, {
        toValue: -width,
        duration: Math.max(1, (width + from) * 22),
        easing: Easing.linear,
        useNativeDriver: Platform.OS !== "web",
        isInteraction: false,
      }).start(({ finished }) => {
        if (running && finished) {
          offset.setValue(0);
          run(0);
        }
      });
    }
    offset.stopAnimation(run);
    return () => {
      running = false;
      offset.stopAnimation();
    };
  }, [width, paused, hover, first]);
  if (!items.length) return null;
  const Icon = paused ? Play : Pause;
  return (
    <View
      style={{
        backgroundColor: "#101925",
        borderBottomWidth: 1,
        borderColor: border,
      }}
    >
      <View style={{ ...frame, ...row, height: 34, gap: 10 }}>
        <B
          label="Mở bản tin"
          on={() => open(null)}
          style={{
            padding: 0,
            paddingRight: 10,
            borderRightWidth: 1,
            borderColor: border,
            borderRadius: 0,
          }}
        >
          <Newspaper size={15} color={green} />
          <T c={green} f="bold" s={12}>
            {mobile ? "Tin" : "Tin mới"}
          </T>
        </B>
        <View
          style={{ flex: 1, height: 34, overflow: "hidden" }}
          {...(Platform.OS === "web"
            ? {
                onMouseEnter: () => hold(true),
                onMouseLeave: () => hold(false),
              }
            : {})}
        >
          <Animated.View
            style={{
              ...row,
              position: "absolute",
              left: 0,
              top: 0,
              transform: [{ translateX: offset }],
            }}
          >
            {[0, 1].map((copy) => (
              <View
                key={copy}
                onLayout={
                  copy ? undefined : (e) => resize(e.nativeEvent.layout.width)
                }
                style={row}
              >
                {titles.map((n) => (
                  <B
                    key={n.id}
                    label={"Đọc tin " + (n.vi || n.title)}
                    on={() => open(n)}
                    style={{ height: 34, padding: 0, paddingRight: 32 }}
                  >
                    <T s={12} f="bold" c={green}>
                      {n.symbols[0]}
                    </T>
                    <T s={12}>{n.vi || n.title}</T>
                  </B>
                ))}
              </View>
            ))}
          </Animated.View>
        </View>
        <B
          label={paused ? "Chạy tiêu đề" : "Tạm dừng tiêu đề"}
          on={() => pause(!paused)}
          style={{ padding: 6 }}
        >
          <Icon color={muted} size={14} />
        </B>
      </View>
    </View>
  );
}

function Article({
  item,
  compact,
  back,
  others,
  select,
  go,
  canTranslate,
  matches,
}) {
  const [original, toggle] = useState(false),
    [text, setText] = useState(item.translation),
    [error, fail] = useState(false);
  useEffect(() => {
    if (!canTranslate || text) return;
    let active = true;
    const timer = setTimeout(
      () =>
        read("/" + item.id)
          .then((data) => {
            if (active) setText(data.text);
          })
          .catch(() => {
            if (active) fail(true);
          }),
      450,
    );
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [item.id, canTranslate]);
  const ticker = item.symbols[0],
    company = stock(ticker);
  const title = original ? item.title : item.vi || item.title;
  const index = matches.findIndex((n) => n.id === item.id);
  const related = others.slice(0, 3);
  return (
    <View
      style={{
        ...(compact ? box : {}),
        flex: compact ? undefined : 1,
        minWidth: 0,
        paddingHorizontal: compact ? 16 : 28,
        paddingTop: compact ? 16 : 23,
        paddingBottom: compact ? 16 : 0,
        gap: 19,
        borderRadius: 12,
      }}
    >
      <View style={{ ...spread, flexWrap: "wrap", gap: 10 }}>
        {compact && (
          <B on={back} style={{ padding: 0 }}>
            <ArrowLeft size={17} color={green} />
            <T c={green} s={13}>
              Danh sách tin
            </T>
          </B>
        )}
        <View style={{ ...row, gap: 9 }}>
          <Logo a={company} size={34} />
          <View>
            <T f="bold">{ticker}</T>
            <T c={muted} s={12}>
              {company.name}
            </T>
          </View>
        </View>
        {!compact && (
          <B on={() => go(company)} style={{ backgroundColor: tint }}>
            <ChartNoAxesCombined color={green} size={16} />
            <T s={13} c={green}>
              Xem biểu đồ
            </T>
          </B>
        )}
      </View>
      <View style={{ gap: 12, maxWidth: 820 }}>
        <T
          s={compact ? 21 : 28}
          f="heavy"
          style={{ lineHeight: compact ? 30 : 38, letterSpacing: -0.5 }}
        >
          {title}
        </T>
        <View style={{ ...row, gap: 10, flexWrap: "wrap" }}>
          <T c={green} f="bold" s={13}>
            {item.source}
          </T>
          <T c={muted} s={12}>
            {time(item.date)} · {dateLabel(item.date)}
          </T>
        </View>
      </View>
      <View
        style={{
          borderTopWidth: 1,
          borderColor: border,
          paddingTop: 15,
          gap: 14,
        }}
      >
        {(item.vi || text || canTranslate) && (
          <View style={{ ...spread, flexWrap: "wrap", gap: 6 }}>
            <T s={12} c={muted}>
              {original
                ? "Bản gốc tiếng Anh"
                : text
                  ? "Bản dịch tự động"
                  : error
                    ? "Nội dung gốc tiếng Anh"
                    : "Đang dịch nội dung…"}
            </T>
            {(item.vi || text) && (
              <B on={() => toggle(!original)} style={{ padding: 3 }}>
                <Languages color={muted} size={15} />
                <T s={12}>{original ? "Tiếng Việt" : "Xem bản gốc"}</T>
              </B>
            )}
          </View>
        )}
        {(original || !text ? item.body : text).split(/\n+/).map((p, i) => (
          <T
            key={i}
            s={16}
            f="regular"
            style={{ lineHeight: 28, maxWidth: 740 }}
          >
            {p}
          </T>
        ))}
        <View style={{ ...row, gap: 10, flexWrap: "wrap" }}>
          {item.url && (
            <B
              on={() => Linking.openURL(item.url).catch(() => fail(true))}
              style={{ padding: 0 }}
            >
              <T s={13} c={green}>
                Liên kết từ nguồn tin
              </T>
              <ArrowUpRight size={15} color={green} />
            </B>
          )}
          {compact && (
            <B on={() => go(company)} style={{ backgroundColor: tint }}>
              <T s={13} c={green}>
                Biểu đồ {ticker}
              </T>
            </B>
          )}
        </View>
      </View>
      {!!related.length && (
        <View
          style={{
            borderTopWidth: 1,
            borderColor: border,
            paddingTop: 18,
            gap: 16,
          }}
        >
          <View style={{ ...row, gap: 9 }}>
            <History size={17} color={green} />
            <T f="bold" s={16}>
              Dòng tin {ticker}
            </T>
          </View>
          <View>
            {related.map((n, i) => (
              <B
                key={n.id}
                on={() => select(n)}
                label={"Tin liên quan " + (n.vi || n.title)}
                style={{
                  padding: 0,
                  alignItems: "stretch",
                  gap: compact ? 8 : 14,
                }}
              >
                <View style={{ width: 44, alignItems: "flex-end", gap: 2 }}>
                  <T f="bold" s={13}>
                    {dateLabel(n.date).slice(0, 5)}
                  </T>
                  <T s={11} c={muted}>
                    {time(n.date)}
                  </T>
                </View>
                <View style={{ width: 10, alignItems: "center" }}>
                  {i > 0 && (
                    <View
                      style={{
                        position: "absolute",
                        top: 0,
                        height: 10,
                        width: 1,
                        backgroundColor: "#385265",
                      }}
                    />
                  )}
                  {i < related.length - 1 && (
                    <View
                      style={{
                        position: "absolute",
                        top: 10,
                        bottom: 0,
                        width: 1,
                        backgroundColor: "#385265",
                      }}
                    />
                  )}
                  <View
                    style={{
                      marginTop: 6,
                      width: 8,
                      height: 8,
                      borderRadius: 4,
                      borderWidth: 1.5,
                      borderColor: i ? muted : green,
                      backgroundColor: i ? "#121a25" : green,
                    }}
                  />
                </View>
                <View
                  style={{
                    flex: 1,
                    gap: 4,
                    paddingBottom: i < related.length - 1 ? 17 : 4,
                  }}
                >
                  <T f="bold" style={{ lineHeight: 21 }}>
                    {n.vi || n.title}
                  </T>
                  <T s={12} c={muted}>
                    {n.source}
                  </T>
                </View>
              </B>
            ))}
          </View>
        </View>
      )}
      {index >= 0 && matches.length > 1 && (
        <View
          style={{
            ...spread,
            marginTop: "auto",
            paddingVertical: compact ? 5 : 12,
            borderTopWidth: 1,
            borderColor: border,
          }}
        >
          <B
            label="Tin trước"
            on={index ? () => select(matches[index - 1]) : undefined}
            style={{ paddingHorizontal: 0, opacity: index ? 1 : 0.4 }}
          >
            <ChevronLeft size={16} color={muted} />
            <T s={13}>Tin trước</T>
          </B>
          <T c={muted} s={12}>
            {index + 1} / {matches.length}
          </T>
          <B
            label="Tin tiếp"
            on={
              index + 1 < matches.length
                ? () => select(matches[index + 1])
                : undefined
            }
            style={{
              paddingHorizontal: 0,
              opacity: index + 1 < matches.length ? 1 : 0.4,
            }}
          >
            <T s={13}>Tin tiếp</T>
            <ChevronRight size={16} color={green} />
          </B>
        </View>
      )}
    </View>
  );
}

export default function NewsScreen({ news, watch, go, selected, select }) {
  const { width, height } = useWindowDimensions(),
    compact = width < 920;
  const [term, search] = useState(""),
    [following, filter] = useState(false);
  const list = useRef(null),
    offsets = useRef({}),
    scrollY = useRef(0);
  const [viewport, measure] = useState(0),
    [total, measureTotal] = useState(0);
  const progress = useRef(new Animated.Value(0)).current;
  const thumb = Math.min(
    viewport,
    Math.max(32, (viewport * viewport) / Math.max(1, total)),
  );
  const matches = news.items.filter(
    (n) =>
      (!following || n.symbols.some((s) => watch.includes(s))) &&
      clean(
        [
          n.vi,
          n.title,
          ...n.symbols,
          ...n.symbols.map((s) => stock(s).name),
        ].join(" "),
      ).includes(clean(term.trim())),
  );
  const current = selected
    ? news.items.find((n) => n.id === selected.id) || selected
    : compact
      ? null
      : matches[0];
  useEffect(() => {
    if (compact || !current) return;
    const target = offsets.current[current.id];
    if (!target) return;
    if (
      target.y < scrollY.current ||
      target.y + target.height > scrollY.current + viewport
    )
      list.current?.scrollTo({
        y: Math.max(0, target.y - viewport / 3),
        animated: false,
      });
  }, [current?.id, compact, viewport]);
  const details = current && (
    <Article
      matches={matches}
      key={current.id}
      item={current}
      compact={compact}
      go={go}
      select={select}
      canTranslate={news.canTranslate}
      back={() => select(null)}
      others={news.items.filter(
        (n) => n.id !== current.id && n.symbols.includes(current.symbols[0]),
      )}
    />
  );
  return (
    <>
      <View style={{ ...spread, flexWrap: "wrap", gap: 5 }}>
        <T s={compact ? 21 : 26} f="heavy">
          Tin chứng khoán Mỹ
        </T>
        <B label="Cập nhật tin" on={news.refresh} style={{ padding: 4 }}>
          <RefreshCw size={14} color={muted} />
          <T c={muted} s={12}>
            {news.updated ? "Cập nhật " + time(news.updated) : "Tải lại"}
          </T>
        </B>
      </View>
      {news.stale && (
        <T c="#ffc367" s={13}>
          {news.items.length
            ? "Đang hiển thị tin đã lưu. Chưa kết nối lại được nguồn tin."
            : "Chưa tải được tin. Hãy thử tải lại."}
        </T>
      )}
      <View
        style={{
          flexDirection: compact ? "column" : "row",
          alignItems: "stretch",
          ...(!compact && current
            ? {
                ...box,
                borderRadius: 12,
                overflow: "hidden",
                minHeight: Math.max(500, height - 191),
              }
            : {}),
        }}
      >
        {(!compact || !current) && (
          <View
            style={{
              ...(compact || !current
                ? { ...box, width: "100%", borderRadius: 12 }
                : {
                    width: "36%",
                    maxWidth: 540,
                    borderRightWidth: 1,
                    borderColor: border,
                    backgroundColor: "#0f1722",
                  }),
              overflow: "hidden",
            }}
          >
            <View style={{ padding: 12, gap: 10 }}>
              <View
                style={{
                  ...row,
                  backgroundColor: bg,
                  paddingHorizontal: 10,
                  borderRadius: 8,
                }}
              >
                <Search color={muted} size={16} />
                <TextInput
                  accessibilityLabel="Tìm tin tức"
                  placeholder="Tìm mã, công ty hoặc tiêu đề"
                  placeholderTextColor={muted}
                  value={term}
                  onChangeText={(s) => {
                    search(s);
                    select(null);
                  }}
                  style={{
                    ...input,
                    flex: 1,
                    minWidth: 0,
                    fontSize: 13,
                    borderWidth: 0,
                  }}
                />
              </View>
              <View style={{ ...row, gap: 6 }}>
                {[false, true].map((f) => (
                  <B
                    key={String(f)}
                    on={() => {
                      filter(f);
                      select(null);
                    }}
                    active={following === f}
                  >
                    {f && <Star color={following ? green : muted} size={14} />}
                    <T s={13} f="bold" c={following === f ? green : muted}>
                      {f ? "Đang theo dõi" : "Mới nhất"}
                    </T>
                  </B>
                ))}
              </View>
            </View>
            <View
              style={
                !compact && current ? { flex: 1, minHeight: 320 } : undefined
              }
            >
              <ScrollView
                ref={list}
                style={
                  !compact && current
                    ? {
                        position: "absolute",
                        top: 0,
                        bottom: 0,
                        left: 0,
                        right: 0,
                      }
                    : undefined
                }
                showsVerticalScrollIndicator={false}
                scrollEventThrottle={16}
                onLayout={(e) => measure(e.nativeEvent.layout.height)}
                onContentSizeChange={(_, h) => measureTotal(h)}
                onScroll={(e) => {
                  scrollY.current = e.nativeEvent.contentOffset.y;
                  progress.setValue(scrollY.current);
                }}
                keyboardShouldPersistTaps="handled"
              >
                {!matches.length && (
                  <View style={{ padding: 18 }}>
                    <T c={muted}>
                      {news.loading
                        ? "Đang tải tin…"
                        : following && !watch.length
                          ? "Thêm mã vào danh sách theo dõi để xem tin tại đây."
                          : news.stale && !news.items.length
                            ? "Nguồn tin tạm thời gián đoạn."
                            : "Không tìm thấy tin phù hợp."}
                    </T>
                  </View>
                )}
                {matches.map((n) => {
                  const active = n.id === current?.id;
                  return (
                    <View
                      key={n.id}
                      onLayout={(e) => {
                        offsets.current[n.id] = e.nativeEvent.layout;
                      }}
                    >
                      <B
                        on={() => select(n)}
                        style={{
                          alignItems: "flex-start",
                          paddingHorizontal: compact ? 11 : 16,
                          paddingVertical: 15,
                          borderRadius: 0,
                          gap: 11,
                          borderTopWidth: 1,
                          borderColor: border,
                          borderLeftWidth: 3,
                          borderLeftColor: active ? green : "transparent",
                          backgroundColor: active ? "#162d34" : "transparent",
                        }}
                      >
                        <Logo
                          a={stock(n.symbols[0])}
                          size={compact ? 28 : 32}
                        />
                        <View style={{ flex: 1, gap: 5, minWidth: 0 }}>
                          <View style={{ ...row, gap: 8 }}>
                            <T s={12} f="bold" c={active ? green : white}>
                              {n.symbols[0]}
                            </T>
                            <T s={11} c={muted} style={{ flex: 1 }}>
                              {n.source}
                            </T>
                            <T s={11} c={muted}>
                              {time(n.date)} · {dateLabel(n.date).slice(0, 5)}
                            </T>
                          </View>
                          <Text
                            numberOfLines={3}
                            style={{
                              color: white,
                              fontFamily: active ? "bold" : "medium",
                              fontSize: 14,
                              lineHeight: 21,
                            }}
                          >
                            {n.vi || n.title}
                          </Text>
                        </View>
                      </B>
                    </View>
                  );
                })}
              </ScrollView>
              {!compact && total > viewport && viewport > 0 && (
                <Animated.View
                  pointerEvents="none"
                  style={{
                    position: "absolute",
                    right: 2,
                    top: 0,
                    width: 4,
                    borderRadius: 4,
                    backgroundColor: "#465c71",
                    height: thumb,
                    transform: [
                      {
                        translateY: progress.interpolate({
                          inputRange: [0, total - viewport],
                          outputRange: [0, viewport - thumb],
                          extrapolate: "clamp",
                        }),
                      },
                    ],
                  }}
                />
              )}
            </View>
          </View>
        )}
        {details}
      </View>
    </>
  );
}
