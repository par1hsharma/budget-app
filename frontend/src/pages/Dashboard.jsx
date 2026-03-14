import { useEffect, useState, useCallback } from 'react'
import { RefreshCw, TrendingUp, TrendingDown, DollarSign, ArrowRight } from 'lucide-react'
import { Link } from 'react-router-dom'
import {
  getNetWorth,
  getTransactionsSummary,
  getTransactions,
  getBudgetsProgress,
  syncAll,
  takeNetWorthSnapshot,
} from '../api'

function StatCard({ label, value, color, icon: Icon }) {
  return (
    <div className="rounded-xl p-4 shadow" style={{ background: '#1e1e2e' }}>
      <div className="flex items-center justify-between mb-2">
        <p className="text-xs text-slate-400">{label}</p>
        {Icon && <Icon className="w-4 h-4 text-slate-500" />}
      </div>
      <p className="text-xl font-bold" style={{ color }}>
        {value}
      </p>
    </div>
  )
}

function progressColor(pct) {
  if (pct >= 90) return '#ef4444'
  if (pct >= 70) return '#f59e0b'
  return '#10b981'
}

function fmt(n) {
  if (n == null) return '$0'
  return Math.abs(n).toLocaleString('en-US', { style: 'currency', currency: 'USD' })
}

function formatDate(dateStr) {
  const d = new Date(dateStr + 'T00:00:00')
  return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })
}

export default function Dashboard() {
  const [netWorth, setNetWorth] = useState(null)
  const [summary, setSummary] = useState(null)
  const [recentTxns, setRecentTxns] = useState([])
  const [budgetProgress, setBudgetProgress] = useState([])
  const [syncing, setSyncing] = useState(false)
  const [syncMsg, setSyncMsg] = useState(null)
  const [loading, setLoading] = useState(true)

  const load = useCallback(async () => {
    setLoading(true)
    try {
      const [nw, summ, txns, bp] = await Promise.all([
        getNetWorth(),
        getTransactionsSummary(),
        getTransactions({ limit: 10 }),
        getBudgetsProgress(),
      ])
      setNetWorth(nw)
      setSummary(summ?.[0] ?? null)
      setRecentTxns(txns)
      setBudgetProgress(bp)
    } catch (e) {
      console.error(e)
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => { load() }, [load])

  const handleSyncAll = async () => {
    setSyncing(true)
    setSyncMsg(null)
    try {
      const result = await syncAll()
      await takeNetWorthSnapshot()
      setSyncMsg(`Synced ${result.synced} institution(s).`)
      load()
    } catch (e) {
      setSyncMsg('Sync failed.')
    } finally {
      setSyncing(false)
    }
  }

  const currentMonth = summary ? new Date(summary.year, summary.month - 1).toLocaleString('en-US', { month: 'long' }) : ''

  return (
    <div className="max-w-5xl mx-auto space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-white">Dashboard</h1>
          {currentMonth && <p className="text-sm text-slate-400">{currentMonth} overview</p>}
        </div>
        <div className="flex items-center gap-3">
          {syncMsg && <span className="text-xs text-slate-400">{syncMsg}</span>}
          <button
            onClick={handleSyncAll}
            disabled={syncing}
            className="flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium text-white transition-colors"
            style={{ background: '#6c63ff' }}
          >
            <RefreshCw className={`w-4 h-4 ${syncing ? 'animate-spin' : ''}`} />
            {syncing ? 'Syncing...' : 'Sync All'}
          </button>
        </div>
      </div>

      {loading ? (
        <div className="text-center py-20 text-slate-500">Loading...</div>
      ) : (
        <>
          {/* Net Worth Banner */}
          <div
            className="rounded-xl p-6 shadow-xl"
            style={{ background: 'linear-gradient(135deg, #1e1e2e 0%, #2a2a3e 100%)' }}
          >
            <p className="text-sm text-slate-400 mb-1">Total Net Worth</p>
            <p
              className="text-4xl font-bold mb-4"
              style={{ color: (netWorth?.net_worth ?? 0) >= 0 ? '#10b981' : '#ef4444' }}
            >
              {fmt(netWorth?.net_worth)}
            </p>
            <div className="flex gap-6">
              <div>
                <p className="text-xs text-slate-500">Total Assets</p>
                <p className="text-lg font-semibold text-green-400">{fmt(netWorth?.total_assets)}</p>
              </div>
              <div>
                <p className="text-xs text-slate-500">Total Liabilities</p>
                <p className="text-lg font-semibold text-red-400">{fmt(netWorth?.total_liabilities)}</p>
              </div>
            </div>
          </div>

          {/* Quick Stats */}
          <div className="grid grid-cols-2 gap-4">
            <StatCard
              label="Income This Month"
              value={fmt(summary?.total_income)}
              color="#10b981"
              icon={TrendingUp}
            />
            <StatCard
              label="Spending This Month"
              value={fmt(summary?.total_expenses)}
              color="#ef4444"
              icon={TrendingDown}
            />
          </div>

          {/* Budget Overview */}
          {budgetProgress.length > 0 && (
            <div className="rounded-xl p-5 shadow" style={{ background: '#1e1e2e' }}>
              <div className="flex items-center justify-between mb-4">
                <h2 className="text-sm font-semibold text-white">Budget Overview</h2>
                <Link
                  to="/budget"
                  className="flex items-center gap-1 text-xs text-slate-400 hover:text-white transition-colors"
                >
                  View all <ArrowRight className="w-3 h-3" />
                </Link>
              </div>
              <div className="space-y-3">
                {budgetProgress.slice(0, 6).map(bp => {
                  const pct = Math.min(bp.percentage_used, 100)
                  const color = progressColor(pct)
                  return (
                    <div key={bp.bucket.id}>
                      <div className="flex items-center justify-between mb-1">
                        <span className="text-xs text-slate-300">
                          {bp.bucket.icon} {bp.bucket.name}
                        </span>
                        <span className="text-xs text-slate-400">
                          ${bp.spent_this_month.toFixed(0)} / ${bp.bucket.monthly_limit.toFixed(0)}
                        </span>
                      </div>
                      <div className="w-full bg-white/10 rounded-full h-1.5">
                        <div
                          className="h-1.5 rounded-full transition-all duration-500"
                          style={{ width: `${pct}%`, background: color }}
                        />
                      </div>
                    </div>
                  )
                })}
              </div>
            </div>
          )}

          {/* Recent Transactions */}
          <div className="rounded-xl shadow" style={{ background: '#1e1e2e' }}>
            <div className="flex items-center justify-between px-5 py-4 border-b border-white/10">
              <h2 className="text-sm font-semibold text-white">Recent Transactions</h2>
              <Link
                to="/transactions"
                className="flex items-center gap-1 text-xs text-slate-400 hover:text-white transition-colors"
              >
                View all <ArrowRight className="w-3 h-3" />
              </Link>
            </div>

            {recentTxns.length === 0 ? (
              <div className="py-8 text-center text-slate-500 text-sm">
                No transactions yet. Connect an account to get started.
              </div>
            ) : (
              <div className="divide-y divide-white/5">
                {recentTxns.map(txn => {
                  const isIncome = txn.amount < 0 || txn.is_salary
                  return (
                    <div key={txn.id} className="flex items-center justify-between px-5 py-3">
                      <div>
                        <p className="text-sm text-slate-200">
                          {txn.merchant_name || txn.name}
                        </p>
                        <p className="text-xs text-slate-500">
                          {formatDate(txn.date)} · {txn.account_name}
                        </p>
                      </div>
                      <div className="text-right">
                        <p
                          className="text-sm font-semibold"
                          style={{ color: isIncome ? '#10b981' : '#ef4444' }}
                        >
                          {isIncome ? '+' : '-'}${Math.abs(txn.amount).toFixed(2)}
                        </p>
                        <p className="text-xs text-slate-500">{txn.category}</p>
                      </div>
                    </div>
                  )
                })}
              </div>
            )}
          </div>
        </>
      )}
    </div>
  )
}
