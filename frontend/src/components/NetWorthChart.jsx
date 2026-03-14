import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  ReferenceLine,
} from 'recharts'

function formatYAxis(value) {
  if (Math.abs(value) >= 1_000_000) return `$${(value / 1_000_000).toFixed(1)}M`
  if (Math.abs(value) >= 1_000) return `$${(value / 1_000).toFixed(0)}K`
  return `$${value}`
}

function formatDate(dateStr) {
  const d = new Date(dateStr + 'T00:00:00')
  return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })
}

const CustomTooltip = ({ active, payload, label }) => {
  if (!active || !payload || !payload.length) return null
  const value = payload[0]?.value
  const isPositive = value >= 0
  return (
    <div
      className="rounded-lg px-3 py-2 shadow-xl text-sm border border-white/10"
      style={{ background: '#1e1e2e' }}
    >
      <p className="text-slate-400 text-xs mb-1">{label}</p>
      <p className="font-bold" style={{ color: isPositive ? '#10b981' : '#ef4444' }}>
        {value?.toLocaleString('en-US', { style: 'currency', currency: 'USD' })}
      </p>
    </div>
  )
}

export default function NetWorthChart({ data }) {
  if (!data || data.length === 0) {
    return (
      <div className="flex items-center justify-center h-48 text-slate-500 text-sm">
        No history yet. Sync your accounts to start tracking.
      </div>
    )
  }

  const chartData = data.map(snap => ({
    date: formatDate(snap.snapshot_date),
    netWorth: snap.net_worth,
  }))

  const min = Math.min(...chartData.map(d => d.netWorth))
  const max = Math.max(...chartData.map(d => d.netWorth))

  return (
    <ResponsiveContainer width="100%" height={240}>
      <LineChart data={chartData} margin={{ top: 10, right: 10, left: 10, bottom: 0 }}>
        <CartesianGrid strokeDasharray="3 3" stroke="#ffffff10" />
        <XAxis
          dataKey="date"
          tick={{ fill: '#94a3b8', fontSize: 11 }}
          axisLine={{ stroke: '#ffffff10' }}
          tickLine={false}
        />
        <YAxis
          tickFormatter={formatYAxis}
          tick={{ fill: '#94a3b8', fontSize: 11 }}
          axisLine={false}
          tickLine={false}
          width={60}
        />
        <Tooltip content={<CustomTooltip />} />
        {min < 0 && max > 0 && (
          <ReferenceLine y={0} stroke="#ffffff30" strokeDasharray="4 4" />
        )}
        <Line
          type="monotone"
          dataKey="netWorth"
          stroke="#6c63ff"
          strokeWidth={2.5}
          dot={{ fill: '#6c63ff', r: 3, strokeWidth: 0 }}
          activeDot={{ fill: '#6c63ff', r: 5, strokeWidth: 2, stroke: '#1e1e2e' }}
        />
      </LineChart>
    </ResponsiveContainer>
  )
}
