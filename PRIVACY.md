# Politique de confidentialité

Augmented PC Deck est un tableau de bord de bureau gratuit et open source. Cette page décrit ce que l'application fait avec tes données. Elle a été rédigée d'après le code du dépôt. Elle n'est pas un avis juridique.

## Ce qui reste sur ton ordinateur

- Les réglages (pages, tuiles, thèmes, raccourcis, villes) sont enregistrés localement, dans le dossier de configuration de l'application.
- Aucun compte n'est créé auprès de l'éditeur, et l'application ne collecte pas de statistiques d'usage ni de données de diagnostic.

## Services externes

L'application contacte un service seulement pour la fonction que tu actives. Chacun reçoit ce qui est nécessaire à cette fonction, et rien d'autre.

| Fonction | Service | Données envoyées |
| --- | --- | --- |
| Météo | Open-Meteo (prévisions et recherche de ville) | Coordonnées ou nom de la ville choisie |
| Bourse | Yahoo Finance (cours) | Symboles des valeurs suivies |
| GitHub | API de GitHub | Ton jeton d'accès GitHub, pour lire tes notifications, pull requests et issues |
| Gmail | API de Google, lecture seule | Ton accès OAuth, pour afficher le nombre et l'aperçu de tes messages non lus |
| Agenda | API de Google Calendar, lecture seule | Ton accès OAuth, pour afficher tes prochains événements |

## Jetons d'accès

Les jetons d'accès (GitHub, Google) sont enregistrés sur ton ordinateur et servent uniquement aux appels ci-dessus. Tu peux les supprimer à tout moment depuis les réglages de l'application. Tu peux aussi révoquer l'accès Google dans les paramètres de ton compte Google, et le jeton GitHub dans les paramètres GitHub.

## Notifications de Claude Code

L'application écoute en local, sur ta machine, les événements envoyés par Claude Code. Ils ne quittent pas ton ordinateur.

## Contact

Pour toute question : ouvre une issue sur le dépôt [GitHub](https://github.com/MartinVoron/augmented_pc_deck/issues).

_Dernière mise à jour : décembre 2026._
