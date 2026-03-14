import { useEffect, useState, useCallback } from 'react'
import { Plus, X, ChevronLeft, ChevronRight, ArrowUpRight, ArrowDownLeft, RefreshCw, Sparkles } from 'lucide-react'
import { getBudgetsProgress, createBudget, getMonthSummary, getTransactions, reclassifyTransactions } from '../api'
import BudgetBucket from '../components/BudgetBucket'

const CATEGORIES = [
  'Income / Salary',
  'Income / Other',
  'Housing',
  'Utilities',
  'Groceries',
  'Restaurants',
  'Food & Dining',
  'Transportation',
  'Shopping',
  'Entertainment',
  'Health & Fitness',
  'Travel',
  'Personal Care',
  'Pets',
  'Education',
  'Investments',
  'Transfers',
  'Fees & Charges',
  'Credit Card Payment',
  'Other',
]

const PRESET_COLORS = [
  '#6c63ff', '#10b981', '#ef4444', '#f59e0b', '#3b82f6',
  '#ec4899', '#8b5cf6', '#14b8a6', '#f97316', '#84cc16',
]

const PRESET_ICONS = ['🏠', '🍔', '🚗', '🛍️', '🎬', '💪', '✈️', '💰', '📚', '🎯', '💊', '🎮']

function DrillDownModal({ bucket, year, month, onClose }) {
  const [txns, setTxns] = useState([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    const start = `${year}-${String(month).padStart(2, '0')}-01`
    const lastDay = new Date(year, month, 0).getDate()
    const end = `${year}-${String(month).padStart(2, '0')}-${lastDay}`

    getTransactions({ category: bucket.category, start_date: start, end_date: end, limit: 200 })
      .then(setTxns)
      .catch(console.error)
      .finally(() => setLoading(false))
  }, [bucket, year, month])

  const expenses = txns.filter(t => t.amount > 0)
  const total = expenses.reduce((sum, t) => sum + t.amount, 0)
  const monthLabel = new Date(year, month - 1).toLocaleString('en-US', { month: 'long', year: 'numeric' })

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4">
      <div className="rounded-2xl w-full max-w-lg shadow-2xl flex flex-col max-h-[85vh]" style={{ background: '#1e1e2e' }}>
        {/* Header */}
        <div className="flex items-center justify-between p-5 border-b border-white/10">
          <div className="flex items-center gap-3">
            <span className="text-2xl">{bucket.icon}</span>
            <div>
              <h2 className="text-base font-bold text-white">{bucket.name}</h2>
              <p className="text-xs text-slate-400">{bucket.category} · {monthLabel}</p>
            </div>
          </div>
          <button onClick={onClose} className="text-slate-400 hover:text-white p-1">
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Summary bar */}
        <div className="px-5 py-3 border-b border-white/10 flex items-center justify-between">
          <span className="text-xs text-slate-400">{expenses.length} transactions</span>
          <span className="text-sm font-bold text-red-400">${total.toFixed(2)} total</span>
        </div>

        {/* Transaction list */}
        <div className="overflow-y-auto flex-1 p-3 space-y-1">
          {loading ? (
            <p className="text-center py-10 text-slate-500 text-sm">Loading...</p>
          ) : expenses.length === 0 ? (
            <p className="text-center py-10 text-slate-500 text-sm">No transactions this month.</p>
          ) : (
            expenses.map(txn => (
              <div
                key={txn.id}
                className="flex items-center justify-between px-3 py-2.5 rounded-lg hover:bg-white/5 transition-colors"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div
                    className="w-7 h-7 rounded-full flex items-center justify-center shrink-0"
                    style={{ background: '#ef444420' }}
                  >
                    <ArrowUpRight className="w-3.5 h-3.5 text-red-400" />
                  </div>
                  <div className="min-w-0">
                    <p className="text-sm text-white truncate">{txn.merchant_name || txn.name}</p>
                    <p className="text-xs text-slate-500">{txn.date} · {txn.account_name}</p>
                  </div>
                </div>
                <span className="text-sm font-semibold shrink-0 ml-3 text-red-400">
                  -${txn.amount.toFixed(2)}
                </span>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  )
}

function CategoryDrillDownModal({ category, year, month, onClose }) {
  const [txns, setTxns] = useState([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    const start = `${year}-${String(month).padStart(2, '0')}-01`
    const lastDay = new Date(year, month, 0).getDate()
    const end = `${year}-${String(month).padStart(2, '0')}-${lastDay}`

    getTransactions({ category, start_date: start, end_date: end, limit: 200 })
      .then(setTxns)
      .catch(console.error)
      .finally(() => setLoading(false))
  }, [category, year, month])

  const expenses = txns.filter(t => t.amount > 0)
  const total = expenses.reduce((sum, t) => sum + t.amount, 0)
  const monthLabel = new Date(year, month - 1).toLocaleString('en-US', { month: 'long', year: 'numeric' })

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4">
      <div className="rounded-2xl w-full max-w-lg shadow-2xl flex flex-col max-h-[85vh]" style={{ background: '#1e1e2e' }}>
        <div className="flex items-center justify-between p-5 border-b border-white/10">
          <div>
            <h2 className="text-base font-bold text-white">{category}</h2>
            <p className="text-xs text-slate-400">{monthLabel}</p>
          </div>
          <button onClick={onClose} className="text-slate-400 hover:text-white p-1">
            <X className="w-5 h-5" />
          </button>
        </div>
        <div className="px-5 py-3 border-b border-white/10 flex items-center justify-between">
          <span className="text-xs text-slate-400">{expenses.length} transactions</span>
          <span className="text-sm font-bold text-red-400">${total.toFixed(2)} total</span>
        </div>
        <div className="overflow-y-auto flex-1 p-3 space-y-1">
          {loading ? (
            <p className="text-center py-10 text-slate-500 text-sm">Loading...</p>
          ) : expenses.length === 0 ? (
            <p className="text-center py-10 text-slate-500 text-sm">No transactions.</p>
          ) : (
            expenses.map(txn => (
              <div key={txn.id} className="flex items-center justify-between px-3 py-2.5 rounded-lg hover:bg-white/5 transition-colors">
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-7 h-7 rounded-full flex items-center justify-center shrink-0" style={{ background: '#ef444420' }}>
                    <ArrowUpRight className="w-3.5 h-3.5 text-red-400" />
                  </div>
                  <div className="min-w-0">
                    <p className="text-sm text-white truncate">{txn.merchant_name || txn.name}</p>
                    <p className="text-xs text-slate-500">{txn.date} · {txn.account_name}</p>
                  </div>
                </div>
                <span className="text-sm font-semibold shrink-0 ml-3 text-red-400">
                  -${txn.amount.toFixed(2)}
                </span>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  )
}

function AddBudgetModal({ onClose, onCreated }) {
  const [form, setForm] = useState({
    name: '',
    category: 'Food & Dining',
    monthly_limit: '',
    color: '#6c63ff',
    icon: '💰',
  })
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState(null)

  const handleSubmit = async (e) => {
    e.preventDefault()
    if (!form.name || !form.monthly_limit) {
      setError('Name and monthly limit are required.')
      return
    }
    setSaving(true)
    setError(null)
    try {
      await createBudget({ ...form, monthly_limit: parseFloat(form.monthly_limit) })
      onCreated()
      onClose()
    } catch (err) {
      setError(err?.response?.data?.detail || 'Failed to create budget.')
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm">
      <div className="rounded-2xl p-6 w-full max-w-md shadow-2xl" style={{ background: '#1e1e2e' }}>
        <div className="flex items-center justify-between mb-5">
          <h2 className="text-lg font-bold text-white">New Budget Bucket</h2>
          <button onClick={onClose} className="text-slate-400 hover:text-white">
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="text-xs text-slate-400 mb-2 block">Icon</label>
            <div className="flex flex-wrap gap-2">
              {PRESET_ICONS.map(icon => (
                <button
                  key={icon}
                  type="button"
                  onClick={() => setForm(f => ({ ...f, icon }))}
                  className={`w-8 h-8 flex items-center justify-center rounded-lg text-lg transition-all ${
                    form.icon === icon ? 'ring-2 ring-accent scale-110' : 'bg-white/10 hover:bg-white/20'
                  }`}
                >
                  {icon}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="text-xs text-slate-400 mb-1 block">Budget Name</label>
            <input
              value={form.name}
              onChange={e => setForm(f => ({ ...f, name: e.target.value }))}
              placeholder="e.g. Dining Out"
              className="w-full text-sm bg-white/10 rounded-lg px-3 py-2 text-white border border-white/10 focus:outline-none"
              required
            />
          </div>

          <div>
            <label className="text-xs text-slate-400 mb-1 block">Category</label>
            <select
              value={form.category}
              onChange={e => setForm(f => ({ ...f, category: e.target.value }))}
              className="w-full text-sm bg-white/10 rounded-lg px-3 py-2 text-white border border-white/10 focus:outline-none"
            >
              {CATEGORIES.map(c => (
                <option key={c} value={c} style={{ background: '#1e1e2e' }}>{c}</option>
              ))}
            </select>
          </div>

          <div>
            <label className="text-xs text-slate-400 mb-1 block">Monthly Limit ($)</label>
            <input
              type="number"
              value={form.monthly_limit}
              onChange={e => setForm(f => ({ ...f, monthly_limit: e.target.value }))}
              placeholder="500"
              min="0"
              step="10"
              className="w-full text-sm bg-white/10 rounded-lg px-3 py-2 text-white border border-white/10 focus:outline-none"
              required
            />
          </div>

          <div>
            <label className="text-xs text-slate-400 mb-2 block">Color</label>
            <div className="flex gap-2 flex-wrap">
              {PRESET_COLORS.map(color => (
                <button
                  key={color}
                  type="button"
                  onClick={() => setForm(f => ({ ...f, color }))}
                  className="w-6 h-6 rounded-full transition-transform hover:scale-110"
                  style={{
                    background: color,
                    outline: form.color === color ? `2px solid white` : 'none',
                    outlineOffset: 2,
                  }}
                />
              ))}
            </div>
          </div>

          {error && <p className="text-xs text-red-400">{error}</p>}

          <div className="flex gap-3 pt-2">
            <button
              type="submit"
              disabled={saving}
              className="flex-1 py-2 rounded-lg text-sm font-semibold text-white transition-colors"
              style={{ background: '#6c63ff' }}
            >
              {saving ? 'Creating...' : 'Create Budget'}
            </button>
            <button
              type="button"
              onClick={onClose}
              className="flex-1 py-2 rounded-lg text-sm font-semibold text-slate-300 bg-white/10 hover:bg-white/20 transition-colors"
            >
              Cancel
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}

export default function Budget() {
  const [progress, setProgress] = useState([])
  const [monthSummary, setMonthSummary] = useState(null)
  const [loading, setLoading] = useState(true)
  const [showModal, setShowModal] = useState(false)
  const [drillDown, setDrillDown] = useState(null)       // budget bucket drill-down
  const [categoryDrill, setCategoryDrill] = useState(null) // spending overview drill-down
  const [reclassifying, setReclassifying] = useState(false)
  const [reclassifyMsg, setReclassifyMsg] = useState(null)
  const [year, setYear] = useState(new Date().getFullYear())
  const [month, setMonth] = useState(new Date().getMonth() + 1)

  const load = useCallback(async () => {
    setLoading(true)
    try {
      const [prog, summ] = await Promise.all([
        getBudgetsProgress(year, month),
        getMonthSummary(year, month),
      ])
      setProgress(prog)
      setMonthSummary(summ)
    } catch (e) {
      console.error(e)
    } finally {
      setLoading(false)
    }
  }, [year, month])

  useEffect(() => { load() }, [load])

  const prevMonth = () => {
    if (month === 1) { setYear(y => y - 1); setMonth(12) }
    else setMonth(m => m - 1)
  }
  const nextMonth = () => {
    const now = new Date()
    if (year === now.getFullYear() && month === now.getMonth() + 1) return
    if (month === 12) { setYear(y => y + 1); setMonth(1) }
    else setMonth(m => m + 1)
  }

  const handleReclassify = async () => {
    setReclassifying(true)
    setReclassifyMsg(null)
    try {
      const result = await reclassifyTransactions(year, month)
      setReclassifyMsg(`Re-classified ${result.reclassified} of ${result.total_other} transactions`)
      await load()
    } catch (err) {
      const detail = err?.response?.data?.detail || err?.message || 'Unknown error'
      setReclassifyMsg(`Failed: ${detail}`)
    } finally {
      setReclassifying(false)
    }
  }

  const monthLabel = new Date(year, month - 1).toLocaleString('en-US', { month: 'long', year: 'numeric' })

  // Spending categories: exclude income and transfer-type categories
  // Negative totals (refunds) are kept so they offset spending correctly
  const EXCLUDED_FROM_SPENDING = new Set(['Credit Card Payment', 'Transfers', 'Income / Salary', 'Income / Other'])
  const expenseCategories = (monthSummary?.categories || []).filter(
    c => c.total !== 0 && !EXCLUDED_FROM_SPENDING.has(c.category)
  ).sort((a, b) => b.total - a.total)
  const budgetedCategoryNames = new Set(progress.map(p => p.bucket.category))
  const unbudgetedCategories = expenseCategories.filter(c => !budgetedCategoryNames.has(c.category))
  const otherCount = (monthSummary?.categories || []).find(c => c.category === 'Other')?.count || 0

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold text-white">Budget</h1>
        <div className="flex items-center gap-2">
          {otherCount > 0 && (
            <button
              onClick={handleReclassify}
              disabled={reclassifying}
              className="flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-medium text-amber-400 border border-amber-400/30 bg-amber-400/10 hover:bg-amber-400/20 transition-colors disabled:opacity-50"
            >
              <Sparkles className="w-3.5 h-3.5" />
              {reclassifying ? 'Classifying...' : `Re-classify ${otherCount} uncategorized`}
            </button>
          )}
          <button
            onClick={() => setShowModal(true)}
            className="flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium text-white transition-colors"
            style={{ background: '#6c63ff' }}
          >
            <Plus className="w-4 h-4" />
            Add Budget
          </button>
        </div>
      </div>

      {reclassifyMsg && (
        <p className="text-xs text-amber-400 text-center">{reclassifyMsg}</p>
      )}

      {/* Month selector */}
      <div className="flex items-center gap-3 justify-center">
        <button
          onClick={prevMonth}
          className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-white/10 transition-colors"
        >
          <ChevronLeft className="w-4 h-4" />
        </button>
        <span className="text-sm font-semibold text-white min-w-36 text-center">{monthLabel}</span>
        <button
          onClick={nextMonth}
          className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-white/10 transition-colors"
        >
          <ChevronRight className="w-4 h-4" />
        </button>
      </div>

      {/* Monthly totals */}
      {monthSummary && (monthSummary.total_expenses > 0 || monthSummary.total_income > 0) && (
        <div className="grid grid-cols-2 gap-3">
          <div className="rounded-xl p-4" style={{ background: '#1e1e2e' }}>
            <p className="text-xs text-slate-400 mb-1">Total Spending</p>
            <p className="text-xl font-bold text-red-400">${monthSummary.total_expenses.toFixed(2)}</p>
          </div>
          <div className="rounded-xl p-4" style={{ background: '#1e1e2e' }}>
            <p className="text-xs text-slate-400 mb-1">Total Income</p>
            <p className="text-xl font-bold text-green-400">${monthSummary.total_income.toFixed(2)}</p>
          </div>
        </div>
      )}

      {loading ? (
        <div className="text-center py-16 text-slate-500">Loading...</div>
      ) : (
        <>
          {/* Budget buckets */}
          {progress.length > 0 ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {progress.map(p => (
                <BudgetBucket
                  key={p.bucket.id}
                  progress={p}
                  onUpdate={load}
                  onDrillDown={() => setDrillDown(p.bucket)}
                />
              ))}
            </div>
          ) : (
            <div className="rounded-xl p-8 text-center" style={{ background: '#1e1e2e' }}>
              <p className="text-slate-400 mb-1">No budget buckets yet.</p>
              <p className="text-xs text-slate-500 mb-4">Create buckets to track spending against a limit.</p>
              <button
                onClick={() => setShowModal(true)}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium text-white"
                style={{ background: '#6c63ff' }}
              >
                <Plus className="w-4 h-4" />
                Add Budget
              </button>
            </div>
          )}

          {/* All spending this month */}
          {expenseCategories.length > 0 && (
            <div className="rounded-xl p-5" style={{ background: '#1e1e2e' }}>
              <div className="flex items-center justify-between mb-4">
                <h2 className="text-sm font-semibold text-white">All Spending This Month</h2>
                <span className="text-xs text-slate-500">{expenseCategories.reduce((s, c) => s + c.count, 0)} transactions</span>
              </div>
              <div className="space-y-2">
                {expenseCategories.map(cat => {
                  const hasBudget = budgetedCategoryNames.has(cat.category)
                  const budgetLimit = hasBudget
                    ? progress.find(p => p.bucket.category === cat.category)?.bucket.monthly_limit
                    : null
                  const pct = budgetLimit ? Math.min((cat.total / budgetLimit) * 100, 100) : null
                  return (
                    <button
                      key={cat.category}
                      onClick={() => setCategoryDrill(cat.category)}
                      className="w-full text-left group"
                    >
                      <div className="flex items-center justify-between py-1.5">
                        <div className="flex items-center gap-2 min-w-0">
                          <span className="text-sm text-slate-300 truncate group-hover:text-white transition-colors">
                            {cat.category}
                          </span>
                          {!hasBudget && (
                            <span className="text-xs text-slate-600 shrink-0">no budget</span>
                          )}
                        </div>
                        <div className="flex items-center gap-4 shrink-0">
                          <span className="text-xs text-slate-500">{cat.count} txns</span>
                          {cat.total < 0 ? (
                            <span className="text-sm font-semibold text-green-400">
                              +${Math.abs(cat.total).toFixed(2)} refund
                            </span>
                          ) : (
                            <span className="text-sm font-semibold text-red-400">
                              ${cat.total.toFixed(2)}
                            </span>
                          )}
                        </div>
                      </div>
                      {pct !== null && (
                        <div className="w-full bg-white/10 rounded-full h-1 mb-1">
                          <div
                            className="h-1 rounded-full"
                            style={{
                              width: `${pct}%`,
                              background: pct >= 90 ? '#ef4444' : pct >= 70 ? '#f59e0b' : '#10b981',
                            }}
                          />
                        </div>
                      )}
                    </button>
                  )
                })}
              </div>
            </div>
          )}
        </>
      )}

      {showModal && (
        <AddBudgetModal onClose={() => setShowModal(false)} onCreated={load} />
      )}

      {drillDown && (
        <DrillDownModal
          bucket={drillDown}
          year={year}
          month={month}
          onClose={() => setDrillDown(null)}
        />
      )}

      {categoryDrill && (
        <CategoryDrillDownModal
          category={categoryDrill}
          year={year}
          month={month}
          onClose={() => setCategoryDrill(null)}
        />
      )}
    </div>
  )
}
