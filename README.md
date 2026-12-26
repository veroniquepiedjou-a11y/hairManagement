# HairManager MVP

SaaS de réservation coiffure — Next.js App Router, TypeScript, Tailwind CSS et Supabase.

## Démarrage
1. Installer Node.js 20+ et Git.
2. `npm install`
3. Copier `.env.example` vers `.env.local`, puis renseigner les clés du projet Supabase.
4. Dans Supabase SQL Editor, exécuter dans l'ordre les fichiers de `supabase/migrations/` (001 à 006).
5. `npm run dev` puis ouvrir http://localhost:3000.

## Connexion Supabase
Créer un projet Supabase, récupérer Project URL et la clé anon/publishable depuis Project Settings > API. Ne jamais utiliser la clé `service_role` dans le navigateur.

## Rôles
À l'inscription, on choisit « client » ou « professionnel » (rôle CLIENT ou COIFFEUR). Le rôle ADMINISTRATEUR ne s'attribue que manuellement, en SQL.

## Fonctionnalités
- Salon, clients, agenda, prestations, paiements, tableau de bord, statistiques et rapports
- Équipe : droits (gérant ou coiffeur), horaires, jours de repos, affectation des rendez-vous
- Notifications dans l'application ; rappels WhatsApp, SMS ou e-mail préparés, envoyés à la main
- Espace client : réserver, déplacer, annuler selon le préavis du salon
- Abonnements et offres gérés à la main par l'administrateur, qui peut suspendre un salon (lecture seule)
- Assistance, export CSV, journal des opérations

## Limites connues
- Pas d'envoi automatique de SMS, e-mail ou WhatsApp (prestataire à choisir).
- Pas de paiement en ligne ni de suspension automatique à l'échéance.
- Les « évolutions futures » (section 12 du cahier des charges) ne sont pas développées.

## À vérifier avant production
- Tester tous les parcours avec de vrais comptes, sur téléphone et ordinateur.
- Laisser la confirmation d'e-mail activée dans Supabase : le rattachement des employés en dépend.
- Configurer l'URL du site et le SMTP.
- Prévoir les sauvegardes et l'information des clients sur leurs données personnelles.
