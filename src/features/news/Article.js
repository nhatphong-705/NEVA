import React, { useEffect, useState } from "react";
import { View, Linking } from "react-native";
import {
  ArrowLeft,
  ChevronLeft,
  ChevronRight,
  History,
  ArrowUpRight,
  ChartNoAxesCombined,
  Languages,
  Bookmark,
} from "lucide-react-native";
import { B, T, Logo, row, spread, box, border, muted, tint } from "../../ui";
import { green } from "../../ui/format";
import { stock, time, dateLabel } from "./newsFormat";
import { readNews } from "../../api/news";
export default function Article({
  item,
  compact,
  back,
  others,
  select,
  go,
  canTranslate,
  matches,
  saved,
  toggleSaved,
}) {
  const [original, toggle] = useState(false),
    [text, setText] = useState(item.translation),
    [error, fail] = useState(false);
  useEffect(() => {
    if (!canTranslate || text) return;
    let active = true;
    const timer = setTimeout(
      () =>
        readNews("/" + item.id)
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
        <View style={{ ...row, gap: 6 }}>
          <B
            on={() => toggleSaved(item)}
            style={{ backgroundColor: saved ? tint : "transparent" }}
          >
            <Bookmark
              color={saved ? green : muted}
              fill={saved ? green : "none"}
              size={16}
            />
            <T s={13} c={saved ? green : muted}>
              {saved ? "Đã lưu" : "Lưu tin"}
            </T>
          </B>
          {!compact && (
            <B on={() => go(company)} style={{ backgroundColor: tint }}>
              <ChartNoAxesCombined color={green} size={16} />
              <T s={13} c={green}>
                Xem biểu đồ
              </T>
            </B>
          )}
        </View>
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
