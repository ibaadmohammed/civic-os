
"use client";

import { useEffect, useState } from "react";
import { getDashboardCharts } from "@/lib/api/client";
import {
  LineChart,
  Line,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
} from "recharts";

type ChartData = {
  statusBreakdown: { name: string; value: number }[];
  categoryBreakdown: { name: string; count: number }[];
  monthlyTrend: { month: string; resolved: number; reported: number }[];
};

const COLORS = [
  "#22c55e",
  "#3b82f6",
  "#f59e0b",
  "#ef4444",
  "#a78bfa",
  "#94a3b8",
];

const tooltipStyle: React.CSSProperties = {
  backgroundColor: "var(--surface)",
  border: "1px solid var(--border)",
  borderRadius: "10px",
  color: "var(--text-primary)",
  boxShadow: "var(--shadow-md)",
  padding: "10px 14px",
};

const axisStyle = {
  fontSize: 10,
  fill: "var(--text-body)",
};

const legendStyle: React.CSSProperties = {
  color: "var(--text-body)",
  fontSize: "12px",
};

export default function DashboardCharts() {
  const [data, setData] = useState<ChartData | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;

    getDashboardCharts<ChartData>()
      .then((result) => {
        if (active) {
          setData({
            statusBreakdown: Array.isArray(result?.statusBreakdown)
              ? result.statusBreakdown
              : [],
            categoryBreakdown: Array.isArray(result?.categoryBreakdown)
              ? result.categoryBreakdown
              : [],
            monthlyTrend: Array.isArray(result?.monthlyTrend)
              ? result.monthlyTrend
              : [],
          });
        }
      })
      .catch((error) => {
        console.error("Failed to load dashboard charts:", error);
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, []);

  if (loading) {
    return (
      <div className="grid gap-6 lg:grid-cols-3">
        {[1, 2, 3].map((i) => (
          <div
            key={i}
            className="h-64 animate-pulse rounded-md border"
            style={{
              background: "var(--surface)",
              borderColor: "var(--border)",
            }}
          />
        ))}
      </div>
    );
  }

  if (!data) {
    return (
      <div
        className="rounded-md border p-6 text-sm"
        style={{
          background: "var(--surface)",
          borderColor: "var(--border)",
          color: "var(--text-body)",
        }}
      >
        Unable to load dashboard charts. Please refresh the page.
      </div>
    );
  }

  const chartCardStyle: React.CSSProperties = {
    background: "var(--surface)",
    borderColor: "var(--border)",
  };

  const gridColor = "var(--border)";

  return (
    <div className="grid gap-6 lg:grid-cols-3">
      {/* Status Breakdown */}
      <div className="rounded-md border p-6" style={chartCardStyle}>
        <h3
          className="text-base font-semibold"
          style={{ color: "var(--text-heading)" }}
        >
          Status Breakdown
        </h3>

        <div style={{ height: 240 }} className="mt-4">
          <ResponsiveContainer width="100%" height="100%">
            <PieChart>
              <Pie
                data={data.statusBreakdown}
                cx="50%"
                cy="50%"
                innerRadius={50}
                outerRadius={80}
                paddingAngle={2}
                dataKey="value"
                nameKey="name"
                stroke="var(--surface)"
                strokeWidth={2}
              >
                {data.statusBreakdown.map((_, i) => (
                  <Cell
                    key={i}
                    fill={COLORS[i % COLORS.length]}
                  />
                ))}
              </Pie>

              <Tooltip
                contentStyle={tooltipStyle}
                labelStyle={{ color: "var(--text-heading)" }}
                itemStyle={{ color: "var(--text-body)" }}
              />

              <Legend
                wrapperStyle={legendStyle}
                formatter={(value) => (
                  <span style={{ color: "var(--text-body)" }}>
                    {value}
                  </span>
                )}
              />
            </PieChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* Issues by Category */}
      <div className="rounded-md border p-6" style={chartCardStyle}>
        <h3
          className="text-base font-semibold"
          style={{ color: "var(--text-heading)" }}
        >
          Issues by Category
        </h3>

        <div style={{ height: 240 }} className="mt-4">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart
              data={data.categoryBreakdown}
              margin={{ top: 5, right: 5, left: 0, bottom: 5 }}
            >
              <CartesianGrid
                strokeDasharray="3 3"
                stroke={gridColor}
                vertical={false}
              />

              <XAxis
                dataKey="name"
                tick={axisStyle}
                angle={-45}
                textAnchor="end"
                height={60}
                axisLine={{ stroke: gridColor }}
                tickLine={{ stroke: gridColor }}
              />

              <YAxis
                tick={axisStyle}
                axisLine={false}
                tickLine={false}
              />

              <Tooltip
                contentStyle={tooltipStyle}
                labelStyle={{ color: "var(--text-heading)" }}
                itemStyle={{ color: "var(--text-body)" }}
                cursor={{ fill: "var(--surface-tint)", opacity: 0.5 }}
              />

              <Bar
                dataKey="count"
                name="Issues"
                fill="var(--primary)"
                radius={[4, 4, 0, 0]}
              />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* Monthly Trend */}
      <div className="rounded-md border p-6" style={chartCardStyle}>
        <h3
          className="text-base font-semibold"
          style={{ color: "var(--text-heading)" }}
        >
          Monthly Trend
        </h3>

        <div style={{ height: 240 }} className="mt-4">
          <ResponsiveContainer width="100%" height="100%">
            <LineChart
              data={data.monthlyTrend}
              margin={{ top: 5, right: 5, left: 0, bottom: 5 }}
            >
              <CartesianGrid
                strokeDasharray="3 3"
                stroke={gridColor}
                vertical={false}
              />

              <XAxis
                dataKey="month"
                tick={axisStyle}
                axisLine={{ stroke: gridColor }}
                tickLine={{ stroke: gridColor }}
              />

              <YAxis
                tick={axisStyle}
                axisLine={false}
                tickLine={false}
              />

              <Tooltip
                contentStyle={tooltipStyle}
                labelStyle={{ color: "var(--text-heading)" }}
                itemStyle={{ color: "var(--text-body)" }}
              />

              <Legend
                wrapperStyle={legendStyle}
                formatter={(value) => (
                  <span style={{ color: "var(--text-body)" }}>
                    {value}
                  </span>
                )}
              />

              <Line
                type="monotone"
                dataKey="reported"
                stroke="#ef4444"
                strokeWidth={2}
                name="Reported"
                dot={{ r: 3 }}
                activeDot={{ r: 5 }}
              />

              <Line
                type="monotone"
                dataKey="resolved"
                stroke="#22c55e"
                strokeWidth={2}
                name="Resolved"
                dot={{ r: 3 }}
                activeDot={{ r: 5 }}
              />
            </LineChart>
          </ResponsiveContainer>
        </div>
      </div>
    </div>
  );
}
