import { Suspense } from "react"

import { RoleGuard } from "@/components/auth/role-guard"
import { PageLoading } from "@/components/layout/page-loading"
import { SpaceNav } from "@/components/layout/space-nav"

const STUDENT_LINKS = [
  { href: "/etudiant", label: "Mon profil" },
  { href: "/etudiant/voeux", label: "Mes vœux" },
  { href: "/etudiant/resultat", label: "Mon résultat" },
]

export default function StudentLayout({ children }: LayoutProps<"/etudiant">) {
  // Suspense : la garde et la sous-navigation lisent l'URL (usePathname), inconnue au pré-rendu
  // des routes dynamiques
  return (
    <Suspense fallback={<PageLoading label="Chargement…" />}>
      <RoleGuard role="STUDENT">
        <SpaceNav label="Espace étudiant" links={STUDENT_LINKS} />
        {children}
      </RoleGuard>
    </Suspense>
  )
}
