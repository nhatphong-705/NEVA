import React from "react";
import { View } from "react-native";
import { Depth } from "./OrderBook";
import { Ticket } from "./OrderTicket";
import { Ledger } from "./Ledger";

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
