import Svg, { Line, Polyline, Circle } from "react-native-svg";
import { green, red, muted, Small } from "./ui";
export default function Paths({
  balances,
  cost,
}: {
  balances: number[];
  cost: number;
}) {
  const min = Math.min(0, ...balances),
    max = Math.max(0, ...balances) + cost;
  const x = (i: number) => 8 + (284 * i) / (balances.length - 1);
  const y = (v: number) => 132 - (120 * (v - min)) / Math.max(1, max - min);
  const idx = balances.indexOf(min);
  return (
    <>
      <Svg
        width="100%"
        height={145}
        viewBox="0 0 300 145"
        accessibilityLabel="Projected daily balances"
      >
        <Line
          x1="8"
          x2="292"
          y1={y(0)}
          y2={y(0)}
          stroke={muted}
          strokeDasharray="3 4"
        />
        {[cost, 0].map((offset, i) => (
          <Polyline
            key={i}
            points={balances
              .map((b, j) => x(j) + "," + y(b + offset))
              .join(" ")}
            stroke={i ? green : "#9188A0"}
            strokeWidth={i ? 3 : 2}
            strokeDasharray={i ? undefined : "5 4"}
            strokeLinejoin="round"
            fill="none"
          />
        ))}
        {idx >= 0 && <Circle cx={x(idx)} cy={y(min)} r={5} fill={red} />}
      </Svg>
      <Small>
        Today → day {balances.length - 1} · solid = buy today · dashed = skip
        purchase · dotted = zero
      </Small>
    </>
  );
}
