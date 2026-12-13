# Politique de confidentialité

Augmented PC Deck est un tableau de bord de bureau gratuit et open source. Cette page décrit ce que l'application fait avec tes données. Elle a été rédigée d'après le code du dépôt. Elle n'est pas un avis juridique.

## Ce qui reste sur ton ordinateur

- Les réglages (pages, tuiles, thèmes, raccourcis, villes, flux, adresses) sont enregistrés localement, dans le dossier de configuration de l'application.
- Aucun compte n'est créé auprès de l'éditeur. D'après le code, l'application n'envoie ni statistiques d'usage ni données de diagnostic.

## Services externes

L'application contacte un service seulement pour la fonction que tu actives. Chaque appel ne transmet que ce que cette fonction demande, mais ton adresse IP est visible par le service contacté, comme pour tout accès à internet.

| Fonction | Service | Données envoyées |
| --- | --- | --- |
| Météo | Open-Meteo (prévisions et recherche de ville) | Coordonnées ou nom de la ville choisie |
| Bourse | Yahoo Finance (cours) | Symboles des valeurs suivies |
| GitHub | API de GitHub | Ton jeton d'accès GitHub, pour lire tes notifications, pull requests et issues |
| Gmail | API de Google, lecture seule | Ton accès OAuth, pour afficher le nombre et l'aperçu de tes messages non lus |
| Agenda | API de Google Calendar, lecture seule | Ton accès OAuth, pour afficher tes prochains événements |
| Trello | API de Trello | Ta clé et ton jeton Trello, envoyés en paramètres de requête |
| Flux RSS | Les adresses de flux que tu as ajoutées | Une requête vers chaque flux |
| Tuile API personnalisée | L'adresse que tu as configurée | Une requête vers cette adresse |
| Test de latence | Adresse IP fixe `1.1.1.1` (Cloudflare), port 443 | Une simple connexion TCP, sans contenu |

## Jetons d'accès

Les jetons d'accès (GitHub, Google, Trello) sont enregistrés sur ton ordinateur et servent uniquement aux appels ci-dessus. Tu peux révoquer l'accès Google dans les paramètres de ton compte Google, le jeton GitHub dans les paramètres GitHub, et le jeton Trello dans les paramètres Trello.

## Notifications de Claude Code

L'application écoute en local, sur ta machine, les événements envoyés par Claude Code. Ils ne quittent pas ton ordinateur.

## Contact

Pour toute question : ouvre une issue sur le dépôt [GitHub](https://github.com/MartinVoron/augmented_pc_deck/issues).

_Dernière mise à jour : décembre 2026._
