import React from "react";
import { View } from "react-native";
import {
  ChartNoAxesCombined,
  ArrowLeftRight,
  Wallet,
  Newspaper,
  ShieldCheck,
} from "lucide-react-native";
import { green } from "../ui/format";
import { T, B, row, muted, border, panel } from "../ui";

const tabs = ["Thị trường", "Trade demo", "Danh mục", "Rủi ro", "Tin tức"],
  icons = [ChartNoAxesCombined, ArrowLeftRight, Wallet, ShieldCheck, Newspaper];
export { tabs };
export default function Navigation({ mobile, w, page, jump }) {
  return (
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
}
