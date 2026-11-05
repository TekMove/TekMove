#!/usr/bin/env node
/*
 * Copie le jeu de données du back-end dans le front, en attendant que l'API soit branchée.
 * Le fichier de référence reste back-end/universities.json : ne modifiez pas la copie à la main.
 * Usage : npm run sync:data
 */
import { readFileSync, writeFileSync } from "node:fs"
import { dirname, join } from "node:path"
import { fileURLToPath } from "node:url"

const root = dirname(fileURLToPath(import.meta.url))
const source = join(root, "../../back-end/universities.json")
const target = join(root, "../src/data/universities.json")

// La clé $schema pointe vers un chemin relatif au back-end : on la retire de la copie.
const dataset = JSON.parse(readFileSync(source, "utf8"))
delete dataset.$schema
writeFileSync(target, `${JSON.stringify(dataset, null, 2)}\n`)
console.log(`${dataset.universities.length} universités copiées dans src/data/universities.json`)
