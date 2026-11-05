import Link from "next/link"

import { FICTIVE_NOTICE } from "@/lib/constants"

const FOOTER_LINKS = [
  { href: "/accessibilite", label: "Déclaration d’accessibilité" },
  { href: "/sources", label: "Sources des données" },
  { href: "/sources#par-universite", label: "Crédits photos" },
  { href: "/aide", label: "Aide et glossaire" },
]

export function SiteFooter() {
  return (
    <footer className="border-t border-border bg-surface">
      <div className="mx-auto max-w-6xl space-y-4 px-4 py-8 text-sm">
        <p className="text-muted-foreground">
          <span className="font-semibold text-foreground">ECCSYS</span>, école d’ingénieurs fictive.{" "}
          {FICTIVE_NOTICE}.
        </p>
        <nav aria-label="Informations et aide">
          <ul role="list" className="flex flex-wrap gap-x-6 gap-y-1">
            {FOOTER_LINKS.map((link) => (
              <li key={link.href}>
                <Link href={link.href} className="link inline-block py-1.5">
                  {link.label}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
      </div>
    </footer>
  )
}
