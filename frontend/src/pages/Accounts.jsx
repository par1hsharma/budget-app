import { useEffect, useState, useCallback } from 'react'
import { Trash2 } from 'lucide-react'
import { getAccounts, getAccountsSummary, deleteItem } from '../api'
import AccountCard from '../components/AccountCard'
import PlaidLinkButton from '../components/PlaidLinkButton'

function fmt(n) {
  if (n == null) return '$0.00'
  return Math.abs(n).toLocaleString('en-US', { style: 'currency', currency: 'USD' })
}

export default function Accounts() {
  const [accounts, setAccounts] = useState([])
  const [summary, setSummary] = useState(null)
  const [loading, setLoading] = useState(true)

  const load = useCallback(async () => {
    setLoading(true)
    try {
      const [accts, summ] = await Promise.all([getAccounts(true), getAccountsSummary()])
      setAccounts(accts)
      setSummary(summ)
    } catch (e) {
      console.error(e)
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => { load() }, [load])

  // Group accounts by institution
  const grouped = accounts.reduce((acc, acct) => {
    const key = acct.institution_name || 'Other'
    if (!acc[key]) acc[key] = { accounts: [], institution_name: key, items: new Set() }
    acc[key].accounts.push(acct)
    // Track plaid_item_id for delete
    acc[key].plaid_item_id = acct.plaid_item_id
    return acc
  }, {})

  const handleDeleteInstitution = async (plaidItemId) => {
    if (!confirm('Disconnect this institution? All its data will be removed.')) return
    await deleteItem(plaidItemId)
    load()
  }

  return (
    <div className="max-w-3xl mx-auto space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold text-white">Accounts</h1>
        <PlaidLinkButton onSuccess={load} />
      </div>

      {/* Summary */}
      {summary && (
        <div className="grid grid-cols-3 gap-4">
          {[
            { label: 'Total Assets', value: fmt(summary.total_assets), color: '#10b981' },
            { label: 'Total Liabilities', value: fmt(summary.total_liabilities), color: '#ef4444' },
            { label: 'Net Worth', value: fmt(summary.net_worth), color: summary.net_worth >= 0 ? '#10b981' : '#ef4444' },
          ].map(({ label, value, color }) => (
            <div key={label} className="rounded-xl p-4 shadow" style={{ background: '#1e1e2e' }}>
              <p className="text-xs text-slate-400 mb-1">{label}</p>
              <p className="text-xl font-bold" style={{ color }}>{value}</p>
            </div>
          ))}
        </div>
      )}

      {loading ? (
        <div className="text-center py-20 text-slate-500">Loading accounts...</div>
      ) : accounts.length === 0 ? (
        <div className="rounded-xl p-8 text-center" style={{ background: '#1e1e2e' }}>
          <p className="text-slate-400 mb-4">No accounts connected yet.</p>
          <PlaidLinkButton onSuccess={load} />
        </div>
      ) : (
        <div className="space-y-4">
          {Object.values(grouped).map(group => (
            <div key={group.institution_name}>
              <div className="flex items-center justify-between mb-2">
                <h2 className="text-sm font-semibold text-slate-300">{group.institution_name}</h2>
                <button
                  onClick={() => handleDeleteInstitution(group.plaid_item_id)}
                  className="flex items-center gap-1 text-xs text-slate-500 hover:text-red-400 transition-colors"
                >
                  <Trash2 className="w-3 h-3" />
                  Disconnect
                </button>
              </div>
              <AccountCard
                institutionName={group.institution_name}
                accounts={group.accounts}
                onUpdate={load}
              />
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
