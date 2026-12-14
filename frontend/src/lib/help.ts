/*
 * Contenus d'aide partagés : FAQ (accueil et page /aide) et glossaire (page /aide).
 * À garder fidèles au fonctionnement réel de la plateforme et du moteur d'affectation.
 */

export const FAQ = [
  {
    question: "Comment est calculé mon score ?",
    answer:
      "Votre score combine plusieurs critères, par exemple votre GPA, votre niveau d’anglais et votre vie associative, selon les règles fixées par l’administration : un poids par critère, d’éventuels seuils éliminatoires et des bonus. Après la publication, votre résultat est expliqué vœu par vœu.",
  },
  {
    question: "Classer un vœu en 5e position réduit-il mes chances ?",
    answer:
      "Non. Vos vœux sont étudiés dans l’ordre où vous les avez classés : un vœu n’est examiné que si les précédents n’ont pas pu être satisfaits. Classez-les selon vos vraies préférences.",
  },
  {
    question: "Jusqu’à quand puis-je modifier mes vœux ?",
    answer:
      "Jusqu’à la publication des résultats. Ensuite, vos vœux sont verrouillés et la page « Mes vœux » les affiche en lecture seule.",
  },
  {
    question: "Pourquoi n’ai-je pas obtenu mon premier vœu ?",
    answer:
      "La page « Mon résultat » donne le motif pour chaque vœu : GPA ou niveau d’anglais inférieur au minimum de l’université, seuil éliminatoire non atteint, places toutes attribuées à des candidats au score plus élevé, ou départage perdu à score égal.",
  },
  {
    question: "Que se passe-t-il si je n’obtiens aucun de mes vœux ?",
    answer:
      "L’affectation se poursuit en plusieurs tours, jusqu’à ce que chaque étudiant ait une place. Si aucun de vos vœux n’est retenu au tour 1, de nouveaux vœux sont formulés parmi les universités qui ont encore des places et dont vous remplissez les conditions d’accès. S’il n’en reste aucune, vous recevez la place libre dont les conditions d’accès sont les plus proches de votre profil. Si vous n’atteignez pas un seuil éliminatoire, vous passez après tous les autres étudiants, sur une place restée libre. La page « Mon résultat » détaille chaque tour.",
  },
  {
    question: "Les partenariats avec ces universités sont-ils réels ?",
    answer:
      "Non. Les universités et les informations qui les décrivent sont réelles et sourcées, mais ECCSYS est une école fictive et les accords d’échange n’existent pas. Les places, les seuils et les périodes sont fictifs.",
  },
  {
    question: "Comment créer un compte ?",
    answer:
      "Il n’y a pas d’inscription : les comptes étudiants sont fictifs et créés automatiquement pour le projet. Connectez-vous avec les identifiants fournis par l’équipe.",
  },
]

export const GLOSSARY = [
  { term: "Affectation", definition: "Université attribuée à un étudiant à l’issue d’une simulation publiée." },
  { term: "Boston", definition: "Algorithme d’acceptation immédiate : à l’étape k, chaque université remplit définitivement ses places avec les étudiants qui l’ont classée en k-ième vœu. Il favorise les premiers vœux mais peut laisser des paires bloquantes." },
  { term: "Critère", definition: "Donnée d’un étudiant prise en compte dans le score : GPA, score d’anglais, vie associative, ou critère ajouté par l’administration (absences, projet personnel…)." },
  { term: "Départage", definition: "Règle appliquée quand deux candidats ont le même score : un critère est comparé (par exemple le GPA le plus élevé l’emporte)." },
  { term: "ECTS", definition: "European Credit Transfer System : système européen de crédits, qui mesure la charge de travail d’un module. Un semestre à temps plein représente 30 crédits ECTS." },
  { term: "Gale-Shapley", definition: "Algorithme d’acceptation différée, ou « mariage stable » : les étudiants postulent dans l’ordre de leurs vœux et chaque université garde provisoirement ses meilleurs candidats. Le résultat est stable." },
  { term: "GPA", definition: "Grade Point Average : moyenne des notes, ici sur 4." },
  { term: "Graine (seed)", definition: "Nombre qui fixe le hasard d’une génération ou d’une simulation : avec la même graine et les mêmes données, on obtient exactement le même résultat." },
  { term: "IELTS", definition: "Test d’anglais noté de 0 à 9 par demi-points." },
  { term: "Paire bloquante", definition: "Un étudiant et une université qui se préféreraient mutuellement à leur affectation actuelle. Une affectation sans paire bloquante est stable." },
  { term: "Publication", definition: "Choix de la simulation dont les résultats sont montrés aux étudiants. Elle verrouille les vœux." },
  { term: "Répartition sur les places restantes", definition: "Tour qui suit les tours de vœux : les étudiants qui n’ont plus aucun vœu possible reçoivent, dans l’ordre de leur score, la place libre dont les conditions d’accès sont les plus proches de leur profil, même s’ils ne les remplissent pas toutes." },
  { term: "Score", definition: "Note calculée pour chaque étudiant à partir des critères et des règles ; elle classe les candidats d’une même université." },
  { term: "Seuil éliminatoire", definition: "Valeur minimale (ou maximale) d’un critère en dessous (ou au-dessus) de laquelle un étudiant est écarté de ses vœux. Il est placé tout à la fin de la simulation, sur une place restée libre." },
  { term: "Simulation", definition: "Calcul d’une affectation avec un algorithme et une configuration de règles. L’administration lance ses tours un par un, jusqu’à ce que chaque étudiant soit affecté. Elle peut être comparée, rejouée, puis publiée une fois tous ses tours lancés." },
  { term: "Stabilité", definition: "Propriété d’une affectation sans paire bloquante : personne n’a intérêt à « échanger » hors des règles." },
  { term: "Taux de demande", definition: "Nombre de premiers vœux reçus par une université divisé par son nombre de places. Au-delà de 1, elle est surdemandée." },
  { term: "TOEIC", definition: "Test d’anglais noté de 10 à 990." },
  { term: "Tour d’affectation", definition: "Étape d’une simulation, lancée par l’administration. Le tour 1 porte sur les vœux des étudiants ; les tours suivants, sur de nouveaux vœux parmi les universités qui ont encore des places ; puis les étudiants restants, et enfin ceux écartés par un seuil éliminatoire, sont répartis sur les places libres." },
  { term: "Vœu", definition: "Université choisie par un étudiant. Chaque étudiant classe 5 vœux, du plus au moins souhaité." },
]
