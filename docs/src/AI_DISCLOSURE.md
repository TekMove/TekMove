# Utilisation de l'IA générative

Le projet **TekMove** a fait usage de l'IA générative dans le cadre de son développement et de sa documentation.

| Quelle partie du projet est concernée | Quelle IA et quels outils ont été utilisés | Qu'est-ce qui a été fait ? | PR contenant les changements |
| --- | --- | --- | --- |
| Documentation (`CICD.md`, `CONTRIBUTING.md`, `DEPLOYMENT.md`, `README.md`) | Google Gemini, aucun agent | Correction orthographique et syntaxique, reformulation et amélioration de la mise en forme Markdown, cohérence et lisibilité. Génération des diagrammes Mermaid à partir du schéma Prisma. | [#75](https://github.com/TekMove/TekMove/pull/75), [#77](https://github.com/TekMove/TekMove/pull/77), [#78](https://github.com/TekMove/TekMove/pull/78), [#80](https://github.com/TekMove/TekMove/pull/80) et [#107](https://github.com/TekMove/TekMove/pull/107) |
| Schéma JSON `universities-schema.json` | Google Gemini, aucun agent | Génération du schéma de validation JSON à partir du schéma Prisma des universités. | [#48](https://github.com/TekMove/TekMove/pull/48) |
| Fonction `weightedSampleWithoutReplacement` | Google Gemini, aucun agent | Génération de la fonction de mappage des vœux du générateur d'étudiants en fonction du score attribué aux universités. | [#49](https://github.com/TekMove/TekMove/pull/49) |
