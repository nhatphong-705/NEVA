import React, { useState } from "react";
import { View, Platform } from "react-native";
import Svg, { Path, Circle, Text as Label } from "react-native-svg";
import { white, muted, border } from "../../ui";
import { green, red } from "../../ui/format";
import { amber } from "./RiskUI";
export default function Plot({ points, index, setIndex, compact }) {
  const [w, resize] = useState(0);
  const h = compact ? 202 : 260,
    W = w - 43,
    H = h - 42;
  const hi = Math.ceil(
    Math.max(...points.map((p) => Math.max(p.energy, p.threshold))),
  );
  const lo = Math.floor(
    Math.min(...points.map((p) => Math.min(p.energy, p.threshold))),
  );
  const x = (i) => 12 + (i * W) / (points.length - 1),
    y = (n) => 12 + (H * (hi - n)) / (hi - lo || 1);
  const line = (k) =>
    points.map((p, i) => (i ? "L" : "M") + x(i) + " " + y(p[k])).join("");
  const pick = (px) =>
    setIndex(
      Math.max(
        0,
        Math.min(
          points.length - 1,
          Math.round(((px - 12) / W) * (points.length - 1)),
        ),
      ),
    );
  const events =
    Platform.OS === "web"
      ? {
          onClick: (e) =>
            pick(e.clientX - e.currentTarget.getBoundingClientRect().left),
        }
      : { onTouchEnd: (e) => pick(e.nativeEvent.locationX) };
  const p = points[index];
  return (
    <View
      onLayout={(e) => resize(e.nativeEvent.layout.width)}
      style={{
        height: h,
        ...(Platform.OS === "web" ? { cursor: "crosshair" } : {}),
      }}
      {...events}
    >
      {W > 0 && (
        <Svg width={w} height={h} pointerEvents="none">
          {Array.from({ length: hi - lo + 1 }, (_, i) => hi - i).map((n) => (
            <React.Fragment key={n}>
              <Path
                d={"M12 " + y(n) + "h" + W}
                stroke={n === 0 ? "#40516a" : border}
                strokeDasharray="4 4"
              />
              <Label
                x={w - 3}
                y={y(n) + 4}
                textAnchor="end"
                fill={muted}
                fontSize={11}
              >
                {n}
              </Label>
            </React.Fragment>
          ))}
          {(compact
            ? [0, 119, 239, 389]
            : [0, 59, 119, 179, 239, 299, 359, 389]
          )
            .filter((i) => i < points.length)
            .map((i) => (
              <Label
                key={i}
                x={Math.max(17, x(i))}
                y={h - 5}
                textAnchor="middle"
                fontSize={11}
                fill={muted}
              >
                {points[i].time}
              </Label>
            ))}
          <Path
            d={
              line("energy") +
              points
                .map((_, j) => points.length - 1 - j)
                .map((i) => "L" + x(i) + " " + y(points[i].threshold))
                .join("") +
              "Z"
            }
            fill="#7d9cce"
            opacity={0.12}
          />
          <Path
            d={line("threshold")}
            fill="none"
            stroke={amber}
            strokeWidth={1.6}
            strokeLinejoin="round"
          />
          <Path
            d={line("energy")}
            fill="none"
            stroke={green}
            strokeWidth={2}
            strokeLinejoin="round"
          />
          <Path
            d={"M" + x(index) + " 6V" + (H + 14)}
            stroke={white}
            strokeDasharray="3 4"
          />
          {points.map((pt, i) =>
            pt.alert && (!points[i - 1]?.alert || i === index) ? (
              <Circle
                key={i}
                cx={x(i)}
                cy={y(pt.energy)}
                r={6}
                fill={red}
                stroke={white}
                strokeWidth={1.5}
              />
            ) : null,
          )}
          {!p.alert && (
            <>
              <Circle cx={x(index)} cy={y(p.energy)} r={4} fill={green} />
              <Circle cx={x(index)} cy={y(p.threshold)} r={4} fill={amber} />
            </>
          )}
        </Svg>
      )}
    </View>
  );
}
