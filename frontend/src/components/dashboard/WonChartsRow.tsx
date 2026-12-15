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

function formatRangeLabel(monthlyWon: MonthlyWonPoint[]): string {
  if (monthlyWon.length < 2) return "Last 12 months";
  const first = monthlyWon[0].label.split(" ");
  const last = monthlyWon[monthlyWon.length - 1].label.split(" ");
  if (first.length === 2 && last.length === 2 && first[1] === last[1]) {
    return `${first[0]} – ${last[0]} ${last[1]}`;
  }
  return `${monthlyWon[0].label} – ${monthlyWon[monthlyWon.length - 1].label}`;
}

function computeRevenueAxis(maxRevenue: number): {
  domain: [number, number];
  ticks: number[];
} {
  if (maxRevenue <= 0) {
    return { domain: [0, 60000], ticks: [0, 20000, 40000, 60000] };
  }
  const rawStep = maxRevenue / 3;
  const step =
    rawStep <= 10000
      ? Math.ceil(rawStep / 5000) * 5000
      : Math.ceil(rawStep / 10000) * 10000;
  const top = step * 3;
  return { domain: [0, top], ticks: [0, step, step * 2, top] };
}

interface CustomBarProps {
  x?: number;
  y?: number;
  width?: number;
  height?: number;
  value?: number;
}

const TOOLTIP_CONTENT_STYLE = {
  background: "var(--color-surface-elevated)",
  color: "var(--color-ink)",
  border: "none",
  borderRadius: 10,
  boxShadow: "var(--shadow-overlay)",
  fontFamily: "var(--font-mono)",
  fontSize: 12,
};

const TOOLTIP_LABEL_STYLE = {
  color: "var(--color-ink-muted)",
};

function DealBarShape({
  x = 0,
  y = 0,
  width = 0,
  height = 0,
  value = 0,
}: CustomBarProps) {
  if (width <= 0) return null;
  if (!value || value <= 0 || height <= 0) {
    return (
      <rect
        x={x}
        y={y - 4}
        width={width}
        height={4}
        rx={2}
        ry={2}
        fill="var(--color-chart-bar-zero)"
      />
    );
  }
  return (
    <rect
      x={x}
      y={y}
      width={width}
      height={height}
      rx={5}
      ry={5}
      fill="var(--color-secondary)"
    />
  );
}

export function WonChartsRow({ monthlyWon }: WonChartsRowProps) {
  const chartData = monthlyWon.map((m) => ({
    ...m,
    shortMonth: m.label.split(" ")[0],
  }));

  const totalDeals = monthlyWon.reduce((acc, m) => acc + m.deals_won, 0);
  const rangeLabel = formatRangeLabel(monthlyWon);

  let peakIndex = -1;
  let maxRevenue = 0;
  monthlyWon.forEach((m, idx) => {
    if (m.revenue_won > 0 && m.revenue_won >= maxRevenue) {
      maxRevenue = m.revenue_won;
      peakIndex = idx;
    }
  });

  const revAxis = computeRevenueAxis(maxRevenue);
  const maxDeals = Math.max(2, ...monthlyWon.map((m) => m.deals_won));
  const dealTicks =
    maxDeals <= 6
      ? Array.from({ length: maxDeals + 1 }, (_, i) => i)
      : undefined;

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
              margin={{ top: 24, right: 18, left: 4, bottom: 4 }}
            >
              <CartesianGrid
                stroke="var(--color-chart-grid)"
                vertical={false}
              />
              <XAxis
                dataKey="shortMonth"
                axisLine={false}
                tickLine={false}
                tickMargin={8}
                padding={{ left: 12, right: 12 }}
                tick={{
                  fill: "var(--color-ink-muted)",
                  fontSize: 11,
                  fontFamily: "var(--font-mono)",
                }}
              />
              <YAxis
                axisLine={false}
                tickLine={false}
                width={52}
                domain={revAxis.domain}
                ticks={revAxis.ticks}
                tickFormatter={(v: number) =>
                  v >= 1000 ? `$${Math.round(v / 1000)}k` : `$${v}`
                }
                tick={{
                  fill: "var(--color-ink-subtle)",
                  fontSize: 11,
                  fontFamily: "var(--font-mono)",
                }}
              />
              <Tooltip
                cursor={{ stroke: "var(--color-chart-grid)" }}
                formatter={(value: number) => [
                  formatCurrency(value),
                  "Revenue won",
                ]}
                labelFormatter={(_label, payload) =>
                  payload?.[0]?.payload?.label ?? ""
                }
                contentStyle={TOOLTIP_CONTENT_STYLE}
                labelStyle={TOOLTIP_LABEL_STYLE}
                itemStyle={{ color: "var(--color-primary-text)" }}
              />
              <Line
                type="linear"
                dataKey="revenue_won"
                stroke="var(--color-primary)"
                strokeWidth={3}
                isAnimationActive={false}
                dot={(props: {
                  cx?: number;
                  cy?: number;
                  index?: number;
                  value?: number;
                }) => {
                  const { cx = 0, cy = 0, index = 0, value = 0 } = props;
                  const isPeak = index === peakIndex && value > 0;
                  const radius = isPeak ? 5 : value > 0 ? 4 : 3;
                  return (
                    <g key={`dot-${index}`}>
                      <circle
                        cx={cx}
                        cy={cy}
                        r={radius}
                        fill={
                          isPeak
                            ? "var(--color-primary)"
                            : "var(--color-surface)"
                        }
                        stroke="var(--color-primary-text)"
                        strokeWidth={value > 0 ? 2.5 : 2}
                      />
                      {isPeak && (
                        <text
                          x={cx}
                          y={cy - 12}
                          textAnchor="middle"
                          fill="var(--color-primary-text)"
                          fontFamily="var(--font-mono)"
                          fontSize={11}
                          fontWeight={600}
                        >
                          {formatCurrency(value)}
                        </text>
                      )}
                    </g>
                  );
                }}
                activeDot={{
                  r: 5.5,
                  fill: "var(--color-primary)",
                  stroke: "var(--color-primary-text)",
                  strokeWidth: 2.5,
                }}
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
              margin={{ top: 24, right: 14, left: -14, bottom: 4 }}
            >
              <CartesianGrid
                stroke="var(--color-chart-grid)"
                vertical={false}
              />
              <XAxis
                dataKey="shortMonth"
                axisLine={false}
                tickLine={false}
                tickMargin={8}
                tick={{
                  fill: "var(--color-ink-muted)",
                  fontSize: 11,
                  fontFamily: "var(--font-mono)",
                }}
              />
              <YAxis
                allowDecimals={false}
                domain={[0, maxDeals]}
                ticks={dealTicks}
                axisLine={false}
                tickLine={false}
                tick={{
                  fill: "var(--color-ink-subtle)",
                  fontSize: 11,
                  fontFamily: "var(--font-mono)",
                }}
              />
              <Tooltip
                cursor={{ fill: "var(--color-surface-soft)" }}
                formatter={(value: number) => [value, "Deals won"]}
                labelFormatter={(_label, payload) =>
                  payload?.[0]?.payload?.label ?? ""
                }
                contentStyle={TOOLTIP_CONTENT_STYLE}
                labelStyle={TOOLTIP_LABEL_STYLE}
                itemStyle={{ color: "var(--color-secondary-text)" }}
              />
              <Bar
                dataKey="deals_won"
                fill="var(--color-secondary)"
                maxBarSize={24}
                isAnimationActive={false}
                shape={<DealBarShape />}
              />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>
    </section>
  );
}
