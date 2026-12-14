"use client"

import Link from "next/link"
import { useRouter } from "next/navigation"
import { useId, useState } from "react"

import { buttonVariants } from "@/components/ui/button"
import { TrashIcon } from "@/components/ui/icons"
import { CONTROL, ERROR, HINT, LABEL } from "@/components/ui/form"
import { ErrorState, LoadingState } from "@/components/ui/status"
import { ALGORITHM_DESCRIPTIONS, ALGORITHM_LABELS, ROUND_KIND_LABELS, formatDateTime, formatNumber, formatPercent } from "@/lib/admin"
import type { AlgorithmName, ApiAssignmentRun, ApiReplay, ApiRuleConfiguration } from "@/lib/admin-types"
import { apiFetch, ApiError } from "@/lib/api-client"
import { useApi } from "@/lib/use-api"

const runLabel = (run: ApiAssignmentRun) =>
  `${ALGORITHM_LABELS[run.algorithm].split(" (")[0]} · ${run.configuration.name} v${run.configuration.version} · ${formatDateTime(run.startedAt)}${run.nextRound ? " · en cours" : ""}`

const roundShare = (run: ApiAssignmentRun, assigned: number) =>
  formatPercent((assigned / Math.max(run.studentCount, 1)) * 100)

/*
 * Simulations d'affectation : lancement, comparaison « et si », rejeu, publication.
 * Un lancement joue le tour 1 ; les tours suivants se lancent un par un sur la page de la simulation.
 * Indicateurs du sujet : % de premiers vœux, % de non-affectés, rang moyen, stabilité, part affectée à chaque tour.
 */
export function RunsManager() {
  const router = useRouter()
  const runs = useApi<ApiAssignmentRun[]>("/assignment-runs")
  const rules = useApi<ApiRuleConfiguration[]>("/rules")
  const [message, setMessage] = useState<string | null>(null)
  const [actionError, setActionError] = useState<string | null>(null)

  const act = async (run: () => Promise<string>) => {
    setMessage(null)
    setActionError(null)
    try {
      setMessage(await run())
      runs.reload()
    } catch (error) {
      setActionError(error instanceof ApiError ? error.message : ApiError.frenchMessage(0))
    }
  }

  return (
    <div className="mx-auto max-w-6xl px-4 py-10">
      <h1>Simulations</h1>
      <p className="mt-3 max-w-3xl text-lg text-muted-foreground">
        Lancez une affectation avec un algorithme et une configuration de règles, comparez deux
        simulations côte à côte, puis publiez celle que les étudiants verront.
      </p>
      <p className="mt-3 max-w-3xl">
        Les tours se lancent un par un. Le tour 1 porte sur les vœux des étudiants : vous voyez qui est affecté, puis vous
        lancez le tour suivant depuis la page de la simulation, jusqu’à ce que chaque étudiant ait une place. Une simulation
        ne peut être publiée qu’une fois tous ses tours lancés.
      </p>

      <p role="status" className="mt-4 font-semibold text-success">{message ?? ""}</p>
      {actionError && <p role="alert" className="mt-2 rounded-lg border-2 border-error p-3 text-error">{actionError}</p>}

      {rules.loading && <LoadingState />}
      {rules.error && <ErrorState error={rules.error} onRetry={rules.reload} />}
      {rules.data && (
        <LaunchForm
          rules={rules.data}
          runs={runs.data ?? []}
          onLaunched={(run) => router.push(`/admin/simulations/${run.id}`)}
        />
      )}

      <section aria-labelledby="liste-simulations" className="mt-12">
        <h2 id="liste-simulations">Simulations lancées</h2>
        {runs.loading && <LoadingState />}
        {runs.error && <ErrorState error={runs.error} onRetry={runs.reload} />}
        {runs.data && runs.data.length === 0 && <p className="mt-4 text-muted-foreground">Aucune simulation pour l’instant.</p>}
        {runs.data && runs.data.length > 0 && (
          <>
            {/* Recréé quand la liste change : les deux simulations proposées par défaut restent différentes */}
            <CompareForm key={runs.data.map((run) => run.id).join()} runs={runs.data} />
            <div className="relative mt-6 overflow-x-auto rounded-xl border border-border" role="region" tabIndex={0} aria-labelledby="liste-simulations">
              <table className="w-full min-w-[66rem] border-collapse text-left text-sm">
                <caption className="sr-only">Simulations, de la plus récente à la plus ancienne</caption>
                <thead className="bg-surface">
                  <tr>
                    <th scope="col" className="px-3 py-3">Simulation</th>
                    <th scope="col" className="px-3 py-3">Affectés par tour</th>
                    <th scope="col" className="px-3 py-3 text-right">Non affectés</th>
                    <th scope="col" className="px-3 py-3 text-right">1ers vœux (tour 1)</th>
                    <th scope="col" className="px-3 py-3 text-right">Rang moyen (tour 1)</th>
                    <th scope="col" className="px-3 py-3">Stabilité</th>
                    <th scope="col" className="px-3 py-3 text-right">Calcul</th>
                    <th scope="col" className="px-3 py-3"><span className="sr-only">Actions</span></th>
                  </tr>
                </thead>
                <tbody>
                  {runs.data.map((run) => (
                    <tr key={run.id} className="border-t border-border align-top">
                      <th scope="row" className="px-3 py-3">
                        <span className="font-semibold">{ALGORITHM_LABELS[run.algorithm].split(" (")[0]}</span>
                        {run.publishedAt && (
                          <span className="ml-2 rounded-sm bg-navy px-1.5 py-0.5 text-xs font-semibold text-on-navy">Publiée</span>
                        )}
                        {run.nextRound && (
                          <span className="ml-2 inline-block rounded-sm border border-navy px-1.5 py-0.5 text-xs font-semibold whitespace-nowrap">En cours</span>
                        )}
                        <span className="block font-normal">{run.configuration.name} v{run.configuration.version}</span>
                        <span className="block font-normal text-muted-foreground">
                          {formatDateTime(run.startedAt)} · graine {run.seed} · {run.studentCount} étudiants
                          {run.sourceRunId ? " · population figée" : ""}
                        </span>
                      </th>
                      <td className="px-3 py-3">
                        <ol>
                          {run.rounds.map((round) => (
                            <li key={round.round} className="whitespace-nowrap">
                              Tour {round.round} : {roundShare(run, round.assigned)}
                              <span className="sr-only">, {ROUND_KIND_LABELS[round.kind]}</span>
                            </li>
                          ))}
                          {run.nextRound && (
                            <li className="whitespace-nowrap">
                              Tour {run.rounds.length + 1} : à lancer
                              <span className="sr-only">, {ROUND_KIND_LABELS[run.nextRound]}</span>
                            </li>
                          )}
                        </ol>
                      </td>
                      <td className="px-3 py-3 text-right">{formatPercent(run.nonAssignedPercentage)}</td>
                      <td className="px-3 py-3 text-right">{formatPercent(run.firstChoicePercentage)}</td>
                      <td className="px-3 py-3 text-right">{run.averageRank === null ? "—" : formatNumber(run.averageRank)}</td>
                      <td className="px-3 py-3">
                        {run.isStable ? "Stable" : `${run.blockingPairCount} paire${run.blockingPairCount > 1 ? "s" : ""} bloquante${run.blockingPairCount > 1 ? "s" : ""}`}
                      </td>
                      <td className="px-3 py-3 text-right whitespace-nowrap">{formatNumber(run.durationMs)} ms</td>
                      <td className="px-3 py-3">
                        <div className="flex flex-wrap gap-2">
                          <Link href={`/admin/simulations/${run.id}`} className={buttonVariants({ variant: "outline", size: "sm" })}>
                            Détails<span className="sr-only"> : {runLabel(run)}</span>
                          </Link>
                          {run.publishedAt ? (
                            <button
                              type="button"
                              onClick={() => void act(async () => {
                                await apiFetch(`/assignment-runs/${run.id}/publication`, { method: "DELETE" })
                                return "Publication retirée : les étudiants ne voient plus de résultat et peuvent de nouveau modifier leurs vœux."
                              })}
                              className={buttonVariants({ variant: "outline", size: "sm" })}
                            >
                              Dépublier<span className="sr-only"> : {runLabel(run)}</span>
                            </button>
                          ) : run.nextRound ? (
                            <Link href={`/admin/simulations/${run.id}`} className={buttonVariants({ size: "sm" })}>
                              Continuer (tour {run.rounds.length + 1})<span className="sr-only"> : {runLabel(run)}</span>
                            </Link>
                          ) : (
                            <button
                              type="button"
                              onClick={() => {
                                if (window.confirm("Publier cette simulation ? Les étudiants verront leur résultat et leurs vœux seront verrouillés. Une autre simulation publiée sera retirée."))
                                  void act(async () => {
                                    await apiFetch(`/assignment-runs/${run.id}/publication`, { method: "POST" })
                                    return "Simulation publiée : les étudiants voient leur résultat, leurs vœux sont verrouillés."
                                  })
                              }}
                              className={buttonVariants({ size: "sm" })}
                            >
                              Publier<span className="sr-only"> : {runLabel(run)}</span>
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => void act(async () => {
                              const replay = await apiFetch<ApiReplay>(`/assignment-runs/${run.id}/replay`, { method: "POST" })
                              return replay.identical && replay.inputIntact
                                ? `Rejeu identique : même résultat, à l’octet près (empreinte ${replay.replayChecksum.slice(0, 12)}…), calculé en ${formatNumber(replay.durationMs)} ms.`
                                : `Rejeu différent de l’original (données d’entrée ${replay.inputIntact ? "intactes" : "modifiées"}).`
                            })}
                            className={buttonVariants({ variant: "outline", size: "sm" })}
                          >
                            Rejouer<span className="sr-only"> : {runLabel(run)}</span>
                          </button>
                          {!run.publishedAt && (
                            <button
                              type="button"
                              onClick={() => {
                                if (window.confirm("Supprimer cette simulation et ses résultats ?"))
                                  void act(async () => {
                                    await apiFetch(`/assignment-runs/${run.id}`, { method: "DELETE" })
                                    return "Simulation supprimée."
                                  })
                              }}
                              className={buttonVariants({ variant: "destructive", size: "sm" })}
                            >
                              <TrashIcon />
                              Supprimer<span className="sr-only"> : {runLabel(run)}</span>
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        )}
      </section>
    </div>
  )
}

type LaunchProps = { rules: ApiRuleConfiguration[]; runs: ApiAssignmentRun[]; onLaunched: (run: ApiAssignmentRun) => void }

function LaunchForm({ rules, runs, onLaunched }: LaunchProps) {
  const id = useId()
  const [algorithm, setAlgorithm] = useState<AlgorithmName>("GALE_SHAPLEY")
  const [configurationId, setConfigurationId] = useState(rules[0]?.id ?? "")
  const [seed, setSeed] = useState("42")
  const [sourceRunId, setSourceRunId] = useState("")
  const [error, setError] = useState<string | null>(null)
  const [pending, setPending] = useState(false)

  const onSubmit = async (event: React.FormEvent) => {
    event.preventDefault()
    const s = Number(seed)
    if (!seed.trim() || !Number.isInteger(s) || s < 0) {
      setError("La graine doit être un nombre entier positif, par exemple 42.")
      return
    }
    setError(null)
    setPending(true)
    try {
      const run = await apiFetch<ApiAssignmentRun>("/assignment-runs", {
        method: "POST",
        body: JSON.stringify({ algorithm, configurationId, seed: s, ...(sourceRunId ? { sourceRunId } : {}) }),
      })
      onLaunched(run)
    } catch (err) {
      setError(err instanceof ApiError ? err.message : ApiError.frenchMessage(0))
    } finally {
      setPending(false)
    }
  }

  return (
    <section aria-labelledby={`${id}-titre`} className="mt-8 rounded-xl border border-border p-6">
      <h2 id={`${id}-titre`} className="text-xl">Lancer une simulation</h2>
      <form noValidate onSubmit={onSubmit} aria-busy={pending} className="mt-4 space-y-6">
        <fieldset aria-describedby={`${id}-algorithm-hint`}>
          <legend className="font-semibold">Algorithme</legend>
          <div className="mt-2 grid grid-cols-1 gap-3 md:grid-cols-2">
            {(Object.keys(ALGORITHM_LABELS) as AlgorithmName[]).map((name) => (
              <label key={name} className="flex cursor-pointer gap-3 rounded-lg border border-border p-3 has-checked:border-2 has-checked:border-navy">
                <input type="radio" name={`${id}-algorithm`} value={name} checked={algorithm === name} onChange={() => setAlgorithm(name)} className="mt-1 size-5 shrink-0" />
                <span className="min-w-0">
                  <span className="font-semibold">{ALGORITHM_LABELS[name]}</span>
                  <span className="block text-sm text-muted-foreground">{ALGORITHM_DESCRIPTIONS[name]}</span>
                </span>
              </label>
            ))}
          </div>
          <p id={`${id}-algorithm-hint`} className="mt-3 text-sm text-muted-foreground">
            Avec les deux algorithmes, une fois tous les tours lancés, chaque étudiant reçoit une place dès qu’il y a au
            moins autant de places que d’étudiants : ils diffèrent par la façon d’attribuer les vœux, pas par le nombre
            d’étudiants affectés.
          </p>
        </fieldset>

        <div className="grid grid-cols-1 gap-5 md:grid-cols-3">
          <div>
            <label htmlFor={`${id}-config`} className={LABEL}>Configuration de règles</label>
            <select id={`${id}-config`} value={configurationId} onChange={(event) => setConfigurationId(event.target.value)} className={CONTROL}>
              {rules.map((rule) => <option key={rule.id} value={rule.id}>{rule.name} (v{rule.version})</option>)}
            </select>
          </div>
          <div>
            <label htmlFor={`${id}-seed`} className={LABEL}>Graine (seed)</label>
            <input
              id={`${id}-seed`}
              inputMode="numeric"
              value={seed}
              onChange={(event) => setSeed(event.target.value)}
              aria-invalid={Boolean(error && error.includes("graine"))}
              aria-describedby={`${id}-seed-hint`}
              className={CONTROL}
            />
            <p id={`${id}-seed-hint`} className={HINT}>Même graine et mêmes données : même résultat.</p>
          </div>
          <div>
            <label htmlFor={`${id}-source`} className={LABEL}>Population</label>
            <select id={`${id}-source`} value={sourceRunId} onChange={(event) => setSourceRunId(event.target.value)} aria-describedby={`${id}-source-hint`} className={CONTROL}>
              <option value="">Étudiants et vœux actuels</option>
              {runs.map((run) => <option key={run.id} value={run.id}>Comme : {runLabel(run)}</option>)}
            </select>
            <p id={`${id}-source-hint`} className={HINT}>Reprendre la population d’une simulation permet de comparer deux configurations à données identiques.</p>
          </div>
        </div>

        {error && <p role="alert" className={ERROR}>Erreur : {error}</p>}
        <div className="flex flex-wrap items-center gap-4">
          <button type="submit" disabled={pending || !configurationId} className={buttonVariants({ size: "lg" })}>
            {pending ? "Calcul en cours…" : "Lancer le tour 1"}
          </button>
          {pending && <p role="status">Calcul du tour 1 en cours…</p>}
        </div>
      </form>
    </section>
  )
}

function CompareForm({ runs }: { runs: ApiAssignmentRun[] }) {
  const id = useId()
  const router = useRouter()
  const [left, setLeft] = useState(runs[1]?.id ?? runs[0].id)
  const [right, setRight] = useState(runs[0].id)

  return (
    <form
      onSubmit={(event) => {
        event.preventDefault()
        router.push(`/admin/simulations/comparaison?gauche=${left}&droite=${right}`)
      }}
      className="mt-4 rounded-xl border border-border bg-surface p-5"
    >
      <h3 className="text-lg">Comparer deux simulations (mode « et si »)</h3>
      <div className="mt-3 grid grid-cols-1 items-end gap-4 md:grid-cols-[1fr_1fr_auto]">
        <div>
          <label htmlFor={`${id}-left`} className={LABEL}>Simulation A</label>
          <select id={`${id}-left`} value={left} onChange={(event) => setLeft(event.target.value)} className={CONTROL}>
            {runs.map((run) => <option key={run.id} value={run.id}>{runLabel(run)}</option>)}
          </select>
        </div>
        <div>
          <label htmlFor={`${id}-right`} className={LABEL}>Simulation B</label>
          <select id={`${id}-right`} value={right} onChange={(event) => setRight(event.target.value)} className={CONTROL}>
            {runs.map((run) => <option key={run.id} value={run.id}>{runLabel(run)}</option>)}
          </select>
        </div>
        <button type="submit" disabled={left === right} className={buttonVariants()}>
          Comparer
        </button>
      </div>
      {left === right && <p className={HINT}>Choisissez deux simulations différentes.</p>}
    </form>
  )
}
