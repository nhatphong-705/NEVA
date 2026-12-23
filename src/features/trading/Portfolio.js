import { positionMargin } from "../../../shared/trading";
import React, { useState } from "react";
import { View } from "react-native";
import Svg, { Circle } from "react-native-svg";
import { ArrowUpRight, Download, Wallet } from "lucide-react-native";
import { T, B, row, spread, white, muted, border, tint } from "../../ui";
import { tone, green } from "../../ui/format";
import {
  surface,
  rule,
  usd,
  signed,
  blue,
  amber,
  Stat,
  Pair,
} from "./TradingUI";
import { Ledger } from "./Ledger";
import { PortfolioInsights } from "./PortfolioInsights";
import { TradeJournal } from "./TradeJournal";
import { exportPortfolioCsv } from "./exportPortfolio";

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
  const [exporting, setExporting] = useState(false);
  const [exportError, setExportError] = useState("");
  const realized = account.cash - 100000,
    gain = balance - 100000;
  async function exportCsv() {
    if (exporting) return;
    setExporting(true);
    setExportError("");
    try {
      await exportPortfolioCsv(account, props.positions);
    } catch (error) {
      setExportError(error.message || "Không thể xuất tệp CSV.");
    } finally {
      setExporting(false);
    }
  }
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
            <View style={{ ...row, gap: 5 }}>
              <B
                label="Xuất danh mục CSV"
                on={exportCsv}
                style={{ backgroundColor: tint }}
              >
                <Download size={15} color={green} />
                <T s={12} c={green}>
                  {exporting ? "Đang xuất…" : "CSV"}
                </T>
              </B>
              <B on={() => open()} style={{ backgroundColor: tint }}>
                <T s={12} c={green}>
                  Giao dịch
                </T>
                <ArrowUpRight size={15} color={green} />
              </B>
            </View>
          </View>
          {exportError ? (
            <T c="#ff8f91" s={12}>
              {exportError}
            </T>
          ) : null}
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
      <PortfolioInsights account={account} positions={props.positions} />
      {props.journal && (
        <TradeJournal store={props.journal} account={account} />
      )}
      <View style={{ flexDirection: stack ? "column" : "row", gap: 14 }}>
        <Ledger {...props} portfolio mobile={stack} />
      </View>
    </>
  );
}
