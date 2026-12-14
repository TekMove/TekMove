import type { Metadata, Viewport } from "next"
import { Inter, Montserrat } from "next/font/google"

import "./globals.css"
import { SessionProvider } from "@/components/auth/session-provider"
import { SiteFooter } from "@/components/layout/site-footer"
import { SiteHeader } from "@/components/layout/site-header"
import { SkipLink } from "@/components/layout/skip-link"
import { cn } from "@/lib/utils"

// Charte : Inter pour le texte et l'interface, Montserrat pour les titres (polices libres, SIL OFL).
const inter = Inter({
  subsets: ["latin", "latin-ext"],
  variable: "--font-inter",
  display: "swap",
})

const montserrat = Montserrat({
  subsets: ["latin", "latin-ext"],
  weight: ["600", "700"],
  variable: "--font-montserrat",
  display: "swap",
})

export const metadata: Metadata = {
  title: {
    default: "ECCSYS | Mobilité internationale",
    template: "%s | ECCSYS",
  },
  description:
    "Plateforme de mobilité internationale d’ECCSYS, école d’ingénieurs fictive : explorez les universités partenaires, consultez vos vœux et votre affectation expliquée. Projet pédagogique : partenariats fictifs.",
  icons: {
    icon: [
      { url: "/brand/eccsys-favicon-light.png", type: "image/png", media: "(prefers-color-scheme: light)" },
      { url: "/brand/eccsys-favicon-marine.png", type: "image/png", media: "(prefers-color-scheme: dark)" },
    ],
  },
}

export const viewport: Viewport = {
  colorScheme: "light",
}

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="fr" className={cn("h-full antialiased", inter.variable, montserrat.variable)}>
      <body className="flex min-h-dvh flex-col">
        <SessionProvider>
          <SkipLink />
          <SiteHeader />
          <main id="contenu" tabIndex={-1} className="flex-1">
            {children}
          </main>
          <SiteFooter />
        </SessionProvider>
      </body>
    </html>
  )
}
