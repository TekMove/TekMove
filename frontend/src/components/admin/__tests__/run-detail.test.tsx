import { render, screen, waitFor, within } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { Activity } from "react"
import { describe, expect, it, vi } from "vitest"

import { RunDetail } from "@/components/admin/run-detail"
import { formatPercent } from "@/lib/admin"
import type { ApiRoundSummary, ApiRunResults, ApiRunStatistics } from "@/lib/admin-types"
import { deferred, httpError, mockApi, networkError } from "@/test/api"
import { run, summary } from "@/test/fixtures"

const stats = (overrides: Partial<ApiRunStatistics> = {}): ApiRunStatistics => ({
  studentCount: 10,
  assigned: 8,
  unassigned: 2,
  universities: [
    { universityId: "a", name: "Peu rempli", country: "France", capacity: 4, assigned: 1, fillRate: 25, firstChoiceDemand: 1, totalDemand: 2, demandRatio: 0.25 },
    { universityId: "b", name: "Plein", country: "Japan", capacity: 2, assigned: 2, fillRate: 100, firstChoiceDemand: 6, totalDemand: 9, demandRatio: 3 },
    { universityId: "c", name: "Sans place", country: "Chile", capacity: 0, assigned: 0, fillRate: null, firstChoiceDemand: 0, totalDemand: 0, demandRatio: null },
  ],
  ...overrides,
})

const roundOf = (overrides: Partial<ApiRoundSummary>): ApiRoundSummary => ({
  round: 1,
  kind: "INITIAL_WISHES",
  unassignedBefore: 0,
  participants: 0,
  assigned: 0,
  seatsBefore: 0,
  rankDistribution: [],
  outsideConditions: 0,
  ...overrides,
})

const cells = (row: HTMLElement) => within(row).getAllByRole("cell").map((cell) => cell.textContent)

const results = (overrides: Partial<ApiRunResults> = {}): ApiRunResults => ({
  total: 45,
  page: 1,
  pageSize: 20,
  items: [
    { studentProfileId: "s1", name: "Alex Martin", email: "a@eccsys.com", score: 12.5, finalRank: 2, round: 1, university: summary() },
    { studentProfileId: "s2", name: "Sam Petit", email: "s@eccsys.com", score: 3, finalRank: null, round: null, university: null },
    { studentProfileId: "s3", name: "Lou Bernard", email: "l@eccsys.com", score: 2, finalRank: null, round: 3, university: summary() },
  ],
  ...overrides,
})

function mock(routes = {}) {
  return mockApi({
    "GET /assignment-runs/run-1": run(),
    "GET /assignment-runs/run-1/statistics": stats(),
    "GET /assignment-runs/run-1/results": results(),
    ...routes,
  })
}

describe("RunDetail", () => {
  it("présente les indicateurs de la simulation", async () => {
    mock()
    render(<RunDetail id="run-1" />)
    expect(screen.getByText("Chargement de la simulation…")).toBeInTheDocument()
    expect(await screen.findByRole("heading", { level: 1, name: "Gale-Shapley (mariage stable)" })).toBeInTheDocument()
    expect(screen.getByText(/Mérite académique v2 · .* · graine 42$/)).toBeInTheDocument()
    expect(screen.getByText("Stable")).toBeInTheDocument()
    expect(screen.getByText("1,8")).toBeInTheDocument()
    expect(screen.getByText(/empreinte des données abcdef012345… · empreinte du résultat 0123456789ab…/)).toBeInTheDocument()
    expect(screen.getByRole("link", { name: "Simulations" })).toHaveAttribute("href", "/admin/simulations")
  })

  it("signale une simulation publiée et instable", async () => {
    mock({ "GET /assignment-runs/run-1": run({ publishedAt: "2026-12-01T14:00:00.000Z", isStable: false, blockingPairCount: 4, averageRank: null }) })
    render(<RunDetail id="run-1" />)
    expect(await screen.findByText(/· publiée$/)).toBeInTheDocument()
    expect(screen.getByText("4 paires bloquantes")).toBeInTheDocument()
    expect(screen.getByText("Rang moyen (tour 1)").nextSibling).toHaveTextContent("—")
  })

  it("donne la part des étudiants affectés à chaque tour, et la part cumulée", async () => {
    mock()
    render(<RunDetail id="run-1" />)
    const table = await screen.findByRole("table", { name: "Étudiants affectés à chaque tour, en nombre et en part de l’ensemble des étudiants" })
    expect(screen.getByText(/^Simulation terminée en 3 tours\. Les vœux des étudiants passent d’abord/)).toBeInTheDocument()
    const [, first, second, third, end] = within(table).getAllByRole("row")
    expect(within(first).getByRole("rowheader")).toHaveTextContent("Tour 1")
    expect(cells(first).slice(2)).toEqual(["700", formatPercent(70), formatPercent(70)])
    expect(cells(second)).toEqual(["Nouveaux vœux", "120", "30", formatPercent(3), formatPercent(73)])
    expect(cells(third)).toEqual(["Répartition sur les places restantes", "220", "220", formatPercent(22), formatPercent(95)])
    expect(within(end).getByRole("rowheader")).toHaveTextContent("Fin")
    expect(cells(end)).toEqual(["Non affectés", "—", "50", formatPercent(5), "—"])
  })

  it("détaille chaque tour dans un panneau dépliable", async () => {
    mock()
    render(<RunDetail id="run-1" />)
    await userEvent.click(await screen.findByText("Tour 1 : Vœux des étudiants, 700 étudiants affectés"))
    const ranks = screen.getByRole("table", { name: "Tour 1 : affectés selon le rang du vœu obtenu" })
    expect(cells(within(ranks).getAllByRole("row")[1])).toEqual(["409", formatPercent(58.4)])
    expect(screen.getByText("L’algorithme choisi affecte les étudiants selon les vœux qu’ils ont classés.")).toBeInTheDocument()

    await userEvent.click(screen.getByText("Tour 2 : Nouveaux vœux, 30 étudiants affectés"))
    expect(screen.getByText(/^180 étudiants sans affectation n’ont pas participé : aucune université/)).toBeInTheDocument()
    expect(screen.getByText(`30 (${formatPercent(25)} des participants)`)).toBeInTheDocument()

    await userEvent.click(screen.getByText("Tour 3 : Répartition sur les places restantes, 220 étudiants affectés"))
    expect(screen.getByText(/^215 étudiants ont reçu une place sans remplir toutes les conditions d’accès/)).toBeInTheDocument()
    expect(screen.queryByRole("table", { name: /Tour 3 : affectés selon le rang/ })).not.toBeInTheDocument()
    expect(screen.getAllByText("Places libres à la fin du tour")[2].nextSibling).toHaveTextContent("150")
  })

  it("détaille le placement en dernier des étudiants écartés par un seuil", async () => {
    mock({
      "GET /assignment-runs/run-1": run({
        rounds: [
          ...run().rounds,
          roundOf({ round: 4, kind: "ELIMINATED_STUDENTS", unassignedBefore: 50, participants: 50, assigned: 50, seatsBefore: 150, outsideConditions: 20 }),
        ],
      }),
    })
    render(<RunDetail id="run-1" />)
    expect(await screen.findByText(/Les étudiants écartés par un seuil éliminatoire sont placés tout à la fin/)).toBeInTheDocument()
    const table = screen.getByRole("table", { name: /affectés à chaque tour/ })
    expect(cells(within(table).getAllByRole("row")[4])).toEqual(["Placement des étudiants écartés par un seuil", "50", "50", formatPercent(5), formatPercent(100)])

    await userEvent.click(screen.getByText("Tour 4 : Placement des étudiants écartés par un seuil, 50 étudiants affectés"))
    expect(screen.getByText(/^Tout à la fin, les étudiants écartés par un seuil éliminatoire/)).toBeInTheDocument()
    expect(screen.getByText(/^20 étudiants ont reçu une place sans remplir toutes les conditions d’accès/)).toBeInTheDocument()
  })

  it("accorde le détail des tours au singulier", async () => {
    mock({
      "GET /assignment-runs/run-1": run({
        rounds: [
          roundOf({ unassignedBefore: 3, participants: 3, assigned: 1, seatsBefore: 4, rankDistribution: [{ rank: 1, count: 1 }] }),
          roundOf({ round: 2, kind: "NEW_WISHES", unassignedBefore: 2, participants: 1, assigned: 1, seatsBefore: 3 }),
          roundOf({ round: 3, kind: "REMAINING_SEATS", unassignedBefore: 1, participants: 1, assigned: 1, seatsBefore: 2, outsideConditions: 1 }),
        ],
      }),
    })
    render(<RunDetail id="run-1" />)
    expect(await screen.findByText("Tour 1 : Vœux des étudiants, 1 étudiant affecté")).toBeInTheDocument()
    expect(screen.getByText(/^1 étudiant sans affectation n’a pas participé : .* à son profil, ou il est écarté/)).toBeInTheDocument()
    expect(screen.getByText(/^1 étudiant a reçu une place .* dont il remplit les conditions\.$/)).toBeInTheDocument()
  })

  it("trie les universités par remplissage", async () => {
    mock()
    render(<RunDetail id="run-1" />)
    const fill = await screen.findByRole("table", { name: /taux de remplissage/ })
    const names = within(fill).getAllByRole("rowheader").map((th) => th.textContent)
    expect(names).toEqual(["Plein (Japon)", "Peu rempli (France)", "Sans place (Chili)"])
    expect(within(fill).getAllByRole("row")[3]).toHaveTextContent("—")
  })

  it("évite la division par zéro pour une simulation vide", async () => {
    mock({
      "GET /assignment-runs/run-1": run({
        studentCount: 0,
        successfulAssignments: 0,
        rounds: [roundOf({ rankDistribution: [{ rank: 1, count: 0 }] })],
      }),
    })
    render(<RunDetail id="run-1" />)
    expect(await screen.findByText(/^Simulation terminée en 1 tour\./)).toBeInTheDocument()
    const table = screen.getByRole("table", { name: /affectés à chaque tour/ })
    expect(cells(within(table).getAllByRole("row")[1]).slice(2)).toEqual(["0", formatPercent(0), formatPercent(0)])
    const ranks = screen.getByRole("table", { name: /selon le rang du vœu obtenu/ })
    expect(cells(within(ranks).getAllByRole("row")[1])).toEqual(["0", formatPercent(0)])
    expect(screen.getByText(`0 (${formatPercent(0)} des participants)`)).toBeInTheDocument()
  })

  it("affiche les erreurs de chargement", async () => {
    mock({
      "GET /assignment-runs/run-1": httpError(404),
      "GET /assignment-runs/run-1/statistics": httpError(404),
      "GET /assignment-runs/run-1/results": httpError(404),
    })
    render(<RunDetail id="run-1" />)
    await waitFor(() => expect(screen.getAllByRole("alert")).toHaveLength(2))
    expect(screen.queryByRole("navigation", { name: "Pages de résultats" })).not.toBeInTheDocument()
  })

  it("liste les résultats par étudiant, avec pagination", async () => {
    const api = mock()
    render(<RunDetail id="run-1" />)
    const table = await screen.findByRole("table", { name: "Résultats, page 1 sur 3" })
    expect(within(table).getAllByRole("row")[1]).toHaveTextContent("University of Tokyo (tour 1, vœu n° 2)")
    expect(within(table).getAllByRole("row")[2]).toHaveTextContent("Non affecté")
    expect(within(table).getAllByRole("row")[3]).toHaveTextContent("University of Tokyo (tour 3, places restantes)")
    expect(screen.getByText("45 étudiants")).toBeInTheDocument()

    const pages = screen.getByRole("navigation", { name: "Pages de résultats" })
    expect(within(pages).getByRole("button", { name: "Page précédente" })).toBeDisabled()
    await userEvent.click(within(pages).getByRole("button", { name: "Page suivante" }))
    expect(within(pages).getByText("Page 2 sur 3")).toBeInTheDocument()
    await waitFor(() => expect(api.calls("GET /assignment-runs/run-1/results?page=2&pageSize=20")).toHaveLength(1))
    await userEvent.click(within(pages).getByRole("button", { name: "Page précédente" }))
    expect(within(pages).getByText("Page 1 sur 3")).toBeInTheDocument()
  })

  it("filtre par nom, par situation et par tour, en revenant à la première page", async () => {
    const api = mock()
    render(<RunDetail id="run-1" />)
    await screen.findByRole("table", { name: /Résultats, page/ })
    await userEvent.click(screen.getByRole("button", { name: "Page suivante" }))
    await userEvent.type(screen.getByLabelText("Rechercher un étudiant"), "alex")
    await userEvent.selectOptions(screen.getByLabelText("Situation"), "ASSIGNED")
    expect(screen.getByText("Page 1 sur 3")).toBeInTheDocument()
    await userEvent.click(screen.getByRole("button", { name: "Page suivante" }))
    await userEvent.selectOptions(screen.getByLabelText("Tour d’affectation"), "Tour 3 : Répartition sur les places restantes")
    expect(screen.getByText("Page 1 sur 3")).toBeInTheDocument()
    await waitFor(() =>
      expect(api.calls("GET /assignment-runs/run-1/results?page=1&pageSize=20&search=alex&status=ASSIGNED&round=3")).toHaveLength(1),
    )
  })

  it("au singulier et sans tableau quand la page est vide", async () => {
    mock({ "GET /assignment-runs/run-1/results": results({ total: 1, items: [] }) })
    render(<RunDetail id="run-1" />)
    expect(await screen.findByText("1 étudiant")).toBeInTheDocument()
    expect(screen.queryByRole("table", { name: /Résultats, page/ })).not.toBeInTheDocument()
    expect(screen.getByText("Page 1 sur 1")).toBeInTheDocument()
  })

  it("compte au moins une page même sans résultat", async () => {
    mock({ "GET /assignment-runs/run-1/results": results({ total: 0, items: [] }) })
    render(<RunDetail id="run-1" />)
    expect(await screen.findByText("Page 1 sur 1")).toBeInTheDocument()
    expect(screen.getByText("0 étudiant")).toBeInTheDocument()
  })
})

describe("RunDetail : tours lancés un par un", () => {
  const first = run({ successfulAssignments: 700, nonAssignedPercentage: 30, rounds: run().rounds.slice(0, 1), nextRound: "NEW_WISHES", completedAt: null })
  const second = run({ successfulAssignments: 730, nonAssignedPercentage: 27, rounds: run().rounds.slice(0, 2), nextRound: "REMAINING_SEATS", completedAt: null })
  const ROUNDS = "POST /assignment-runs/run-1/rounds"
  const RESULTS = "GET /assignment-runs/run-1/results"
  const panel = () => screen.getByRole("region", { name: /^Tour \d terminé/ })

  it("montre les étudiants affectés au tour 1 et annonce le tour suivant", async () => {
    const api = mock({ "GET /assignment-runs/run-1": first })
    render(<RunDetail id="run-1" />)
    expect(await screen.findByRole("heading", { name: "Tour 1 terminé : 700 étudiants affectés" })).toBeInTheDocument()
    expect(panel()).toHaveTextContent(/300 étudiants sont sans affectation sur 1\s000/)
    expect(within(panel()).getByRole("heading", { name: "Tour 2 : Nouveaux vœux" })).toBeInTheDocument()
    expect(panel()).toHaveTextContent("la plateforme tire au sort jusqu’à 5 nouveaux vœux")
    expect(screen.getByLabelText("Tour d’affectation")).toHaveValue("1")
    await waitFor(() => expect(api.calls(`${RESULTS}?page=1&pageSize=20&round=1`)).toHaveLength(1))

    const table = screen.getByRole("table", { name: /affectés à chaque tour/ })
    expect(screen.getByText(/^1 tour lancé pour l’instant\./)).toBeInTheDocument()
    expect(within(within(table).getAllByRole("row").at(-1)!).getByRole("rowheader")).toHaveTextContent("À ce stade")
  })

  it("lance le tour suivant, montre ses étudiants et place le focus sur son bilan", async () => {
    const pending = deferred()
    const api = mock({ "GET /assignment-runs/run-1": first, [ROUNDS]: pending.reply })
    render(<RunDetail id="run-1" />)
    await userEvent.click(await screen.findByRole("button", { name: "Lancer le tour 2" }))
    expect(screen.getByRole("button", { name: "Calcul en cours…" })).toBeDisabled()
    expect(screen.getByText("Calcul du tour 2 en cours…")).toBeInTheDocument()
    pending.resolve(second)

    const title = await screen.findByRole("heading", { name: "Tour 2 terminé : 30 étudiants affectés" })
    await waitFor(() => expect(title).toHaveFocus())
    expect(screen.getByRole("button", { name: "Lancer le tour 3" })).toBeEnabled()
    expect(screen.getByLabelText("Tour d’affectation")).toHaveValue("2")
    await waitFor(() => expect(api.calls(`${RESULTS}?page=1&pageSize=20&round=2`)).toHaveLength(1))
    expect(api.calls(ROUNDS)).toHaveLength(1)
    expect(api.calls("GET /assignment-runs/run-1/statistics")).toHaveLength(2)
    expect(screen.getByText(/^2 tours lancés pour l’instant\./)).toBeInTheDocument()
  })

  it("n'affiche plus une erreur passée quand on revient sur la page", async () => {
    // Next garde la page montée mais cachée : même comportement ici avec Activity
    mock({ "GET /assignment-runs/run-1": first, [ROUNDS]: httpError(404) })
    const page = (mode: "visible" | "hidden") => <Activity mode={mode}><RunDetail id="run-1" /></Activity>
    const { rerender } = render(page("visible"))
    await userEvent.click(await screen.findByRole("button", { name: "Lancer le tour 2" }))
    expect(await screen.findByRole("alert")).toBeInTheDocument()
    rerender(page("hidden"))
    rerender(page("visible"))
    await waitFor(() => expect(screen.getByRole("button", { name: "Lancer le tour 2" })).toBeVisible())
    expect(screen.queryByRole("alert")).not.toBeInTheDocument()
  })

  it("propose la publication quand il ne reste aucun tour", async () => {
    mock({ "GET /assignment-runs/run-1": second, [ROUNDS]: run({ successfulAssignments: 1000, nonAssignedPercentage: 0 }) })
    render(<RunDetail id="run-1" />)
    await userEvent.click(await screen.findByRole("button", { name: "Lancer le tour 3" }))
    expect(await screen.findByText(/Il ne reste aucun tour à lancer : tous les étudiants sont affectés\./)).toBeInTheDocument()
    expect(screen.getByRole("link", { name: "liste des simulations" })).toHaveAttribute("href", "/admin/simulations")
    expect(screen.queryByRole("button", { name: /Lancer le tour/ })).not.toBeInTheDocument()
  })

  it.each([
    [run({ successfulAssignments: 999 }), /aucun tour à lancer : 1 étudiant est sans affectation\./],
    [run({ publishedAt: "2026-12-01T14:00:00.000Z" }), /Cette simulation est publiée : les étudiants voient leur résultat\./],
  ])("décrit une simulation terminée", async (data, message) => {
    mock({ "GET /assignment-runs/run-1": data })
    render(<RunDetail id="run-1" />)
    expect(await screen.findByText(message)).toBeInTheDocument()
    expect(screen.getByLabelText("Tour d’affectation")).toHaveValue("")
  })

  it("accorde le bilan d'un tour au singulier", async () => {
    mock({ "GET /assignment-runs/run-1": run({ studentCount: 3, successfulAssignments: 2, rounds: [roundOf({ assigned: 1 })], nextRound: "ELIMINATED_STUDENTS" }) })
    render(<RunDetail id="run-1" />)
    expect(await screen.findByRole("heading", { name: "Tour 1 terminé : 1 étudiant affecté" })).toBeInTheDocument()
    expect(panel()).toHaveTextContent("1 étudiant est sans affectation sur 3")
  })

  it("recharge la simulation quand le tour a été lancé ailleurs", async () => {
    const api = mock({ "GET /assignment-runs/run-1": first, [ROUNDS]: httpError(409) })
    render(<RunDetail id="run-1" />)
    const button = await screen.findByRole("button", { name: "Lancer le tour 2" })
    api.set("GET /assignment-runs/run-1", second)
    await userEvent.click(button)
    expect(await screen.findByRole("alert")).toHaveTextContent("Ce tour vient d’être lancé depuis une autre page : la simulation a été rechargée.")
    expect(await screen.findByRole("button", { name: "Lancer le tour 3" })).toBeInTheDocument()
  })

  it.each([
    ["une panne du serveur", httpError(500), "Une erreur est survenue sur le serveur"],
    ["une coupure réseau", networkError(), "Le serveur est injoignable"],
    ["une réponse illisible", () => ({ toJSON: () => { throw new Error("boom") } }), "Le serveur est injoignable"],
  ])("explique %s et permet de réessayer", async (_, reply, message) => {
    vi.spyOn(console, "error").mockImplementation(() => {})
    const api = mock({ "GET /assignment-runs/run-1": first, [ROUNDS]: reply })
    render(<RunDetail id="run-1" />)
    await userEvent.click(await screen.findByRole("button", { name: "Lancer le tour 2" }))
    expect(await screen.findByRole("alert")).toHaveTextContent(message)
    api.set(ROUNDS, second)
    await userEvent.click(screen.getByRole("button", { name: "Lancer le tour 2" }))
    expect(await screen.findByRole("heading", { name: /^Tour 2 terminé/ })).toBeInTheDocument()
    expect(screen.queryByRole("alert")).not.toBeInTheDocument()
  })
})
