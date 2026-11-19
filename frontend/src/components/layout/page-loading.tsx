/* Écran de chargement des pages qui lisent l'API (utilisé par les fichiers loading.tsx) */
export function PageLoading({ label }: { label: string }) {
  return (
    <div className="mx-auto max-w-6xl px-4 py-10">
      <p role="status" className="text-muted-foreground">
        {label}
      </p>
    </div>
  )
}
