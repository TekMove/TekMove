/* Premier élément focusable de la page : permet de sauter l'en-tête (WCAG 2.4.1). */
export function SkipLink() {
  return (
    <a
      href="#contenu"
      className="sr-only rounded-md bg-background px-4 py-3 font-semibold text-foreground focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50"
    >
      Aller au contenu principal
    </a>
  )
}
