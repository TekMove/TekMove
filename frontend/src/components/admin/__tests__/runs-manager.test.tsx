import { render, screen, waitFor, within } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { describe, expect, it, vi } from "vitest"

import { RunsManager } from "@/components/admin/runs-manager"
import { deferred, httpError, mockApi, networkError, noContent } from "@/test/api"
import { run, ruleConfig } from "@/test/fixtures"
import { router } from "@/test/navigation"

const published = run({ id: "run-pub", publishedAt: "2026-12-01T14:00:00.000Z", algorithm: "BOSTON", isStable: false, blockingPairCount: 1, averageRank: null, sourceRunId: "run-1" })
const draft = run({ id: "run-1", isStable: false, blockingPairCount: 3 })
const RULES = [ruleConfig(), ruleConfig({ id: "r2", name: "Langues", version: 1 })]

async function renderManager(routes = {}) {
  const api = mockApi({ "GET /assignment-runs": [published, draft], "GET /rules": RULES, ...routes })
  render(<RunsManager />)
  await screen.findByRole("table")
  return api
}

const row = (id: string) => screen.getAllByRole("row").find((tr) => within(tr).queryByRole("link", { name: /Détails/ })?.getAttribute("href") === `/admin/simulations/${id}`)!
const unexpected = () => ({ ok: true, status: 200, json: () => { throw "boom" } }) as unknown as Response

describe("RunsManager : liste", () => {
  it("présente les indicateurs de chaque simulation", async () => {
    await renderManager()
    expect(row("run-pub")).toHaveTextContent("Boston")
    expect(row("run-pub")).toHaveTextContent("Publiée")
    expect(row("run-pub")).toHaveTextContent("population figée")
    expect(row("run-pub")).toHaveTextContent("—")
    expect(row("run-pub")).toHaveTextContent("1 paire bloquante")
    expect(row("run-1")).toHaveTextContent("3 paires bloquantes")
    expect(row("run-1")).toHaveTextContent("40,9 %")
    expect(row("run-1")).toHaveTextContent("120 ms")
    expect(screen.getByText(/Les tours se lancent un par un\. Le tour 1 porte sur les vœux des étudiants/)).toBeInTheDocument()
  })

  it("signale une simulation en cours et mène au tour suivant au lieu de la publier", async () => {
    await renderManager({ "GET /assignment-runs": [published, run({ rounds: run().rounds.slice(0, 1), nextRound: "NEW_WISHES", completedAt: null })] })
    const running = within(row("run-1"))
    expect(running.getByText("En cours")).toBeInTheDocument()
    expect(running.getAllByRole("listitem").map((li) => li.textContent)).toEqual([
      "Tour 1 : 70 %, Vœux des étudiants",
      "Tour 2 : à lancer, Nouveaux vœux",
    ])
    expect(running.getByRole("link", { name: /^Continuer \(tour 2\) ?: Gale-Shapley/ })).toHaveAttribute("href", "/admin/simulations/run-1")
    expect(running.queryByRole("button", { name: /Publier/ })).not.toBeInTheDocument()
    expect(within(row("run-pub")).queryByText("En cours")).not.toBeInTheDocument()
    expect(within(screen.getByLabelText("Simulation A")).getByRole("option", { name: /· en cours$/ })).toHaveValue("run-1")
  })

  it("donne la part d'étudiants affectés à chaque tour", async () => {
    await renderManager()
    const rounds = within(within(row("run-1")).getByRole("list")).getAllByRole("listitem").map((li) => li.textContent)
    expect(rounds).toEqual([
      "Tour 1 : 70 %, Vœux des étudiants",
      "Tour 2 : 3 %, Nouveaux vœux",
      "Tour 3 : 22 %, Répartition sur les places restantes",
    ])
  })

  it("affiche « Stable » pour une affectation sans paire bloquante", async () => {
    await renderManager({ "GET /assignment-runs": [run()] })
    expect(row("run-1")).toHaveTextContent("Stable")
  })

  it("annonce l'absence de simulation", async () => {
    mockApi({ "GET /assignment-runs": [], "GET /rules": RULES })
    render(<RunsManager />)
    expect(await screen.findByText("Aucune simulation pour l’instant.")).toBeInTheDocument()
  })

  it("affiche les erreurs de chargement", async () => {
    mockApi({ "GET /assignment-runs": httpError(500), "GET /rules": httpError(403) })
    render(<RunsManager />)
    expect(await screen.findAllByRole("alert")).toHaveLength(2)
  })

  it("le bouton Supprimer est rouge, absent pour une simulation publiée", async () => {
    await renderManager()
    const button = within(row("run-1")).getByRole("button", { name: /Supprimer/ })
    expect(button).toHaveClass("bg-error", "text-white")
    expect(button.querySelector("svg")).toHaveAttribute("aria-hidden", "true")
    expect(button).toHaveAccessibleName(/Supprimer ?: Gale-Shapley · Mérite académique v2/)
    expect(within(row("run-pub")).queryByRole("button", { name: /Supprimer/ })).not.toBeInTheDocument()
  })
})

describe("RunsManager : actions", () => {
  it("supprime après confirmation seulement", async () => {
    const api = await renderManager({ "DELETE /assignment-runs/run-1": noContent() })
    const confirm = vi.spyOn(window, "confirm").mockReturnValue(false)
    await userEvent.click(within(row("run-1")).getByRole("button", { name: /Supprimer/ }))
    expect(api.calls("DELETE /assignment-runs/run-1")).toHaveLength(0)
    confirm.mockReturnValue(true)
    await userEvent.click(within(row("run-1")).getByRole("button", { name: /Supprimer/ }))
    expect(await screen.findByText("Simulation supprimée.")).toBeInTheDocument()
  })

  it("publie après confirmation seulement", async () => {
    const api = await renderManager({ "POST /assignment-runs/run-1/publication": noContent() })
    const confirm = vi.spyOn(window, "confirm").mockReturnValue(false)
    await userEvent.click(within(row("run-1")).getByRole("button", { name: /Publier/ }))
    expect(api.calls("POST /assignment-runs/run-1/publication")).toHaveLength(0)
    confirm.mockReturnValue(true)
    await userEvent.click(within(row("run-1")).getByRole("button", { name: /Publier/ }))
    expect(await screen.findByText(/Simulation publiée/)).toBeInTheDocument()
  })

  it("dépublie", async () => {
    await renderManager({ "DELETE /assignment-runs/run-pub/publication": noContent() })
    await userEvent.click(within(row("run-pub")).getByRole("button", { name: /Dépublier/ }))
    expect(await screen.findByText(/Publication retirée/)).toBeInTheDocument()
  })

  it.each([
    [{ identical: true, inputIntact: true }, /Rejeu identique : même résultat, à l’octet près \(empreinte 0123456789ab…\), calculé en 95 ms/],
    [{ identical: false, inputIntact: true }, "Rejeu différent de l’original (données d’entrée intactes)."],
    [{ identical: true, inputIntact: false }, "Rejeu différent de l’original (données d’entrée modifiées)."],
  ])("rejoue une simulation et compare le résultat", async (replay, message) => {
    await renderManager({
      "POST /assignment-runs/run-1/replay": { originalChecksum: "x", replayChecksum: "0123456789abcdef", originalDurationMs: 100, durationMs: 95, ...replay },
    })
    await userEvent.click(within(row("run-1")).getByRole("button", { name: /Rejouer/ }))
    expect(await screen.findByText(message)).toBeInTheDocument()
  })

  it("affiche l'erreur d'une action", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {})
    const api = await renderManager({ "POST /assignment-runs/run-1/replay": httpError(404) })
    await userEvent.click(within(row("run-1")).getByRole("button", { name: /Rejouer/ }))
    expect(await screen.findByRole("alert")).toHaveTextContent("L’élément demandé est introuvable.")
    api.fetch.mockImplementationOnce(async () => unexpected())
    await userEvent.click(within(row("run-1")).getByRole("button", { name: /Rejouer/ }))
    await waitFor(() => expect(screen.getByRole("alert")).toHaveTextContent("Le serveur est injoignable"))
  })
})

describe("RunsManager : lancement", () => {
  const launch = () => screen.getByRole("region", { name: "Lancer une simulation" })

  it("lance le tour 1 avec l'algorithme, la configuration, la graine et la population choisis, puis ouvre la simulation", async () => {
    const pending = deferred()
    const api = await renderManager({ "POST /assignment-runs": pending.reply })
    expect(within(launch()).getByRole("group", { name: "Algorithme" })).toHaveAccessibleDescription(
      /une fois tous les tours lancés, chaque étudiant reçoit une place dès qu’il y a au moins autant de places que d’étudiants/,
    )
    await userEvent.click(within(launch()).getByRole("radio", { name: /Boston/ }))
    await userEvent.selectOptions(within(launch()).getByLabelText("Configuration de règles"), "r2")
    await userEvent.clear(within(launch()).getByLabelText("Graine (seed)"))
    await userEvent.type(within(launch()).getByLabelText("Graine (seed)"), "7")
    await userEvent.selectOptions(within(launch()).getByLabelText("Population"), "run-1")
    await userEvent.click(within(launch()).getByRole("button", { name: "Lancer le tour 1" }))
    expect(within(launch()).getByRole("button", { name: "Calcul en cours…" })).toBeDisabled()
    expect(within(launch()).getByText("Calcul du tour 1 en cours…")).toBeInTheDocument()
    pending.resolve(run({ id: "run-new", nextRound: "NEW_WISHES" }))

    await waitFor(() => expect(router.push).toHaveBeenCalledWith("/admin/simulations/run-new"))
    expect(api.calls("POST /assignment-runs")).toEqual([{ algorithm: "BOSTON", configurationId: "r2", seed: 7, sourceRunId: "run-1" }])
  })

  it("n'envoie pas de population quand on garde les étudiants actuels", async () => {
    const api = await renderManager({ "POST /assignment-runs": run() })
    expect(within(launch()).getByLabelText("Population")).toHaveAccessibleDescription(/Reprendre la population/)
    await userEvent.click(within(launch()).getByRole("button", { name: "Lancer le tour 1" }))
    await waitFor(() => expect(api.calls("POST /assignment-runs")).toEqual([{ algorithm: "GALE_SHAPLEY", configurationId: "r1", seed: 42 }]))
  })

  it("refuse une graine invalide", async () => {
    const api = await renderManager()
    await userEvent.clear(within(launch()).getByLabelText("Graine (seed)"))
    await userEvent.type(within(launch()).getByLabelText("Graine (seed)"), "-3")
    await userEvent.click(within(launch()).getByRole("button", { name: "Lancer le tour 1" }))
    expect(within(launch()).getByRole("alert")).toHaveTextContent("La graine doit être un nombre entier positif")
    expect(within(launch()).getByLabelText("Graine (seed)")).toHaveAttribute("aria-invalid", "true")
    expect(api.calls("POST /assignment-runs")).toHaveLength(0)
  })

  it.each([
    [httpError(400), "Certaines informations envoyées ne sont pas valides."],
    [networkError(), "Le serveur est injoignable"],
  ])("explique un échec du lancement", async (reply, message) => {
    vi.spyOn(console, "error").mockImplementation(() => {})
    await renderManager({ "POST /assignment-runs": reply })
    await userEvent.click(within(launch()).getByRole("button", { name: "Lancer le tour 1" }))
    expect(await within(launch()).findByRole("alert")).toHaveTextContent(message)
    expect(within(launch()).getByLabelText("Graine (seed)")).toHaveAttribute("aria-invalid", "false")
  })

  it("traite une erreur inattendue comme une coupure réseau", async () => {
    const api = await renderManager()
    api.fetch.mockImplementationOnce(async () => unexpected())
    await userEvent.click(within(launch()).getByRole("button", { name: "Lancer le tour 1" }))
    expect(await within(launch()).findByRole("alert")).toHaveTextContent("Le serveur est injoignable")
  })

  it("ne peut rien lancer sans configuration de règles", async () => {
    mockApi({ "GET /assignment-runs": [], "GET /rules": [] })
    render(<RunsManager />)
    expect(await screen.findByRole("button", { name: "Lancer le tour 1" })).toBeDisabled()
  })
})

describe("RunsManager : comparaison « et si »", () => {
  it("propose par défaut les deux dernières simulations et ouvre la comparaison", async () => {
    await renderManager()
    expect(screen.getByLabelText("Simulation A")).toHaveValue("run-1")
    expect(screen.getByLabelText("Simulation B")).toHaveValue("run-pub")
    await userEvent.click(screen.getByRole("button", { name: "Comparer" }))
    expect(router.push).toHaveBeenCalledWith("/admin/simulations/comparaison?gauche=run-1&droite=run-pub")
  })

  it("refuse de comparer une simulation avec elle-même", async () => {
    await renderManager()
    await userEvent.selectOptions(screen.getByLabelText("Simulation B"), "run-1")
    expect(screen.getByRole("button", { name: "Comparer" })).toBeDisabled()
    expect(screen.getByText("Choisissez deux simulations différentes.")).toBeInTheDocument()
    await userEvent.selectOptions(screen.getByLabelText("Simulation A"), "run-pub")
    expect(screen.getByRole("button", { name: "Comparer" })).toBeEnabled()
  })

  it("avec une seule simulation, A et B sont identiques", async () => {
    await renderManager({ "GET /assignment-runs": [draft] })
    expect(screen.getByLabelText("Simulation A")).toHaveValue("run-1")
    expect(screen.getByRole("button", { name: "Comparer" })).toBeDisabled()
  })
})
