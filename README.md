# HairManager MVP

SaaS de réservation coiffure — Next.js App Router, TypeScript, Tailwind CSS et Supabase.

## Démarrage
1. Installer Node.js 20+ et Git.
2. `npm install`
3. Copier `.env.example` vers `.env.local`, puis renseigner les clés du projet Supabase.
4. Dans Supabase SQL Editor, exécuter dans l'ordre les fichiers de `supabase/migrations/` (001 à 005).
5. `npm run dev` puis ouvrir http://localhost:3000.

## Connexion Supabase
Créer un projet Supabase, récupérer Project URL et la clé anon/publishable depuis Project Settings > API. Ne jamais utiliser la clé `service_role` dans le navigateur.

## Rôles
À l'inscription, on choisit « client » ou « professionnel » (rôle CLIENT ou COIFFEUR). Le rôle ADMINISTRATEUR ne s'attribue que manuellement, en SQL.

## Fonctionnalités (MVP du cahier des charges)
- Profil du salon
- Fiches clients avec recherche, préférences soumises au consentement, historique et soldes
- Agenda jour / semaine / mois, sans double réservation
- Catalogue des prestations (prix, durée, catégorie, actif ou non)
- Prestations réalisées et paiements (espèces, Mobile Money, carte, autre), paiements partiels
- Tableau de bord : clients, rendez-vous, recettes, prestations les plus demandées
- Espace client : demande de rendez-vous et annulation
- Séparation des données entre salons par les règles RLS

## Pas encore réalisé
Employés, notifications et rappels, abonnements SaaS, administration complète, export des données, journalisation.

## À vérifier avant production
- Tester tous les parcours avec de vrais comptes, sur téléphone et ordinateur.
- Configurer l'URL du site, la confirmation d'e-mail et le SMTP dans Supabase.
- Prévoir les sauvegardes et l'information des clients sur leurs données personnelles.
