"use client"

import Link from "next/link"
import { useState } from "react"

import { buttonVariants } from "@/components/ui/button"
import { TrashIcon } from "@/components/ui/icons"
import { ErrorState, LoadingState } from "@/components/ui/status"
import { formatDateTime } from "@/lib/admin"
import type { ApiRuleConfiguration } from "@/lib/admin-types"
import { apiFetch, ApiError } from "@/lib/api-client"
import { summarize } from "@/lib/rules"
import type { ApiCriterion } from "@/lib/types"
import { useApi } from "@/lib/use-api"

/* Configurations de règles (dernière version de chaque lignée), avec leur historique */
export function RulesList() {
  const rules = useApi<ApiRuleConfiguration[]>("/rules")
  const criteria = useApi<ApiCriterion[]>("/criteria")
  const [message, setMessage] = useState<string | null>(null)
  const [actionError, setActionError] = useState<string | null>(null)

  const remove = async (config: ApiRuleConfiguration) => {
    if (!window.confirm(`Supprimer la configuration « ${config.name} » ?`)) return
    setMessage(null)
    setActionError(null)
    try {
      await apiFetch(`/rules/${config.id}`, { method: "DELETE" })
      setMessage(`Configuration « ${config.name} » supprimée.`)
      rules.reload()
    } catch (error) {
      setActionError(
        error instanceof ApiError && error.status === 409
          ? `« ${config.name} » a servi à des simulations : elle ne peut pas être supprimée, pour que ces affectations restent rejouables.`
          : error instanceof ApiError
            ? error.message
            : ApiError.frenchMessage(0),
      )
    }
  }

  return (
    <div className="mx-auto max-w-6xl px-4 py-10">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="min-w-0">
          <h1>Règles d’affectation</h1>
          <p className="mt-3 max-w-3xl text-lg text-muted-foreground">
            Chaque configuration définit le calcul du score : pondérations, seuils éliminatoires, bonus
            et départage. Toute modification crée une nouvelle version : les anciennes restent
            disponibles pour rejouer une affectation à l’identique.
          </p>
        </div>
        <Link href="/admin/regles/nouvelle" className={buttonVariants()}>
          Nouvelle configuration
        </Link>
      </div>

      <p role="status" className="mt-4 font-semibold text-success">{message ?? ""}</p>
      {actionError && <p role="alert" className="mt-2 rounded-lg border-2 border-error p-3 text-error">{actionError}</p>}

      <div className="mt-6">
        {(rules.loading || criteria.loading) && <LoadingState label="Chargement des règles…" />}
        {rules.error && <ErrorState error={rules.error} onRetry={rules.reload} />}
        {criteria.error && <ErrorState error={criteria.error} onRetry={criteria.reload} />}
        {rules.data && criteria.data && (
          <ul role="list" className="space-y-6">
            {rules.data.map((config) => (
              <RuleCard key={config.id} config={config} criteria={criteria.data!} onDelete={() => void remove(config)} />
            ))}
          </ul>
        )}
      </div>
    </div>
  )
}

function RuleCard({ config, criteria, onDelete }: { config: ApiRuleConfiguration; criteria: ApiCriterion[]; onDelete: () => void }) {
  const [showVersions, setShowVersions] = useState(false)
  const summary = summarize(config, criteria)

  return (
    <li className="rounded-xl border border-border p-6">
      <h2 className="text-xl">
        {config.name} <span className="font-sans text-base font-normal text-muted-foreground">version {config.version}</span>
      </h2>
      {config.description && <p className="mt-1 text-muted-foreground">{config.description}</p>}

      <div className="mt-4 grid grid-cols-1 gap-6 md:grid-cols-3">
        <div>
          <h3 className="text-base">Pondérations et seuils</h3>
          <ul className="mt-2 list-disc space-y-1 pl-5 text-sm">
            {summary.weights.map((line) => <li key={line}>{line}</li>)}
          </ul>
        </div>
        <div>
          <h3 className="text-base">Bonus</h3>
          {summary.bonuses.length ? (
            <ul className="mt-2 list-disc space-y-1 pl-5 text-sm">{summary.bonuses.map((line) => <li key={line}>{line}</li>)}</ul>
          ) : (
            <p className="mt-2 text-sm text-muted-foreground">Aucun bonus.</p>
          )}
        </div>
        <div>
          <h3 className="text-base">Départage</h3>
          {summary.ties.length ? (
            <ol className="mt-2 list-decimal space-y-1 pl-5 text-sm">{summary.ties.map((line) => <li key={line}>{line}</li>)}</ol>
          ) : (
            <p className="mt-2 text-sm text-muted-foreground">Aucun critère de départage.</p>
          )}
        </div>
      </div>

      <div className="mt-5 flex flex-wrap gap-3">
        <Link href={`/admin/regles/${config.id}`} className={buttonVariants({ size: "sm" })}>
          Modifier<span className="sr-only"> {config.name}</span>
        </Link>
        <Link href={`/admin/regles/nouvelle?depuis=${config.id}`} className={buttonVariants({ variant: "outline", size: "sm" })}>
          Dupliquer<span className="sr-only"> {config.name}</span>
        </Link>
        <button type="button" aria-expanded={showVersions} onClick={() => setShowVersions((v) => !v)} className={buttonVariants({ variant: "outline", size: "sm" })}>
          {showVersions ? "Masquer l’historique" : "Historique des versions"}<span className="sr-only"> de {config.name}</span>
        </button>
        <button type="button" onClick={onDelete} className={buttonVariants({ variant: "destructive", size: "sm" })}>
          <TrashIcon />
          Supprimer<span className="sr-only"> {config.name}</span>
        </button>
      </div>

      {showVersions && <Versions id={config.id} />}
    </li>
  )
}

function Versions({ id }: { id: string }) {
  const versions = useApi<ApiRuleConfiguration[]>(`/rules/${id}/versions`)
  return (
    <div className="mt-4 rounded-lg bg-surface p-4">
      {versions.loading && <LoadingState />}
      {versions.error && <ErrorState error={versions.error} onRetry={versions.reload} />}
      {versions.data && (
        <ol className="space-y-1 text-sm">
          {[...versions.data].sort((a, b) => b.version - a.version).map((v) => (
            <li key={v.id}>
              <strong>Version {v.version}</strong>
              {v.isHistorical ? "" : " (en vigueur)"} · {formatDateTime(v.createdAt)} · {v.name}
            </li>
          ))}
        </ol>
      )}
    </div>
  )
}
