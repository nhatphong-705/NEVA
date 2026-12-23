import React, { useEffect, useRef, useState } from "react";
import {
  View,
  ScrollView,
  TextInput,
  Text,
  Animated,
  useWindowDimensions,
} from "react-native";
import { Search, RefreshCw, Star } from "lucide-react-native";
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
} from "../../ui";
import { green } from "../../ui/format";
import { stock, time, dateLabel, clean } from "./newsFormat";
import Article from "./Article";
export default function NewsScreen({
  news,
  watch,
  go,
  selected,
  select,
  savedStore,
}) {
  const { width, height } = useWindowDimensions(),
    compact = width < 920;
  const [term, search] = useState(""),
    [following, filter] = useState(false),
    [savedOnly, showSaved] = useState(false),
    [saveError, setSaveError] = useState("");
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
  const sourceItems = savedOnly ? savedStore.items : news.items;
  const matches = sourceItems.filter(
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
    ? sourceItems.find((n) => n.id === selected.id) ||
      (savedOnly ? null : selected)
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
      saved={savedStore.items.some((story) => story.id === current.id)}
      toggleSaved={async (story) => {
        setSaveError("");
        const exists = savedStore.items.some((item) => item.id === story.id);
        try {
          await savedStore.replace(
            exists
              ? savedStore.items.filter((item) => item.id !== story.id)
              : [story, ...savedStore.items].slice(0, 200),
          );
        } catch (error) {
          setSaveError(error.message);
        }
      }}
      canTranslate={news.canTranslate}
      back={() => select(null)}
      others={sourceItems.filter(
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
      {(saveError || savedStore.error) && (
        <T c="#ff8f91" s={12}>
          {saveError || savedStore.error}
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
                <B
                  on={() => {
                    showSaved(!savedOnly);
                    select(null);
                  }}
                  active={savedOnly}
                >
                  <T s={12} f="bold" c={savedOnly ? green : muted}>
                    Đã lưu ({savedStore.items.length})
                  </T>
                </B>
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
                      {savedOnly && !savedStore.items.length
                        ? "Bạn chưa lưu bài viết nào."
                        : news.loading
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
