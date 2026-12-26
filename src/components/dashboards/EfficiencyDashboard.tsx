import React, { useMemo } from 'react';
import {
  Bar,
  CartesianGrid,
  ComposedChart,
  LabelList,
  Legend,
  Line,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { useApp } from '../../context/AppContext';
import { groupByCategory, groupByMonth, groupByPlant } from '../../utils/analytics';
import { ChartPanel } from '../ChartPanel';
import { Pie3DChart } from '../Pie3DChart';

const DT_PLANT_COLORS = ['#00a39c', '#f4c218', '#0076b6', '#92c93c'];
const DT_PLANT_SIDES = ['#00706b', '#b08b0d', '#004f7a', '#648d24'];

interface DowntimeCalloutProps {
  x?: number;
  y?: number;
  value?: number;
}

function DowntimeCallout({ x = 0, y = 0, value = 0 }: DowntimeCalloutProps) {
  const txt = Number(value).toFixed(1);
  const w = Math.max(40, txt.length * 7 + 10);
  return (
    <g>
      <rect x={x - w / 2} y={y - 29} width={w} height={18} rx={2} fill="#fff7ed" stroke="#ed7d31" strokeWidth={0.9} />
      <text x={x} y={y - 16.5} textAnchor="middle" fontSize={10} fontWeight={700} fill="#c2410c">
        {txt}
      </text>
    </g>
  );
}

export function EfficiencyDashboard() {
  const { filteredRecords } = useApp();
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
      {/* Top Row: Downtime Hours by Plant + Combo by Category */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-2.5">
        <ChartPanel
          title="Downtime Hours by Plant"
          className="lg:col-span-4 min-h-[268px]"
          empty={isEmpty}
        >
          <Pie3DChart
            height={224}
            slices={byPlant.map((p, idx) => ({
              label: p.plant,
              value: p.downtime,
              color: DT_PLANT_COLORS[idx % DT_PLANT_COLORS.length],
              sideColor: DT_PLANT_SIDES[idx % DT_PLANT_SIDES.length],
              displayLabel: `${p.plant},\n${p.downtime.toFixed(1)}, ${p.downtimePct}%`,
            }))}
          />
        </ChartPanel>

        <ChartPanel
          title="Efficiency (%) vs. Downtime (Hours) by Category"
          className="lg:col-span-8 min-h-[268px]"
          empty={isEmpty}
        >
          <div className="h-[224px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <ComposedChart data={byCategory} margin={{ top: 32, right: 16, left: 4, bottom: 2 }}>
                <defs>
                  <linearGradient id="effGreenGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#94db44" />
                    <stop offset="100%" stopColor="#65a81c" />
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
                  yAxisId="eff"
                  domain={[78, 88]}
                  tickFormatter={(v) => `${Number(v).toFixed(0)}`}
                  tick={{ fontSize: 10, fontWeight: 600, fill: '#334155' }}
                  axisLine={false}
                  tickLine={false}
                  width={36}
                  label={{ value: 'Efficiency %', angle: -90, position: 'insideLeft', style: { fontSize: 10, fill: '#334155', fontWeight: 700 } }}
                />
                <YAxis
                  yAxisId="dt"
                  orientation="right"
                  tick={{ fontSize: 10, fontWeight: 600, fill: '#c2410c' }}
                  axisLine={false}
                  tickLine={false}
                  width={44}
                  label={{ value: 'Downtime (Hrs)', angle: 90, position: 'insideRight', style: { fontSize: 10, fill: '#c2410c', fontWeight: 700 } }}
                />
                <Tooltip contentStyle={{ fontSize: 12, borderColor: '#25b3e3', borderRadius: 6 }} />
                <Legend
                  verticalAlign="bottom"
                  height={24}
                  wrapperStyle={{ fontSize: 11, fontWeight: 600 }}
                />
                <Bar
                  yAxisId="eff"
                  dataKey="efficiency"
                  name="Efficiency (%)"
                  fill="url(#effGreenGrad)"
                  maxBarSize={58}
                  radius={[2, 2, 0, 0]}
                  isAnimationActive={false}
                >
                  <LabelList
                    dataKey="efficiency"
                    position="insideBottom"
                    offset={8}
                    formatter={(v: unknown) => Number(v).toFixed(2)}
                    style={{ fontSize: 10.5, fontWeight: 700, fill: '#ffffff' }}
                  />
                </Bar>
                <Line
                  yAxisId="dt"
                  type="monotone"
                  dataKey="downtime"
                  name="Downtime (Hours)"
                  stroke="#ed7d31"
                  strokeWidth={2.5}
                  isAnimationActive={false}
                  dot={{ r: 4.5, fill: '#ed7d31', stroke: '#ffffff', strokeWidth: 1.5 }}
                  label={<DowntimeCallout />}
                />
              </ComposedChart>
            </ResponsiveContainer>
          </div>
        </ChartPanel>
      </div>

      {/* Bottom Row: Combo by Month */}
      <ChartPanel
        title="Efficiency (%) vs. Downtime (Hours) by Month"
        className="min-h-[268px] flex-1"
        empty={isEmpty}
      >
        <div className="h-[228px] w-full">
          <ResponsiveContainer width="100%" height="100%">
            <ComposedChart data={byMonth} margin={{ top: 34, right: 18, left: 6, bottom: 2 }}>
              <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e2e8f0" />
              <XAxis
                dataKey="month"
                tick={{ fontSize: 11, fontWeight: 700, fill: '#1e293b' }}
                axisLine={{ stroke: '#cbd5e1' }}
                tickLine={false}
              />
              <YAxis
                yAxisId="eff"
                domain={[75, 90]}
                tick={{ fontSize: 10, fontWeight: 600, fill: '#334155' }}
                axisLine={false}
                tickLine={false}
                width={38}
                label={{ value: 'Efficiency %', angle: -90, position: 'insideLeft', style: { fontSize: 10, fill: '#334155', fontWeight: 700 } }}
              />
              <YAxis
                yAxisId="dt"
                orientation="right"
                tick={{ fontSize: 10, fontWeight: 600, fill: '#c2410c' }}
                axisLine={false}
                tickLine={false}
                width={46}
                label={{ value: 'Downtime (Hrs)', angle: 90, position: 'insideRight', style: { fontSize: 10, fill: '#c2410c', fontWeight: 700 } }}
              />
              <Tooltip contentStyle={{ fontSize: 12, borderColor: '#25b3e3', borderRadius: 6 }} />
              <Legend
                verticalAlign="bottom"
                height={24}
                wrapperStyle={{ fontSize: 11, fontWeight: 600 }}
              />
              <Bar
                yAxisId="eff"
                dataKey="efficiency"
                name="Efficiency (%)"
                fill="#7ac72b"
                maxBarSize={36}
                radius={[2, 2, 0, 0]}
                isAnimationActive={false}
              >
                <LabelList
                  dataKey="efficiency"
                  position="insideBottom"
                  offset={6}
                  formatter={(v: unknown) => (Number(v) > 0 ? Number(v).toFixed(1) : '')}
                  style={{ fontSize: 10, fontWeight: 700, fill: '#0f2912' }}
                />
              </Bar>
              <Line
                yAxisId="dt"
                type="monotone"
                dataKey="downtime"
                name="Downtime (Hours)"
                stroke="#ed7d31"
                strokeWidth={2.5}
                isAnimationActive={false}
                dot={{ r: 4, fill: '#ed7d31', stroke: '#ffffff', strokeWidth: 1.5 }}
                label={<DowntimeCallout />}
              />
            </ComposedChart>
          </ResponsiveContainer>
        </div>
      </ChartPanel>
    </div>
  );
}
