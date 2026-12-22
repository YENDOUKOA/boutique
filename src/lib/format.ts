/** Francs CFA : entiers, espace pour les milliers. 21000 -> "21 000 FCFA". */
export const fcfa = (n: number) =>
  `${new Intl.NumberFormat('fr-FR').format(Math.round(n)).replace(/[\u202f\u00a0]/g, ' ')} FCFA`
