import Image from "next/image"

import type { Photo } from "@/lib/types"

type DestinationPhotoProps = {
  photo?: Photo
  /** Nom de la ville, utilisé tant qu'il n'y a pas de photo sous licence libre. */
  placeholderLabel: string
}

/*
 * Règle du sujet : photo sous licence libre, avec auteur, licence et texte alternatif.
 * Le type `Photo` impose ces champs : impossible d'afficher une photo sans crédit.
 */
export function DestinationPhoto({ photo, placeholderLabel }: DestinationPhotoProps) {
  if (!photo) {
    return (
      <div
        aria-hidden="true"
        className="flex aspect-[16/9] items-center justify-center bg-surface text-sm text-subtle"
      >
        Photo à venir : {placeholderLabel}
      </div>
    )
  }

  return (
    <figure>
      <div className="relative aspect-[16/9]">
        {/* unoptimized : le navigateur charge directement la miniature Wikimedia, sans passer par
            l'optimiseur Next, car Wikimedia limite le débit des requêtes venant d'un même serveur. */}
        <Image src={photo.src} alt={photo.alt} fill unoptimized className="object-cover" />
      </div>
      <figcaption className="on-navy px-3 py-2 text-sm">
        Photo : {photo.author},{" "}
        {photo.licenseUrl ? (
          <a href={photo.licenseUrl} className="link">
            {photo.license}
          </a>
        ) : (
          photo.license
        )}
        , via{" "}
        <a href={photo.sourceUrl} className="link">
          {photo.sourceName}
        </a>
      </figcaption>
    </figure>
  )
}
