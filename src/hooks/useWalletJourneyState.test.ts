import { describe, it, expect } from 'vitest'
import {
  deriveJourneyState,
  getExhaustedUtxos,
  getLowestConfirmations,
  type UtxoLike,
  type WalletJourneyState,
} from '../lib/walletJourneyState'

// ---------------------------------------------------------------------------
// Test fixture
// ---------------------------------------------------------------------------

const makeUtxo = (overrides: Partial<UtxoLike> = {}): UtxoLike => ({
  tries_remaining: 3,
  confirmations: 10,
  frozen: false,
  mixdepth: 0,
  ...overrides,
})

const baseInput = {
  isLoading: false,
  utxos: [] as UtxoLike[],
  makerRunning: false,
  coinjoinInProgress: false,
  scheduleRunning: false,
  rescanning: false,
  maxFeesConfigMissing: false,
}

// ---------------------------------------------------------------------------
// TypeScript exhaustiveness guard:
// If a new state is added to WalletJourneyState without updating this switch,
// TypeScript will surface a compile error on the `_exhaustive: never` line.
// ---------------------------------------------------------------------------

const assertAllStatesAreTested = (state: WalletJourneyState) => {
  switch (state) {
    case 'LOADING':
      break
    case 'RESCANNING':
      break
    case 'WAITING_FOR_FUNDS':
      break
    case 'WAITING_FOR_CONFIRMATIONS':
      break
    case 'RETRIES_EXHAUSTED':
      break
    case 'LOW_TRIES_WARNING':
      break
    case 'MISSING_FEE_CONFIG':
      break
    case 'READY_TO_MIX':
      break
    case 'MIXING_IN_PROGRESS':
      break
    case 'MAKER_RUNNING':
      break
    case 'SCHEDULE_RUNNING':
      break
    case 'PRIVACY_TARGET_MET':
      break
    case 'SUGGEST_FIDELITY_BOND':
      break
    default: {
      const _exhaustive: never = state
      throw new Error(`Unhandled journey state: ${_exhaustive as string}`)
    }
  }
}

// ---------------------------------------------------------------------------
// getLowestConfirmations
// ---------------------------------------------------------------------------

describe('getLowestConfirmations', () => {
  it('returns 0 for empty list', () => {
    expect(getLowestConfirmations([])).toBe(0)
  })

  it('returns the minimum confirmation across all utxos', () => {
    expect(getLowestConfirmations([makeUtxo({ confirmations: 3 }), makeUtxo({ confirmations: 7 })])).toBe(3)
  })

  it('ignores frozen utxos', () => {
    expect(getLowestConfirmations([makeUtxo({ confirmations: 1, frozen: true }), makeUtxo({ confirmations: 8 })])).toBe(
      8,
    )
  })
})

// ---------------------------------------------------------------------------
// getExhaustedUtxos
// ---------------------------------------------------------------------------

describe('getExhaustedUtxos', () => {
  it('returns empty list when no utxos are exhausted', () => {
    expect(getExhaustedUtxos([makeUtxo({ tries_remaining: 2 })])).toHaveLength(0)
  })

  it('returns utxos where tries_remaining is 0', () => {
    const exhausted = makeUtxo({ tries_remaining: 0 })
    const fresh = makeUtxo({ tries_remaining: 2 })
    expect(getExhaustedUtxos([exhausted, fresh])).toEqual([exhausted])
  })

  it('ignores frozen utxos even if tries_remaining is 0', () => {
    expect(getExhaustedUtxos([makeUtxo({ tries_remaining: 0, frozen: true })])).toHaveLength(0)
  })
})

// ---------------------------------------------------------------------------
// deriveJourneyState
// ---------------------------------------------------------------------------

describe('deriveJourneyState', () => {
  // Priority 1: Loading / Infrastructure
  describe('LOADING', () => {
    it('returns LOADING when isLoading is true', () => {
      const state = deriveJourneyState({ ...baseInput, isLoading: true })
      assertAllStatesAreTested(state)
      expect(state).toBe('LOADING')
    })

    it('LOADING takes priority over all other flags', () => {
      const state = deriveJourneyState({ ...baseInput, isLoading: true, makerRunning: true })
      assertAllStatesAreTested(state)
      expect(state).toBe('LOADING')
    })
  })

  describe('RESCANNING', () => {
    it('returns RESCANNING when rescanning is true', () => {
      const state = deriveJourneyState({ ...baseInput, rescanning: true })
      assertAllStatesAreTested(state)
      expect(state).toBe('RESCANNING')
    })
  })

  // Priority 2: Active operations
  describe('SCHEDULE_RUNNING', () => {
    it('returns SCHEDULE_RUNNING when schedule is active', () => {
      const state = deriveJourneyState({ ...baseInput, scheduleRunning: true })
      assertAllStatesAreTested(state)
      expect(state).toBe('SCHEDULE_RUNNING')
    })

    it('SCHEDULE_RUNNING takes priority over MIXING_IN_PROGRESS', () => {
      const state = deriveJourneyState({ ...baseInput, scheduleRunning: true, coinjoinInProgress: true })
      assertAllStatesAreTested(state)
      expect(state).toBe('SCHEDULE_RUNNING')
    })
  })

  describe('MIXING_IN_PROGRESS', () => {
    it('returns MIXING_IN_PROGRESS when coinjoin is active', () => {
      const state = deriveJourneyState({ ...baseInput, coinjoinInProgress: true })
      assertAllStatesAreTested(state)
      expect(state).toBe('MIXING_IN_PROGRESS')
    })
  })

  describe('MAKER_RUNNING', () => {
    it('returns MAKER_RUNNING when maker is active', () => {
      const state = deriveJourneyState({ ...baseInput, makerRunning: true })
      assertAllStatesAreTested(state)
      expect(state).toBe('MAKER_RUNNING')
    })
  })

  // Priority 3: Wallet blockers
  describe('WAITING_FOR_FUNDS', () => {
    it('returns WAITING_FOR_FUNDS when there are no utxos', () => {
      const state = deriveJourneyState({ ...baseInput, utxos: [] })
      assertAllStatesAreTested(state)
      expect(state).toBe('WAITING_FOR_FUNDS')
    })

    it('returns WAITING_FOR_FUNDS when all utxos are frozen', () => {
      const state = deriveJourneyState({ ...baseInput, utxos: [makeUtxo({ frozen: true })] })
      assertAllStatesAreTested(state)
      expect(state).toBe('WAITING_FOR_FUNDS')
    })
  })

  describe('RETRIES_EXHAUSTED', () => {
    it('returns RETRIES_EXHAUSTED when ALL eligible utxos have tries_remaining 0', () => {
      const state = deriveJourneyState({
        ...baseInput,
        utxos: [makeUtxo({ tries_remaining: 0 }), makeUtxo({ tries_remaining: 0 })],
      })
      assertAllStatesAreTested(state)
      expect(state).toBe('RETRIES_EXHAUSTED')
    })

    it('does NOT return RETRIES_EXHAUSTED if at least one utxo has tries remaining', () => {
      const state = deriveJourneyState({
        ...baseInput,
        utxos: [makeUtxo({ tries_remaining: 0 }), makeUtxo({ tries_remaining: 2, confirmations: 10 })],
      })
      assertAllStatesAreTested(state)
      expect(state).toBe('READY_TO_MIX')
    })
  })

  describe('LOW_TRIES_WARNING', () => {
    it('returns LOW_TRIES_WARNING when any eligible utxo has exactly 1 try remaining', () => {
      const state = deriveJourneyState({
        ...baseInput,
        utxos: [makeUtxo({ tries_remaining: 3 }), makeUtxo({ tries_remaining: 1 })],
      })
      assertAllStatesAreTested(state)
      expect(state).toBe('LOW_TRIES_WARNING')
    })

    it('ignores frozen utxos with tries_remaining 1', () => {
      const state = deriveJourneyState({
        ...baseInput,
        utxos: [makeUtxo({ tries_remaining: 1, frozen: true }), makeUtxo({ tries_remaining: 3 })],
      })
      assertAllStatesAreTested(state)
      expect(state).toBe('READY_TO_MIX')
    })
  })

  describe('MISSING_FEE_CONFIG', () => {
    it('returns MISSING_FEE_CONFIG when maxFeesConfigMissing is true', () => {
      const state = deriveJourneyState({
        ...baseInput,
        utxos: [makeUtxo()],
        maxFeesConfigMissing: true,
      })
      assertAllStatesAreTested(state)
      expect(state).toBe('MISSING_FEE_CONFIG')
    })

    it('RETRIES_EXHAUSTED takes priority over MISSING_FEE_CONFIG', () => {
      // If tries are exhausted, setting fees won't help anyway. Handled first.
      const state = deriveJourneyState({
        ...baseInput,
        utxos: [makeUtxo({ tries_remaining: 0 })],
        maxFeesConfigMissing: true,
      })
      assertAllStatesAreTested(state)
      expect(state).toBe('RETRIES_EXHAUSTED')
    })
  })

  describe('WAITING_FOR_CONFIRMATIONS', () => {
    it('returns WAITING_FOR_CONFIRMATIONS when utxo has fewer than 5 confirmations', () => {
      const state = deriveJourneyState({ ...baseInput, utxos: [makeUtxo({ confirmations: 3 })] })
      assertAllStatesAreTested(state)
      expect(state).toBe('WAITING_FOR_CONFIRMATIONS')
    })

    it('returns WAITING_FOR_CONFIRMATIONS at exactly 4 confirmations (boundary)', () => {
      const state = deriveJourneyState({ ...baseInput, utxos: [makeUtxo({ confirmations: 4 })] })
      assertAllStatesAreTested(state)
      expect(state).toBe('WAITING_FOR_CONFIRMATIONS')
    })
  })

  // Priority 4: Target Analysis
  describe('SUGGEST_FIDELITY_BOND', () => {
    it('returns SUGGEST_FIDELITY_BOND when all eligible utxos are in mixdepth 3 or higher', () => {
      const state = deriveJourneyState({
        ...baseInput,
        utxos: [makeUtxo({ mixdepth: 3 }), makeUtxo({ mixdepth: 4 })],
      })
      assertAllStatesAreTested(state)
      expect(state).toBe('SUGGEST_FIDELITY_BOND')
    })

    it('does NOT return SUGGEST_FIDELITY_BOND if any utxo is in mixdepth 0, 1, or 2', () => {
      const state = deriveJourneyState({
        ...baseInput,
        utxos: [makeUtxo({ mixdepth: 2 }), makeUtxo({ mixdepth: 4 })],
      })
      assertAllStatesAreTested(state)
      expect(state).toBe('READY_TO_MIX')
    })
  })

  // Priority 5: Ready
  describe('READY_TO_MIX', () => {
    it('returns READY_TO_MIX when utxo has 5 or more confirmations', () => {
      const state = deriveJourneyState({ ...baseInput, utxos: [makeUtxo({ confirmations: 5 })] })
      assertAllStatesAreTested(state)
      expect(state).toBe('READY_TO_MIX')
    })

    it('returns READY_TO_MIX at exactly 5 confirmations (boundary)', () => {
      const state = deriveJourneyState({ ...baseInput, utxos: [makeUtxo({ confirmations: 5 })] })
      assertAllStatesAreTested(state)
      expect(state).toBe('READY_TO_MIX')
    })
  })
})
