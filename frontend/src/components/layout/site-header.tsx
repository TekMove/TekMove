import Link from "next/link"

import { Logo } from "@/components/brand/logo"
import { PedagogicalBanner } from "@/components/layout/pedagogical-banner"
import { buttonVariants } from "@/components/ui/button"

const NAV_LINKS = [
  { href: "/#comment-ca-marche", label: "Comment ça marche" },
  { href: "/#faq", label: "Questions fréquentes" },
  { href: "/sources", label: "Sources des données" },
]

export function SiteHeader() {
  return (
    <header>
      <PedagogicalBanner />
      <div className="border-b border-border bg-background">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-x-6 gap-y-3 px-4 py-3">
          <div className="flex items-center gap-4">
            <Link href="/" className="rounded-sm">
              <Logo variant="full" tone="light" className="h-12" />
            </Link>
            <span className="hidden border-l border-border pl-4 text-sm text-subtle lg:inline">
              Mobilité internationale
            </span>
          </div>

          <nav aria-label="Navigation principale" className="order-3 w-full md:order-none md:w-auto">
            <ul role="list" className="flex flex-wrap gap-x-6 gap-y-1">
              {NAV_LINKS.map((link) => (
                <li key={link.href}>
                  <Link
                    href={link.href}
                    className="inline-block rounded-sm py-2 font-medium text-foreground underline-offset-4 hover:text-primary-text hover:underline"
                  >
                    {link.label}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>

          <Link href="/connexion" className={buttonVariants({ variant: "navy" })}>
            Se connecter
          </Link>
        </div>
      </div>
    </header>
  )
}
