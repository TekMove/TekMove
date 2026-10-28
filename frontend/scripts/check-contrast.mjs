#!/usr/bin/env node
/*
 * Vérifie les paires de couleurs de la charte ECCSYS dans src/app/globals.css.
 * Seuils WCAG 2.2 AA : texte 4,5:1, composants d'interface et graphiques 3:1.
 * Usage : npm run check:contrast   (code de sortie 1 si une paire échoue, donc utilisable en CI)
 */
import { readFileSync } from "node:fs"
import { dirname, join } from "node:path"
import { fileURLToPath } from "node:url"

const cssPath = join(dirname(fileURLToPath(import.meta.url)), "../src/app/globals.css")
const css = readFileSync(cssPath, "utf8")

function readBlock(selector) {
  const start = css.indexOf(`${selector} {`)
  if (start === -1) throw new Error(`Bloc « ${selector} » introuvable dans globals.css`)
  return css.slice(start, css.indexOf("}", start))
}

function readTokens(selector) {
  const tokens = {}
  for (const match of readBlock(selector).matchAll(/(--[\w-]+)\s*:\s*([^;]+);/g)) {
    tokens[match[1]] = match[2].trim()
  }
  return tokens
}

const root = readTokens(":root")
const contexts = {
  "fond clair": root,
  "section marine": { ...root, ...readTokens(".on-navy") },
}

function resolve(value, scope, depth = 0) {
  if (depth > 10) throw new Error(`Référence circulaire : ${value}`)
  const ref = value.match(/^var\((--[\w-]+)\)$/)
  if (ref) {
    if (!(ref[1] in scope)) throw new Error(`Jeton inconnu : ${ref[1]}`)
    return resolve(scope[ref[1]], scope, depth + 1)
  }
  if (!/^#[0-9a-f]{6}$/i.test(value)) throw new Error(`Valeur non gérée (attendu #RRGGBB) : ${value}`)
  return value
}

function luminance(hex) {
  const channels = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255)
  const [r, g, b] = channels.map((c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4))
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}

function contrast(a, b) {
  const [light, dark] = [luminance(a), luminance(b)].sort((x, y) => y - x)
  return (light + 0.05) / (dark + 0.05)
}

const TEXT = 4.5
const UI = 3

// [contexte, libellé, premier plan, arrière-plan, seuil] : les jetons s'écrivent « --nom », sinon une valeur #RRGGBB
const DOTS = "#C5CCD6" // couleur des points de public/illustrations/world-dots.svg
const pairs = [
  ["fond clair", "Texte principal / fond", "--foreground", "--background", TEXT],
  ["fond clair", "Texte principal / surface", "--foreground", "--surface", TEXT],
  ["fond clair", "Titres (marine) / fond", "--heading", "--background", TEXT],
  ["fond clair", "Titres (marine) / surface", "--heading", "--surface", TEXT],
  ["fond clair", "Texte secondaire / fond", "--muted-foreground", "--background", TEXT],
  ["fond clair", "Texte secondaire / surface", "--muted-foreground", "--surface", TEXT],
  ["fond clair", "Texte discret / fond", "--subtle", "--background", TEXT],
  ["fond clair", "Texte discret / surface", "--subtle", "--surface", TEXT],
  ["fond clair", "Orange petit texte / fond", "--primary-text", "--background", TEXT],
  ["fond clair", "Orange petit texte / surface", "--primary-text", "--surface", TEXT],
  ["fond clair", "Lien au survol / fond", "--link-hover", "--background", TEXT],
  ["fond clair", "Texte du bouton principal", "--primary-foreground", "--primary", TEXT],
  ["fond clair", "Texte du bouton principal (survol)", "--primary-foreground", "--primary-hover", TEXT],
  ["fond clair", "Texte du bouton marine", "--on-navy", "--navy", TEXT],
  ["fond clair", "Texte du bouton destructif", "--primary-foreground", "--error", TEXT],
  ["fond clair", "Erreur / fond", "--error", "--background", TEXT],
  ["fond clair", "Erreur / surface", "--error", "--surface", TEXT],
  ["fond clair", "Succès / fond", "--success", "--background", TEXT],
  ["fond clair", "Badge « fictif »", "--badge-fiction-text", "--badge-fiction-bg", TEXT],
  ["fond clair", "Bordure de champ / fond", "--border-control", "--background", UI],
  ["fond clair", "Bordure de champ / surface", "--border-control", "--surface", UI],
  ["fond clair", "Anneau de focus / fond", "--focus", "--background", UI],
  ["fond clair", "Anneau de focus / surface", "--focus", "--surface", UI],
  ["fond clair", "Marqueur de carte / fond", "--primary", "--background", UI],
  ["fond clair", "Marqueur de carte / points de la carte", "--primary", DOTS, UI],
  ["section marine", "Texte / marine", "--foreground", "--background", TEXT],
  ["section marine", "Texte secondaire / marine", "--muted-foreground", "--background", TEXT],
  ["section marine", "Titres / marine", "--heading", "--background", TEXT],
  ["section marine", "Liens / marine", "--link", "--background", TEXT],
  ["section marine", "Liens au survol / marine", "--link-hover", "--background", TEXT],
  ["section marine", "Texte / surface marine", "--foreground", "--surface", TEXT],
  ["section marine", "Texte secondaire / surface marine", "--muted-foreground", "--surface", TEXT],
  ["section marine", "Anneau de focus / marine", "--focus", "--background", UI],
  ["section marine", "Bordure de champ / marine", "--input", "--background", UI],
]

let failures = 0
for (const [contextName, label, fg, bg, min] of pairs) {
  const scope = contexts[contextName]
  const fgHex = fg.startsWith("--") ? resolve(`var(${fg})`, scope) : fg
  const bgHex = bg.startsWith("--") ? resolve(`var(${bg})`, scope) : bg
  const ratio = contrast(fgHex, bgHex)
  const ok = ratio >= min
  if (!ok) failures += 1
  console.log(
    `${ok ? "OK  " : "ÉCHEC"} ${ratio.toFixed(2).padStart(5)}:1 (min ${min})  ${fgHex} sur ${bgHex}  [${contextName}] ${label}`,
  )
}

if (failures > 0) {
  console.error(`\n${failures} paire(s) sous le seuil WCAG AA.`)
  process.exit(1)
}
console.log(`\nToutes les paires (${pairs.length}) respectent WCAG 2.2 AA.`)
