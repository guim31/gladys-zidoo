# Zidoo

Suivez et pilotez vos lecteurs multimédia **Zidoo** (Z9X, Z10, Z1000, UHD3000, UHD5000, UHD8000…) depuis Gladys, sur
votre réseau local, par l'API de contrôle Zidoo : lecture en cours, marche/arrêt avec réveil par le réseau, touches
de télécommande, scènes au début ou à la fin d'un film ou d'une musique.

> Développée sans le matériel, d'après la documentation de l'API Zidoo : vos retours sont les bienvenus sur le
> forum Gladys.

## Ce que vous obtenez

Un appareil par lecteur, avec :

- **Marche** : allumé / éteint. Éteindre met le lecteur en veille (ou l'arrête complètement, voir la
  configuration) ; allumer le réveille par Wake-on-LAN, via Gladys, et par la touche marche s'il répond encore.
- **Activité** : lecture d'une vidéo, lecture de musique, aucune lecture, ou éteint (ne répond pas).
- **Lecteur de musique de Gladys 5.3** : lecture (lecture, pause, arrêt), titre, artiste, album, durée et position
  (déplacement), pour le lecteur vidéo comme pour le lecteur de musique du Zidoo. La boîte « Musique » du tableau de
  bord l'affiche comme n'importe quel lecteur.
- **Touches de télécommande** en boutons : lecture, pause, stop, précédent, suivant, retour rapide, avance rapide,
  flèches, OK, retour, menu, menu contextuel, volume +, volume − et muet.

Les lecteurs sont lus toutes les 5 secondes (réglable) ; seul ce qui change est envoyé à Gladys.

## Configuration

1. Sur chaque lecteur, relevez son adresse IP dans **Paramètres → Réseau** et, idéalement, réservez-la dans votre
   box (DHCP).
2. Dans Gladys, ouvrez la **Configuration** de l'intégration et saisissez l'adresse de trois lecteurs au plus. Le
   port est 9529, celui de l'API Zidoo ; ne saisissez `adresse:port` que si le vôtre diffère.
3. L'**adresse MAC** est facultative : l'intégration la lit sur le lecteur la première fois qu'il répond et la
   garde. Saisissez-la si le lecteur est éteint au moment du réglage. Le réveil par le réseau ne fonctionne qu'en
   filaire, et doit être autorisé dans les paramètres du lecteur sur certains modèles.
4. Choisissez l'**intervalle de lecture**, ce que fait l'**extinction** (veille ou arrêt complet) et la **langue des
   noms** (fonctionnalités, textes), puis enregistrez. Cliquez sur **Tester les lecteurs**.
5. Dans **Découverte**, ajoutez les lecteurs à Gladys.

Rien à activer ni de compte : l'API ne demande pas de mot de passe. À l'installation, Gladys vous demande
d'autoriser le **réveil par le réseau** : le paquet magique est envoyé par Gladys, le conteneur de l'intégration ne
peut pas diffuser sur votre réseau.

## Actions

- **Tester les lecteurs** : demande à chaque lecteur configuré son modèle et son firmware, ou indique ceux qui ne
  répondent pas.

## Scènes

Déclencheurs :

- **Lecture démarrée** : le lecteur lance une vidéo ou une musique, ou passe à la suivante. Filtre par lecteur et
  par média (vidéo, musique). Variables : titre, média, nom du lecteur.
- **Lecture terminée** : le lecteur quitte la lecture (fin, arrêt, retour au menu, extinction). Mêmes filtres et
  variables.

Actions :

- **Appuyer sur une touche** : envoie une touche de la télécommande Zidoo (allumer par le réseau, veille, arrêt,
  accueil, sous-titres, piste audio, touches de couleur, application Films ou Musique…).
- **Ouvrir une application** : ouvre une application Android installée sur le lecteur d'après son nom de paquet,
  par exemple `com.netflix.ninja` pour Netflix.

## Tableau de bord

Le widget **Zidoo** affiche ce que lit le lecteur, la position, et quatre boutons par priorité : lecture/pause et
stop pendant une lecture, puis volume − et volume +, puis marche. Les boutons de volume et de marche peuvent être
masqués dans les réglages du widget.

## Limites

- L'API ne donne pas de niveau de volume pour le lecteur vidéo : volume et muet sont des touches, pas un curseur.
- Ni affiche, ni navigation dans la médiathèque, ni recherche, ni lecture d'un fichier depuis Gladys.
- L'état d'une application de streaming (Netflix, YouTube…) n'est pas remonté : seuls les lecteurs vidéo et
  musique du Zidoo le sont.
- Le lecteur ne prévient de rien : les changements se voient à la lecture suivante.
- Les lecteurs protégés par un mot de passe (authentification de l'API) ne sont pas gérés.

## Dépannage

- **Éteint (ne répond pas)** : le lecteur est éteint, en veille, débranché, ou son adresse a changé. Vérifiez-la
  dans **Paramètres → Réseau** et dans la configuration.
- **Allumer ne fait rien** : vérifiez l'adresse MAC (celle du port filaire), que le lecteur est en filaire et que
  le réveil par le réseau est autorisé dans ses paramètres. Les anciens modèles (Z9S) ne se réveillent pas par le
  réseau.
- **« Adresse MAC inconnue »** : le lecteur n'a jamais répondu depuis le démarrage de l'intégration : saisissez son
  adresse MAC dans la configuration.
- **Une touche ne fait rien** : certaines touches n'agissent que sur certains écrans ou modèles.
- Plus de détails dans les journaux : démarrez l'intégration avec `LOG_LEVEL=debug`.
