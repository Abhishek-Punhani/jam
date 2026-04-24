// ---------------------------------------------------------------------------
// Pure wallet journey state logic — NO React, NO API imports.
// This module is intentionally free of framework dependencies so it can be
// unit-tested without pulling in the JoinMarket API client.
// ---------------------------------------------------------------------------

// ---------------------------------------------------------------------------
// Constants
// ---------------------------------------------------------------------------

/**
 * Number of block confirmations required before a UTXO is eligible for
 * CoinJoin. Mirrors `taker_utxo_age` from the JoinMarket default config.
 * @see https://github.com/JoinMarket-Org/joinmarket-clientserver/blob/master/docs/SOURCING-COMMITMENTS.md
 */
export const JM_TAKER_UTXO_MIN_CONFIRMATIONS = 5

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

/**
 * Minimal structural interface used by the pure helper functions.
 * Tests can pass plain objects; production passes real Utxo objects.
 */
export interface UtxoLike {
  frozen: boolean
  confirmations: number
  tries_remaining: number
  mixdepth: number
}

/**
 * A discriminated union of every meaningful state a wallet can be in.
 * Adding a new state here forces every switch/if-chain that exhausts this
 * type to be updated — the compile-time "test guard."
 */
export type WalletJourneyState =
  | 'LOADING'
  | 'RESCANNING'
  | 'WAITING_FOR_FUNDS'
  | 'WAITING_FOR_CONFIRMATIONS'
  | 'RETRIES_EXHAUSTED'
  | 'LOW_TRIES_WARNING'
  | 'MISSING_FEE_CONFIG'
  | 'READY_TO_MIX'
  | 'MIXING_IN_PROGRESS'
  | 'MAKER_RUNNING'
  | 'SCHEDULE_RUNNING'
  | 'PRIVACY_TARGET_MET'
  | 'SUGGEST_FIDELITY_BOND'

// ---------------------------------------------------------------------------
// Pure helpers
// ---------------------------------------------------------------------------

/** Returns the minimum confirmation count across all eligible (non-frozen) UTXOs. */
export const getLowestConfirmations = (utxos: UtxoLike[]): number => {
  const eligible = utxos.filter((u) => !u.frozen)
  if (eligible.length === 0) return 0
  return eligible.reduce((min, u) => Math.min(min, u.confirmations ?? 0), Infinity)
}

/** Returns UTXOs that have exhausted all commitment tries. */
export const getExhaustedUtxos = <T extends UtxoLike>(utxos: T[]): T[] =>
  utxos.filter((u) => !u.frozen && (u.tries_remaining ?? 1) === 0)

/**
 * Returns UTXOs with only 1 try remaining — a soft warning before full exhaustion.
 * Allows the UI to prompt the user to receive fresh coins *before* they hit a hard blocker.
 */
export const getLowTriesUtxos = <T extends UtxoLike>(utxos: T[]): T[] =>
  utxos.filter((u) => !u.frozen && u.tries_remaining === 1)

/** Determines the journey state from raw inputs. */
export const deriveJourneyState = ({
  isLoading,
  utxos,
  makerRunning,
  coinjoinInProgress,
  scheduleRunning,
  rescanning,
  maxFeesConfigMissing,
}: {
  isLoading: boolean
  utxos: UtxoLike[]
  makerRunning: boolean
  coinjoinInProgress: boolean
  scheduleRunning: boolean
  rescanning: boolean
  maxFeesConfigMissing: boolean
}): WalletJourneyState => {
  // Priority 1: Loading / infrastructure not ready yet
  if (isLoading) return 'LOADING'
  if (rescanning) return 'RESCANNING'

  // Priority 2: Active operations
  if (scheduleRunning) return 'SCHEDULE_RUNNING'
  if (coinjoinInProgress) return 'MIXING_IN_PROGRESS'
  if (makerRunning) return 'MAKER_RUNNING'

  // Priority 3: Wallet blockers
  const eligibleUtxos = utxos.filter((u) => !u.frozen)
  if (eligibleUtxos.length === 0) return 'WAITING_FOR_FUNDS'

  const exhausted = getExhaustedUtxos(eligibleUtxos)
  if (exhausted.length > 0 && exhausted.length === eligibleUtxos.length) return 'RETRIES_EXHAUSTED'

  // Soft warning: some UTXOs only have 1 try left (not yet a hard blocker)
  const lowTries = getLowTriesUtxos(eligibleUtxos)
  if (lowTries.length > 0) return 'LOW_TRIES_WARNING'

  if (maxFeesConfigMissing) return 'MISSING_FEE_CONFIG'

  const lowestConfs = getLowestConfirmations(eligibleUtxos)
  if (lowestConfs < JM_TAKER_UTXO_MIN_CONFIRMATIONS) return 'WAITING_FOR_CONFIRMATIONS'

  // Priority 4: Target analysis — check if user has reached privacy target
  const hasLowPrivacyFunds = eligibleUtxos.some((u) => u.mixdepth < 3)
  if (!hasLowPrivacyFunds) {
    // All funds are in Jar 3+. Suggest a fidelity bond as the next power-user step.
    return 'SUGGEST_FIDELITY_BOND'
  }

  // Priority 5: Ready to mix
  return 'READY_TO_MIX'
}
