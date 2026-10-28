import Image from "next/image"

/*
 * Illustration décorative : points = terres émergées (Natural Earth, domaine public),
 * projection équirectangulaire entre 84° N et 58° S. À créditer dans « Sources des données ».
 * La vraie carte interactive viendra avec le catalogue ; celle-ci est ignorée des lecteurs d'écran.
 */
const LAT_MAX = 84
const LAT_MIN = -58

function toPercent(lat: number, lon: number) {
  return {
    left: ((lon + 180) / 360) * 100,
    top: ((LAT_MAX - lat) / (LAT_MAX - LAT_MIN)) * 100,
  }
}

type WorldDotsProps = {
  points: { slug: string; lat: number; lon: number }[]
}

export function WorldDots({ points }: WorldDotsProps) {
  return (
    <div aria-hidden="true" className="relative w-full" style={{ aspectRatio: "720 / 284" }}>
      <Image
        src="/illustrations/world-dots.svg"
        alt=""
        width={720}
        height={284}
        unoptimized
        className="h-full w-full"
      />
      {points.map((point) => {
        const { left, top } = toPercent(point.lat, point.lon)
        return (
          <span
            key={point.slug}
            className="absolute size-3.5 -translate-x-1/2 -translate-y-1/2 rounded-full bg-primary ring-2 ring-background"
            style={{ left: `${left}%`, top: `${top}%` }}
          />
        )
      })}
    </div>
  )
}
