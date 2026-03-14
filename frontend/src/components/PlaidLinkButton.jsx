import { useState, useCallback } from 'react'
import { usePlaidLink } from 'react-plaid-link'
import { Plus, Loader2 } from 'lucide-react'
import { createLinkToken, exchangeToken } from '../api'

export default function PlaidLinkButton({ onSuccess }) {
  const [linkToken, setLinkToken] = useState(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState(null)

  const handleOpen = async () => {
    setLoading(true)
    setError(null)
    try {
      const data = await createLinkToken()
      setLinkToken(data.link_token)
    } catch (err) {
      setError('Failed to connect. Please try again.')
      setLoading(false)
    }
  }

  const onPlaidSuccess = useCallback(
    async (public_token, metadata) => {
      setLoading(true)
      setError(null)
      try {
        const institution = metadata.institution || {}
        await exchangeToken(
          public_token,
          institution.name || 'Unknown',
          institution.institution_id || ''
        )
        if (onSuccess) onSuccess()
      } catch (err) {
        const msg = err?.response?.data?.detail || 'Failed to link account.'
        setError(msg)
      } finally {
        setLoading(false)
        setLinkToken(null)
      }
    },
    [onSuccess]
  )

  const onPlaidExit = useCallback(() => {
    setLinkToken(null)
    setLoading(false)
  }, [])

  const { open, ready } = usePlaidLink({
    token: linkToken,
    onSuccess: onPlaidSuccess,
    onExit: onPlaidExit,
  })

  // Auto-open the Plaid widget once we have the token
  if (linkToken && ready) {
    open()
  }

  return (
    <div>
      <button
        onClick={handleOpen}
        disabled={loading}
        className="flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium text-white transition-colors"
        style={{ background: '#6c63ff' }}
      >
        {loading ? (
          <Loader2 className="w-4 h-4 animate-spin" />
        ) : (
          <Plus className="w-4 h-4" />
        )}
        Connect Account
      </button>
      {error && <p className="mt-2 text-xs text-red-400">{error}</p>}
    </div>
  )
}
