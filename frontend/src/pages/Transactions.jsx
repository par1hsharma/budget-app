import { useEffect, useState, useCallback, useRef } from 'react'
import { Search, ChevronLeft, ChevronRight, Filter, X } from 'lucide-react'
import { getTransactions, getAccounts } from '../api'
import TransactionRow from '../components/TransactionRow'

const CATEGORIES = [
  'All',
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

const PAGE_SIZE = 50

export default function Transactions() {
  const [transactions, setTransactions] = useState([])
  const [accounts, setAccounts] = useState([])
  const [loading, setLoading] = useState(true)
  const [total, setTotal] = useState(0)
  const [page, setPage] = useState(0)

  // Filters
  const [search, setSearch] = useState('')
  const [category, setCategory] = useState('All')
  const [accountId, setAccountId] = useState('')
  const [startDate, setStartDate] = useState('')
  const [endDate, setEndDate] = useState('')
  const [showTransfers, setShowTransfers] = useState(false)
  const searchDebounce = useRef(null)

  const load = useCallback(
    async (pageNum = 0) => {
      setLoading(true)
      try {
        const params = {
          limit: PAGE_SIZE,
          offset: pageNum * PAGE_SIZE,
          include_transfers: showTransfers,
        }
        if (search) params.search = search
        if (category && category !== 'All') params.category = category
        if (accountId) params.account_id = accountId
        if (startDate) params.start_date = startDate
        if (endDate) params.end_date = endDate

        const txns = await getTransactions(params)
        setTransactions(txns)
      } catch (e) {
        console.error(e)
      } finally {
        setLoading(false)
      }
    },
    [search, category, accountId, startDate, endDate, showTransfers]
  )

  useEffect(() => {
    getAccounts().then(setAccounts).catch(() => {})
  }, [])

  useEffect(() => {
    setPage(0)
    load(0)
  }, [search, category, accountId, startDate, endDate, showTransfers])

  const handleSearchChange = (val) => {
    setSearch(val)
  }

  const clearFilters = () => {
    setSearch('')
    setCategory('All')
    setAccountId('')
    setStartDate('')
    setEndDate('')
    setShowTransfers(false)
  }

  const hasFilters = search || category !== 'All' || accountId || startDate || endDate || showTransfers

  return (
    <div className="max-w-5xl mx-auto space-y-5">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold text-white">Transactions</h1>
        <button
          onClick={() => setShowTransfers(v => !v)}
          className={`text-xs px-3 py-1.5 rounded-lg border transition-colors ${
            showTransfers
              ? 'border-purple-500 text-purple-400 bg-purple-500/10'
              : 'border-white/10 text-slate-500 hover:text-slate-300'
          }`}
        >
          {showTransfers ? 'Hiding transfers' : 'Show transfers'}
        </button>
      </div>

      {/* Filter Bar */}
      <div className="rounded-xl p-4 space-y-3" style={{ background: '#1e1e2e' }}>
        <div className="flex items-center gap-3 flex-wrap">
          {/* Search */}
          <div className="relative flex-1 min-w-40">
            <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-slate-500" />
            <input
              value={search}
              onChange={e => handleSearchChange(e.target.value)}
              placeholder="Search transactions..."
              className="w-full pl-8 pr-3 py-1.5 text-sm bg-white/10 rounded-lg text-white placeholder-slate-500 border border-white/10 focus:outline-none focus:border-accent"
              style={{ '--tw-ring-color': '#6c63ff' }}
            />
          </div>

          {/* Category */}
          <select
            value={category}
            onChange={e => setCategory(e.target.value)}
            className="text-xs bg-white/10 rounded-lg px-3 py-1.5 text-white border border-white/10 focus:outline-none"
            style={{ minWidth: 140 }}
          >
            {CATEGORIES.map(c => (
              <option key={c} value={c} style={{ background: '#1e1e2e' }}>{c}</option>
            ))}
          </select>

          {/* Account */}
          <select
            value={accountId}
            onChange={e => setAccountId(e.target.value)}
            className="text-xs bg-white/10 rounded-lg px-3 py-1.5 text-white border border-white/10 focus:outline-none"
            style={{ minWidth: 140 }}
          >
            <option value="" style={{ background: '#1e1e2e' }}>All Accounts</option>
            {accounts.map(a => (
              <option key={a.id} value={a.id} style={{ background: '#1e1e2e' }}>
                {a.display_name || a.name}
              </option>
            ))}
          </select>

          {/* Date range */}
          <input
            type="date"
            value={startDate}
            onChange={e => setStartDate(e.target.value)}
            className="text-xs bg-white/10 rounded-lg px-3 py-1.5 text-white border border-white/10 focus:outline-none"
            style={{ colorScheme: 'dark' }}
          />
          <span className="text-slate-500 text-xs">to</span>
          <input
            type="date"
            value={endDate}
            onChange={e => setEndDate(e.target.value)}
            className="text-xs bg-white/10 rounded-lg px-3 py-1.5 text-white border border-white/10 focus:outline-none"
            style={{ colorScheme: 'dark' }}
          />

          {hasFilters && (
            <button
              onClick={clearFilters}
              className="flex items-center gap-1 text-xs text-slate-400 hover:text-white px-2 py-1.5 rounded-lg hover:bg-white/10 transition-colors"
            >
              <X className="w-3 h-3" />
              Clear
            </button>
          )}
        </div>
      </div>

      {/* Table */}
      <div className="rounded-xl shadow overflow-hidden" style={{ background: '#1e1e2e' }}>
        {loading ? (
          <div className="text-center py-16 text-slate-500">Loading transactions...</div>
        ) : transactions.length === 0 ? (
          <div className="text-center py-16 text-slate-500">No transactions found.</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead>
                <tr className="border-b border-white/10">
                  <th className="py-3 px-4 text-left text-xs font-semibold text-slate-400 uppercase tracking-wider">Date</th>
                  <th className="py-3 px-4 text-left text-xs font-semibold text-slate-400 uppercase tracking-wider">Description</th>
                  <th className="py-3 px-4 text-left text-xs font-semibold text-slate-400 uppercase tracking-wider">Account</th>
                  <th className="py-3 px-4 text-left text-xs font-semibold text-slate-400 uppercase tracking-wider">Category</th>
                  <th className="py-3 px-4 text-right text-xs font-semibold text-slate-400 uppercase tracking-wider">Amount</th>
                  <th className="py-3 px-4"></th>
                </tr>
              </thead>
              <tbody>
                {transactions.map(txn => (
                  <TransactionRow
                    key={txn.id}
                    transaction={txn}
                    onUpdate={() => load(page)}
                  />
                ))}
              </tbody>
            </table>
          </div>
        )}

        {/* Pagination */}
        {transactions.length > 0 && (
          <div className="flex items-center justify-between px-4 py-3 border-t border-white/10">
            <p className="text-xs text-slate-500">
              Showing {page * PAGE_SIZE + 1}–{page * PAGE_SIZE + transactions.length} transactions
            </p>
            <div className="flex items-center gap-2">
              <button
                onClick={() => { const p = page - 1; setPage(p); load(p) }}
                disabled={page === 0}
                className="p-1 rounded text-slate-400 hover:text-white disabled:opacity-30 disabled:cursor-not-allowed transition-colors"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <span className="text-xs text-slate-400">Page {page + 1}</span>
              <button
                onClick={() => { const p = page + 1; setPage(p); load(p) }}
                disabled={transactions.length < PAGE_SIZE}
                className="p-1 rounded text-slate-400 hover:text-white disabled:opacity-30 disabled:cursor-not-allowed transition-colors"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
