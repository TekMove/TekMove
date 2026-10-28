import { FICTIVE_NOTICE } from "@/lib/constants"

/* Mention imposée par le sujet, visible sur toutes les pages. */
export function PedagogicalBanner() {
  return (
    <div className="on-navy">
      <p className="mx-auto max-w-6xl px-4 py-2 text-center text-sm">
        <strong className="font-semibold">{FICTIVE_NOTICE}.</strong> ECCSYS est une école fictive :
        les universités sont réelles, les accords d’échange ne le sont pas.
      </p>
    </div>
  )
}
