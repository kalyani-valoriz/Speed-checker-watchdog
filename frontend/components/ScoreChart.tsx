'use client';

import {
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import type { CheckRecord } from '@/lib/api';

interface ScoreChartProps {
  checks: CheckRecord[];
}

export function ScoreChart({ checks }: ScoreChartProps) {
  const chartData = checks
    .filter((c) => c.status === 'SUCCESS' && c.performanceScore !== null)
    .map((c) => ({
      date: new Date(c.runAt).toLocaleDateString(undefined, {
        month: 'short',
        day: 'numeric',
      }),
      fullDate: new Date(c.runAt).toLocaleString(),
      score: c.performanceScore as number,
      lcpMs: c.lcpMs,
      cls: c.cls,
      tbtMs: c.tbtMs,
    }));

  if (chartData.length === 0) {
    return (
      <div className="flex h-64 items-center justify-center rounded-lg border border-dashed border-slate-300 bg-slate-50 text-sm text-slate-500">
        No successful checks in this time range yet. Click &quot;Run now&quot; to record your first score.
      </div>
    );
  }

  return (
    <div className="h-72 w-full">
      <ResponsiveContainer width="100%" height="100%">
        <LineChart data={chartData} margin={{ top: 10, right: 20, left: 0, bottom: 5 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
          <XAxis dataKey="date" tick={{ fontSize: 12, fill: '#64748b' }} />
          <YAxis domain={[0, 100]} tick={{ fontSize: 12, fill: '#64748b' }} />
          <Tooltip
            contentStyle={{
              borderRadius: '8px',
              border: '1px solid #e2e8f0',
              fontSize: '12px',
            }}
            formatter={(value) => [`${value ?? ''} / 100`, 'Performance']}
            labelFormatter={(_, payload) => {
              const item = payload?.[0]?.payload as { fullDate?: string } | undefined;
              return item?.fullDate ?? '';
            }}
          />
          <Line
            type="monotone"
            dataKey="score"
            stroke="#2563eb"
            strokeWidth={2.5}
            dot={{ r: 4, fill: '#2563eb' }}
            activeDot={{ r: 6 }}
          />
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}
