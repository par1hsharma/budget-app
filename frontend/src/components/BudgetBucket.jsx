import { useState } from 'react'
import { Pencil, Trash2, Check, X } from 'lucide-react'
import { updateBudget, deleteBudget } from '../api'

function progressColor(pct) {
  if (pct >= 90) return '#ef4444'
  if (pct >= 70) return '#f59e0b'
  return '#10b981'
}

export default function BudgetBucket({ progress, onUpdate, onDrillDown }) {
  const { bucket, spent_this_month, remaining, percentage_used, transactions_count } = progress
  const [editing, setEditing] = useState(false)
  const [limit, setLimit] = useState(bucket.monthly_limit)
  const [name, setName] = useState(bucket.name)
  const [saving, setSaving] = useState(false)

  const barColor = progressColor(percentage_used)
  const pct = Math.min(percentage_used, 100)

  const handleSave = async (e) => {
    e.stopPropagation()
    setSaving(true)
    try {
      await updateBudget(bucket.id, { name, monthly_limit: parseFloat(limit) })
      onUpdate()
      setEditing(false)
    } finally {
      setSaving(false)
    }
  }

  const handleDelete = async (e) => {
    e.stopPropagation()
    if (!confirm(`Delete budget "${bucket.name}"?`)) return
    await deleteBudget(bucket.id)
    onUpdate()
  }

  return (
    <div
      className="rounded-xl p-4 shadow-lg cursor-pointer hover:ring-1 hover:ring-white/20 transition-all"
      style={{ background: '#1e1e2e', borderLeft: `3px solid ${bucket.color || '#6c63ff'}` }}
      onClick={() => !editing && onDrillDown()}
    >
      {editing ? (
        <div className="space-y-2" onClick={e => e.stopPropagation()}>
          <input
            value={name}
            onChange={e => setName(e.target.value)}
            className="w-full text-sm bg-white/10 rounded px-2 py-1 text-white border border-white/20 focus:outline-none"
            placeholder="Budget name"
          />
          <div className="flex items-center gap-2">
            <span className="text-xs text-slate-400">Limit $</span>
            <input
              type="number"
              value={limit}
              onChange={e => setLimit(e.target.value)}
              className="flex-1 text-sm bg-white/10 rounded px-2 py-1 text-white border border-white/20 focus:outline-none"
              min="0"
              step="10"
            />
          </div>
          <div className="flex gap-2">
            <button
              onClick={handleSave}
              disabled={saving}
              className="flex items-center gap-1 text-xs px-2 py-1 rounded bg-green-700 hover:bg-green-600 text-white"
            >
              <Check className="w-3 h-3" /> Save
            </button>
            <button
              onClick={e => { e.stopPropagation(); setEditing(false) }}
              className="flex items-center gap-1 text-xs px-2 py-1 rounded bg-white/10 text-slate-300"
            >
              <X className="w-3 h-3" /> Cancel
            </button>
          </div>
        </div>
      ) : (
        <>
          <div className="flex items-start justify-between mb-3">
            <div className="flex items-center gap-2">
              <span className="text-xl">{bucket.icon}</span>
              <div>
                <p className="text-sm font-semibold text-white">{bucket.name}</p>
                <p className="text-xs text-slate-500">{bucket.category}</p>
              </div>
            </div>
            <div className="flex items-center gap-1 opacity-60 hover:opacity-100 transition-opacity">
              <button
                onClick={e => { e.stopPropagation(); setEditing(true) }}
                className="p-1 text-slate-400 hover:text-white transition-colors"
              >
                <Pencil className="w-3 h-3" />
              </button>
              <button
                onClick={handleDelete}
                className="p-1 text-slate-400 hover:text-red-400 transition-colors"
              >
                <Trash2 className="w-3 h-3" />
              </button>
            </div>
          </div>

          {/* Progress bar */}
          <div className="w-full bg-white/10 rounded-full h-2 mb-2">
            <div
              className="h-2 rounded-full transition-all duration-500"
              style={{ width: `${pct}%`, background: barColor }}
            />
          </div>

          <div className="flex items-center justify-between text-xs">
            <span style={{ color: barColor }}>
              ${spent_this_month.toFixed(0)} spent
            </span>
            <span className="text-slate-400">
              ${bucket.monthly_limit.toFixed(0)} limit
            </span>
          </div>

          <div className="flex items-center justify-between text-xs mt-1">
            <span className="text-slate-500">
              {transactions_count} transactions · click to view
            </span>
            <span className="text-slate-400">
              ${remaining.toFixed(0)} left
            </span>
          </div>
        </>
      )}
    </div>
  )
}
