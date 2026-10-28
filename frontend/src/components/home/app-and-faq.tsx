import Link from "next/link"

import { ChevronDownIcon } from "@/components/ui/icons"

const APP_FEATURES = [
  "Catalogue consultable hors connexion",
  "Vœux synchronisés avec le site",
  "Notification à la publication des résultats",
  "Compatible VoiceOver et tailles de texte dynamiques",
]

/* TODO : aligner ces réponses sur la documentation des algorithmes (#9, #10, #11). */
const FAQ = [
  {
    question: "Comment est calculé mon score ?",
    answer:
      "Votre score combine votre GPA, votre niveau d’anglais et votre vie associative, selon des pondérations publiées avant l’ouverture des vœux. Après la publication, chaque résultat est expliqué critère par critère.",
  },
  {
    question: "Classer un vœu en 5e position réduit-il mes chances ?",
    answer:
      "Non. Vos vœux sont étudiés dans l’ordre où vous les avez classés : un vœu n’est examiné que si les précédents n’ont pas pu être satisfaits. Classez-les selon vos vraies préférences.",
  },
  {
    question: "Je n’ai pas reçu mon lien d’activation",
    answer:
      "Vérifiez le dossier des courriers indésirables de votre messagerie école. Si le message n’y est pas, contactez l’administration de l’école depuis la page d’aide.",
  },
]

export function AppAndFaq() {
  return (
    <div className="mx-auto grid max-w-6xl gap-10 px-4 py-14 lg:grid-cols-2">
      <section aria-labelledby="app-title" className="self-start rounded-xl bg-surface p-6">
        <h2 id="app-title">L’application iOS</h2>
        <ul className="mt-4 list-disc space-y-2 pl-5">
          {APP_FEATURES.map((feature) => (
            <li key={feature}>{feature}</li>
          ))}
        </ul>
        <p className="mt-4 text-sm text-subtle">
          Disponible en démonstration sur simulateur, non publiée sur l’App Store.
        </p>
      </section>

      <section id="faq" aria-labelledby="faq-title">
        <h2 id="faq-title">Questions fréquentes</h2>
        <div className="mt-4 space-y-3">
          {FAQ.map((item) => (
            <details key={item.question} className="group rounded-lg border border-border">
              <summary className="flex min-h-12 cursor-pointer list-none items-center justify-between gap-4 rounded-lg px-4 py-3 font-medium [&::-webkit-details-marker]:hidden">
                {item.question}
                <ChevronDownIcon className="size-5 shrink-0 transition-transform group-open:rotate-180" />
              </summary>
              <p className="px-4 pb-4 text-muted-foreground">{item.answer}</p>
            </details>
          ))}
        </div>
        <p className="mt-4">
          <Link href="/aide" className="link font-medium">
            Toute l’aide et le glossaire
          </Link>
        </p>
      </section>
    </div>
  )
}
