import React, { useMemo } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  LabelList,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { useApp } from '../../context/AppContext';
import {
  currencySymbol,
  formatCompactCurrency,
  groupByCategory,
  groupByMonth,
  groupByPlant,
} from '../../utils/analytics';
import { ChartPanel } from '../ChartPanel';
import { Pie3DChart } from '../Pie3DChart';

const REV_PLANT_COLORS = ['#0074c2', '#00a8e8', '#ccecf9', '#92c93c'];
const REV_PLANT_SIDES = ['#00538a', '#007aa6', '#91b3c2', '#6a9427'];

export function CostRevenueDashboard() {
  const { filteredRecords, activeCompany } = useApp();
  const currency = activeCompany?.currency || 'USD';
  const sym = currencySymbol(currency);

  const byPlant = useMemo(() => groupByPlant(filteredRecords), [filteredRecords]);
  const byCategory = useMemo(() => groupByCategory(filteredRecords), [filteredRecords]);
  const categories = useMemo(
    () => Array.from(new Set(filteredRecords.map((r) => r.category))),
    [filteredRecords]
  );
  const byMonth = useMemo(() => groupByMonth(filteredRecords, categories), [categories, filteredRecords]);

  const isEmpty = filteredRecords.length === 0;

  return (
    <div className="flex flex-col gap-2.5 h-full min-w-0">
      {/* Top Row: Revenue by Plant (3D Pie) + Revenue vs. Cost by Category */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-2.5">
        <ChartPanel
          title="Revenue by Plant"
          className="lg:col-span-4 min-h-[268px]"
          empty={isEmpty}
        >
          <Pie3DChart
            height={224}
            slices={byPlant.map((p, idx) => ({
              label: p.plant,
              value: p.revenue,
              color: REV_PLANT_COLORS[idx % REV_PLANT_COLORS.length],
              sideColor: REV_PLANT_SIDES[idx % REV_PLANT_SIDES.length],
              displayLabel: `${p.plant},\n${formatCompactCurrency(p.revenue, currency)}, ${p.revenuePct}%`,
            }))}
          />
        </ChartPanel>

        <ChartPanel
          title="Revenue vs. Cost by Category"
          className="lg:col-span-8 min-h-[268px]"
          empty={isEmpty}
        >
          <div className="h-[224px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={byCategory} margin={{ top: 24, right: 16, left: 6, bottom: 2 }} barGap={12}>
                <defs>
                  <linearGradient id="revGreenGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#94db44" />
                    <stop offset="100%" stopColor="#5ca216" />
                  </linearGradient>
                  <linearGradient id="costOrangeGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#f58231" />
                    <stop offset="100%" stopColor="#c4440c" />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e2e8f0" />
                <XAxis
                  dataKey="category"
                  tick={{ fontSize: 11, fontWeight: 700, fill: '#1e293b' }}
                  axisLine={{ stroke: '#cbd5e1' }}
                  tickLine={false}
                />
                <YAxis
                  tickFormatter={(v) => formatCompactCurrency(Number(v), currency)}
                  tick={{ fontSize: 10.5, fontWeight: 600, fill: '#334155' }}
                  axisLine={false}
                  tickLine={false}
                  width={56}
                />
                <Tooltip
                  formatter={(v: unknown, name: unknown) => [
                    formatCompactCurrency(Number(v), currency),
                    String(name),
                  ]}
                  contentStyle={{ fontSize: 12, borderColor: '#25b3e3', borderRadius: 6 }}
                />
                <Legend
                  verticalAlign="bottom"
                  height={24}
                  iconType="square"
                  iconSize={8}
                  wrapperStyle={{ fontSize: 11, fontWeight: 600 }}
                />
                <Bar
                  dataKey="revenue"
                  name={`Sales Revenue (${sym})`}
                  fill="url(#revGreenGrad)"
                  radius={[2, 2, 0, 0]}
                  maxBarSize={44}
                  isAnimationActive={false}
                >
                  <LabelList
                    dataKey="revenue"
                    position="top"
                    formatter={(v: unknown) => formatCompactCurrency(Number(v), currency)}
                    style={{ fontSize: 10.5, fontWeight: 700, fill: '#1e293b' }}
                  />
                </Bar>
                <Bar
                  dataKey="cost"
                  name={`Production Cost (${sym})`}
                  fill="url(#costOrangeGrad)"
                  radius={[2, 2, 0, 0]}
                  maxBarSize={44}
                  isAnimationActive={false}
                >
                  <LabelList
                    dataKey="cost"
                    position="top"
                    formatter={(v: unknown) => formatCompactCurrency(Number(v), currency)}
                    style={{ fontSize: 10.5, fontWeight: 700, fill: '#1e293b' }}
                  />
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </ChartPanel>
      </div>

      {/* Bottom Row: Revenue vs. Cost Monthly Trend */}
      <ChartPanel
        title="Revenue vs. Cost Monthly Trend"
        className="min-h-[268px] flex-1"
        empty={isEmpty}
      >
        <div className="h-[228px] w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={byMonth} margin={{ top: 14, right: 16, left: 6, bottom: 2 }} barGap={2}>
              <CartesianGrid strokeDasharray="3 3" vertical stroke="#e2e8f0" />
              <XAxis
                dataKey="month"
                tick={{ fontSize: 11, fontWeight: 700, fill: '#1e293b' }}
                axisLine={{ stroke: '#cbd5e1' }}
                tickLine={false}
              />
              <YAxis
                tickFormatter={(v) => formatCompactCurrency(Number(v), currency)}
                tick={{ fontSize: 10.5, fontWeight: 600, fill: '#334155' }}
                axisLine={false}
                tickLine={false}
                width={56}
              />
              <Tooltip
                formatter={(v: unknown, name: unknown) => [
                  formatCompactCurrency(Number(v), currency),
                  String(name),
                ]}
                contentStyle={{ fontSize: 12, borderColor: '#25b3e3', borderRadius: 6 }}
              />
              <Legend
                verticalAlign="bottom"
                height={24}
                iconType="square"
                iconSize={8}
                wrapperStyle={{ fontSize: 11, fontWeight: 600 }}
              />
              <Bar
                dataKey="revenue"
                name={`Sales Revenue (${sym})`}
                fill="#9ee884"
                radius={[2, 2, 0, 0]}
                maxBarSize={24}
                isAnimationActive={false}
              >
                <LabelList
                  dataKey="revenue"
                  position="insideTop"
                  formatter={(v: unknown) => (Number(v) > 0 ? formatCompactCurrency(Number(v), currency) : '')}
                  angle={-90}
                  offset={18}
                  style={{ fontSize: 9.5, fontWeight: 700, fill: '#143310' }}
                />
              </Bar>
              <Bar
                dataKey="cost"
                name={`Production Cost (${sym})`}
                fill="#f6c2a0"
                radius={[2, 2, 0, 0]}
                maxBarSize={24}
                isAnimationActive={false}
              >
                <LabelList
                  dataKey="cost"
                  position="insideBottom"
                  formatter={(v: unknown) => (Number(v) > 0 ? formatCompactCurrency(Number(v), currency) : '')}
                  angle={-90}
                  offset={18}
                  style={{ fontSize: 9.5, fontWeight: 700, fill: '#4a2008' }}
                />
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>
      </ChartPanel>
    </div>
  );
}
