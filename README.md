<p align="center"><img src="public/logorunapp.png" alt="RunApp" width="96" /></p>

# RunApp — front

Plan d'entraînement de course à pied personnalisé : 5 km, 10 km, semi ou marathon, calculé à partir de ta VMA, de tes jours disponibles et de ton objectif.

**🔗 Site en ligne : https://runapp-plan.vercel.app**

> Le backend est hébergé en offre gratuite : après quelques minutes sans visite, la première requête peut prendre 30 à 50 s (réveil du serveur).

Backend : [running-app-back](https://github.com/Victor78600/running-app-back)

## Fonctionnalités

- **Inscription guidée** en deux parcours : préparer une course (date et temps visé) ou progresser sur une distance.
- **Estimation de la VMA** à partir d'un temps de référence, d'une VMA connue ou d'un test demi-Cooper ; le niveau en est déduit.
- **Plan généré automatiquement** : blocs de 13 semaines (développement, spécifique, affûtage), récupération après la course, puis blocs d'amélioration. Allures et durées adaptées à la VMA et au temps visé.
- **Calendrier de la semaine** : bandeau de 7 jours, carte de la séance du jour, liste des séances de la semaine.
- **Séances faites** : marquer une séance comme faite (semaine en cours uniquement) avec un ressenti de 1 à 5.
- **Ma progression** : régularité sur 8 semaines, série de semaines réussies, ressenti moyen et évolution de la VMA.
- **Préférences modifiables** : la VMA, le niveau et le temps visé se recalculent entre eux.
- Interface responsive (mobile d'abord), thème sombre.

## Stack

React 19 · TypeScript · Vite · React Router · Axios · Tailwind CSS — déployé sur Vercel.

## Lancer le projet en local

Prérequis : Node.js 20+ et le [backend](https://github.com/Victor78600/running-app-back) lancé en local.

```bash
npm install
```

Le fichier `.env` du dépôt pointe déjà vers le backend local :

```env
VITE_BACKEND_URL=http://localhost:5005/api
```

```bash
npm run dev      # serveur de développement (http://localhost:5173)
npm run build    # vérification TypeScript + build de production dans dist/
npm run lint     # ESLint
```

## Structure

```
src/
├── algorythm/generate_plan.tsx   # génération du plan + calendrier (TrainingApp)
├── pages/                        # accueil, inscription, connexion, profil, préférences
├── components/                   # navbar, saisie de durée, séance faite, progression…
├── context/AuthContext.tsx       # utilisateur connecté (useAuth)
├── hooks/useWorkouts.ts          # séances faites (lecture / enregistrement)
├── service/Service.ts            # client Axios (token ajouté automatiquement)
└── utils/                        # calculs VMA, dates, progression
```

## Déploiement

Hébergé sur **Vercel** : chaque `git push` sur `main` redéploie le site.

- Variable d'environnement : `VITE_BACKEND_URL` = adresse du backend suivie de `/api`.
- `vercel.json` renvoie toutes les routes vers `index.html` (navigation gérée par React Router).
