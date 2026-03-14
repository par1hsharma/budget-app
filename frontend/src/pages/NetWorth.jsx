import { useEffect, useState, useCallback } from 'react'
import { TrendingUp, TrendingDown, Camera } from 'lucide-react'
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Legend,
} from 'recharts'
import { getNetWorth, getNetWorthHistory, takeNetWorthSnapshot } from '../api'
import NetWorthChart from '../components/NetWorthChart'

function fmt(n) {
  if (n == null) return '$0.00'
  return Math.abs(n).toLocaleString('en-US', { style: 'currency', currency: 'USD' })
}

function formatDate(dateStr) {
  const d = new Date(dateStr + 'T00:00:00')
  return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })
}

const CustomBarTooltip = ({ active, payload, label }) => {
  if (!active || !payload?.length) return null
  return (
    <div className="rounded-lg px-3 py-2 shadow-xl text-sm border border-white/10" style={{ background: '#1e1e2e' }}>
      {payload.map(p => (
        <p key={p.dataKey} style={{ color: p.fill }}>
          {p.name}: {p.value?.toLocaleString('en-US', { style: 'currency', currency: 'USD' })}
        </p>
      ))}
    </div>
  )
}

export default function NetWorth() {
  const [current, setCurrent] = useState(null)
  const [history, setHistory] = useState([])
  const [loading, setLoading] = useState(true)
  const [snapping, setSnapping] = useState(false)
  const [snapMsg, setSnapMsg] = useState(null)

  const load = useCallback(async () => {
    setLoading(true)
    try {
      const [cur, hist] = await Promise.all([getNetWorth(), getNetWorthHistory()])
      setCurrent(cur)
      setHistory(hist)
    } catch (e) {
      console.error(e)
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => { load() }, [load])

  const handleSnapshot = async () => {
    setSnapping(true)
    setSnapMsg(null)
    try {
      await takeNetWorthSnapshot()
      setSnapMsg('Snapshot saved!')
      load()
    } catch (e) {
      setSnapMsg('Snapshot failed.')
    } finally {
      setSnapping(false)
    }
  }

  // Compute trend
  const trend = history.length >= 2
    ? history[history.length - 1].net_worth - history[history.length - 2].net_worth
    : null

  // Build bar chart data: last 6 months of history
  const barData = history.slice(-6).map(snap => ({
    date: new Date(snap.snapshot_date + 'T00:00:00').toLocaleDateString('en-US', { month: 'short' }),
    Assets: snap.total_assets,
    Liabilities: snap.total_liabilities,
  }))

  // Asset vs liability breakdown
  const assets = current?.breakdown?.filter(a => a.category === 'asset') || []
  const liabilities = current?.breakdown?.filter(a => a.category === 'liability') || []

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold text-white">Net Worth</h1>
        <div className="flex items-center gap-3">
          {snapMsg && <span className="text-xs text-slate-400">{snapMsg}</span>}
          <button
            onClick={handleSnapshot}
            disabled={snapping}
            className="flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium text-white transition-colors"
            style={{ background: '#6c63ff' }}
          >
            <Camera className="w-4 h-4" />
            {snapping ? 'Saving...' : 'Save Snapshot'}
          </button>
        </div>
      </div>

      {loading ? (
        <div className="text-center py-20 text-slate-500">Loading net worth data...</div>
      ) : (
        <>
          {/* Hero number */}
          <div
            className="rounded-2xl p-6 shadow-xl text-center"
            style={{ background: 'linear-gradient(135deg, #1e1e2e 0%, #2a2a3e 100%)' }}
          >
            <p className="text-sm text-slate-400 mb-2">Total Net Worth</p>
            <div className="flex items-center justify-center gap-3">
              <p
                className="text-5xl font-bold"
                style={{ color: (current?.net_worth ?? 0) >= 0 ? '#10b981' : '#ef4444' }}
              >
                {fmt(current?.net_worth)}
              </p>
              {trend != null && (
                <div
                  className="flex items-center gap-1 text-sm font-semibold px-2 py-1 rounded-lg"
                  style={{
                    color: trend >= 0 ? '#10b981' : '#ef4444',
                    background: trend >= 0 ? '#10b98122' : '#ef444422',
                  }}
                >
                  {trend >= 0 ? <TrendingUp className="w-4 h-4" /> : <TrendingDown className="w-4 h-4" />}
                  {trend >= 0 ? '+' : ''}{fmt(trend)}
                </div>
              )}
            </div>
            <div className="flex justify-center gap-8 mt-4">
              <div>
                <p className="text-xs text-slate-500">Assets</p>
                <p className="text-xl font-semibold text-green-400">{fmt(current?.total_assets)}</p>
              </div>
              <div>
                <p className="text-xs text-slate-500">Liabilities</p>
                <p className="text-xl font-semibold text-red-400">{fmt(current?.total_liabilities)}</p>
              </div>
            </div>
          </div>

          {/* Net Worth History Line Chart */}
          <div className="rounded-xl p-5 shadow" style={{ background: '#1e1e2e' }}>
            <h2 className="text-sm font-semibold text-white mb-4">Net Worth Over Time</h2>
            <NetWorthChart data={history} />
          </div>

          {/* Assets vs Liabilities Bar Chart */}
          {barData.length > 0 && (
            <div className="rounded-xl p-5 shadow" style={{ background: '#1e1e2e' }}>
              <h2 className="text-sm font-semibold text-white mb-4">Assets vs Liabilities</h2>
              <ResponsiveContainer width="100%" height={200}>
                <BarChart data={barData} margin={{ top: 5, right: 5, left: 5, bottom: 5 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#ffffff10" />
                  <XAxis dataKey="date" tick={{ fill: '#94a3b8', fontSize: 11 }} axisLine={false} tickLine={false} />
                  <YAxis
                    tickFormatter={v => `$${(v / 1000).toFixed(0)}K`}
                    tick={{ fill: '#94a3b8', fontSize: 11 }}
                    axisLine={false}
                    tickLine={false}
                    width={55}
                  />
                  <Tooltip content={<CustomBarTooltip />} />
                  <Legend wrapperStyle={{ fontSize: 12, color: '#94a3b8' }} />
                  <Bar dataKey="Assets" fill="#10b981" radius={[3, 3, 0, 0]} />
                  <Bar dataKey="Liabilities" fill="#ef4444" radius={[3, 3, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}

          {/* Accounts breakdown */}
          {current?.breakdown?.length > 0 && (
            <div className="rounded-xl p-5 shadow" style={{ background: '#1e1e2e' }}>
              <h2 className="text-sm font-semibold text-white mb-4">Account Breakdown</h2>
              <div className="space-y-1">
                {/* Assets */}
                {assets.length > 0 && (
                  <>
                    <p className="text-xs text-slate-500 uppercase tracking-wider py-1">Assets</p>
                    {assets.map(a => (
                      <div key={a.account_id} className="flex items-center justify-between py-2 px-3 rounded-lg hover:bg-white/5 transition-colors">
                        <div>
                          <p className="text-sm text-slate-200">{a.account_name}</p>
                          <p className="text-xs text-slate-500">{a.institution_name} · {a.subtype || a.type}</p>
                        </div>
                        <p className="text-sm font-semibold text-green-400">{fmt(a.balance)}</p>
                      </div>
                    ))}
                  </>
                )}
                {/* Liabilities */}
                {liabilities.length > 0 && (
                  <>
                    <p className="text-xs text-slate-500 uppercase tracking-wider py-1 mt-2">Liabilities</p>
                    {liabilities.map(a => (
                      <div key={a.account_id} className="flex items-center justify-between py-2 px-3 rounded-lg hover:bg-white/5 transition-colors">
                        <div>
                          <p className="text-sm text-slate-200">{a.account_name}</p>
                          <p className="text-xs text-slate-500">{a.institution_name} · {a.subtype || a.type}</p>
                        </div>
                        <p className="text-sm font-semibold text-red-400">-{fmt(a.balance)}</p>
                      </div>
                    ))}
                  </>
                )}
              </div>
            </div>
          )}
        </>
      )}
    </div>
  )
}
