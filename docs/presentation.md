# Présentation d'Augmented PC Deck

Toute l'application en images, écran par écran. Pour l'installer, voir le
[guide d'installation](installation.md) ; pour la liste des fonctions, le [README](../README.md).

![Démonstration de 20 secondes : pages, thèmes et encoche](video/demo.gif)

[Voir la vidéo en MP4](video/demo.mp4)

Sommaire :

1. [Le tableau de bord](#1-le-tableau-de-bord)
2. [Apparence](#2-apparence)
3. [Pages et rail](#3-pages-et-rail)
4. [Les tuiles](#4-les-tuiles)
5. [L'encoche au bord de l'écran](#5-lencoche-au-bord-de-lécran)
6. [Paramètres](#6-paramètres)
7. [Comptes connectés](#7-comptes-connectés)

## 1. Le tableau de bord

La fenêtre s'ouvre sur la page d'accueil. Les tuiles se rangent dans une grille de cases ;
le rail, à gauche, mène aux autres pages, au mode édition (**Disposition**) et aux
**Paramètres**. En haut à droite : le bouton qui ancre la fenêtre en encoche, puis les trois
ronds pour réduire, agrandir et fermer.

![Page d'accueil au thème Verre macOS](images/accueil.png)

## 2. Apparence

Trois thèmes : Verre macOS (au-dessus), Sombre et Clair. « Comme Windows » choisit entre
Sombre et Clair d'après le réglage du système. Les sous-pages **Tuiles** et **Boutons**
ajoutent des réglages par-dessus le thème, et les **préréglages** gardent un ensemble de
réglages sous un nom.

![Thème Sombre](images/theme-sombre.png)

![Thème Clair](images/theme-clair.png)

## 3. Pages et rail

Chaque page a ses propres tuiles. Ici, une page « Travail » (GitHub, Gmail, Claude, outils,
minuteur de concentration) et une page « Détente » (musique, météo, horloge avec secondes).

![Page Travail](images/page-travail.png)

![Page Détente](images/page-detente.png)

**Disposition** passe en mode édition : changer la taille d'une tuile, la déplacer, la
supprimer, en ajouter une, et renommer, déplacer ou supprimer la page. Une page pleine
refuse une nouvelle tuile.

![Mode édition](images/pages-edition.png)

En mode édition, le bouton « + » du rail crée une page, vide ou à partir d'un modèle.

![Fenêtre Nouvelle page avec les modèles](images/nouvelle-page.png)

## 4. Les tuiles

**Raccourcis** : un programme, un fichier, un dossier ou un site, avec ses arguments et
une icône au choix.

![Modifier un raccourci](images/raccourcis-modifier.png)

**Processeur et mémoire** : l'usage de la machine, et la liste des processus pour en
arrêter un.

![Liste des processus](images/processus-liste.png)

**Minuteurs** : comptes à rebours, chronomètre et Pomodoro (travail et pauses).

![Onglet Pomodoro](images/pomodoro.png)

**Musique** : le morceau en cours (Spotify, navigateur, VLC…), avec la lecture, la pause et
les morceaux suivant et précédent.

![Tuile Musique](images/musique-controles.png)

**Météo** : la ville se choisit en mode édition, par son nom.

![Choix de la ville de la météo](images/meteo-ville.png)

Les tuiles **Horloge**, **Tâches**, **GitHub**, **Gmail** et **Claude** sont visibles sur
les pages plus haut.

## 5. L'encoche au bord de l'écran

Ancrée, la fenêtre devient une petite encoche noire collée au bord de l'écran. Repliée, elle
montre ce qui se passe : ici, le morceau en cours.

![Encoche repliée en haut de l'écran](images/encoche-top-repliee.png)

Au survol de la souris, elle s'ouvre sur la **Page notch**, sans rail. Échap ou le raccourci
global (Ctrl+Alt+Espace) la replient ; un clic dessus rouvre la fenêtre normale ; on la
glisse vers un autre bord pour l'y ancrer.

![Encoche ouverte en haut de l'écran](images/encoche-top-ouverte.png)

Contre un bord gauche ou droit, elle tient debout, sur deux colonnes de tuiles.

![Encoche repliée à gauche](images/encoche-left-repliee.png)

![Encoche ouverte à gauche](images/encoche-left-ouverte.png)

## 6. Paramètres

**Général** : notifications, fenêtre (premier plan, plein écran, format de taille) et
raccourci global.

![Paramètres généraux](images/parametres-general.png)

Plus bas : le format de la fenêtre et celui du panneau de l'encoche (Petit, Moyen, Grand
ou Personnalisé, avec un aperçu de la grille), le bord d'ancrage, l'aspect de l'encoche
repliée, puis le lancement à l'ouverture de la session.

![Formats de taille et réglages de l'encoche](images/parametres-formats.png)

**Apparence** : le thème et le flou des tuiles du thème Verre macOS.

![Paramètres d'apparence](images/parametres-apparence.png)

Les sous-pages Tuiles et Boutons, puis les préréglages.

![Sous-page Tuiles](images/parametres-apparence-tuiles.png)

![Sous-page Boutons](images/parametres-apparence-boutons.png)

## 7. Comptes connectés

**GitHub** : un jeton personnel, gardé dans le coffre du système.

![Connexion à GitHub](images/github-connexion.png)

**Gmail** : un identifiant OAuth créé une fois dans la console Google Cloud (voir
[le guide Gmail](gmail-oauth.md)).

![Connexion à Gmail](images/gmail-connexion.png)

**Claude** : un petit serveur local reçoit les notifications de Claude Code, par un script
de hook (voir [le guide Claude](claude-hook.md)).

![Paramètres de Claude](images/claude-parametres.png)

---

Ces visuels sont produits par `npm run visuels` (script `scripts/visuels/`), à partir de
l'interface et de données de démonstration : rien ne vient d'un vrai compte.
