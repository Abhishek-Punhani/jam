import { useMemo } from 'react'
import { useStore } from 'zustand'
import type { WalletFileName } from '@/lib/utils'
import {
  deriveJourneyState,
  getExhaustedUtxos,
  JM_TAKER_UTXO_MIN_CONFIRMATIONS,
  getLowestConfirmations,
  type WalletJourneyState,
} from '@/lib/walletJourneyState'
import { jmSessionStore } from '@/store/jmSessionStore'
import { useFeeConfigValidation } from './useFeeConfigValidation'
import { useQueryUtxos, type Utxo } from './useQueryUtxos'

// Re-export types so consumers only need one import
export type { WalletJourneyState, UtxoLike } from '@/lib/walletJourneyState'

export type WalletJourneyResult = {
  journeyState: WalletJourneyState
  confirmationsNeeded: number
  exhaustedUtxos: Utxo[]
}

interface UseWalletJourneyStateProps {
  walletFileName: WalletFileName
}

/**
 * The "Brain" of the contextual guidance system.
 *
 * Aggregates data from the JoinMarket session store and the UTXO query to
 * derive the user's current position in the wallet journey.
 */
export const useWalletJourneyState = ({ walletFileName }: UseWalletJourneyStateProps): WalletJourneyResult => {
  const jmSession = useStore(jmSessionStore, (s) => s.state)
  const { utxos, queryResult } = useQueryUtxos({ walletFileName })
  const { maxFeesConfigMissing } = useFeeConfigValidation({ walletFileName })

  const isLoading = queryResult.isLoading || queryResult.isFetching
  const makerRunning = jmSession?.maker_running === true
  const coinjoinInProgress = jmSession?.coinjoin_in_process === true
  const scheduleRunning = Array.isArray(jmSession?.schedule) && (jmSession?.schedule?.length ?? 0) > 0
  const rescanning = jmSession?.rescanning === true

  const journeyState = useMemo(
    () =>
      deriveJourneyState({
        isLoading,
        utxos,
        makerRunning,
        coinjoinInProgress,
        scheduleRunning,
        rescanning,
        maxFeesConfigMissing,
      }),
    [isLoading, utxos, makerRunning, coinjoinInProgress, scheduleRunning, rescanning, maxFeesConfigMissing],
  )

  const confirmationsNeeded = useMemo(() => {
    if (journeyState !== 'WAITING_FOR_CONFIRMATIONS') return 0
    const lowest = getLowestConfirmations(utxos.filter((u) => !u.frozen))
    return Math.max(0, JM_TAKER_UTXO_MIN_CONFIRMATIONS - lowest)
  }, [journeyState, utxos])

  const exhaustedUtxos = useMemo(() => {
    if (journeyState !== 'RETRIES_EXHAUSTED') return []
    return getExhaustedUtxos(utxos)
  }, [journeyState, utxos])

  return { journeyState, confirmationsNeeded, exhaustedUtxos }
}
