import { AppAndFaq } from "@/components/home/app-and-faq"
import { FeaturedDestinations } from "@/components/home/featured-destinations"
import { Hero } from "@/components/home/hero"
import { HowItWorks } from "@/components/home/how-it-works"

export default function Home() {
  return (
    <>
      <Hero />
      <HowItWorks />
      <FeaturedDestinations />
      <AppAndFaq />
    </>
  )
}
