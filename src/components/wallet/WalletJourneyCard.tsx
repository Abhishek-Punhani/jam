import { AlertCircle, ArrowRight, CheckCircle2, Info, Loader2, Zap } from 'lucide-react'
import { Link } from 'react-router-dom'
import { Button } from '@/components/ui/button'
import { routes } from '@/constants/routes'
import { cn } from '@/lib/utils'
import { type WalletJourneyState } from '@/lib/walletJourneyState'

interface WalletJourneyCardProps {
  journeyState: WalletJourneyState
  confirmationsNeeded?: number
}

export function WalletJourneyCard({ journeyState, confirmationsNeeded = 0 }: WalletJourneyCardProps) {
  // Default empty state, though we cover all exhaustive cases
  let icon = <Info className="h-5 w-5 text-blue-500" />
  let title = ''
  let description = ''
  let action: React.ReactNode = null
  let containerClass = 'border-blue-500/20 bg-blue-500/5'

  switch (journeyState) {
    case 'WAITING_FOR_FUNDS':
      icon = <AlertCircle className="h-5 w-5 text-amber-500" />
      title = 'Empty Wallet'
      description = 'Your wallet has no funds. Deposit Bitcoin to begin your privacy journey.'
      action = (
        <Button asChild size="sm" variant="default">
          <Link to={routes.receive}>
            Receive Bitcoin <ArrowRight className="ml-2 h-4 w-4" />
          </Link>
        </Button>
      )
      containerClass = 'border-amber-500/20 bg-amber-500/5'
      break

    case 'WAITING_FOR_CONFIRMATIONS':
      icon = <Loader2 className="h-5 w-5 animate-spin text-blue-500" />
      title = 'Confirming Funds'
      description = `Waiting for ${confirmationsNeeded} more block confirmation${confirmationsNeeded === 1 ? '' : 's'} before your funds are eligible for CoinJoin.`
      containerClass = 'border-blue-500/20 bg-blue-500/5'
      break

    case 'MISSING_FEE_CONFIG':
      icon = <AlertCircle className="h-5 w-5 text-amber-500" />
      title = 'Action Required: Max Fees'
      description = 'You must configure your maximum willing fees before you can start mixing.'
      action = (
        <Button asChild size="sm" variant="default">
          <Link to={`${routes.settings}#fees`}>
            Configure Fees <ArrowRight className="ml-2 h-4 w-4" />
          </Link>
        </Button>
      )
      containerClass = 'border-amber-500/20 bg-amber-500/5'
      break

    case 'LOW_TRIES_WARNING':
      icon = <AlertCircle className="h-5 w-5 text-amber-500" />
      title = 'Almost Out of Tries'
      description =
        'Some of your coins are running out of cryptographic commitments. Receive fresh coins soon to continue mixing seamlessly.'
      action = (
        <Button asChild size="sm" variant="secondary">
          <Link to={routes.receive}>Receive Fresh Coins</Link>
        </Button>
      )
      containerClass = 'border-amber-500/20 bg-amber-500/5'
      break

    case 'RETRIES_EXHAUSTED':
      icon = <AlertCircle className="text-destructive h-5 w-5" />
      title = 'Mixing Blocked: Tries Exhausted'
      description =
        'Your coins have run out of cryptographic commitments. You must receive fresh coins to generate new commitments before you can mix again.'
      action = (
        <Button asChild size="sm" variant="destructive">
          <Link to={routes.receive}>
            Receive Fresh Coins <ArrowRight className="ml-2 h-4 w-4" />
          </Link>
        </Button>
      )
      containerClass = 'border-destructive/20 bg-destructive/5'
      break

    case 'READY_TO_MIX':
      icon = <Zap className="h-5 w-5 text-green-500" />
      title = 'Ready for Privacy'
      description = 'Your funds are confirmed and ready. Start a CoinJoin to improve your privacy.'
      action = (
        <Button asChild size="sm" variant="default" className="bg-green-600 text-white hover:bg-green-700">
          <Link to={routes.send}>
            Start Mixing <ArrowRight className="ml-2 h-4 w-4" />
          </Link>
        </Button>
      )
      containerClass = 'border-green-500/20 bg-green-500/5'
      break

    case 'SUGGEST_FIDELITY_BOND':
      icon = <CheckCircle2 className="h-5 w-5 text-purple-500" />
      title = 'High Privacy Achieved!'
      description =
        'Your funds have reached high privacy jars. Power users can lock funds in a fidelity bond to earn yield as a Market Maker.'
      action = (
        <Button asChild size="sm" variant="secondary" className="border-purple-500/30">
          <Link to={routes.earn}>
            Explore Fidelity Bonds <ArrowRight className="ml-2 h-4 w-4" />
          </Link>
        </Button>
      )
      containerClass = 'border-purple-500/20 bg-purple-500/5'
      break

    case 'MIXING_IN_PROGRESS':
    case 'SCHEDULE_RUNNING':
      icon = <Loader2 className="h-5 w-5 animate-spin text-green-500" />
      title = 'Mixing Active'
      description = 'JoinMarket is actively improving your privacy in the background. Leave this page open.'
      action = (
        <Button asChild size="sm" variant="outline">
          <Link to={`${routes.send}#current`}>View Status</Link>
        </Button>
      )
      containerClass = 'border-green-500/20 bg-green-500/5'
      break

    case 'MAKER_RUNNING':
      icon = <Zap className="h-5 w-5 text-green-500" />
      title = 'Market Maker Active'
      description = 'You are currently providing liquidity and earning yield.'
      action = (
        <Button asChild size="sm" variant="outline">
          <Link to={routes.earn}>Manage Yield</Link>
        </Button>
      )
      containerClass = 'border-green-500/20 bg-green-500/5'
      break

    case 'LOADING':
    case 'RESCANNING':
      // We often don't want to show the card at all during loading,
      // but returning null here or a minimal state works.
      return null
  }

  return (
    <div
      className={cn(
        'flex w-full max-w-xl flex-col items-start justify-between gap-4 rounded-xl border p-4 shadow-sm transition-all sm:flex-row sm:items-center',
        containerClass,
      )}
    >
      <div className="flex items-start gap-4 sm:items-center">
        <div className="mt-0.5 flex-shrink-0 sm:mt-0">{icon}</div>
        <div>
          <h4 className="text-foreground text-sm font-semibold">{title}</h4>
          <p className="text-muted-foreground mt-1 max-w-prose text-sm leading-relaxed">{description}</p>
        </div>
      </div>
      {action && <div className="w-full flex-shrink-0 sm:w-auto">{action}</div>}
    </div>
  )
}
