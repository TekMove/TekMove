"use client"

import Link from "next/link"
import { useRouter } from "next/navigation"
import { useId, useRef, useState } from "react"

import { afterLogin, homeForRole, useSession } from "@/components/auth/session-provider"
import { buttonVariants } from "@/components/ui/button"
import { ApiError } from "@/lib/api-client"

type FieldErrors = { email?: string; password?: string }

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

/*
 * Formulaire de connexion (sujet, bloc 03-A « Formulaires ») :
 * - libellés visibles, autocomplete pour les gestionnaires de mots de passe ;
 * - erreurs explicites, reliées au champ (aria-describedby, aria-invalid), avec une suggestion ;
 * - au premier échec, le focus va sur le récapitulatif des erreurs.
 */
export function LoginForm() {
  const id = useId()
  const router = useRouter()
  const { user, login, logout } = useSession()
  const [email, setEmail] = useState("")
  const [password, setPassword] = useState("")
  const [showPassword, setShowPassword] = useState(false)
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({})
  const [formError, setFormError] = useState<string | null>(null)
  const [pending, setPending] = useState(false)
  const summaryRef = useRef<HTMLDivElement>(null)

  if (user) {
    return (
      <div className="rounded-xl border border-border bg-surface p-6">
        <p>
          Vous êtes connecté en tant que <strong>{user.name}</strong> ({user.email}).
        </p>
        <div className="mt-4 flex flex-wrap gap-3">
          <Link href={homeForRole(user.role)} className={buttonVariants()}>
            Aller à mon espace
          </Link>
          <button type="button" onClick={() => void logout()} className={buttonVariants({ variant: "outline" })}>
            Se déconnecter
          </button>
        </div>
      </div>
    )
  }

  const validate = (): FieldErrors => {
    const errors: FieldErrors = {}
    if (!email.trim()) errors.email = "Saisissez votre adresse e-mail, par exemple student1@eccsys.com."
    else if (!EMAIL_PATTERN.test(email.trim()))
      errors.email = "Cette adresse e-mail est incomplète. Format attendu : nom@domaine.com."
    if (!password) errors.password = "Saisissez votre mot de passe."
    return errors
  }

  const onSubmit = async (event: React.FormEvent) => {
    event.preventDefault()
    const errors = validate()
    setFieldErrors(errors)
    setFormError(null)
    if (errors.email || errors.password) {
      requestAnimationFrame(() => summaryRef.current?.focus())
      return
    }
    setPending(true)
    try {
      const loggedIn = await login(email.trim(), password)
      router.push(afterLogin(loggedIn.role, new URLSearchParams(window.location.search).get("suite")))
    } catch (error) {
      setFormError(
        error instanceof ApiError && error.status === 401
          ? "L’adresse e-mail ou le mot de passe est incorrect. Vérifiez les deux champs, en particulier les majuscules du mot de passe."
          : error instanceof ApiError
            ? error.message
            : ApiError.frenchMessage(0),
      )
      requestAnimationFrame(() => summaryRef.current?.focus())
    } finally {
      setPending(false)
    }
  }

  const errorList = [fieldErrors.email, fieldErrors.password, formError].filter(Boolean)

  return (
    <form noValidate onSubmit={onSubmit} aria-busy={pending} className="space-y-5">
      {errorList.length > 0 && (
        <div
          ref={summaryRef}
          tabIndex={-1}
          role="alert"
          className="rounded-lg border-2 border-error p-4 text-error"
        >
          <p className="font-semibold">La connexion n’a pas abouti :</p>
          <ul className="mt-2 list-disc space-y-1 pl-5">
            {fieldErrors.email && (
              <li>
                <a href={`#${id}-email`} className="underline">
                  {fieldErrors.email}
                </a>
              </li>
            )}
            {fieldErrors.password && (
              <li>
                <a href={`#${id}-password`} className="underline">
                  {fieldErrors.password}
                </a>
              </li>
            )}
            {formError && <li>{formError}</li>}
          </ul>
        </div>
      )}

      <div>
        <label htmlFor={`${id}-email`} className="mb-1 block font-semibold">
          Adresse e-mail
        </label>
        <input
          id={`${id}-email`}
          type="email"
          name="email"
          autoComplete="username"
          inputMode="email"
          value={email}
          onChange={(event) => setEmail(event.target.value)}
          aria-invalid={Boolean(fieldErrors.email)}
          aria-describedby={fieldErrors.email ? `${id}-email-error` : `${id}-email-hint`}
          className="h-11 w-full rounded-md border border-input bg-background px-3 text-base aria-invalid:border-2 aria-invalid:border-error"
        />
        {fieldErrors.email ? (
          <p id={`${id}-email-error`} className="mt-1 text-sm text-error">
            Erreur : {fieldErrors.email}
          </p>
        ) : (
          <p id={`${id}-email-hint`} className="mt-1 text-sm text-muted-foreground">
            Par exemple student1@eccsys.com
          </p>
        )}
      </div>

      <div>
        <label htmlFor={`${id}-password`} className="mb-1 block font-semibold">
          Mot de passe
        </label>
        <div className="flex gap-2">
          <input
            id={`${id}-password`}
            type={showPassword ? "text" : "password"}
            name="password"
            autoComplete="current-password"
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            aria-invalid={Boolean(fieldErrors.password)}
            aria-describedby={fieldErrors.password ? `${id}-password-error` : undefined}
            className="h-11 min-w-0 flex-1 rounded-md border border-input bg-background px-3 text-base aria-invalid:border-2 aria-invalid:border-error"
          />
          <button
            type="button"
            onClick={() => setShowPassword((shown) => !shown)}
            aria-pressed={showPassword}
            className={buttonVariants({ variant: "outline" })}
          >
            {showPassword ? "Masquer" : "Afficher"}
            <span className="sr-only"> le mot de passe</span>
          </button>
        </div>
        {fieldErrors.password && (
          <p id={`${id}-password-error`} className="mt-1 text-sm text-error">
            Erreur : {fieldErrors.password}
          </p>
        )}
      </div>

      <button type="submit" disabled={pending} className={buttonVariants({ size: "lg" })}>
        {pending ? "Connexion…" : "Se connecter"}
      </button>
    </form>
  )
}
