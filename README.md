# HairManager MVP

SaaS de réservation coiffure — Next.js App Router, TypeScript, Tailwind CSS et Supabase.

## Démarrage
1. Installer Node.js 20+ et Git.
2. `npm install`
3. Copier `.env.example` vers `.env.local`, puis renseigner les clés du projet Supabase.
4. Dans Supabase SQL Editor, exécuter `supabase/migrations/001_init.sql`.
5. `npm run dev` puis ouvrir http://localhost:3000.

## Connexion Supabase
Créer un projet Supabase, récupérer Project URL et la clé anon/publishable depuis Project Settings > API. Ne jamais utiliser la clé `service_role` dans le navigateur.

## Rôles
L'inscription publique crée toujours un profil CLIENT. Les rôles COIFFEUR et ADMINISTRATEUR doivent être attribués par une procédure administrative sûre (SQL/console), jamais par le formulaire public.

## MVP inclus dans ce starter
- Auth Supabase email/password, connexion et inscription
- Redirection vers dashboard selon rôle
- Dashboard client avec formulaire de demande de rendez-vous et détails coiffure
- Dashboard professionnel pour afficher et mettre à jour ses demandes
- Dashboard admin avec aperçu des profils et rendez-vous (policies RLS à compléter pour accès admin sécurisé)
- Tables et règles RLS initiales, stockage privé d'images d'inspiration

## À compléter avant production
- Configurer les politiques admin via une fonction/claim sécurisée et testée.
- Ajouter calendrier de disponibilités, vérification anti-chevauchement côté serveur (transaction/contrainte), annulations avec règles, notifications.
- Configurer confirmation d'e-mail, SMTP, politique de stockage et domaine dans Supabase.
- Tester les workflows avec trois comptes et vérifier toutes les policies RLS.
- Déployer en connectant le dépôt GitHub à Vercel et ajouter les variables d'environnement.

Ce dépôt est une base de développement, pas une déclaration de mise en production ou de sécurité auditée.
