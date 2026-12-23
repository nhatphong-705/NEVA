import React from "react";
import { View } from "react-native";
import { T, row, spread, muted, border } from "../../ui";
import { tone } from "../../ui/format";
import { surface, Stat, signed, usd } from "./TradingUI";
import { DailyRealizedChart } from "./DailyRealizedChart";

export function PortfolioInsights({ account, positions }) {
  const closed = account.history.filter(
    (trade) =>
      trade.kind !== "Funding" &&
      Number.isFinite(trade.realized) &&
      trade.realized !== 0,
  );
  const realized = closed.reduce((sum, trade) => sum + trade.realized, 0);
  const wins = closed.filter((trade) => trade.realized > 0).length;
  const exposure = positions.reduce(
    (sum, position) => sum + Math.abs(position.size * position.p),
    0,
  );
  const largest = positions.reduce(
    (max, position) => Math.max(max, Math.abs(position.size * position.p)),
    0,
  );
  const pnlRows = positions
    .filter(
      (position) =>
        position.p > 0 &&
        Number.isFinite(position.p) &&
        Number.isFinite(position.avg) &&
        Number.isFinite(position.size),
    )
    .map((position) => ({
      id: position.id,
      pnl: (position.p - position.avg) * position.size,
    }))
    .sort((a, b) => Math.abs(b.pnl) - Math.abs(a.pnl));
  const maxPnl = Math.max(
    1,
    ...pnlRows.map((position) => Math.abs(position.pnl)),
  );
  const stats = [
    ["Lãi/lỗ đã chốt", signed(realized) + " USD", tone(realized)],
    [
      "Lệnh có lãi",
      closed.length ? Math.round((wins / closed.length) * 100) + "%" : "—",
    ],
    ["Giá trị vị thế mở", usd(exposure)],
    [
      "Tập trung lớn nhất",
      exposure ? Math.round((largest / exposure) * 100) + "%" : "—",
    ],
  ];
  return (
    <View style={surface}>
      <View style={{ gap: 4 }}>
        <T f="bold" s={17}>
          Phân tích danh mục
        </T>
        <T s={12} c="#91a1b4">
          Thống kê từ lịch sử giao dịch; biểu đồ dùng giá hiện tại và giá vốn.
        </T>
      </View>
      <View style={{ ...row, flexWrap: "wrap", gap: 16 }}>
        {stats.map(([name, value, color]) => (
          <Stat
            key={name}
            half
            name={name}
            value={value}
            color={color}
            size={14}
          />
        ))}
      </View>
      <View
        style={{
          borderTopWidth: 1,
          borderColor: border,
          paddingTop: 12,
          gap: 10,
        }}
      >
        <View style={spread}>
          <T f="bold" s={14}>
            Lãi/lỗ mở theo mã
          </T>
          <View style={{ ...row, gap: 12 }}>
            <T c={tone(-1)} s={11}>
              Âm
            </T>
            <T c={muted} s={11}>
              0
            </T>
            <T c={tone(1)} s={11}>
              Dương
            </T>
          </View>
        </View>
        {!pnlRows.length ? (
          <T c={muted} s={12}>
            Chưa có vị thế được định giá để hiển thị biểu đồ.
          </T>
        ) : (
          pnlRows.map(({ id, pnl }) => {
            const width = Math.max(2, (Math.abs(pnl) / maxPnl) * 100) + "%";
            return (
              <View key={id} style={{ ...row, gap: 10 }}>
                <T f="bold" s={12} style={{ width: 52 }}>
                  {id}
                </T>
                <View
                  style={{
                    ...row,
                    flex: 1,
                    height: 16,
                    overflow: "hidden",
                  }}
                >
                  <View
                    style={{
                      flex: 1,
                      height: "100%",
                      justifyContent: "center",
                      alignItems: "flex-end",
                      borderRightWidth: 1,
                      borderColor: "#536174",
                      backgroundColor: "#111a25",
                    }}
                  >
                    {pnl < 0 && (
                      <View
                        style={{
                          height: 8,
                          width,
                          backgroundColor: tone(pnl),
                          borderTopLeftRadius: 4,
                          borderBottomLeftRadius: 4,
                        }}
                      />
                    )}
                  </View>
                  <View
                    style={{
                      flex: 1,
                      height: "100%",
                      justifyContent: "center",
                      alignItems: "flex-start",
                      backgroundColor: "#111a25",
                    }}
                  >
                    {pnl > 0 && (
                      <View
                        style={{
                          height: 8,
                          width,
                          backgroundColor: tone(pnl),
                          borderTopRightRadius: 4,
                          borderBottomRightRadius: 4,
                        }}
                      />
                    )}
                  </View>
                </View>
                <T
                  s={12}
                  f="bold"
                  c={tone(pnl)}
                  style={{ width: 104, textAlign: "right" }}
                >
                  {signed(pnl)}
                </T>
              </View>
            );
          })
        )}
      </View>
      <DailyRealizedChart history={account.history} />
    </View>
  );
}
