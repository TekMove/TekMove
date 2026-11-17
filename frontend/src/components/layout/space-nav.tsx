"use client"

import Link from "next/link"
import { usePathname, useRouter } from "next/navigation"

import { useSession } from "@/components/auth/session-provider"
import { buttonVariants } from "@/components/ui/button"
import { cn } from "@/lib/utils"

type SpaceNavProps = {
  /** Nom de l'espace, annoncé par les lecteurs d'écran */
  label: string
  links: { href: string; label: string }[]
}

/* Sous-navigation d'un espace (étudiant ou administration), avec la déconnexion. */
export function SpaceNav({ label, links }: SpaceNavProps) {
  const pathname = usePathname()
  const router = useRouter()
  const { user, logout } = useSession()

  const onLogout = async () => {
    await logout()
    router.push("/login")
  }

  return (
    <div className="border-b border-border bg-surface">
      <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-x-6 gap-y-2 px-4 py-2">
        <nav aria-label={label}>
          <ul role="list" className="flex flex-wrap gap-x-1 gap-y-1">
            {links.map((link, index) => {
              // Le premier lien est l'accueil de l'espace : il n'est actif que sur sa propre page
              const exact = pathname === link.href
              const current = exact || (index > 0 && pathname.startsWith(`${link.href}/`))
              return (
                <li key={link.href}>
                  <Link
                    href={link.href}
                    aria-current={exact ? "page" : current ? "true" : undefined}
                    className={cn(
                      "inline-block rounded-md px-3 py-2 font-medium",
                      current ? "bg-navy text-on-navy" : "text-foreground hover:bg-background hover:underline",
                    )}
                  >
                    {link.label}
                  </Link>
                </li>
              )
            })}
          </ul>
        </nav>
        <div className="flex flex-wrap items-center gap-3 text-sm">
          {user && <span className="text-muted-foreground">{user.email}</span>}
          <button type="button" onClick={() => void onLogout()} className={buttonVariants({ variant: "outline", size: "sm" })}>
            Se déconnecter
          </button>
        </div>
      </div>
    </div>
  )
}
