# Prime for Refract

**[Read in English](README.md)**

Envoie à [Refract](https://getrefract.app) ce que vous regardez sur Prime Video (primevideo.com), depuis Brave ou Chrome.

Outil non officiel pour Prime Video, fonctionne avec Refract. Sans lien avec Amazon ni Refract.

- Position de reprise à la pause, à la fermeture ou au changement d'épisode.
- « Vu » à 90 %. Il faut 1 minute de lecture réelle pour une position, 2 minutes pour « vu ».
- Finir plus tard les dernières minutes d'un film ne le compte pas deux fois.
- Si Refract ou TMDB refuse votre clé, la fenêtre de l'icône le dit. Les envois sont gardés et partent dès que vous la changez.
- Envoi seulement : la reprise dans Prime Video est gérée par Prime.
- Rattrapage de ce qui a été vu ailleurs, télé comprise, depuis votre historique Prime.
- Interface en français ou en anglais. Rien d'autre à installer que l'extension.

![La fenêtre de l'extension pendant la lecture](docs/popup.fr.png)

## Installation

1. Téléchargez la [dernière version](https://github.com/2803media/prime-refract/releases/latest) (Source code, zip) et décompressez-la dans un dossier que vous garderez.
2. Ouvrez `brave://extensions` (ou `chrome://extensions`), activez le mode développeur, cliquez sur « Charger l'extension non empaquetée » et choisissez le dossier.
3. La page des réglages s'ouvre : choisissez la langue, saisissez vos deux clés, puis rechargez Prime Video.

### Les clés

- **Refract** : Paramètres, Connexions, Clés personnelles, « Créer une clé ». Activez seulement : voir ta bibliothèque et le statut de chaque titre, voir ce que tu as regardé et quand, marquer des épisodes et des films comme vus, voir ton profil public.
- **TMDB** : compte gratuit sur themoviedb.org, puis Paramètres, API. Elle sert à identifier les titres.

## Rattraper depuis l'historique

Icône, « Importer l'historique ». En bas à droite de la page d'historique de Prime, préparez l'import, cochez ce que vous avez vraiment terminé et envoyez.
Rien n'est coché d'avance : l'historique contient aussi les épisodes à peine commencés. Faites défiler la page pour remonter plus loin.

## Mise à jour

L'extension ne se met pas à jour toute seule. Quand une version sort, son icône affiche un point et sa fenêtre donne le lien.

1. Téléchargez « Source code (zip) » depuis la [dernière version](https://github.com/2803media/prime-refract/releases/latest) et décompressez-le.
2. Copiez le **contenu** du nouveau dossier dans votre dossier actuel, en remplaçant les fichiers.
3. Ouvrez `brave://extensions` (ou `chrome://extensions`) et cliquez sur la flèche circulaire de l'extension.
4. Rechargez la page Prime Video.

Gardez le même dossier : charger le nouveau comme une autre extension donne deux copies et redemande vos clés.
Si vous avez installé avec `git clone`, faites `git pull`, puis les étapes 3 et 4.

## Limites

- primevideo.com seulement, pas les pages vidéo d'amazon.*.
- Le titre n'est lisible que lorsque les commandes du lecteur sont affichées. L'extension les fait apparaître un instant si besoin.
- Une série dont l'épisode n'est pas compris n'est pas envoyée.
- Prime Video peut changer ses pages à tout moment.

## Confidentialité

Les clés sont gardées dans le stockage de l'extension (non chiffré par le trousseau du système). L'extension ne parle qu'à TMDB, à Refract et, une fois par jour, à GitHub pour chercher une nouvelle version. Aucune mesure d'audience.

## Développement

`node --test`

Ce produit utilise l'API TMDB sans être approuvé ni certifié par TMDB. Sans lien avec Amazon ni Refract.
