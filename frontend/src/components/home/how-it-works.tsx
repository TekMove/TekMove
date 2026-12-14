const STEPS = [
  {
    title: "Explorez",
    text: "Parcourez la carte du monde ou la liste, et filtrez par continent, langue, niveau d’anglais et coût de la vie.",
  },
   {
    title: "Vos 5 vœux",
    text: "Vos 5 vœux ordonnés sont enregistrés. Consultez-les sur le web ou dans l’app iOS : ils sont identiques.",
  },
  {
    title: "Affectation équitable",
    text: "L’administration lance l’affectation selon des règles configurables (GPA, niveau d’anglais, vie associative…), en plusieurs tours, jusqu’à ce que chaque étudiant ait une place.",
  },
  {
    title: "Résultat expliqué",
    text: "Votre affectation s’affiche avec le détail : pourquoi ce vœu, et pas le précédent.",
  },
]

export function HowItWorks() {
  return (
    <section
      id="comment-ca-marche"
      aria-labelledby="how-title"
      className="mx-auto max-w-6xl px-4 py-14"
    >
      <h2 id="how-title">Comment ça marche</h2>
      <ol role="list" className="mt-8 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {STEPS.map((step, index) => (
          <li key={step.title} className="rounded-xl border border-border bg-card p-5">
            <span aria-hidden="true" className="font-heading text-3xl font-bold text-primary-text">
              {index + 1}
            </span>
            <h3 className="mt-2">{step.title}</h3>
            <p className="mt-2 text-muted-foreground">{step.text}</p>
          </li>
        ))}
      </ol>
    </section>
  )
}
