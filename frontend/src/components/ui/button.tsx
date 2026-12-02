import { Button as ButtonPrimitive } from "@base-ui/react/button"
import { cva, type VariantProps } from "class-variance-authority"

import { cn } from "@/lib/utils"

/*
 * Boutons ECCSYS.
 * - Le focus clavier est géré globalement (globals.css) : ne pas ajouter d'anneau ici.
 * - Cibles tactiles d'au moins 44 px (size default et lg), 36 px pour `sm`.
 * - Pour un lien qui ressemble à un bouton : <Link className={buttonVariants({ ... })} />
 * - Hauteur minimale (et non fixe) et retour à la ligne autorisé : avec le texte agrandi à 200 %
 *   (WCAG 1.4.4), un libellé long passe sur deux lignes au lieu de déborder de l'écran.
 */
const variants = cva(
  "inline-flex items-center justify-center gap-2 rounded-md border max-w-full text-center font-semibold transition-colors select-none disabled:pointer-events-none disabled:opacity-50 [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4",
  {
    variants: {
      variant: {
        default:
          "border-primary bg-primary text-primary-foreground hover:border-primary-hover hover:bg-primary-hover",
        navy: "border-navy bg-navy text-on-navy hover:border-[color-mix(in_oklch,var(--navy),black_25%)] hover:bg-[color-mix(in_oklch,var(--navy),black_25%)]",
        outline:
          "border-input bg-background text-foreground hover:bg-surface aria-expanded:bg-surface",
        secondary:
          "border-border bg-secondary text-secondary-foreground hover:bg-[color-mix(in_oklch,var(--secondary),var(--foreground)_6%)]",
        ghost: "border-transparent text-foreground hover:bg-surface aria-expanded:bg-surface",
        destructive:
          "border-error bg-error text-white hover:border-[color-mix(in_oklch,var(--error),black_20%)] hover:bg-[color-mix(in_oklch,var(--error),black_20%)]",
        link: "link border-transparent font-medium",
      },
      size: {
        default: "min-h-11 px-5 py-2 text-base",
        sm: "min-h-9 px-3 py-1.5 text-sm",
        lg: "min-h-12 px-6 py-2 text-base",
        icon: "size-11 text-base",
        "icon-sm": "size-9 text-base",
      },
    },
    // Un lien-bouton garde la hauteur et les marges d'un lien : ces classes passent après `size`
    compoundVariants: [{ variant: "link", class: "h-auto min-h-0 rounded-sm px-0 py-0" }],
    defaultVariants: {
      variant: "default",
      size: "default",
    },
  }
)

/*
 * Fusionné avec tailwind-merge : sûr aussi quand on l'applique à un lien,
 * <Link className={buttonVariants({ variant: "outline" })} />, hors du composant <Button>.
 */
function buttonVariants(props?: Parameters<typeof variants>[0]) {
  return cn(variants(props))
}

function Button({
  className,
  variant = "default",
  size = "default",
  ...props
}: ButtonPrimitive.Props & VariantProps<typeof variants>) {
  return (
    <ButtonPrimitive
      data-slot="button"
      className={cn(buttonVariants({ variant, size, className }))}
      {...props}
    />
  )
}

export { Button, buttonVariants }
