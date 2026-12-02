import { buttonVariants } from "@/components/ui/button"
import type { ApiError } from "@/lib/api-client"

export function LoadingState({ label = "Chargement…" }: { label?: string }) {
  return (
    <p role="status" className="text-muted-foreground">
      {label}
    </p>
  )
}

/* Erreur de chargement : message en français et bouton pour réessayer */
export function ErrorState({ error, onRetry }: { error: ApiError; onRetry?: () => void }) {
  return (
    <div role="alert" className="rounded-lg border-2 border-error p-4">
      <p className="font-semibold text-error">{error.message}</p>
      {onRetry && (
        <button type="button" onClick={onRetry} className={`${buttonVariants({ variant: "outline", size: "sm" })} mt-3`}>
          Réessayer
        </button>
      )}
    </div>
  )
}
