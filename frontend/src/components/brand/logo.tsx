import Image from "next/image"

import { cn } from "@/lib/utils"

/*
 * Logo ECCSYS (charte, section 1).
 * `tone` désigne le fond sur lequel le logo est posé : "light" = fond clair, "marine" = fond marine.
 * Tailles minimales : 120 px de large (complet), 32 px (compact). Ne jamais déformer ni recolorer.
 */
const ASSETS = {
  full: {
    light: { src: "/brand/eccsys-logo-light.png", width: 659, height: 197 },
    marine: { src: "/brand/eccsys-logo-marine.png", width: 630, height: 192 },
  },
  compact: {
    light: { src: "/brand/eccsys-logo-compact-light.png", width: 170, height: 197 },
    marine: { src: "/brand/eccsys-logo-compact-marine.png", width: 147, height: 174 },
  },
} as const

type LogoProps = {
  variant?: keyof typeof ASSETS
  tone?: "light" | "marine"
  /** Texte alternatif ; `""` pour un logo purement décoratif. */
  alt?: string
  className?: string
}

export function Logo({
  variant = "full",
  tone = "light",
  alt = "ECCSYS, accueil",
  className,
}: LogoProps) {
  const { src, width, height } = ASSETS[variant][tone]
  return (
    <Image
      src={src}
      width={width}
      height={height}
      alt={alt}
      loading="eager"
      className={cn("h-auto w-auto", className)}
    />
  )
}
