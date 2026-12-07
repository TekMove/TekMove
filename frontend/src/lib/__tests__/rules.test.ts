import { describe, expect, it } from "vitest"

import type { ApiRuleConfiguration } from "@/lib/admin-types"
import { summarize, toBody, toForm } from "@/lib/rules"
import type { ApiCriterion } from "@/lib/types"

const criterion = (id: string, name: string, nativeKey: string | null = null): ApiCriterion => ({
  id,
  enabled: true,
  name,
  nativeKey,
  description: null,
  dataType: "FLOAT",
  minValue: 0,
  maxValue: 4,
})
const criteria = [criterion("gpa", "GPA", "GPA"), criterion("abs", "Absences")]

describe("toBody", () => {
  it("refuse une configuration sans nom ni critère, avec un message par champ", () => {
    const { body, errors } = toBody(toForm(criteria))
    expect(body).toBeUndefined()
    expect(errors.name).toBeDefined()
    expect(errors.weights).toBeDefined()
  })

  it("convertit les saisies françaises (virgule) et ignore les critères non cochés", () => {
    const form = toForm(criteria)
    form.name = "Mérite"
    form.weights[0] = { ...form.weights[0], used: true, weight: "6", min: "2,5" }
    const { body, errors } = toBody(form)
    expect(errors).toEqual({})
    expect(body?.criterionWeights).toEqual([
      { criterionId: "gpa", weight: 6, minThreshold: 2.5, maxThreshold: null, isPenalty: false },
    ])
  })

  it("signale un seuil minimal supérieur au seuil maximal", () => {
    const form = toForm(criteria)
    form.name = "Mérite"
    form.weights[0] = { ...form.weights[0], used: true, min: "3", max: "2" }
    expect(toBody(form).errors["threshold-gpa"]).toMatch(/inférieur ou égal/)
  })

  it("refuse deux départages sur le même critère", () => {
    const form = toForm(criteria)
    form.name = "Mérite"
    form.weights[0] = { ...form.weights[0], used: true }
    form.ties = [
      { key: "a", criterionId: "gpa", direction: "DESC" },
      { key: "b", criterionId: "gpa", direction: "ASC" },
    ]
    expect(toBody(form).errors["tie-b"]).toBeDefined()
  })
})

describe("toForm", () => {
  it("préremplit une copie à partir d'une configuration existante", () => {
    const source: ApiRuleConfiguration = {
      id: "r1",
      lineageId: "r1",
      name: "Défaut",
      description: null,
      version: 3,
      isHistorical: false,
      criterionWeights: [{ criterionId: "gpa", weight: 5, minThreshold: null, maxThreshold: null, isPenalty: false }],
      bonuses: [],
      tieBreakers: [{ criterionId: "gpa", position: 1, direction: "DESC" }],
      createdAt: "",
      updatedAt: "",
    }
    const form = toForm(criteria, source, true)
    expect(form.name).toBe("Défaut (copie)")
    expect(form.weights.find((w) => w.criterionId === "gpa")).toMatchObject({ used: true, weight: "5" })
    expect(form.weights.find((w) => w.criterionId === "abs")?.used).toBe(false)
    expect(form.ties).toHaveLength(1)
  })
})

describe("toBody : seuils et bonus", () => {
  const base = () => {
    const form = toForm(criteria)
    form.name = "Mérite"
    form.weights[0] = { ...form.weights[0], used: true }
    return form
  }

  it("refuse des seuils qui ne sont pas des nombres", () => {
    const form = base()
    form.weights[0] = { ...form.weights[0], max: "beaucoup" }
    expect(toBody(form).errors["threshold-gpa"]).toMatch(/doivent être des nombres/)
  })

  it.each([
    [{ criterionId: "", threshold: "4", points: "1" }, /Choisissez le critère/],
    [{ criterionId: "gpa", threshold: "", points: "1" }, /Saisissez le seuil/],
    [{ criterionId: "gpa", threshold: "x", points: "1" }, /Saisissez le seuil/],
    [{ criterionId: "gpa", threshold: "4", points: "0" }, /nombre positif/],
    [{ criterionId: "gpa", threshold: "4", points: "10000" }, /nombre positif/],
    [{ criterionId: "gpa", threshold: "4", points: "" }, /nombre positif/],
  ])("valide chaque bonus (%o)", (bonus, message) => {
    const form = base()
    form.bonuses = [{ key: "b", operator: "GTE", ...bonus }]
    expect(toBody(form).errors["bonus-b"]).toMatch(message)
  })

  it("refuse un départage sans critère", () => {
    const form = base()
    form.ties = [{ key: "t", criterionId: "", direction: "DESC" }]
    expect(toBody(form).errors["tie-t"]).toMatch(/Choisissez le critère de départage/)
  })

  it("omet une description vide", () => {
    expect(toBody(base()).body?.description).toBeUndefined()
  })
})

describe("summarize", () => {
  it("écrit « point » au singulier et signale un critère supprimé", () => {
    const config: ApiRuleConfiguration = {
      id: "r", lineageId: "r", name: "R", description: null, version: 1, isHistorical: false,
      criterionWeights: [{ criterionId: "inconnu", weight: 2, minThreshold: 1, maxThreshold: 3, isPenalty: false }],
      bonuses: [{ criterionId: "gpa", operator: "GTE", threshold: 3, points: 1 }],
      tieBreakers: [],
      createdAt: "", updatedAt: "",
    }
    const summary = summarize(config, criteria)
    expect(summary.weights).toEqual(["Critère supprimé : poids 2, seuil minimum 1 et maximum 3"])
    expect(summary.bonuses).toEqual(["GPA (moyenne sur 4) supérieur ou égal à 3 : +1 point"])
  })
})
