import React, { useEffect, useRef, useState, memo } from "react";
import { View, Platform, Linking } from "react-native";
import { B, T, muted } from "../ui";
import html from "./chartDocument";
import NativeChart from "./Chart";
const Frame =
  Platform.OS === "web" ? "iframe" : require("react-native-webview").WebView;

const source = { html };
export default memo(function LiveChart({ data, line, r, height }) {
  const ref = useRef(null),
    ready = useRef(false);
  const [phase, setPhase] = useState(Platform.OS === "web" ? "web" : "loading");
  const fallback = () => setPhase("fallback");
  useEffect(() => {
    if (phase !== "loading") return;
    const timer = setTimeout(fallback, 5000);
    return () => clearTimeout(timer);
  }, [phase]);
  const payload = {
    type: "neva-bars",
    line,
    r,
    rows: data.map((b) => ({
      time: Math.floor(Date.parse(b.t) / 1000),
      open: b.o,
      high: b.h,
      low: b.l,
      close: b.c,
      volume: b.v,
    })),
  };
  function push() {
    if (!ready.current || !ref.current) return;
    if (Platform.OS === "web")
      ref.current.contentWindow.postMessage(payload, "*");
    else
      ref.current.injectJavaScript(
        "window.draw(" + JSON.stringify(payload) + ");true;",
      );
  }
  useEffect(push, [data, r, line]);
  if (phase === "fallback")
    return <NativeChart data={data} line={line} r={r} height={height} />;
  const loaded = () => {
    ready.current = true;
    push();
  };
  return (
    <View style={height === "fill" ? { flex: 1, minHeight: 230 } : undefined}>
      <View
        style={height === "fill" ? { flex: 1, minHeight: 210 } : { height }}
      >
        {Platform.OS === "web" ? (
          <Frame
            ref={ref}
            title="TradingView Lightweight Charts"
            onLoad={loaded}
            srcDoc={html}
            sandbox="allow-scripts allow-popups allow-popups-to-escape-sandbox"
            style={{
              border: 0,
              width: "100%",
              height: height === "fill" ? "100%" : height,
              ...(height === "fill" ? { position: "absolute", inset: 0 } : {}),
            }}
          />
        ) : (
          <Frame
            ref={ref}
            source={source}
            originWhitelist={["*"]}
            onLoad={loaded}
            onMessage={({ nativeEvent }) => {
              if (nativeEvent.data === "drawn") setPhase("drawn");
            }}
            onError={fallback}
            onRenderProcessGone={fallback}
            onContentProcessDidTerminate={fallback}
            style={{ flex: 1, backgroundColor: "#121a25" }}
            javaScriptEnabled
            scrollEnabled={false}
            onShouldStartLoadWithRequest={({ url }) => {
              if (url.startsWith("https://www.tradingview.com/")) {
                Linking.openURL(url);
                return false;
              }
              return url === "about:blank" || url.startsWith("data:");
            }}
          />
        )}
      </View>
      <B
        style={{ alignSelf: "flex-start", padding: 2 }}
        on={() => Linking.openURL("https://www.tradingview.com/")}
      >
        <T s={10} c={muted}>
          TradingView Lightweight Charts™ © 2026 TradingView, Inc.
        </T>
      </B>
    </View>
  );
});
