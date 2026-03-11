import React from 'react';
import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer
} from 'recharts';
import { MoodEntry, Mood } from '../types';

interface MoodChartProps {
  data: MoodEntry[];
}

const CustomTooltip = ({ active, payload, label }: any) => {
  if (active && payload && payload.length) {
    const moodValue = payload[0].value;
    const moodLabel = Object.keys(Mood).find(key => Mood[key as keyof typeof Mood] === moodValue);
    
    return (
      <div className="bg-white dark:bg-slate-800 p-3 border border-slate-100 dark:border-slate-700 shadow-lg rounded-lg">
        <p className="text-xs text-slate-500 dark:text-slate-400 mb-1">{new Date(label).toLocaleDateString()}</p>
        <p className="font-semibold text-indigo-600 dark:text-indigo-400">
          {moodLabel}
        </p>
      </div>
    );
  }
  return null;
};

export const MoodChart: React.FC<MoodChartProps> = ({ data }) => {
  // Sort data by date
  const sortedData = [...data].sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime()).slice(-7); // Last 7 entries

  if (sortedData.length < 2) {
    return (
      <div className="h-64 flex flex-col items-center justify-center text-slate-400 dark:text-slate-600 bg-slate-50 dark:bg-slate-800/50 rounded-xl border border-dashed border-slate-200 dark:border-slate-700">
        <p>Not enough data to show chart.</p>
        <p className="text-sm">Log your mood for a few days!</p>
      </div>
    );
  }

  const chartData = sortedData.map(entry => ({
    date: entry.date,
    mood: entry.mood,
    fullDate: entry.date
  }));

  return (
    <div className="h-64 w-full mt-6">
      <ResponsiveContainer width="100%" height="100%">
        <LineChart data={chartData} margin={{ top: 5, right: 5, bottom: 5, left: -20 }}>
          <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e2e8f0" className="dark:stroke-slate-700" />
          <XAxis 
            dataKey="date" 
            tickFormatter={(value) => new Date(value).toLocaleDateString(undefined, { weekday: 'short' })}
            stroke="#94a3b8"
            fontSize={12}
            tickLine={false}
            axisLine={false}
            dy={10}
          />
          <YAxis 
            domain={[1, 5]} 
            ticks={[1, 2, 3, 4, 5]} 
            stroke="#94a3b8"
            fontSize={12}
            tickLine={false}
            axisLine={false}
            tickFormatter={(val) => {
              if (val === 1) return '😞';
              if (val === 5) return '😄';
              return val;
            }}
          />
          <Tooltip content={<CustomTooltip />} />
          <Line 
            type="monotone" 
            dataKey="mood" 
            stroke="#6366f1" 
            strokeWidth={3}
            dot={{ r: 4, fill: '#6366f1', strokeWidth: 2, stroke: '#fff' }}
            activeDot={{ r: 6, strokeWidth: 0 }}
          />
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
};