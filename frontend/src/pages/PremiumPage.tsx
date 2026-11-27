import { Link } from 'react-router-dom'
import {
  ArrowRight, Bell, Clapperboard, Clock, Crown, Download, Play, Shield, Sparkles,
  type LucideIcon,
} from 'lucide-react'
import { Badge, Card, CardBody } from '@/components/ui'
import { cn } from '@/lib/utils'

const ctaPrimary = 'inline-flex h-11 items-center justify-center gap-2 rounded-full bg-brand-red px-5 text-sm font-semibold text-white transition hover:bg-brand-red-dark hover:shadow-red-glow'
const ctaSecondary = 'inline-flex h-11 items-center justify-center gap-2 rounded-full border border-ink-border bg-white/5 px-5 text-sm font-semibold text-pure-white transition hover:border-brand-red/60 hover:bg-brand-red/10'

type Feature = {
  icon: LucideIcon
  title: string
  description: string
  status: string
  planned?: boolean
}

const availableNow: Feature[] = [
  {
    icon: Play,
    title: 'Adaptive playback',
    description: 'HLS streams that adjust to your connection, with the DusaFilms watermark applied.',
    status: 'Available now',
  },
  {
    icon: Download,
    title: 'Signed downloads',
    description: 'Time-limited, watermarked MP4 links for signed-in viewers who want to watch offline.',
    status: 'Available now',
  },
  {
    icon: Bell,
    title: 'Genre alerts',
    description: 'Follow genres and choose which ones email you when new movies arrive.',
    status: 'Available now',
  },
  {
    icon: Clapperboard,
    title: 'Watchlist & progress',
    description: 'Save films for later and resume from the exact point where you stopped.',
    status: 'Available now',
  },
]

const plannedPerks: Feature[] = [
  {
    icon: Shield,
    title: 'Ad-free viewing',
    description: 'A planned interruption-free experience across the full catalog.',
    status: 'Planned',
    planned: true,
  },
  {
    icon: Sparkles,
    title: 'Early premieres',
    description: 'Selected new releases available to members before the public window.',
    status: 'Planned',
    planned: true,
  },
  {
    icon: Clock,
    title: 'Higher-quality tiers',
    description: 'Higher bitrate options where the source master supports them.',
    status: 'Planned',
    planned: true,
  },
]

const faqs = [
  {
    question: 'Is Premium available today?',
    answer: 'No. Billing and entitlements are not live. This page explains the planned tier; no card is collected and no account will be charged.',
  },
  {
    question: 'Do I need Premium to watch movies?',
    answer: 'No. Streaming, watchlists, ratings, progress, signed downloads, and genre alerts work with a free account today.',
  },
  {
    question: 'Are downloads DRM-protected?',
    answer: 'No. Download links are signed and expire after a short window, and the video carries a visible watermark.',
  },
  {
    question: 'Will my existing data change?',
    answer: 'No. Watchlist entries, ratings, viewing progress, and notification preferences stay exactly where they are.',
  },
]

function FeatureCard({ icon: Icon, title, description, status, planned = false }: Feature) {
  return (
    <Card className="h-full">
      <CardBody className="flex h-full flex-col gap-3">
        <div className="flex items-start justify-between gap-3">
          <span
            className={cn(
              'rounded-lg p-2',
              planned ? 'bg-white/5 text-hint-white' : 'bg-brand-red/10 text-brand-red',
            )}
          >
            <Icon className="h-5 w-5" aria-hidden />
          </span>
          <Badge variant="outline" className={planned ? 'text-hint-white' : 'text-emerald-400'}>
            {status}
          </Badge>
        </div>
        <h3 className="text-base font-semibold text-pure-white">{title}</h3>
        <p className="text-sm leading-relaxed text-muted-white">{description}</p>
      </CardBody>
    </Card>
  )
}

/** /premium — honest membership preview; no checkout or entitlement logic. */
export default function PremiumPage() {
  return (
    <div className="animate-fade-in space-y-12 pb-8">
      <section className="relative overflow-hidden rounded-lg border border-ink-border bg-gradient-to-br from-ink-surface via-ink-black to-ink-surface p-8 sm:p-12">
        <div
          className="pointer-events-none absolute -right-24 -top-24 h-64 w-64 rounded-full bg-brand-red/10 blur-3xl"
          aria-hidden
        />
        <div className="relative max-w-3xl">
          <Badge variant="outline" className="border-brand-red/40 text-brand-red">
            <Crown className="h-3.5 w-3.5" aria-hidden />
            Membership preview
          </Badge>
          <h1 className="mt-5 text-4xl font-bold tracking-tight text-pure-white sm:text-6xl">
            More cinema, <span className="text-brand-red">fewer interruptions.</span>
          </h1>
          <p className="mt-5 max-w-2xl text-base leading-relaxed text-muted-white sm:text-lg">
            Premium is a planned membership tier for DusaFilms. Billing is not enabled yet,
            so nothing on this page charges your account.
          </p>
          <div className="mt-8 flex flex-wrap gap-3">
            <Link to="/movies" className={ctaPrimary}>
              Browse the catalog
              <ArrowRight className="h-4 w-4" aria-hidden />
            </Link>
            <Link to="/register" className={ctaSecondary}>
              Create a free account
            </Link>
          </div>
          <p className="mt-4 text-xs text-hint-white">
            A free account unlocks watchlists, progress, genre alerts, and signed downloads.
          </p>
        </div>
      </section>

      <section aria-labelledby="premium-available">
        <h2 id="premium-available" className="text-2xl font-bold tracking-tight text-pure-white">
          Available to signed-in viewers today
        </h2>
        <p className="mt-2 text-sm text-muted-white">
          These features already work with a free account — Premium will bundle them with
          additional perks when membership launches.
        </p>
        <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {availableNow.map((feature) => <FeatureCard key={feature.title} {...feature} />)}
        </div>
      </section>

      <section aria-labelledby="premium-planned">
        <h2 id="premium-planned" className="text-2xl font-bold tracking-tight text-pure-white">
          Planned for Premium
        </h2>
        <p className="mt-2 text-sm text-muted-white">
          No prices or checkout are live. These are the benefits being prepared for the
          membership tier, shown with their current status.
        </p>
        <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {plannedPerks.map((feature) => <FeatureCard key={feature.title} {...feature} />)}
        </div>
      </section>

      <section aria-labelledby="premium-faq">
        <h2 id="premium-faq" className="text-2xl font-bold tracking-tight text-pure-white">
          Questions
        </h2>
        <div className="mt-6 divide-y divide-ink-border rounded-lg border border-ink-border bg-ink-surface">
          {faqs.map(({ question, answer }) => (
            <details key={question} className="group px-5 py-4">
              <summary className="flex cursor-pointer list-none items-center justify-between gap-4 font-medium text-pure-white [&::-webkit-details-marker]:hidden">
                {question}
                <span className="text-xl leading-none text-hint-white transition group-open:rotate-45" aria-hidden>
                  +
                </span>
              </summary>
              <p className="mt-3 text-sm leading-relaxed text-muted-white">{answer}</p>
            </details>
          ))}
        </div>
      </section>

      <section className="flex flex-wrap items-center justify-between gap-4 rounded-lg border border-ink-border bg-ink-surface p-6">
        <div>
          <h2 className="text-lg font-semibold text-pure-white">Ready to explore?</h2>
          <p className="mt-1 text-sm text-muted-white">
            The full catalog is free to browse. Sign in when you want to save a film.
          </p>
        </div>
        <Link to="/movies" className={ctaPrimary}>
          Browse movies
          <ArrowRight className="h-4 w-4" aria-hidden />
        </Link>
      </section>
    </div>
  )
}
