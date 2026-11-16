import { Link } from 'react-router-dom'

export default function NotFound() {
  return (
    <div className="animate-fade-in flex min-h-[50vh] flex-col items-center justify-center gap-4 text-center">
      <p className="text-6xl font-extrabold text-brand-red">404</p>
      <p className="text-muted-white">This reel doesn't exist.</p>
      <Link
        to="/"
        className="rounded-full bg-brand-red px-6 py-2 font-semibold text-white transition hover:bg-brand-red-dark hover:shadow-red-glow"
      >
        Back to Home
      </Link>
    </div>
  )
}
