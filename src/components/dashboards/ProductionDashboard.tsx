import React, { useMemo } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  LabelList,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { useApp } from '../../context/AppContext';
import { formatNumber, groupByMonth, groupByPlant, groupByProduct } from '../../utils/analytics';
import { ChartPanel } from '../ChartPanel';
import { Pie3DChart } from '../Pie3DChart';

const PLANT_COLORS = ['#00a6e3', '#c6ecfa', '#006f9e', '#f0a94c'];
const PLANT_SIDES = ['#007aa6', '#8ab4c4', '#004e70', '#b87c2b'];

interface CustomCalloutLabelProps {
  x?: number;
  y?: number;
  value?: number;
}

function ProductionCalloutLabel({ x = 0, y = 0, value = 0 }: CustomCalloutLabelProps) {
  const txt = formatNumber(value);
  const w = Math.max(46, txt.length * 7 + 12);
  return (
    <g>
      <rect x={x - w / 2} y={y - 30} width={w} height={19} rx={3} fill="#d8effa" stroke="#7dd3fc" strokeWidth={0.8} />
      <text x={x} y={y - 17} textAnchor="middle" fontSize={10.5} fontWeight={700} fill="#0c2f44">
        {txt}
      </text>
    </g>
  );
}

export function ProductionDashboard() {
  const { filteredRecords } = useApp();
  const byPlant = useMemo(() => groupByPlant(filteredRecords), [filteredRecords]);
  const byProduct = useMemo(() => groupByProduct(filteredRecords), [filteredRecords]);
  const categories = useMemo(
    () => Array.from(new Set(filteredRecords.map((r) => r.category))),
    [filteredRecords]
  );
  const byMonth = useMemo(() => groupByMonth(filteredRecords, categories), [categories, filteredRecords]);

  const isEmpty = filteredRecords.length === 0;
  const prodMin = useMemo(() => {
    const vals = byProduct.map((p) => p.quantity);
    if (vals.length === 0) return 0;
    return Math.max(0, Math.floor((Math.min(...vals) * 0.85) / 1000) * 1000);
  }, [byProduct]);

  return (
    <div className="flex flex-col gap-2.5 h-full min-w-0">
      {/* Top Row: Pie (38%) + Column (62%) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-2.5">
        <ChartPanel
          title="Quantity Produced by Plants"
          className="lg:col-span-5 min-h-[268px]"
          empty={isEmpty}
        >
          <Pie3DChart
            height={224}
            showLegend
            slices={byPlant.map((p, idx) => ({
              label: p.plant,
              value: p.quantity,
              color: PLANT_COLORS[idx % PLANT_COLORS.length],
              sideColor: PLANT_SIDES[idx % PLANT_SIDES.length],
              displayLabel: formatNumber(p.quantity),
            }))}
          />
        </ChartPanel>

        <ChartPanel
          title="Quantity Produced by Products"
          className="lg:col-span-7 min-h-[268px]"
          empty={isEmpty}
        >
          <div className="h-[224px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={byProduct} margin={{ top: 24, right: 16, left: 6, bottom: 4 }}>
                <defs>
                  <linearGradient id="cyanProdBar" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#1cc4ff" />
                    <stop offset="100%" stopColor="#0088d1" />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e2e8f0" />
                <XAxis
                  dataKey="product"
                  tick={{ fontSize: 11, fontWeight: 700, fill: '#1e293b' }}
                  axisLine={{ stroke: '#cbd5e1' }}
                  tickLine={false}
                />
                <YAxis
                  domain={[prodMin, 'auto']}
                  tickFormatter={(v) => formatNumber(Number(v))}
                  tick={{ fontSize: 10.5, fontWeight: 600, fill: '#334155' }}
                  axisLine={false}
                  tickLine={false}
                  width={54}
                />
                <Tooltip
                  formatter={(v: unknown) => [formatNumber(Number(v)), 'Quantity Produced']}
                  contentStyle={{ fontSize: 12, borderColor: '#25b3e3', borderRadius: 6 }}
                />
                <Bar dataKey="quantity" name="Quantity Produced" fill="url(#cyanProdBar)" radius={[2, 2, 0, 0]} maxBarSize={74} isAnimationActive={false}>
                  <LabelList
                    dataKey="quantity"
                    position="top"
                    formatter={(v: unknown) => formatNumber(Number(v))}
                    style={{ fontSize: 11, fontWeight: 700, fill: '#0f293a' }}
                  />
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </ChartPanel>
      </div>

      {/* Bottom Row: Monthly Production Trend */}
      <ChartPanel
        title="Monthly Production Trend"
        className="min-h-[268px] flex-1"
        empty={isEmpty}
      >
        <div className="h-[228px] w-full">
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={byMonth} margin={{ top: 38, right: 24, left: 10, bottom: 6 }}>
              <CartesianGrid strokeDasharray="3 3" vertical stroke="#e2e8f0" />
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
                width={52}
              />
              <Tooltip
                formatter={(v: unknown) => [formatNumber(Number(v)), 'Quantity Produced']}
                contentStyle={{ fontSize: 12, borderColor: '#25b3e3', borderRadius: 6 }}
              />
              <Line
                type="monotone"
                dataKey="quantity"
                stroke="#0095d9"
                strokeWidth={2.5}
                isAnimationActive={false}
                dot={{ r: 5, fill: '#ffffff', stroke: '#0095d9', strokeWidth: 2.5 }}
                activeDot={{ r: 7, fill: '#0284c7', stroke: '#ffffff', strokeWidth: 2 }}
                label={<ProductionCalloutLabel />}
              />
            </LineChart>
          </ResponsiveContainer>
        </div>
      </ChartPanel>
    </div>
  );
}
