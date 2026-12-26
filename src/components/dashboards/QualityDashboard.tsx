import React, { useMemo } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  LabelList,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { useApp } from '../../context/AppContext';
import {
  computeDefectHistogram,
  computeDefectsByProductAndPlant,
  formatNumber,
  groupByMonth,
} from '../../utils/analytics';
import { ChartPanel } from '../ChartPanel';

const STACK_PLANT_COLORS = ['#f0c8e8', '#8ad2f5', '#cff06e', '#ffc000', '#a78bfa'];

interface DefectCalloutProps {
  x?: number;
  y?: number;
  value?: number;
}

function DefectCalloutLabel({ x = 0, y = 0, value = 0 }: DefectCalloutProps) {
  const txt = formatNumber(value);
  const w = Math.max(40, txt.length * 7 + 12);
  return (
    <g>
      <rect x={x - w / 2} y={y - 30} width={w} height={19} rx={3} fill="#fbe2d0" stroke="#f4b183" strokeWidth={0.8} />
      <text x={x} y={y - 17} textAnchor="middle" fontSize={10.5} fontWeight={700} fill="#4a1d06">
        {txt}
      </text>
    </g>
  );
}

export function QualityDashboard() {
  const { filteredRecords } = useApp();
  const plants = useMemo(
    () => Array.from(new Set(filteredRecords.map((r) => r.plant))).sort(),
    [filteredRecords]
  );
  const categories = useMemo(
    () => Array.from(new Set(filteredRecords.map((r) => r.category))),
    [filteredRecords]
  );

  const histogram = useMemo(() => computeDefectHistogram(filteredRecords), [filteredRecords]);
  const stackedData = useMemo(
    () => computeDefectsByProductAndPlant(filteredRecords, plants),
    [filteredRecords, plants]
  );
  const byMonth = useMemo(() => groupByMonth(filteredRecords, categories), [categories, filteredRecords]);

  const isEmpty = filteredRecords.length === 0;

  return (
    <div className="flex flex-col gap-2.5 h-full min-w-0">
      {/* Top Row: Histogram + 100% Stacked Bar */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-2.5">
        <ChartPanel
          title="Defect Distribution"
          className="lg:col-span-4 min-h-[268px]"
          borderColorClass="border-[#95c93d]"
          empty={isEmpty}
        >
          <div className="h-[224px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={histogram} margin={{ top: 24, right: 8, left: 0, bottom: 2 }} barCategoryGap="6%">
                <defs>
                  <linearGradient id="rustHistogram" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#f27a24" />
                    <stop offset="100%" stopColor="#8d3910" />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
                <XAxis
                  dataKey="range"
                  tick={{ fontSize: 11, fontWeight: 700, fill: '#1e293b' }}
                  axisLine={{ stroke: '#cbd5e1' }}
                  tickLine={false}
                />
                <YAxis
                  tick={{ fontSize: 10.5, fontWeight: 600, fill: '#334155' }}
                  axisLine={false}
                  tickLine={false}
                  width={34}
                />
                <Tooltip
                  formatter={(v: unknown) => [formatNumber(Number(v)), 'Orders']}
                  contentStyle={{ fontSize: 12, borderColor: '#f27a24', borderRadius: 6 }}
                />
                <Bar dataKey="count" name="Orders" fill="url(#rustHistogram)" radius={[1, 1, 0, 0]} isAnimationActive={false}>
                  <LabelList
                    dataKey="count"
                    position="top"
                    style={{ fontSize: 11, fontWeight: 700, fill: '#0f293a' }}
                  />
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </ChartPanel>

        <ChartPanel
          title="Defects by Product and Plants"
          className="lg:col-span-8 min-h-[268px]"
          empty={isEmpty}
        >
          <div className="h-[224px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={stackedData} margin={{ top: 8, right: 16, left: 4, bottom: 2 }} barCategoryGap="10%">
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e2e8f0" />
                <XAxis
                  dataKey="product"
                  tick={{ fontSize: 11, fontWeight: 700, fill: '#1e293b' }}
                  axisLine={{ stroke: '#cbd5e1' }}
                  tickLine={false}
                />
                <YAxis
                  domain={[0, 100]}
                  ticks={[0, 25, 50, 75, 100]}
                  allowDataOverflow
                  tickFormatter={(v) => `${v}%`}
                  tick={{ fontSize: 10.5, fontWeight: 600, fill: '#334155' }}
                  axisLine={false}
                  tickLine={false}
                  width={44}
                />
                <Tooltip
                  formatter={(_value: unknown, name: unknown, item: { payload?: Record<string, number> }) => {
                    const pName = String(name);
                    const countVal = item?.payload?.[pName] ?? 0;
                    return [formatNumber(Number(countVal)), pName];
                  }}
                  contentStyle={{ fontSize: 12, borderColor: '#25b3e3', borderRadius: 6 }}
                />
                <Legend
                  layout="vertical"
                  verticalAlign="middle"
                  align="right"
                  iconType="square"
                  iconSize={8}
                  wrapperStyle={{ fontSize: 11, fontWeight: 700, paddingLeft: 10 }}
                />
                {plants.map((plant, idx) => (
                  <Bar
                    key={plant}
                    dataKey={`${plant}__pct`}
                    name={plant}
                    stackId="def"
                    fill={STACK_PLANT_COLORS[idx % STACK_PLANT_COLORS.length]}
                    stroke="#ffffff"
                    strokeWidth={0.8}
                    isAnimationActive={false}
                  >
                    <LabelList
                      dataKey={plant}
                      position="center"
                      formatter={(v: unknown) => (Number(v) > 0 ? formatNumber(Number(v)) : '')}
                      style={{ fontSize: 10.5, fontWeight: 700, fill: '#1e293b' }}
                    />
                  </Bar>
                ))}
              </BarChart>
            </ResponsiveContainer>
          </div>
        </ChartPanel>
      </div>

      {/* Bottom Row: Defects Trend Over Time */}
      <ChartPanel
        title="Defects Trend Over Time"
        className="min-h-[268px] flex-1"
        empty={isEmpty}
      >
        <div className="h-[228px] w-full">
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={byMonth} margin={{ top: 38, right: 24, left: 10, bottom: 6 }}>
              <CartesianGrid strokeDasharray="3 3" vertical stroke="#f1f5f9" />
              <XAxis
                dataKey="month"
                tick={{ fontSize: 11, fontWeight: 700, fill: '#1e293b' }}
                axisLine={{ stroke: '#cbd5e1' }}
                tickLine={false}
              />
              <YAxis
                tickFormatter={(v) => formatNumber(Number(v))}
                tick={{ fontSize: 10.5, fontWeight: 600, fill: '#334155' }}
                axisLine={false}
                tickLine={false}
                width={46}
              />
              <Tooltip
                formatter={(v: unknown) => [formatNumber(Number(v)), 'Defects']}
                contentStyle={{ fontSize: 12, borderColor: '#ed7d31', borderRadius: 6 }}
              />
              <Line
                type="monotone"
                dataKey="defects"
                stroke="#ea7c30"
                strokeWidth={2.5}
                isAnimationActive={false}
                dot={{ r: 5, fill: '#ffffff', stroke: '#ea7c30', strokeWidth: 2.5 }}
                activeDot={{ r: 7, fill: '#ea7c30', stroke: '#ffffff', strokeWidth: 2 }}
                label={<DefectCalloutLabel />}
              />
            </LineChart>
          </ResponsiveContainer>
        </div>
      </ChartPanel>
    </div>
  );
}
