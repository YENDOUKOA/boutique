# Boutique CI (React + TypeScript + Tailwind + Supabase)

## Démarrage
1. Copiez `.env.example` en `.env.local` et renseignez vos clés (Supabase + numéro WhatsApp du vendeur).
2. `npm install` puis `npm run dev`, et ouvrez l'adresse affichée.

## Partie client (état actuel)
- **Inscription / Connexion** : fenêtre avec deux onglets. Une fois connecté, les boutons disparaissent et sont remplacés par les **initiales** du client (menu : nom, téléphone, déconnexion).
- **Catalogue** : cartes produit, choix de la taille/couleur, alerte « Plus que N en stock », filtres par catégorie.
- **Panier** (tiroir) : quantités, localité et frais de livraison, total, **commande par WhatsApp** (message complet prérempli).
- Un visiteur qui clique « Ajouter au panier » est invité à s'inscrire, puis l'article est ajouté automatiquement.

## ⚠️ Authentification provisoire
`src/features/auth/AuthContext.tsx` garde les comptes **dans le navigateur** (sans code de vérification, aucune sécurité).
Le panier est aussi local. C'est volontaire pour construire l'interface avant l'authentification réelle.
Pour passer à Supabase (OTP SMS/e-mail), seuls `AuthContext.tsx` et `CartContext.tsx` sont à remplacer.
Les fonctions `addToCart` et `createOrderRpc` de `src/lib/shop.ts` sont conservées pour ce moment.
