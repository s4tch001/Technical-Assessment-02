'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'

export function AppNavigation({ links }: { links: [string, string][] }) {
  const pathname = usePathname()
  return (
    <nav className="app-nav" aria-label="Main navigation">
      {links.map(([href, label]) => {
        const active = pathname === href || pathname.startsWith(`${href}/`)
        return <Link className={`app-nav-link${active ? ' is-active' : ''}`} aria-current={active ? 'page' : undefined} key={href} href={href}>{label}</Link>
      })}
    </nav>
  )
}
