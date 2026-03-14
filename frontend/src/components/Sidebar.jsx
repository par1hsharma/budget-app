import { NavLink } from 'react-router-dom'
import { useEffect, useState } from 'react'
import {
  LayoutDashboard,
  CreditCard,
  ArrowLeftRight,
  PieChart,
  TrendingUp,
  Wallet,
} from 'lucide-react'
import { getNetWorth } from '../api'

const NAV_ITEMS = [
  { to: '/dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { to: '/accounts', label: 'Accounts', icon: CreditCard },
  { to: '/transactions', label: 'Transactions', icon: ArrowLeftRight },
  { to: '/budget', label: 'Budget', icon: PieChart },
  { to: '/networth', label: 'Net Worth', icon: TrendingUp },
]

function fmt(n) {
  if (n == null) return '—'
  const abs = Math.abs(n)
  const sign = n < 0 ? '-' : ''
  if (abs >= 1_000_000) return `${sign}$${(abs / 1_000_000).toFixed(1)}M`
  if (abs >= 1_000) return `${sign}$${(abs / 1_000).toFixed(1)}K`
  return `${sign}$${abs.toFixed(0)}`
}

export default function Sidebar() {
  const [netWorth, setNetWorth] = useState(null)

  useEffect(() => {
    getNetWorth()
      .then(d => setNetWorth(d.net_worth))
      .catch(() => {})
  }, [])

  return (
    <aside
      className="flex flex-col w-56 min-h-screen shrink-0"
      style={{ background: '#141428' }}
    >
      {/* Logo */}
      <div className="flex items-center gap-2 px-5 py-5 border-b border-white/10">
        <Wallet className="text-accent w-6 h-6" style={{ color: '#6c63ff' }} />
        <span className="text-white font-bold text-lg tracking-tight">BudgetApp</span>
      </div>

      {/* Nav */}
      <nav className="flex-1 px-3 py-4 space-y-1">
        {NAV_ITEMS.map(({ to, label, icon: Icon }) => (
          <NavLink
            key={to}
            to={to}
            className={({ isActive }) =>
              `flex items-center gap-3 px-3 py-2 rounded-lg text-sm font-medium transition-colors ${
                isActive
                  ? 'bg-accent/20 text-accent'
                  : 'text-slate-400 hover:bg-white/5 hover:text-white'
              }`
            }
            style={({ isActive }) => isActive ? { color: '#6c63ff' } : {}}
          >
            <Icon className="w-4 h-4 shrink-0" />
            {label}
          </NavLink>
        ))}
      </nav>

      {/* Net worth footer */}
      <div className="px-5 py-4 border-t border-white/10">
        <p className="text-xs text-slate-500 mb-1">Net Worth</p>
        <p
          className="text-lg font-bold"
          style={{ color: netWorth != null && netWorth >= 0 ? '#10b981' : '#ef4444' }}
        >
          {fmt(netWorth)}
        </p>
      </div>
    </aside>
  )
}
