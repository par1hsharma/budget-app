import axios from 'axios'

const api = axios.create({
  baseURL: '',
  headers: { 'Content-Type': 'application/json' },
})

// ── Plaid ────────────────────────────────────────────────────────────────────

export const createLinkToken = () =>
  api.post('/api/plaid/create-link-token').then(r => r.data)

export const exchangeToken = (public_token, institution_name, institution_id) =>
  api.post('/api/plaid/exchange-token', {
    public_token,
    institution_name,
    institution_id,
  }).then(r => r.data)

export const syncItem = (itemId) =>
  api.post(`/api/plaid/sync/${itemId}`).then(r => r.data)

export const syncAll = () =>
  api.post('/api/plaid/sync-all').then(r => r.data)

export const deleteItem = (itemId) =>
  api.delete(`/api/plaid/item/${itemId}`).then(r => r.data)

// ── Accounts ─────────────────────────────────────────────────────────────────

export const getAccounts = (includeHidden = false) =>
  api.get('/api/accounts', { params: { include_hidden: includeHidden } }).then(r => r.data)

export const getAccount = (id) =>
  api.get(`/api/accounts/${id}`).then(r => r.data)

export const updateAccount = (id, data) =>
  api.patch(`/api/accounts/${id}`, data).then(r => r.data)

export const getAccountsSummary = () =>
  api.get('/api/accounts/summary').then(r => r.data)

// ── Transactions ─────────────────────────────────────────────────────────────

export const getTransactions = (params = {}) =>
  api.get('/api/transactions', { params: { include_transfers: false, ...params } }).then(r => r.data)

export const updateTransaction = (id, data) =>
  api.patch(`/api/transactions/${id}`, data).then(r => r.data)

export const getTransactionsSummary = () =>
  api.get('/api/transactions/summary').then(r => r.data)

export const getMonthlyTransactions = (year, month) =>
  api.get('/api/transactions/monthly', { params: { year, month } }).then(r => r.data)

export const getMonthSummary = (year, month) =>
  api.get('/api/transactions/month-summary', { params: { year, month } }).then(r => r.data)

export const reclassifyTransactions = (year, month) =>
  api.post('/api/transactions/reclassify', null, { params: { year, month } }).then(r => r.data)

// ── Budgets ───────────────────────────────────────────────────────────────────

export const getBudgets = () =>
  api.get('/api/budgets').then(r => r.data)

export const createBudget = (data) =>
  api.post('/api/budgets', data).then(r => r.data)

export const updateBudget = (id, data) =>
  api.patch(`/api/budgets/${id}`, data).then(r => r.data)

export const deleteBudget = (id) =>
  api.delete(`/api/budgets/${id}`).then(r => r.data)

export const getBudgetsProgress = (year, month) =>
  api.get('/api/budgets/progress', { params: { year, month } }).then(r => r.data)

// ── Net Worth ─────────────────────────────────────────────────────────────────

export const getNetWorth = () =>
  api.get('/api/networth').then(r => r.data)

export const getNetWorthHistory = () =>
  api.get('/api/networth/history').then(r => r.data)

export const takeNetWorthSnapshot = () =>
  api.post('/api/networth/snapshot').then(r => r.data)

export default api
