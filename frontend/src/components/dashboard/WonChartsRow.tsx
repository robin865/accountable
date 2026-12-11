import {
  Bar,
  BarChart,
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import type { MonthlyWonPoint } from "../../types/crm";
import { formatCurrency } from "../../utils/format";

interface WonChartsRowProps {
  monthlyWon: MonthlyWonPoint[];
}

export function WonChartsRow({ monthlyWon }: WonChartsRowProps) {
  const chartData = monthlyWon.map((m) => ({
    ...m,
    shortMonth: m.label.split(" ")[0],
  }));

  const totalDeals = monthlyWon.reduce((acc, m) => acc + m.deals_won, 0);
  const rangeLabel =
    monthlyWon.length >= 2
      ? `${monthlyWon[0].label} - ${monthlyWon[monthlyWon.length - 1].label}`
      : "Last 12 months";

  return (
    <section className="charts-row" aria-label="Monthly won trends">
      <div className="panel">
        <div className="panel-head">
          <h2>Monthly revenue won</h2>
          <span className="panel-meta mono">{rangeLabel}</span>
        </div>
        <div style={{ width: "100%", height: 224 }}>
          <ResponsiveContainer width="100%" height="100%">
            <LineChart
              data={chartData}
              margin={{ top: 10, right: 14, left: 6, bottom: 4 }}
            >
              <CartesianGrid stroke="#E6EEF0" vertical={false} />
              <XAxis
                dataKey="shortMonth"
                axisLine={false}
                tickLine={false}
                tick={{
                  fill: "#4A6B76",
                  fontSize: 11,
                  fontFamily: "JetBrains Mono, monospace",
                }}
              />
              <YAxis
                axisLine={false}
                tickLine={false}
                width={56}
                tickFormatter={(v: number) =>
                  v >= 1000 ? `$${Math.round(v / 1000)}k` : `$${v}`
                }
                tick={{
                  fill: "#6E8B94",
                  fontSize: 11,
                  fontFamily: "JetBrains Mono, monospace",
                }}
              />
              <Tooltip
                formatter={(value: number) => [formatCurrency(value), "Revenue won"]}
                labelFormatter={(_label, payload) =>
                  payload?.[0]?.payload?.label ?? ""
                }
                contentStyle={{
                  background: "#FFFFFF",
                  border: "none",
                  borderRadius: 10,
                  boxShadow: "0 6px 20px rgba(7, 59, 76, 0.12)",
                  fontFamily: "JetBrains Mono, monospace",
                  fontSize: 12,
                }}
              />
              <Line
                type="monotone"
                dataKey="revenue_won"
                stroke="#06D6A0"
                strokeWidth={3}
                dot={{ r: 4, fill: "#FFFFFF", stroke: "#048A67", strokeWidth: 2.5 }}
                activeDot={{ r: 5.5, fill: "#06D6A0", stroke: "#048A67", strokeWidth: 2 }}
              />
            </LineChart>
          </ResponsiveContainer>
        </div>
      </div>

      <div className="panel">
        <div className="panel-head">
          <h2>Deals won by month</h2>
          <span className="panel-meta mono">{totalDeals} won</span>
        </div>
        <div style={{ width: "100%", height: 224 }}>
          <ResponsiveContainer width="100%" height="100%">
            <BarChart
              data={chartData}
              margin={{ top: 10, right: 14, left: -12, bottom: 4 }}
            >
              <CartesianGrid stroke="#E6EEF0" vertical={false} />
              <XAxis
                dataKey="shortMonth"
                axisLine={false}
                tickLine={false}
                tick={{
                  fill: "#4A6B76",
                  fontSize: 11,
                  fontFamily: "JetBrains Mono, monospace",
                }}
              />
              <YAxis
                allowDecimals={false}
                axisLine={false}
                tickLine={false}
                tick={{
                  fill: "#6E8B94",
                  fontSize: 11,
                  fontFamily: "JetBrains Mono, monospace",
                }}
              />
              <Tooltip
                formatter={(value: number) => [value, "Deals won"]}
                labelFormatter={(_label, payload) =>
                  payload?.[0]?.payload?.label ?? ""
                }
                contentStyle={{
                  background: "#FFFFFF",
                  border: "none",
                  borderRadius: 10,
                  boxShadow: "0 6px 20px rgba(7, 59, 76, 0.12)",
                  fontFamily: "JetBrains Mono, monospace",
                  fontSize: 12,
                }}
              />
              <Bar dataKey="deals_won" fill="#FFC145" radius={[6, 6, 0, 0]} maxBarSize={26} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>
    </section>
  );
}
