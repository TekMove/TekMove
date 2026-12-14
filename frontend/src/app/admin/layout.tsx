import { Suspense } from "react"

import { RoleGuard } from "@/components/auth/role-guard"
import { PageLoading } from "@/components/layout/page-loading"
import { SpaceNav } from "@/components/layout/space-nav"

const ADMIN_LINKS = [
  { href: "/admin", label: "Tableau de bord" },
  { href: "/admin/universites", label: "Universités" },
  { href: "/admin/regles", label: "Règles" },
  { href: "/admin/criteres", label: "Critères" },
  { href: "/admin/simulations", label: "Simulations" },
  { href: "/admin/etudiants", label: "Étudiants" },
]

export default function AdminLayout({ children }: LayoutProps<"/admin">) {
  // Suspense : la garde et la sous-navigation lisent l'URL (usePathname), inconnue au pré-rendu
  // des routes dynamiques comme /admin/regles/[id]
  return (
    <Suspense fallback={<PageLoading label="Chargement…" />}>
      <RoleGuard role="ADMIN">
        <SpaceNav label="Espace administration" links={ADMIN_LINKS} />
        {children}
      </RoleGuard>
    </Suspense>
  )
}
