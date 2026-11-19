import type { Metadata } from "next"

import { LoginForm } from "@/components/auth/login-form"
import { InfoIcon } from "@/components/ui/icons"

export const metadata: Metadata = {
  title: "Connexion",
  description: "Connexion à l’espace étudiant ou à l’espace administration d’ECCSYS.",
}

export default function LoginPage() {
  return (
    <div className="mx-auto max-w-xl px-4 py-14">
      <h1>Connexion</h1>
      <p className="mt-3 text-lg text-muted-foreground">
        Connectez-vous pour saisir vos vœux et consulter votre affectation, ou pour accéder à
        l’administration.
      </p>
      <p className="mt-4 flex gap-2 text-sm text-muted-foreground">
        <InfoIcon className="mt-0.5 size-4 shrink-0" />
        <span>
          Il n’y a pas d’inscription : les comptes étudiants sont fictifs et créés automatiquement
          pour ce projet.
        </span>
      </p>
      <div className="mt-8">
        <LoginForm />
      </div>
    </div>
  )
}
