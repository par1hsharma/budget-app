import { useState } from 'react'
import { Pencil, Eye, EyeOff, Check, X } from 'lucide-react'
import { updateAccount } from '../api'

function fmtBalance(type, balance) {
  if (balance == null) return '$0.00'
  const amt = Math.abs(balance)
  const formatted = amt.toLocaleString('en-US', { style: 'currency', currency: 'USD' })
  // Liabilities shown as positive numbers
  return formatted
}

function typeColor(type) {
  switch (type) {
    case 'depository': return '#10b981'
    case 'investment': return '#6c63ff'
    case 'credit': return '#ef4444'
    case 'loan': return '#f59e0b'
    default: return '#94a3b8'
  }
}

function AccountRow({ account, onUpdate }) {
  const [editing, setEditing] = useState(false)
  const [name, setName] = useState(account.display_name || account.name)

  const handleSave = async () => {
    await updateAccount(account.id, { display_name: name })
    onUpdate()
    setEditing(false)
  }

  const handleToggleHide = async () => {
    await updateAccount(account.id, { is_hidden: !account.is_hidden })
    onUpdate()
  }

  const displayName = account.display_name || account.name
  const isLiability = account.type === 'credit' || account.type === 'loan'

  return (
    <div className="flex items-center justify-between py-2.5 px-3 rounded-lg hover:bg-white/5 group transition-colors">
      <div className="flex items-center gap-3 flex-1 min-w-0">
        <div
          className="w-2 h-2 rounded-full shrink-0"
          style={{ background: typeColor(account.type) }}
        />
        {editing ? (
          <div className="flex items-center gap-1 flex-1">
            <input
              value={name}
              onChange={e => setName(e.target.value)}
              className="text-sm bg-white/10 rounded px-2 py-0.5 text-white border border-accent/40 focus:outline-none flex-1"
              style={{ borderColor: '#6c63ff44' }}
              onKeyDown={e => e.key === 'Enter' && handleSave()}
              autoFocus
            />
            <button onClick={handleSave} className="text-green-400 hover:text-green-300 p-0.5">
              <Check className="w-3.5 h-3.5" />
            </button>
            <button onClick={() => setEditing(false)} className="text-red-400 hover:text-red-300 p-0.5">
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        ) : (
          <div className="flex items-center gap-2 flex-1 min-w-0">
            <span className="text-sm text-slate-200 truncate">{displayName}</span>
            {account.mask && (
              <span className="text-xs text-slate-500">••{account.mask}</span>
            )}
            <span className="text-xs text-slate-600 capitalize">{account.subtype || account.type}</span>
          </div>
        )}
      </div>

      <div className="flex items-center gap-2 ml-2">
        <span
          className="text-sm font-semibold"
          style={{ color: isLiability ? '#ef4444' : '#10b981' }}
        >
          {isLiability ? '-' : ''}{fmtBalance(account.type, account.current_balance)}
        </span>

        <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
          <button
            onClick={() => setEditing(true)}
            className="p-1 text-slate-500 hover:text-slate-300 transition-colors"
            title="Rename"
          >
            <Pencil className="w-3 h-3" />
          </button>
          <button
            onClick={handleToggleHide}
            className="p-1 text-slate-500 hover:text-slate-300 transition-colors"
            title={account.is_hidden ? 'Show' : 'Hide'}
          >
            {account.is_hidden ? <Eye className="w-3 h-3" /> : <EyeOff className="w-3 h-3" />}
          </button>
        </div>
      </div>
    </div>
  )
}

export default function AccountCard({ institutionName, accounts, onUpdate }) {
  const totalBalance = accounts.reduce((sum, a) => {
    if (a.type === 'credit' || a.type === 'loan') return sum - Math.abs(a.current_balance || 0)
    return sum + (a.current_balance || 0)
  }, 0)

  return (
    <div
      className="rounded-xl p-4 shadow-lg"
      style={{ background: '#1e1e2e' }}
    >
      <div className="flex items-center justify-between mb-3">
        <h3 className="text-white font-semibold text-sm">{institutionName}</h3>
        <span
          className="text-sm font-bold"
          style={{ color: totalBalance >= 0 ? '#10b981' : '#ef4444' }}
        >
          {totalBalance.toLocaleString('en-US', { style: 'currency', currency: 'USD' })}
        </span>
      </div>

      <div className="space-y-0.5">
        {accounts.map(account => (
          <AccountRow key={account.id} account={account} onUpdate={onUpdate} />
        ))}
      </div>
    </div>
  )
}
