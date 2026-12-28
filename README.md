# prime-refract

Envoie à [Refract](https://getrefract.app) ce que vous regardez sur Prime Video (primevideo.com) dans Brave ou Chrome.
*Sends what you watch on primevideo.com to Refract.*

- Position de reprise à la pause, à la fermeture ou au changement d'épisode.
- « Vu » à 90 %. Il faut 1 minute de lecture réelle pour une position, 2 minutes pour « vu ».
- L'extension envoie seulement : la reprise dans Prime Video est gérée par Prime.

## Rattraper ce qui a été vu ailleurs

Icône, « Importer l'historique » : sur la page d'historique de Prime, préparez l'import, cochez ce que vous avez terminé et envoyez.
Rien n'est coché d'avance, car l'historique contient aussi les épisodes à peine commencés.

## Installation

`brave://extensions`, mode développeur, « Charger l'extension non empaquetée », choisir ce dossier.
La page des réglages s'ouvre : choisissez la langue et saisissez vos clés Refract et TMDB, puis rechargez Prime Video.

Les clés sont gardées dans le stockage de l'extension, non chiffré par le trousseau du Mac.

## Limites

- Le titre n'est lu que lorsque les commandes du lecteur sont affichées. Si besoin, l'extension les fait apparaître un instant au début d'une vidéo.
- Une série dont l'épisode n'est pas compris n'est pas envoyée.
- Prime Video peut changer sa page à tout moment.

## Développement

`node --test`

This product uses the TMDB API but is not endorsed or certified by TMDB. Not affiliated with Amazon or Refract.
