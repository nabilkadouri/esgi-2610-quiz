# Quiz App : conteneurisation et CI/CD

[![CI](https://github.com/nabilkadouri/esgi-2610-quiz/actions/workflows/ci.yml/badge.svg?branch=main)](https://github.com/nabilkadouri/esgi-2610-quiz/actions/workflows/ci.yml)
[![Tests](https://github.com/nabilkadouri/esgi-2610-quiz/actions/workflows/tests.yml/badge.svg?branch=main)](https://github.com/nabilkadouri/esgi-2610-quiz/actions/workflows/tests.yml)

Conteneurisation d'une API de quiz avec Docker, et automatisation de ses tests, de sa compilation et de sa publication avec GitHub Actions.

> **Projet étudiant** réalisé par Nabil Kadouri dans le cadre du cours **DevOps avancé** du Master Architecture Logicielle, à l'ESGI Lyon (2026).
> L'application de départ est fournie par Aurélien Leygues, intervenant du module : [aleygues/esgi-2610-quiz](https://github.com/aleygues/esgi-2610-quiz).

## Sommaire

- [Objectifs](#objectifs)
- [Architecture](#architecture)
- [Installation](#installation)
- [Utiliser l'API](#utiliser-lapi)
- [Tests et qualité](#tests-et-qualité)
- [Automatisation](#automatisation)
- [Lancer l'image publiée](#lancer-limage-publiée)
- [Contribuer](#contribuer)
- [Dépannage](#dépannage)
- [Limites et améliorations](#limites-et-améliorations)

## Objectifs

- Obtenir le **même environnement** sur toutes les machines, sans installer Node.js ni PostgreSQL.
- Lancer toute l'application avec **une seule commande**.
- **Vérifier automatiquement** chaque modification du code.
- Publier des images **versionnées**, pour savoir ce qui tourne et pouvoir revenir en arrière.

## Architecture

```mermaid
flowchart LR
    U[Navigateur ou Bruno] -->|port 3000| API
    U -->|port 8080| ADM
    subgraph net1["Réseau Docker net1"]
        API[api<br/>Node.js, Express] -->|db:5432| DB[(db<br/>PostgreSQL)]
        ADM[adminer] -->|db:5432| DB
    end
    DB --- V[/volume db-data/]
```

| Service | Rôle | Accès depuis la machine |
|---|---|---|
| `api` | API REST du quiz | http://localhost:3000 |
| `db` | Base de données PostgreSQL | Aucun, réseau interne seulement |
| `adminer` | Interface web pour consulter la base | http://localhost:8080 |

**Technologies :** TypeScript, Express, TypeORM, PostgreSQL, Docker, Docker Compose, GitHub Actions, GitHub Container Registry, Bruno, ESLint, semantic-release.

### Organisation du dépôt

```
.
├── .github/workflows/
│   ├── ci.yml              # Compilation, lint, publication et version
│   └── tests.yml           # Tests de l'API
├── api/                    # Code de l'API et son Dockerfile
├── bruno/                  # Requêtes et tests de l'API
├── web/                    # Front React, non développé à ce stade
├── compose.yml             # Environnement de développement
├── compose.test.yml        # Environnement de test
└── compose.prod.yml        # Lancement de l'image publiée
```

## Installation

### Prérequis

- [Git](https://git-scm.com/)
- [Docker](https://docs.docker.com/get-docker/) avec Docker Compose (inclus dans Docker Desktop)
- [Node.js](https://nodejs.org/), uniquement pour lancer les tests Bruno ou le lint hors de Docker

Les ports `3000` et `8080` doivent être libres.

### Démarrage

```bash
git clone https://github.com/nabilkadouri/esgi-2610-quiz.git
cd esgi-2610-quiz
docker compose up -d --build
```

Vérifier que tout fonctionne :

```bash
docker compose ps         # db doit être "healthy"
docker compose logs api   # doit afficher "Server started on port 3000"
```

L'API répond ensuite sur http://localhost:3000.

L'API attend que PostgreSQL soit prêt avant de démarrer, et les tables sont créées automatiquement. En développement, toute modification dans `api/src` recharge l'API.

### Consulter la base

Ouvrir http://localhost:8080 et se connecter avec :

| Champ | Valeur |
|---|---|
| Système | PostgreSQL |
| Serveur | `db` |
| Utilisateur | `postgres` |
| Mot de passe | `example` |
| Base de données | `postgres` |

### Arrêt

```bash
docker compose down       # supprime les conteneurs, conserve les données
docker compose down -v    # supprime aussi les données
```

## Utiliser l'API

| Méthode | Route | Description | Authentification |
|---|---|---|---|
| `POST` | `/api/users` | Créer un compte | Non |
| `POST` | `/api/users/tokens` | Se connecter et obtenir un jeton JWT | Non |
| `DELETE` | `/api/users/tokens` | Se déconnecter (efface le cookie) | Non |
| `POST` | `/api/quizzes` | Créer un quiz (`title`, de 5 à 255 caractères) | Oui |
| `POST` | `/api/medias` | Envoyer une image (champ `image`) | Oui |
| `GET` | `/api/medias/:id` | Récupérer une image | Oui |
| `DELETE` | `/api/medias/:id` | Supprimer une de ses images | Oui |

Exemple dans un terminal Bash :

```bash
# 1. Créer un compte
curl -X POST http://localhost:3000/api/users \
  -H "Content-Type: application/json" \
  -d '{"email":"test@example.com","password":"Passw0rd!x"}'

# 2. Se connecter : la réponse contient le jeton
curl -X POST http://localhost:3000/api/users/tokens \
  -H "Content-Type: application/json" \
  -d '{"email":"test@example.com","password":"Passw0rd!x"}'

# 3. Créer un quiz avec ce jeton
curl -X POST http://localhost:3000/api/quizzes \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer <jeton>" \
  -d '{"title":"Mon premier quiz"}'
```

Le dossier `bruno/` peut aussi être ouvert dans l'application [Bruno](https://www.usebruno.com/), avec l'environnement `Local`.

## Tests et qualité

**Tests de l'API.** Bruno appelle l'API comme un vrai client et contrôle ses réponses : création de compte, connexion, création de quiz, et refus des cas invalides.

```bash
# Dans un environnement isolé, comme dans la CI
docker compose -f compose.test.yml up --build --exit-code-from bruno
docker compose -f compose.test.yml down

# Ou sur l'application déjà lancée
cd bruno
npx @usebruno/cli run --env Local
```

**Lint.** ESLint analyse le code sans l'exécuter :

```bash
docker compose exec api yarn lint
```

## Automatisation

### Du code à l'image publiée

```mermaid
flowchart LR
    A[Push sur une branche] --> T{Tests Bruno}
    T -->|échec| A
    T -->|succès| PR[Pull request<br/>fusionnée dans main]
    PR --> B[Compilation<br/>de l'image]
    B --> L{Lint}
    L -->|échec| A
    L -->|succès| P[Publication<br/>sur GHCR]
    P --> V[Calcul<br/>de la version]
```

| Workflow | Déclencheur | Rôle |
|---|---|---|
| [`tests.yml`](.github/workflows/tests.yml) | Push sur toutes les branches | Lance la base, l'API et les tests Bruno |
| [`ci.yml`](.github/workflows/ci.yml) | Push sur `main` et `dev` | Compile l'image, vérifie le code, publie l'image |

La branche `main` est **protégée** : une modification passe obligatoirement par une pull request, qui ne peut être fusionnée que si les tests réussissent.

### Images et versions

Les images sont publiées sur [GitHub Container Registry](https://github.com/nabilkadouri/esgi-2610-quiz/pkgs/container/quiz-api) : `ghcr.io/nabilkadouri/quiz-api`.

| Tag | Publié depuis | Usage |
|---|---|---|
| `latest` | `main` | Dernière image de la branche principale |
| SHA du commit | `main` | Retrouver l'image d'un commit précis |
| `1.0.1`, etc. | `main` | Version lisible et figée |
| `dev` | `dev` | Dernière image en cours de développement |

Le numéro de version est calculé par [semantic-release](https://semantic-release.gitbook.io/), à partir des messages de commit :

| Message de commit | Effet sur la version |
|---|---|
| `fix: ...` | Correctif : 1.0.0 → 1.0.1 |
| `feat: ...` | Mineure : 1.0.1 → 1.1.0 |
| `BREAKING CHANGE: ...` dans le corps du message | Majeure : 1.1.0 → 2.0.0 |
| `docs: ...`, `ci: ...`, `test: ...` | Aucune nouvelle version |

## Lancer l'image publiée

`compose.prod.yml` télécharge l'image produite par la CI au lieu de la compiler :

```bash
docker compose down
docker compose -f compose.prod.yml pull
docker compose -f compose.prod.yml up -d
```

Relancer les deux dernières commandes pour passer à une version plus récente.

Pour **revenir à une version précédente**, remplacer `latest` par un numéro de version ou un SHA dans `compose.prod.yml`, puis relancer `up -d`. La base de données, elle, n'est pas restaurée.

## Contribuer

1. Créer une branche : `git switch -c ma-branche`
2. Modifier le code et lancer les tests en local.
3. Commiter avec un préfixe adapté : `git commit -m "feat: ma fonctionnalité"`
4. Pousser : `git push -u origin ma-branche`
5. Ouvrir une pull request vers `main` et attendre que les tests réussissent.
6. Fusionner : la publication et la version sont automatiques.

## Dépannage

| Problème | Solution |
|---|---|
| `failed to connect to the docker API` | Démarrer Docker Desktop |
| `port is already allocated` | Arrêter le programme qui utilise le port `3000` ou `8080` |
| `could not translate host name "db"` | Vérifier que les services sont sur le même réseau (`net1`) |
| Une nouvelle dépendance n'est pas trouvée | Reconstruire l'image : `docker compose up -d --build` |

## Limites et améliorations

Ce projet a un but pédagogique et n'est **pas prêt pour une vraie production**.

- **Déploiement continu :** la mise à jour de l'application reste manuelle. Prochaine étape : Watchtower, qui détecte les nouvelles images et relance l'API.
- **Secrets :** le mot de passe de la base est écrit dans le code, et l'API utilise une clé JWT par défaut si `JWT_SECRET` n'est pas définie.
- **Image :** elle contient les outils de développement et lance `yarn dev`. Un build en plusieurs étapes la rendrait plus légère.
- **Publication :** les workflows de test et de publication sont indépendants. L'image `dev` peut donc être publiée même si un test échoue.
- **Images envoyées à l'API :** elles ne sont pas enregistrées dans un volume et disparaissent avec le conteneur.
- **Schéma de la base :** il est synchronisé automatiquement par TypeORM. Des migrations seraient nécessaires en production.
