import React from "react";
import { View } from "react-native";
import { dailyRealizedPnl } from "../../../shared/trading";
import { T, row, spread, muted, border } from "../../ui";
import { green, tone } from "../../ui/format";
import { signed, usd } from "./TradingUI";

const chartHeight = 112;
const halfHeight = chartHeight / 2;
const maximumBarHeight = halfHeight - 7;

function shortValue(value) {
  const amount =
    Math.abs(value) < 100
      ? Number(Math.abs(value).toFixed(1)).toString()
      : Math.round(Math.abs(value)).toLocaleString("en-US");
  return (value > 0 ? "+" : "-") + "$" + amount;
}

export function DailyRealizedChart({ history }) {
  const days = dailyRealizedPnl(history);
  const maximum = Math.max(1, ...days.map((day) => Math.abs(day.realized)));
  return (
    <View
      style={{
        borderTopWidth: 1,
        borderColor: border,
        paddingTop: 12,
        gap: 10,
      }}
    >
      <View style={spread}>
        <View style={{ gap: 3 }}>
          <T f="bold" s={14}>
            Lãi/lỗ đã chốt theo ngày
          </T>
          <T c={muted} s={11}>
            Tối đa 7 ngày có lãi/lỗ đã chốt · USD
          </T>
        </View>
        <View style={{ ...row, gap: 10 }}>
          <View style={{ ...row, gap: 4 }}>
            <View
              style={{
                width: 7,
                height: 7,
                borderRadius: 4,
                backgroundColor: green,
              }}
            />
            <T c={muted} s={11}>
              Lãi
            </T>
          </View>
          <View style={{ ...row, gap: 4 }}>
            <View
              style={{
                width: 7,
                height: 7,
                borderRadius: 4,
                backgroundColor: tone(-1),
              }}
            />
            <T c={muted} s={11}>
              Lỗ
            </T>
          </View>
        </View>
      </View>
      {!days.length ? (
        <T c={muted} s={12}>
          Chưa có giao dịch đóng vị thế để thống kê lãi/lỗ theo ngày.
        </T>
      ) : (
        <>
          <View style={{ ...row, height: chartHeight + 34, gap: 4 }}>
            {days.map(({ date, realized }) => {
              const height = Math.abs(realized)
                ? Math.max(2, (Math.abs(realized) / maximum) * maximumBarHeight)
                : 0;
              const [, month, day] = date.split("-");
              return (
                <View
                  key={date}
                  accessibilityRole="image"
                  accessibilityLabel={
                    date + ", " + signed(realized) + " USD đã chốt"
                  }
                  style={{ flex: 1, minWidth: 20, alignItems: "stretch" }}
                >
                  <View
                    style={{
                      height: chartHeight,
                      position: "relative",
                      justifyContent: "center",
                    }}
                  >
                    <View
                      style={{
                        position: "absolute",
                        top: halfHeight,
                        left: 0,
                        right: 0,
                        height: 1,
                        backgroundColor: "#536174",
                      }}
                    />
                    {!!height && (
                      <View
                        style={{
                          position: "absolute",
                          left: "20%",
                          right: "20%",
                          ...(realized > 0
                            ? { bottom: halfHeight }
                            : { top: halfHeight }),
                          height,
                          backgroundColor: tone(realized),
                          borderRadius: 3,
                        }}
                      />
                    )}
                  </View>
                  <T c={muted} s={10} style={{ textAlign: "center" }}>
                    {month}/{day}
                  </T>
                  <T
                    c={tone(realized)}
                    s={9}
                    f="bold"
                    style={{ textAlign: "center" }}
                  >
                    {realized ? shortValue(realized) : usd(0)}
                  </T>
                </View>
              );
            })}
          </View>
        </>
      )}
    </View>
  );
}
