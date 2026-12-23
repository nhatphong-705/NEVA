import React, { useEffect, useRef, useState } from "react";
import {
  View,
  Animated,
  Easing,
  AccessibilityInfo,
  Platform,
} from "react-native";
import { Newspaper, Pause, Play } from "lucide-react-native";
import { B, T, row, border, muted } from "../../ui";
import { green } from "../../ui/format";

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
