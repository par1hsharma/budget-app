import { useState } from 'react'
import { Pencil, Check, X, BadgeDollarSign } from 'lucide-react'
import { updateTransaction } from '../api'

const CATEGORIES = [
  'Income / Salary',
  'Income / Other',
  'Housing',
  'Food & Dining',
  'Transportation',
  'Shopping',
  'Entertainment',
  'Health & Fitness',
  'Travel',
  'Personal Care',
  'Education',
  'Investments',
  'Transfers',
  'Fees & Charges',
  'Credit Card Payment',
  'Other',
]

const CATEGORY_COLORS = {
  'Income / Salary': '#10b981',
  'Income / Other': '#34d399',
  'Housing': '#6366f1',
  'Food & Dining': '#f59e0b',
  'Transportation': '#3b82f6',
  'Shopping': '#ec4899',
  'Entertainment': '#8b5cf6',
  'Health & Fitness': '#14b8a6',
  'Travel': '#06b6d4',
  'Personal Care': '#f97316',
  'Education': '#84cc16',
  'Investments': '#a855f7',
  'Transfers': '#64748b',
  'Fees & Charges': '#ef4444',
  'Credit Card Payment': '#f43f5e',
  'Other': '#94a3b8',
}

function formatDate(dateStr) {
  const d = new Date(dateStr + 'T00:00:00')
  return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })
}

export default function TransactionRow({ transaction, onUpdate }) {
  const [editing, setEditing] = useState(false)
  const [category, setCategory] = useState(transaction.category)
  const [note, setNote] = useState(transaction.note || '')
  const [saving, setSaving] = useState(false)

  const isIncome = transaction.amount < 0 || transaction.is_salary
  const amount = Math.abs(transaction.amount)

  const handleSave = async () => {
    setSaving(true)
    try {
      await updateTransaction(transaction.id, { category, note: note || null })
      onUpdate()
      setEditing(false)
    } finally {
      setSaving(false)
    }
  }

  const catColor = CATEGORY_COLORS[transaction.category] || '#94a3b8'

  return (
    <>
      <tr
        className={`border-b border-white/5 hover:bg-white/5 transition-colors ${
          transaction.is_salary ? 'bg-green-950/20' : ''
        }`}
      >
        <td className="py-3 px-4 text-sm text-slate-400 whitespace-nowrap">
          {formatDate(transaction.date)}
          {transaction.is_pending && (
            <span className="ml-1 text-xs text-yellow-400">(pending)</span>
          )}
        </td>
        <td className="py-3 px-4">
          <div className="flex items-center gap-2">
            {transaction.is_salary && (
              <BadgeDollarSign className="w-3.5 h-3.5 text-green-400 shrink-0" />
            )}
            <div>
              <p className="text-sm text-slate-200 truncate max-w-xs">
                {transaction.merchant_name || transaction.name}
              </p>
              {transaction.note && (
                <p className="text-xs text-slate-500 truncate">{transaction.note}</p>
              )}
            </div>
          </div>
        </td>
        <td className="py-3 px-4 text-xs text-slate-500 whitespace-nowrap">
          {transaction.account_name}
        </td>
        <td className="py-3 px-4">
          <span
            className="text-xs px-2 py-0.5 rounded-full font-medium"
            style={{ background: catColor + '22', color: catColor }}
          >
            {transaction.category}
          </span>
        </td>
        <td className="py-3 px-4 text-right">
          <span
            className="text-sm font-semibold"
            style={{ color: isIncome ? '#10b981' : '#ef4444' }}
          >
            {isIncome ? '+' : '-'}${amount.toFixed(2)}
          </span>
        </td>
        <td className="py-3 px-4 text-right">
          <button
            onClick={() => setEditing(!editing)}
            className="p-1.5 rounded text-slate-500 hover:text-slate-300 hover:bg-white/10 transition-colors"
          >
            <Pencil className="w-3.5 h-3.5" />
          </button>
        </td>
      </tr>

      {editing && (
        <tr className="bg-white/5">
          <td colSpan={6} className="px-4 py-3">
            <div className="flex items-center gap-3 flex-wrap">
              <div className="flex items-center gap-2">
                <label className="text-xs text-slate-400">Category:</label>
                <select
                  value={category}
                  onChange={e => setCategory(e.target.value)}
                  className="text-xs bg-white/10 rounded px-2 py-1 text-white border border-white/20 focus:outline-none focus:border-accent"
                  style={{ borderColor: '#ffffff33' }}
                >
                  {CATEGORIES.map(c => (
                    <option key={c} value={c} style={{ background: '#1e1e2e' }}>
                      {c}
                    </option>
                  ))}
                </select>
              </div>

              <div className="flex items-center gap-2 flex-1 min-w-0">
                <label className="text-xs text-slate-400 shrink-0">Note:</label>
                <input
                  value={note}
                  onChange={e => setNote(e.target.value)}
                  placeholder="Add a note..."
                  className="text-xs bg-white/10 rounded px-2 py-1 text-white border border-white/20 focus:outline-none focus:border-accent flex-1"
                  style={{ borderColor: '#ffffff33' }}
                />
              </div>

              <div className="flex items-center gap-2">
                <button
                  onClick={handleSave}
                  disabled={saving}
                  className="flex items-center gap-1 text-xs px-2 py-1 rounded bg-green-700 hover:bg-green-600 text-white transition-colors"
                >
                  <Check className="w-3 h-3" />
                  Save
                </button>
                <button
                  onClick={() => setEditing(false)}
                  className="flex items-center gap-1 text-xs px-2 py-1 rounded bg-white/10 hover:bg-white/20 text-slate-300 transition-colors"
                >
                  <X className="w-3 h-3" />
                  Cancel
                </button>
              </div>
            </div>
          </td>
        </tr>
      )}
    </>
  )
}
