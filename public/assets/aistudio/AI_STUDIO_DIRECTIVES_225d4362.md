# Directives pour Google AI Studio — Interface graphique de Clipper (v3.11)

> **Comment utiliser ce fichier :** dans Google AI Studio → **Build** (création d'app), colle d'abord le **prompt de départ** (section 0), puis joins ce fichier en entier, `docs/openapi.json` et l'image de fond `bg_clipper.webp`. Construis écran par écran, dans l'ordre de la section 11. Ne laisse pas AI Studio inventer des fonctions : tout ce que l'interface peut faire est décrit ici.
>
> **v2 (25/11/2026)** : nouvelle navigation, écran d'**édition d'un clip**, **style des sous-titres**, **changement de cover**, **stats avec graphiques et filtres**. Les routes marquées 🆕 ne sont pas encore dans le moteur : l'interface doit déjà les utiliser (voir 4.3).
> **v2.1 (25/11/2026)** : menu en anglais (Create · Live · Gallery · Stats · ⚙ Settings) et **direction artistique « Vice City Glass »** (section 5) : glassmorphisme en relief façon Apple sur une image de fond de coucher de soleil.
> **v3.11 (20/12/2026)** : bouton « 🔁 Chercher d'autres clips » sur l'écran Projet (6.2) : `POST /api/projects/{id}/more`, nouveaux clips ajoutés à la suite (champ `round`, badge « 🆕 »).
>
> **v3.10 (20/12/2026)** : suppression d'un projet (6.2 et 6.3, onglet Projets) : `DELETE /api/projects/{id}` → Corbeille Windows, confirmation, 409 expliqué.
>
> **v3.9 (20/12/2026)** : cadrage (section 6.16) : mise en page « Image entière » (`blur`), curseurs taille de facecam / zone de jeu / zoom par clip et pour le créateur ; aperçu du cadreur (section 7) qui suit `cam_h`.
>
> **v3.8 (19/12/2026)** : réglages du lot Crilly (section 6.15) : champ « Consigne » et case « Sans watermark » à la création, badges `focus_match` et « repéré dans le texte », liste de noms bien écrits dans Réglages, interrupteur « Bruitages » sur un plan de ranking.
>
> **v3.7 (16/12/2026)** : **2 comptes** (section 6.14) : sélecteur de compte global (`GET /api/accounts`, `PUT /api/account`), tout l'écran suit le compte actif ; case « preset foot » à la création (`foot` dans `POST /api/projects`) ; mode `football` dans Trending ; badge `bcast`.
>
> **v3.6 (15/12/2026)** : **SEO TikTok** (section 6.13) : champs `search_phrase`, `series`, `series_n`, `pin_comment` d'un clip (`PATCH /clips/{n}`), requêtes `/api/searches`, vue « 🔥 < 24 h » dans Trending (`GET /api/trending?fresh=24`, `POST /api/trending {fresh: 24}`), `priority` à la création d'un projet.
> **v3.5 (09/12/2026)** : **story / carte d'actu** (section 6.12) : `POST /api/projects/{id}/story`, champs `segments` / `headline` / `layout: "news"` d'un clip, version `story` dans la file.
> **v3.4 (07/12/2026)** : rankings : `usable` / `fresh` / `published` par thème dans `GET /api/rank/themes` (6.10).
> **v3.3 (05/12/2026)** : **phrases de voix off rédigées par Claude** : `POST /api/projects/{id}/voice/write {only?, force?}` → tâche ; bouton dans 6.11.
> **v3.2 (05/12/2026)** : **vidéos à clipper pour les rankings** : mode `rank` dans « Ça buzze » (6.1.c) et dans l'écran Rankings (6.10) ; `POST /api/trending {mode:"rank", theme?, creator?, gta}`, champs `gaps`, `theme_counts`, `range`, `peaks`, `rank_score`, `why`.
> **v3.1 (05/12/2026)** : **enregistrer la voix off dans l'interface** (micro du navigateur, section 6.11, routes `/api/projects/{id}/clips/{n}/voice`).
> **v3.0 (05/12/2026)** : **Rankings par thème** (nouvel écran 6.10, routes `/api/rank/*` en 4.2 et 4.4) : thèmes des clips (`themes` dans `GET /api/clips` et `PATCH /clips/{n}`), Top 5 proposé par le moteur, réordonné ou modifié avant le rendu.
> **v2.9 (05/12/2026)** : **voix off de Maxence** (version transformée pour YouTube/Instagram) : `vo_text` / `vo_outro` dans `GET /api/clips` et `PATCH /api/projects/{id}/clips/{n}`, `files.tx` / `files.vo` / `files.vo_outro`, `version` dans `GET /api/stats/data` (4.4). **Côté moteur seulement pour l'instant** : l'enregistrement au micro se fait en ligne de commande (`clipper voice`) ; rien à construire tant que Maxence ne le demande pas.
> **v2.8 (05/12/2026)** : stats **Instagram** et **temps de visionnage** (via Buffer) : nouveaux champs `avg_watch`, `watch_pct`, `reach`, `shares`, `saves` dans `GET /api/stats/data` (4.4), carte et graphique de rétention dans Stats (6.7).
> **v2.7 (03/12/2026)** : **Twitch** : VOD Twitch dans Create (6.1.a), chaînes Twitch suivies et badge de plateforme dans « Ça buzze » (6.1.c, champ `platform`), live Twitch dans Live (6.6).
> **v2.6.2 (02/12/2026)** : « À publier maintenant » : choix des plateformes (`POST /api/buffer/post-now {key, platforms?}`, 6.9).
> **v2.6.1 (02/12/2026)** : filtre **Tout / Lives / Vidéos** dans « Ça buzze » (6.1.c) : `GET /api/trending?kind=all|live|video`, champs `type`, `counts` et `kind` dans la réponse.
> **v2.6 (02/12/2026)** : **tendances TikTok** (`/api/trends`, champ `trend` des clips, badge 📈, gestion dans 6.1.c) et format **Versus** « même moment, plusieurs streamers » (`/api/versus`, `/api/versus/suggest`, 6.3.a). `key`, `kind` et `trend` dans `GET /api/clips`.
> **v2.5 (01/12/2026)** : mode « audio d'abord » : option `media` dans Create (6.1.a), `media` dans `GET /api/projects` et `meta.media` dans `GET /api/projects/{id}`, badge et progression des sections (6.2).
> **v2.4 (30/11/2026)** : bande « Ça buzze en ce moment » dans Create (6.1.c, routes `/api/trending`). **v2.4.1 (01/12)** : sélecteur de thème « Mes chaînes » / « GTA 6 (tout YouTube US) » (`mode`).
> **v2.3 (29/11/2026)** : résultats marketing du 29/11 : hook 6 mots max en carte blanche (6.4), clips `reach` 12–20 s, clips recalés sur le pic (`retimed`), doublons (`dupe_of`), créateur facultatif pour un lien (6.1.a). Voir aussi « Fait » et « Espace disque » (`/api/buffer/done`, `/api/cleanup`).
> **v2.2 (26/11/2026)** : **toutes les routes 🆕 existent maintenant dans le moteur** (on garde le marquage pour l'historique ; le repli 4.3 ne sert plus qu'avec un ancien moteur). Le code de l'interface vit dans le repo séparé `MrFrozn/Clipper_APP_ai_studio`, cloné dans `ui/`. Précisions de format en 4.4.

---

## 0. Prompt de départ (à coller tel quel)

```
Build a desktop web app (React + TypeScript + Vite + Tailwind) called "Clipper".
It is ONLY a user interface for a local engine that already exists and runs on the user's PC
at http://127.0.0.1:8765. Every action goes through that engine's HTTP API, described in the
attached AI_STUDIO_DIRECTIVES.md and openapi.json. Do not call Gemini or any other external
service, no login, no database, no backend of your own, no mock data in the final build.
Routes marked 🆕 in the directives may not exist yet: handle a 404 as described in section 4.3.
Visual style: Apple-like 3D glassmorphism over the attached background image bg_clipper.webp
(put it in public/bg/), exactly as specified in section 5.
The sidebar labels are in English; the rest of the UI is in French.
Follow the directives file exactly, screen by screen.
Start with: the design tokens and glass components (section 5), the API client (section 4),
the layout and the Gallery screen (section 6.3).
```

---

## 1. Le contexte

**Clipper** transforme des vidéos YouTube longues (VOD de streams, vidéos de créateurs comme Kai Cenat, iShowSpeed, MrBeast, Michou…) en **clips verticaux 9:16** pour TikTok, YouTube Shorts et Instagram Reels. Les clips ont des sous-titres, un hook, une couverture et une fiche de publication, et sont publiés sous **@Tyler_StrikeX**.

Tout le travail lourd est fait par un **moteur local en Python**, sur le PC Windows de l'utilisateur : téléchargement, transcription Whisper, détection des moments, choix des clips par Claude, rendu FFmpeg. Ce moteur expose une **API HTTP locale**.

**L'interface ne fait que : afficher, demander, déclencher, suivre.** Elle ne traite jamais de vidéo elle-même.

L'utilisateur est un étudiant français, à l'aise avec l'informatique, qui veut aller vite. Il passe aujourd'hui par le terminal (`clipper auto …`), et l'interface doit rendre les mêmes actions plus simples, plus visuelles, et agréables à utiliser.

## 2. Règles absolues

1. **Une seule source de vérité : l'API locale.** Pas de faux contenu dans la version finale, pas de stockage local à part (localStorage autorisé seulement pour des préférences d'affichage : filtres, onglet actif, panneau replié, « Réduire la transparence »).
2. **Aucun appel externe**, ni Gemini, ni CDN. Polices, icônes, image de fond et librairie de graphiques incluses dans le build (`@fontsource/inter`, `lucide-react`, `recharts`).
3. **Langue** : les libellés du menu latéral sont en **anglais** (Create, Live, Gallery, Stats, Settings). **Tout le reste de l'interface est en français.** Les contenus générés pour les viewers (titres, descriptions, hashtags, hook, contexte) sont affichés tels quels, souvent en anglais : ne les traduis pas.
4. **Ne modifie pas l'API.** S'il manque quelque chose, liste-le dans un fichier `NEEDED_API.md` au lieu de l'inventer.
5. Application **desktop** (fenêtre ≥ 1280 px). Pas besoin de version mobile.
6. Toujours afficher le message d'erreur renvoyé par l'API (champ `detail`) dans une notification lisible.
7. **Le contour noir des sous-titres n'est jamais désactivable** (lisibilité mobile). L'utilisateur choisit les couleurs, pas le contour.
8. **Lisibilité avant l'effet** : tout texte posé sur du verre doit rester lisible quel que soit l'endroit de l'image de fond (contraste ≥ 4,5:1 pour le texte courant).

## 3. Lancement et build

- L'utilisateur double-clique sur l'icône **Clipper** du bureau. Ça démarre le moteur et ouvre `http://127.0.0.1:8765` dans le navigateur.
- Le moteur sert l'interface buildée depuis le dossier **`ui/dist`** du projet, à la racine `/`.
- Le code de l'interface vit dans le repo GitHub **`MrFrozn/Clipper_APP_ai_studio`**, cloné dans le dossier **`ui/`** du moteur (`MrFrozn/Clipper_app`, qui ignore ce dossier). Commandes : `npm install`, `npm run dev` pour le développement, `npm run build` pour produire `ui/dist`.
- Dans `vite.config.ts` : `base: "/"` et un proxy de développement `/api → http://127.0.0.1:8765`.
- **Image de fond** : `ui/public/bg/bg_clipper.webp` (2560 × 1440, ~380 Ko). Ne pas la remplacer par une image en ligne.

## 4. Client API (`src/api.ts`)

### 4.1 Généralités
- **Base URL** : chaîne vide si la page est servie par le moteur (`window.location.port === "8765"`), sinon `http://127.0.0.1:8765`. Toutes les routes commencent par `/api`.
- Fonctions typées (TypeScript) pour **chaque** route ci-dessous, avec les types déduits de `openapi.json` (et de cette section pour les routes 🆕).
- Les fichiers (vidéos, couvertures, fiches) s'utilisent directement avec les URL renvoyées par l'API (`clip.files.video`, etc.), préfixées par la base URL. Après un nouveau rendu ou une nouvelle cover, ajoute `?v=<timestamp>` pour forcer le rechargement.
- **Identifiant de projet** : le champ `id` renvoyé par l'API. Ne jamais le fabriquer.
- **Couleurs** : toujours en hexadécimal `#RRGGBB` dans l'API. La conversion au format ASS est faite par le moteur.

### 4.2 Routes

| Méthode | Route | Rôle |
|---|---|---|
| GET | `/api/health` | `{ok, version, clips_root, claude, ffmpeg}` : état du moteur |
| GET | `/api/config` | dossier des clips, watermark, langues possibles, comptes |
| GET | `/api/projects` | liste des projets (le plus récent d'abord) |
| POST | `/api/projects` | **nouveau projet** (téléchargement, puis analyse) → renvoie une **tâche** |
| GET | `/api/projects/{id}` | détail : meta, statut, `needs` (questions à poser), clips proposés, fichiers |
| PATCH | `/api/projects/{id}/meta` | `{lang?, subs?, pub_lang?, style?}` (`style` 🆕, voir 4.4) |
| POST | `/api/projects/{id}/analyze` | relancer l'analyse → tâche |
| POST | `/api/projects/{id}/select` | `{offline, pub_lang?}` : faire choisir les clips (Claude, ou Ollama si `offline`) → tâche |
| PATCH | `/api/projects/{id}/clips/{n}` | modifier un clip (textes ; 🆕 `start`, `end`, `layout`, `style`) |
| DELETE | `/api/projects/{id}/clips/{n}` | 🆕 **supprimer définitivement** un clip (fichiers rendus + proposition). 409 si le fichier est ouvert ailleurs. Les autres clips gardent leur numéro `n`. |
| POST | `/api/projects/{id}/approve` | `{picks: [1,3]}` : clips cochés |
| POST | `/api/projects/{id}/render` | `{only?, layout, lang?, subs?}` → tâche. `only: [n]` = re-rendre un seul clip |
| GET | `/api/projects/{id}/frame?t=` | image JPEG de la vidéo source, avec les en-têtes `X-Width`, `X-Height` et `X-Duration` |
| PUT | `/api/projects/{id}/cam` | `{x,y,w,h,remember}` : cadre facecam en **pixels de la vidéo source** |
| GET | `/api/projects/{id}/copy` | 🆕 note /100 des **textes** de chaque clip `{threshold, clips:[{n,total,parts,formula,advice[≤5],has_prev}]}` (local, 0 token) |
| POST | `/api/projects/{id}/copy/fix` | 🆕 `{only?, min=75, force=false}` : Claude réécrit les textes des clips sous `min` (`force` : même au-dessus) → tâche `copy` |
| POST | `/api/projects/{id}/clips/{n}/copy/undo` | 🆕 remet les textes d'avant le dernier Fix (400 s'il n'y en a pas) → le clip |
| DELETE | `/api/projects/{id}/cam` | pas de facecam / revenir à l'auto |
| GET | `/api/projects/{id}/files/{chemin}` | fichiers du projet (mp4, jpg, md) |
| GET 🆕 | `/api/clips` | **tous les clips de tous les projets**, pour la Gallery (voir 4.4) |
| GET 🆕 | `/api/styles` | styles de sous-titres prêts à l'emploi (voir 4.4) |
| GET 🆕 | `/api/projects/{id}/clips/{n}/frame?t=` | image JPEG **du clip rendu** (9:16), `t` en secondes depuis le début du clip ; en-tête `X-Duration` |
| PUT 🆕 | `/api/projects/{id}/clips/{n}/cover` | `{t, with_hook}` : regénère `clipNN_cover.jpg` à l'instant `t` du clip → `{cover}` (URL). Synchrone (< 2 s) |
| POST | `/api/record` | lancer l'écoute d'un **live** → tâche |
| POST | `/api/batch` | `{lines, auto_render, offline}` : **file d'attente** → tâche |
| POST | `/api/stats` | mettre à jour les stats → tâche |
| GET 🆕 | `/api/stats/data` | données brutes des stats, pour les graphiques (voir 4.4) |
| GET | `/api/insights` | `{markdown}` : ce qui marche sur la chaîne |
| POST | `/api/update` | mettre à jour yt-dlp → tâche |
| GET | `/api/trending?top=30&mode=channels&kind=all` | 🆕 dernier classement des **vidéos qui buzzent** + créateurs suivis (lecture seule, rien n'est téléchargé). `mode` = `channels` (mes chaînes) ou `gta6` (tout YouTube US sur GTA 6) ; la réponse liste les `modes` possibles. `kind` = `all` / `live` (en direct + rediffusions de lives) / `video` (vidéos classiques) ; la réponse contient `counts: {all, live, video}` (avant `top`) et `kind` ; 400 si `kind` inconnu |
| POST | `/api/trending` | 🆕 `{days=7, mode="channels"}` : relancer la recherche du mode → tâche (1–3 min) |
| POST | `/api/trending/channels` | 🆕 `{url, creator?}` : suivre une chaîne (`@KaiCenat` ou URL) ; 400 si non reconnue |
| DELETE | `/api/trending/channels?url=` | 🆕 ne plus suivre une chaîne |
| GET | `/api/trends` | 🆕 tendances TikTok (actives et expirées), voir 4.4 |
| POST | `/api/trends` | 🆕 `{name, keywords[], days=7}` : ajouter ou renouveler une tendance → même format que GET |
| DELETE | `/api/trends?name=` | 🆕 retirer une tendance (404 si inconnue) → même format que GET |
| GET | `/api/versus/suggest` | 🆕 paires prêtes : clips rendus de créateurs différents qui partagent la même tendance |
| POST | `/api/versus` | 🆕 `{clips: [key, key(, key)], hook?}` : monter un **Versus** (2–3 clips rendus de créateurs différents) → tâche `versus`. **400** avec `detail` (en français) si un clip n'est pas rendu, est introuvable, ou si deux clips ont le même créateur |
| GET | `/api/buffer/now` | 🆕 clips programmés plus tard qui gagneraient à sortir **maintenant** : `{prime_time, suggestions:[{key,title,creator,wait_h,first,platforms,reasons,video,texts,project_id,n,cover,source_date}]}` (aucun appel à Buffer) |
| POST | `/api/buffer/post-now` | 🆕 `{key, platforms?}` : publier tout de suite via Buffer → tâche `buffer`. `platforms` = sous-ensemble de la suggestion (`tiktok` / `youtube` / `instagram`) ; absent ou vide = toutes ; les autres gardent leur créneau. **400** si une plateforme choisie n'a pas de post à venir pour ce clip, **404** si le clip n'a plus rien à venir, **422** si nom inconnu |
| GET | `/api/projects/{id}/clips/{n}/voice` | 🆕 `{lines:[{part, outro, text, file?, duration?}], rendered, tx}` : phrases à dire (1 pour un clip ; 1 par entrée + verdict pour un ranking), prises déjà faites, version transformée |
| PUT | `/api/projects/{id}/clips/{n}/voice?part=&outro=` | 🆕 corps **brut** = l'audio du `MediaRecorder` (`Content-Type: audio/webm`…), pas de formulaire. Le moteur coupe les silences et règle le volume → `{duration, lines}`. **400** prise vide ou phrase inconnue, **409** clip pas rendu, **413** > 20 Mo |
| DELETE | `/api/projects/{id}/clips/{n}/voice?part=&outro=` | 🆕 supprimer une prise (la 1re retire aussi la version transformée) → `{lines}` |
| POST | `/api/projects/{id}/voice/write` | 🆕 `{only?: [n], force=false}` : Claude rédige la phrase de voix off des clips validés qui n'en ont pas (`force` : réécrire) → tâche `voice` ; ensuite relire `GET …/clips/{n}/voice` |
| POST | `/api/projects/{id}/story` | 🆕 `{from?: "12:30", to?: "25:00", max=45 (30–60), render=true, replace?: n}` : Claude propose une story (carte d'actu, 3–6 segments, 30–45 s) ajoutée comme clip puis rendue → tâche `story` ; ensuite relire le projet |
| GET / POST / DELETE | `/api/searches` | 🆕 requêtes de recherche TikTok : `{searches:[{name, keywords, expires, active, days_left}], active:[…]}` ; POST `{query, days=14}` ; DELETE `?query=` |
| GET | `/api/trending?fresh=24` | 🆕 vue « 🔥 < 24 h » : nouvelles vidéos GTA 6 des créateurs prioritaires, pas encore clippées (`fresh: true`, `age_h`, `command`), `priority_creators`, `missing` ; relancer par `POST /api/trending {"fresh": 24}` (tâche) |
| POST | `/api/projects/{id}/clips/{n}/voice/render` | 🆕 fabriquer `clipNN_tx.mp4` → tâche `voice` (quelques secondes) ; 400 sans 1re phrase |
| GET | `/api/rank/themes` | 🆕 thèmes : clips rendus (`count`), entrées possibles (`usable` ≥ 3 = ranking possible), `fresh` (jamais publiés seuls), `published` (déjà publiés seuls, au plus `max_published` = 2 par ranking), `untagged` = clips rendus sans thème |
| POST | `/api/rank/tag` | 🆕 `{force=false, local=false}` : donner un thème aux clips sans thème → tâche `tag` |
| GET | `/api/rank/plans` | 🆕 plans de ranking, du plus récent au plus ancien (voir 4.4) |
| POST | `/api/rank/plan` | 🆕 `{theme?, creator?, n=5, blind=false, long=false, gta=false}` : proposer un ranking → tâche `rank` (courte, sans rendu) ; 400 sans thème ni créateur, 422 thème inconnu |
| GET | `/api/rank/plans/{id}` | 🆕 un plan |
| PATCH | `/api/rank/plans/{id}` | 🆕 `{order?, replace?: {rank, reserve=1}, validate?}` : réordonner, remplacer une entrée par une réserve, valider → le plan. 400 si `order` invalide, 409 si déjà rendu |
| POST | `/api/rank/plans/{id}/render` | 🆕 rendre le ranking → tâche `rank` (1–3 min) |
| GET | `/api/jobs` | toutes les tâches |
| GET | `/api/jobs/{id}` | `{status, progress (0–100 ou null), line, log[], project, step, steps}` |
| POST | `/api/jobs/{id}/stop` | arrêter proprement (pour un live : finit le best-of) |

**Tâches.** Toute action longue renvoie une tâche, avec `status` = `queued | running | stopping | done | error | stopped`. Le moteur en exécute **une seule à la fois**, les autres attendent (« En file »). `progress` est le pourcentage de l'étape en cours (`null` si pas de barre), `line` la dernière ligne affichée, `log` le journal. Pour une tâche « nouveau projet », `project` contient le chemin du dossier dès qu'il est créé.

**Suivi** : appelle `GET /api/jobs` toutes les **1,5 s** quand une tâche est `queued` ou `running`, toutes les **10 s** sinon. Quand une tâche passe à `done`, recharge le projet concerné (et la Gallery si elle est affichée).

### 4.3 Routes 🆕 pas encore disponibles
Si une route 🆕 répond **404** (ou 405), l'interface ne plante pas :
- le bloc concerné reste visible mais grisé, avec le texte « Bientôt disponible : mets à jour le moteur Clipper » ;
- **Gallery** sans `/api/clips` : construis la liste en appelant `GET /api/projects` puis `GET /api/projects/{id}` pour chaque projet (au plus 30 projets, les plus récents) ;
- **Stats** sans `/api/stats/data` : n'affiche que la carte d'enseignements (`/api/insights`) ;
- **Styles** sans `/api/styles` : utilise les 4 styles de 4.4 codés en dur, mais n'envoie pas `style` au moteur (sélecteur grisé).

### 4.4 Formats des routes 🆕

**`GET /api/clips`** → `{"clips": [ClipItem]}`, du plus récent au plus ancien :
```json
{"project_id":"…","project_title":"…","creator":"KaiCenat","preset":"default|gta6",
 "n":3,"status":"proposed|approved|rendered","score":82,"profile":"reach|monetisation",
 "start":12.4,"end":47.0,"hook_text":"…","titles":{"all":"…"},
 "files":{"video":"/api/projects/…/files/clips/clip03.mp4","cover":"…","fiche":"…"},
 "rendered_at":"2026-11-25T20:14:00","posted":{"tiktok":true,"youtube":false,"instagram":false},
 "dupe_of":null,"retimed":[50.0,80.0],
 "key":"GTA VI/Kai Cenat/2026-12-01_x#clip03","kind":null,"trend":"Furries Mission",
 "vo_text":"I can't believe Kai fell for this again.","vo_outro":""}
```
🆕 v2.9 : `vo_text` = phrase de la voix off de Maxence (anglais, ≤ 18 mots, 1re personne), `vo_outro` = 2e phrase facultative (image figée de fin) ; modifiables par `PATCH /api/projects/{id}/clips/{n}` (`{"vo_text": "…"}`, `""` ou `null` = aucune). `files.tx` = version transformée `clipNN_tx.mp4` (avec la voix off : c'est elle qui part sur YouTube et Instagram ; `files.video` reste la version TikTok), `files.vo` / `files.vo_outro` = prises de voix (.wav). Absents tant que la voix n'est pas enregistrée (`clipper voice`).
`key` = identifiant du clip à envoyer à `POST /api/versus`. `kind` = `null` (clip normal), `"ranking"` ou `"versus"` (montages). `trend` = nom exact de la tendance TikTok reprise dans les textes, `""` sinon.
`files` est vide tant que le clip n'est pas rendu. `posted` vient des stats (liaison par titre). Chaque élément contient aussi `reason` et `updated` (date de la sélection). Les moments d'un live sont inclus.

**Style des sous-titres** (`style`, dans `meta` = défaut du projet, ou dans un clip = réglage propre à ce clip) :
```json
{"preset":"classic|vice|fire|clean|custom","text":"#FFFFFF","active":"#FFD60A","size":1.0}
```
- `text` = couleur des mots, `active` = couleur du mot prononcé et des mots importants, `size` = facteur de taille (0,8 à 1,3). Le contour noir et l'ombre sont fixes.
- `GET /api/styles` → `{"styles":[{"id":"classic","name":"Classique","text":"#FFFFFF","active":"#FFD60A"}, …]}`. Styles de base : **Classique** (blanc / jaune `#FFD60A`), **Vice City** (blanc / rose `#F72585`, mot actif en dégradé violet → rose → orange au rendu), **Feu** (blanc / rouge `#FF3B30`), **Sobre** (blanc / blanc, mots importants seulement plus gros).
- Un clip sans `style` utilise celui du projet ; un projet sans `style` utilise celui du preset (`gta6` → Vice City, sinon Classique).
- Pour revenir à l'héritage : `PATCH /meta {"style": null}` ou `PATCH /clips/{n} {"style": null}` (idem `"layout": null` pour un clip). Un style invalide renvoie **400** avec `detail`.
- `layout` d'un clip : `auto | facecam | sbs | center` ; il passe avant le `layout` envoyé à `POST /render`.

**`PUT /clips/{n}/cover`** `{t, with_hook}` → `{"cover": "/api/projects/…/files/clips/clip03_cover.jpg?v=…", "t": 4.2}`. Le choix (`cover_t`, `cover_hook`) est mémorisé dans le clip : un nouveau rendu garde la même cover. **404** si le clip n'est pas encore rendu.

**`GET /api/stats/data`** →
```json
{"updated":"2026-11-25T18:00:00",
 "posts":[{"platform":"tiktok|youtube|instagram","url":"…","title":"…","published":"2026-11-20",
   "views":12500,"likes":900,"comments":41,"duration":38,
   "project_id":"…","clip_n":3,"creator":"KaiCenat","profile":"reach","gta":false,"score":82,
   "history":[{"date":"2026-11-21","views":3000},{"date":"2026-11-22","views":8100}],
   "avg_watch":8.7,"watch_pct":44,"reach":33,"shares":0,"saves":2,"version":"tx"}]}
```
🆕 v2.9 : `version` = ce qui a été publié sur cette plateforme : `raw` (clip brut), `tx` (avec la voix off de Maxence), `versus` ou `ranking`.
`avg_watch` (secondes regardées en moyenne), `watch_pct` (= `avg_watch` / durée du clip, en %), `reach` (personnes uniques), `shares`, `saves` : fournis par **Buffer** pour les posts qu'il a publiés (Instagram et TikTok ; YouTube : vues et likes seulement), rafraîchis une fois par jour ; `null` quand la plateforme ne les donne pas.
`project_id`, `clip_n`, `score`… sont `null` si le post n'a pas pu être relié à un clip. `published` est la date de publication lue sur la plateforme, sinon la date du premier relevé. `comments` vaut 0 si la plateforme ne le donne pas. Le temps de visionnage (`avg_watch`, `watch_pct`) n'existe que pour les posts publiés par Buffer sur Instagram et TikTok ; YouTube n'en donne pas.

**`GET /api/trends`** →
```json
{"trends":[{"name":"Furries Mission","keywords":["furries mission","furries","furry"],"added":"2026-12-02",
            "expires":"2026-12-09","active":true,"days_left":7}],
 "active":["Furries Mission","Lucia and Jason Ending","Swim for It"]}
```
Une tendance expirée (`active:false`) est ignorée partout par le moteur. `GET /api/trending` renvoie aussi `trends` (noms actifs) et chaque vidéo a un champ `trend` (`""` si aucune).

**`GET /api/versus/suggest`** →
```json
{"suggestions":[{"trend":"Lucia and Jason Ending","clips":[
  {"key":"GTA VI/Kai Cenat/…#clip02","creator":"Kai Cenat","hook_text":"…","score":88,"files":{"cover":"…","video":"…"}},
  {"key":"GTA VI/IShowSpeed/…#clip05","creator":"IShowSpeed","hook_text":"…","score":81,"files":{…}}]}]}
```
2 ou 3 clips par suggestion (le meilleur clip de chaque créateur pour cette tendance).

**`PATCH /clips/{n}`** accepte aussi `trend` (texte ≤ 60, `""` ou `null` = aucune tendance).

🆕 v3.0 — **Thèmes et rankings.** Thèmes possibles : `funny`, `rage`, `shock`, `fail`, `emotional`, `skill`, `story`. `GET /api/clips` donne `themes` (0 à 2) ; `PATCH /clips/{n}` accepte `{"themes": ["fail", "funny"]}` (400 si thème inconnu ou plus de 2).

**`GET /api/rank/themes`** → `{"themes":[{"id":"funny","label":"Funniest","count":12,"usable":5,"fresh":3,"published":9}, …], "untagged": 4, "min_entries": 3, "max_published": 2}` (v3.4 : le bouton dépend de `usable`, pas de `count`)

**`GET /api/rank/plans`** → `{"plans":[Plan]}` ; `GET /api/rank/plans/{id}` → `Plan` :
```json
{"id":"…","dir":"GTA VI/Ranking/2026-12-05_funny","status":"proposed|validated|rendered","theme":"funny",
 "creator":null,"by":"vues réelles|score","blind":false,"long":false,"per":10.0,"order":[5,4,3,2,1],
 "entries":[{"rank":1,"key":"GTA VI/Kai Cenat/…#clip02","creator":"Kai Cenat","hook":"…","score":88,"views":2300,
             "published":true,"duration":14.2,"themes":["funny"],"files":{"video":"…","cover":"…"}}],
 "reserves":[{"rank":null,"key":"…","creator":"Lacy","hook":"…","score":70,"files":{…}}],
 "vo":["Number 5: …","…","And number one: …"],"verdict":"That's my ranking. Who would you put at number one?",
 "texts":{"hook_text":"…","titles":{"youtube":"Ranking Funniest GTA 6 Moments 😭",…},"description":{…},"hashtags":{…}},
 "created":"2026-12-05","skipped":3,"project_id":null}
```
`entries` sont rangées du #1 au #N ; `order` = rangs dans l'ordre d'affichage (le #1 toujours en dernier). `published` = déjà publié seul (2 maximum par ranking). `project_id` = projet du ranking une fois rendu (`status: "rendered"`) : c'est un clip normal dans la Gallery (`kind: "ranking"`), qu'on édite et programme comme les autres. `vo` / `verdict` = phrases que Maxence enregistre avec `clipper voice` (ligne de commande).

## 5. Direction artistique — « Vice City Glass »

**L'idée** : l'application est une vitre posée devant un coucher de soleil sur Vice City. Glassmorphisme **en relief, façon Apple** (visionOS / macOS) : des panneaux de verre dépoli qui flottent à différentes hauteurs, des reflets sur leurs bords, de la lumière pour signaler ce qui est actif. Calme et premium, mais avec l'énergie des couleurs sunset.

Références visuelles : interfaces de verre type Apple visionOS ; un tableau de bord sombre avec carte sélectionnée lumineuse et menu à icônes rondes ; un tableau de bord avec un seul accent chaud et des graphiques en aire à dégradé.

### 5.1 Fond
- **Image de fond par défaut** : `/bg/bg_clipper.webp` (coucher de soleil, palmiers, skyline de Vice City, tons violet / rose / orange). En `background-size: cover`, `background-position: center bottom`, **fixe** (ne défile pas avec le contenu).
- **Voile de lisibilité** posé sur l'image (l'image est claire, le texte est blanc) :
  `linear-gradient(180deg, rgba(14,8,28,0.55) 0%, rgba(14,8,28,0.35) 45%, rgba(14,8,28,0.70) 100%)`.
- Pendant le chargement de l'image : fond uni `#1A1030` (pas de flash blanc).
- **Prévu plus tard** (ne pas construire maintenant, mais le prévoir dans le code) : l'utilisateur pourra choisir sa propre image de fond. Le fond doit donc être défini **à un seul endroit** (composant `<AppBackground>` + variable CSS `--app-bg-image`), pour pouvoir le changer sans toucher au reste.

### 5.2 Le verre (3 niveaux de profondeur)
Tous les panneaux utilisent `backdrop-filter: blur(...) saturate(160%)` et une teinte sombre pour rester lisibles sur l'image claire.

| Niveau | Usage | Fond | Flou | Ombre |
|---|---|---|---|---|
| **1 — Socle** | barre latérale, grands conteneurs d'écran | `rgba(22,14,40,0.55)` | 30 px | `0 30px 80px rgba(10,4,25,0.45)` |
| **2 — Carte** | cartes de clips, de projets, panneaux, graphiques | `rgba(30,20,55,0.45)` | 22 px | `0 12px 40px rgba(10,4,25,0.35)` |
| **3 — Flottant** | modales, menus, toasts, panneau Tâches, survol | `rgba(40,26,70,0.60)` | 34 px | `0 24px 70px rgba(10,4,25,0.55)` |

**Relief façon Apple** (sur tous les niveaux) :
- bordure `1px solid rgba(255,255,255,0.14)` ;
- **reflet en haut** : `inset 0 1px 0 rgba(255,255,255,0.28)` ;
- **reflet diagonal** très léger : pseudo-élément `::before` avec `linear-gradient(135deg, rgba(255,255,255,0.12), rgba(255,255,255,0) 40%)` ;
- **ombre de contact** sous la carte (en plus de l'ombre du tableau).

**Rayons** : fenêtres et socles 28 px · cartes 20 px · champs et boutons 14 px · pilules et pastilles 999 px.

Faire des composants réutilisables : `<Glass level={1|2|3}>`, `<GlassButton variant="primary|secondary|ghost|danger">`, `<Pill>`, `<GlassInput>`.

### 5.3 Couleurs
| Rôle | Valeur |
|---|---|
| Texte principal | `#FFFFFF` |
| Texte secondaire | `rgba(255,255,255,0.70)` |
| Texte discret (labels) | `rgba(255,255,255,0.50)` |
| Violet (actions, boutons principaux) | `#7B2FF7` |
| Rose (sélection, élément actif) | `#F72585` |
| Orange (chiffres clés, scores, soleil) | `#FF9E00` |
| Dégradé signature | `linear-gradient(90deg, #7B2FF7, #F72585, #FF9E00)` |
| Succès / erreur / alerte | `#34D399` / `#FF4D6D` / `#FFC145` |
| Plateformes (graphiques) | TikTok `#F72585` · YouTube `#FF9E00` · Instagram `#7B2FF7` |

Règle : **un accent par usage**. Le rose = sélectionné / actif ; l'orange = un chiffre qui compte (score, vues) ; le violet = « clique ici ». Pas de décoration colorée gratuite.

### 5.4 Lumière = état
- **Élément actif ou sélectionné** : halo `0 0 0 1px rgba(247,37,133,0.55), 0 0 32px rgba(247,37,133,0.35)` et léger dégradé rose → violet dans le fond de la carte.
- **Bouton principal** : fond dégradé signature, texte blanc, halo `0 8px 30px rgba(247,37,133,0.45)` ; au survol le halo grandit.
- **Survol d'une carte** : elle monte (`translateY(-3px)`), son ombre s'allonge et son reflet du haut s'intensifie. Transition 200 ms `cubic-bezier(.2,.8,.2,1)`.
- **Clic** : `scale(0.98)` pendant 100 ms.
- **Focus clavier** : anneau `2px` rose bien visible.

### 5.5 Typographie
- Police de l'interface : **Inter** (incluse via `@fontsource/inter`, proche de la police d'Apple). Montserrat reste réservée aux sous-titres des vidéos et à leur aperçu (6.5).
- Grand titre d'écran : 44–56 px, poids 800, interlettrage `-0.02em`. Sur l'accueil, le mot clé en **texte dégradé** (dégradé signature).
- Titre de carte : 17 px, 700. Texte : 14–15 px, 500. Labels : 11 px, 600, MAJUSCULES, interlettrage `0.12em`, texte discret.
- Chiffres (scores, vues) : `font-variant-numeric: tabular-nums`.

### 5.6 Éléments
- **Menu latéral** (verre niveau 1, flottant à 16 px des bords, coins 28 px) : une icône ronde de 44 px + le libellé anglais. Élément actif = pastille ronde remplie du dégradé signature avec halo, libellé en blanc ; les autres en blanc à 70 %.
- **Filtres** : pilules en verre ; pilule active = bordure rose + halo léger.
- **Score /100** : anneau circulaire (dégradé signature) avec le nombre au centre en orange.
- **Barres de progression** (tâches, upload) : piste en verre + remplissage dégradé signature **hachuré** et animé (rayures qui défilent pendant `running`).
- **Vignettes 9:16** : coins 18 px, bordure verre, reflet du haut ; au survol, la vidéo se lance (muette) et la vignette monte.
- **Graphiques** : courbes lisses, aire remplie d'un dégradé vers le transparent, points lumineux sur la valeur survolée, grille très discrète (`rgba(255,255,255,0.08)`), infobulles en verre niveau 3.
- **Icônes** : lucide-react, trait 1,75 px.

### 5.7 Performance et accessibilité
- Le flou coûte cher : **ne pas mettre de `backdrop-filter` sur chaque vignette** de la Gallery. Le flou va sur les conteneurs (niveau 1 et 2) ; les vignettes utilisent un simple fond semi-transparent.
- Option **« Réduire la transparence »** dans Settings (et respect de `prefers-reduced-transparency`) : les verres deviennent opaques (`#1E1436`), sans flou.
- Respect de `prefers-reduced-motion` : pas d'animation de survol ni de rayures animées.

## 6. Écrans

### Mise en page générale
- **Menu latéral** (5.6) :
  - **Create** (`N`)
  - **Live**
  - **Gallery** (écran d'accueil)
  - **Stats**
  - en bas : **⚙ Settings**, puis l'état du moteur (pastille verte/rouge depuis `/api/health`).
  - Logo « Clipper » en haut (texte 800 avec le dégradé signature).
- Les écrans **Projet** (6.2) et **Édition d'un clip** (6.4) ne sont **pas** dans le menu : on y arrive depuis la Gallery ou après une création. Ils ont un fil d'Ariane (« Gallery › KaiCenat › Titre de la vidéo › Clip 3 ») et un bouton retour.
- **Panneau « Tâches »** (verre niveau 3) repliable en bas à droite, toujours visible. Il montre la tâche en cours avec sa barre (`progress`), la ligne `line`, un bouton « Voir le journal » et un bouton « Arrêter ». Les tâches en attente sont listées en dessous.
- Notifications (toasts, verre niveau 3) en haut à droite : succès, erreurs (`detail`), fin de tâche.

### 6.1 Create
En haut : grand titre « Nouveau **clip** » (mot en dégradé). Puis **trois grandes cartes** en verre au choix, avec une grosse icône :
1. **Vidéo sur le PC** — un fichier local.
2. **Lien YouTube ou Twitch** — une URL (vidéo YouTube, ou VOD Twitch `twitch.tv/videos/…`).
3. **Plusieurs vidéos** — la file d'attente (6.1.b).

Au-dessus des trois cartes : la bande **« 🔥 Ça buzze en ce moment »** (6.1.c).

#### 6.1.a Formulaire (cartes 1 et 2)
- **Source** : selon la carte, champ `url` (YouTube ou VOD Twitch ; placeholder « https://www.youtube.com/watch?v=… ou https://www.twitch.tv/videos/… » ; petit logo YouTube ou Twitch à gauche du champ selon le lien collé) ou champ `file` (chemin Windows complet, champ texte avec un rappel : clic droit → « Copier en tant que chemin d'accès »).
- **Plage** : `start` / `end` (format `H:MM:SS`). Case « toute la vidéo » qui vide les deux champs (seulement pour un fichier local). Aide : « Pour un stream de 24 h, choisis 30 min à 2 h. »
- **Créateur** (`creator`) : champ avec suggestions tirées des créateurs existants. Le nom sert de dossier. Obligatoire pour une vidéo du PC ; pour un lien, facultatif (vide = nom de la chaîne YouTube ou Twitch, placeholder « Nom de la chaîne »).
- **GTA VI** (`gta`) : interrupteur, avec l'aide « priorité Jason/Lucia, couleurs sunset, dossier GTA VI ».
- **Chat** (`chat`) : interrupteur, actif par défaut (masqué pour un fichier local). Marche aussi pour les VOD Twitch.
- **Sous-titres** : choix unique **Langue de la vidéo** (`lang:"auto"`, défaut) / **Anglais** (`"en"`, traduit si besoin) / **Français** (`"fr"`) / **Aucun** (`subs:false`).
- **Style des sous-titres** : rangée de pastilles des styles (6.5), « Classique » par défaut, « Vice City » si GTA VI est activé. Envoyé ensuite par `PATCH /meta {style}` dès que `job.project` est connu (route 🆕).
- **Langue des titres et descriptions** (`pub_lang`) : **Demander si la vidéo n'est pas en anglais** (null, défaut) / **Anglais** / **Français**.
- **Téléchargement** (`media`, options repliables) : **Auto** (défaut : audio seul au-delà de 90 min de plage) / **Audio d'abord** (`"audio"` : seul le son est téléchargé, la vidéo de chaque clip est prise au rendu) / **Vidéo complète** (`"video"`). Aide : « Audio d'abord = beaucoup moins de disque pour un long stream ; le rendu télécharge ~20 s de vidéo par clip. »
- Bouton principal « Lancer » → `POST /api/projects` (avec `analyze: true`). Ensuite, ouvre le panneau Tâches et, dès que `job.project` est connu, propose « Ouvrir le projet ».

#### 6.1.b Plusieurs vidéos (file d'attente)
- Tableau éditable, une ligne par vidéo : URL ou chemin, de, à, créateur, GTA, langue des sous-titres, langue des titres. Plus un mode « texte brut » (une ligne = options de commande, par exemple `"https://…" --from 1:00:00 --to 2:00:00 --creator KaiCenat --gta`).
- Le tableau est converti en lignes de commande : URL entre guillemets, puis `--from`, `--to`, `--creator`, `--gta`, `--lang`, `--pub-lang`, `--no-subs`, `--no-chat`.
- Curseur « Rendre automatiquement les clips ≥ » (défaut 75). Case « Sans Claude (Ollama) ».
- « Lancer la file » → `POST /api/batch`. Explique que les vidéos sont traitées une par une, sans question, et qu'un rapport est écrit à la fin.

#### 6.1.c Ça buzze en ce moment 🆕
> 🆕 v3.2 — **Mode « Rankings »** (`mode=rank`, troisième pilule du sélecteur de thème, et bouton « 🔎 Trouver des vidéos » dans l'écran Rankings 6.10) : vidéos longues de streamers à clipper pour remplir les thèmes qui manquent. `GET /api/trending?mode=rank` renvoie en plus `gaps` (`{"rage": 4, …}` = clips qui manquent pour arriver à `gap`, 5), `theme_counts`, `targets` (thèmes cherchés), `theme`, `creator`. Chaque vidéo a aussi `rank_score` (/100, à afficher à la place de `buzz`), `range` ([début, fin] en secondes), `peaks` (secondes des 3 pics « les plus revus »), `why` (texte en français), `theme_hits`, `followed`. Afficher : une rangée de puces « Il manque : rage 4 · fail 2 » (cliquables = relancer avec ce thème), et sur chaque carte « Plage 1:12:00 → 1:57:00 · pics 1:23:40, 1:31:05 » + `why`. « Actualiser » → `POST /api/trending {mode:"rank", theme?, creator?}` (options : liste des thèmes, champ créateur). « Clipper » préremplit 6.1.a avec `url`, `creator`, `start`/`end` = `range` et GTA VI activé.

But : clipper les vidéos pendant leur hype. Données : `GET /api/trending` →
`{updated, days, kind, counts:{all,live,video}, items:[{id,url,title,channel,creator,platform,published,age_h,views,velocity,hype,buzz,duration,live,type,clipped,command,thumbnail,trend}], channels:[{url,creator}], errors}` (`type` = `live` si `live` vaut `now` ou `vod`, sinon `video`).
- **Sélecteur de thème** (pilules, à gauche de l'en-tête) : une pilule par élément de `modes` — « Mes chaînes » (`channels`, créateurs suivis) et « GTA 6 » (`gta6`, **tout YouTube US**, pas seulement les chaînes suivies). Le choix est gardé en localStorage ; chaque mode a son propre classement et son propre « Actualiser » (`POST /api/trending {mode}`). En mode GTA 6, le formulaire prérempli active aussi l'interrupteur **GTA VI**, et le lien « Créateurs suivis » est masqué.
- Bande horizontale de cartes (5 visibles, défilement), triées par `buzz` (/100, anneau orange comme le score). Sur chaque carte : miniature (`thumbnail`), créateur, titre (2 lignes), « 1,2 M vues en 6 h », « 200 k/h », « ×3 vs la chaîne » (`hype`, affiché seulement si ≥ 1,5), petit logo de plateforme en haut à gauche de la miniature (`platform` = `youtube` ou `twitch`, violet Twitch `#9146FF`), badge « 🔴 EN DIRECT » si `live === "now"`, badge « Live » si `live === "vod"`, et « ✅ Déjà clippée » (carte grisée) si `clipped`.
- Bouton principal de la carte : **« Clipper »** → ouvre le formulaire 6.1.a prérempli (`url`, `creator`, et une plage de 1 h au milieu si `duration` > 2 h). Si `live === "now"` : bouton **« Écouter le live »** → écran Live (6.6) prérempli.
- En-tête de la bande : « mis à jour il y a … » (`updated`), bouton **« Actualiser »** → `POST /api/trending` (tâche), et lien **« Créateurs suivis (N) »** → petite fenêtre : liste `channels` avec ✕ (`DELETE /api/trending/channels?url=`), champ « @chaîne YouTube ou twitch.tv/chaîne » + « Suivre » (`POST /api/trending/channels` : `@KaiCenat`, une URL YouTube, `twitch.tv/kaicenat` ou `twitch:kaicenat`) ; dans la liste, logo YouTube ou Twitch devant chaque chaîne (Twitch si `url` contient `twitch.tv`). Les chaînes des projets déjà faits sont ajoutées automatiquement (YouTube et Twitch). Pour Twitch, le moteur regarde les rediffusions des lives et si la chaîne est en direct.
- **Filtre Tout / Lives / Vidéos 🆕** : à droite de l'en-tête de la bande (après le sélecteur de thème), trois pilules « Tout (N) » · « 🔴 Lives (N) » · « Vidéos (N) » avec les nombres de `counts`. Le choix recharge `GET /api/trending?mode=…&kind=all|live|video` (pas de nouvelle recherche, rien n'est téléchargé) et est gardé en localStorage avec le thème. « Lives » = en direct **et** rediffusions de lives (`type === "live"`). Une pilule à 0 reste cliquable mais grisée.
- État vide : « Aucune vidéo récente chez tes créateurs suivis. Ajoute une chaîne ou clique sur Actualiser. » Avec un filtre actif et 0 résultat : « Aucun live en ce moment » / « Aucune vidéo » + lien « Tout afficher ».
- **Tendances TikTok 🆕** (en mode GTA 6) : sous l'en-tête, une rangée de puces « 📈 Furries Mission · 6 j » (`GET /api/trends`, seulement `active`, `days_left` affiché ; puce orange quand il reste ≤ 2 jours). Les cartes vidéo dont `trend` n'est pas vide ont un badge **« 📈 Furries Mission »** et passent devant (le moteur leur donne déjà un bonus de buzz). Bouton « Gérer les tendances » → petite fenêtre : liste complète (expirées en gris, « expirée »), ✕ pour retirer (`DELETE /api/trends?name=`), formulaire « Nom exact » + « Mots-clés (séparés par des virgules) » + durée (1–30 j, défaut 7) → `POST /api/trends`. Aide : « Copie le nom exact affiché sur la page Gaming Trends de TikTok. Une tendance retombe en ~4 jours. » Après un ajout, proposer « Actualiser » (les recherches utilisent les tendances).

### 6.2 Projet
En haut : titre, créateur, lien vers la source (`meta.url`), et un **stepper** Téléchargé → Analysé → Clips proposés → Rendu (étape en cours lumineuse, étapes faites en blanc, suivantes en discret).

**A. Questions à poser** (carte en verre bordée d'orange `#FFC145`, avant tout le reste, d'après `needs`) :
- `needs.cam === true` → carte « Y a-t-il une facecam ? » avec deux boutons : « Cadrer la facecam » (ouvre le **cadreur**, 7) et « Pas de facecam » (`DELETE /cam`).
- `needs.pub_lang === true` → « La vidéo est en {spoken_lang}. Titres et descriptions en : [Anglais] [Langue de la vidéo] » → `PATCH /meta {pub_lang}`.

**B. Actions selon le statut :**
- `downloaded` → « Analyser » (`POST /analyze`).
- `analyzed` → « Choisir les clips avec Claude » (`POST /select`) et un lien secondaire « Sans Claude (Ollama, hors-ligne) » (`offline:true`). Affiche le nombre de moments candidats (`candidates`).
- `selected` / `rendered` → la liste des clips (C).

**Chercher d'autres clips** (statut `selected` ou `rendered`) : bouton secondaire « 🔁 Chercher d'autres clips » sous la liste des clips. Il ouvre une petite fenêtre : champ facultatif « Consigne pour ce tour » (prérempli avec la consigne actuelle du projet, placeholder `only the fails`, vide = aucune), case « Ré-analyser la vidéo » (cochée par défaut ; décochée = plus rapide, réutilise l'analyse), bouton « Chercher » → `POST /api/projects/{id}/more {reanalyze, focus, offline}` (tâche « more », suivie comme les autres). Phrase d'aide : « Les clips déjà proposés, validés ou rendus ne bougent pas : les nouveaux s'ajoutent à la suite (10 maximum par vidéo). » Réponses : 409 = déjà 10 clips (afficher le message, bouton grisé si 10 clips non supprimés) ; 400 = pas encore de clips. À la fin de la tâche, recharger le projet : les clips avec `round` ≥ 2 ont un badge **« 🆕 Tour {round} »** et sont décochés.

**Supprimer le projet** : petit bouton discret « 🗑️ Supprimer le projet » en bas de l'écran (jamais à côté des actions principales). `DELETE /api/projects/{id}` : le dossier part dans la **Corbeille Windows** (récupérable). Fenêtre de confirmation « Supprimer le projet « {titre} » ? Le dossier ira dans la Corbeille. » [Annuler] [Supprimer] (bouton rouge). Réponse 409 : `detail` est un objet `{message, reason, …}` → afficher `message` ; si `reason === "published"` (clips en file Buffer `queued` ou déjà publiés `published`), proposer un 2e bouton « Supprimer quand même » → `DELETE /api/projects/{id}?force=true` (prévenir : « l'anti-doublon et les stats de ces clips perdent leur lien avec le projet ») ; `reason` `locked` (fichier ouvert ailleurs, liste `files`) ou `job` (tâche en cours) : message seul, pas de « quand même ». Succès : retour à la Gallery, onglet Projets, et retirer la carte.

**C. Clips proposés** (`selection.clips`, du meilleur au moins bon). Une carte compacte par clip :
- Badge **« 📈 <trend> »** (orange) si `trend` n'est pas vide.
- Case à cocher (`approved`) — carte cochée = état sélectionné (halo rose, 5.4) —, numéro `n`, **score /100** en anneau (5.6), avec 6 mini-barres : Hook, Émotion, Clarté, Rythme, Partage, Tendance (`score.hook`, etc.).
- Horaires `start` → `end` (affichés en `MM:SS`), durée, badge profil (`reach` = « Vues », `monetisation` = « Monétisation ≥ 1 min »).
- **Raison** (`reason`, en français) en italique.
- `hook_text` et le titre principal, éditables en ligne (sauvegarde par `PATCH /clips/{n}` à la perte de focus).
- Si le clip est rendu : vignette de la **cover** (`files.cover`), qui lit la vidéo au survol (muet).
- Bouton **« Éditer »** → écran 6.4 pour tous les autres réglages.

**D. Barre d'action collante en bas** (verre niveau 3) :
- Bouton principal « Rendre les clips cochés (N) ». Il fait d'abord `POST /approve {picks}`, puis `POST /render`.
- Options repliables : **Mise en page** `layout` (Auto / Facecam / Vidéo déjà coupée en 2 = `sbs` / Centré) ; **Style des sous-titres** du projet (pastilles, `PATCH /meta {style}`) ; **Changer la langue des sous-titres** `lang` (ne retranscrit que les clips) ; **Sous-titres** oui/non.
- Bouton « Recadrer la facecam » (ouvre le cadreur).

**Mode audio d'abord** : si `meta.media === "audio"`, badge « 🎧 Audio d'abord » à côté du titre. Pendant un rendu, la tâche affiche des lignes « ⬇️ Téléchargement section n/N (clipNN) » (la barre `progress` suit). Les clips en échec de téléchargement sont signalés dans le journal (« ❌ clipNN ») : bouton « Re-rendre » sur ces clips.

**E. Projet live** : si `children` n'est pas vide (moments d'un live), liste-les comme des sous-projets cliquables, avec un lien vers `bestof` (Markdown).

### 6.3 Gallery (écran d'accueil)
**En-tête** : grand titre « Clip the **moment.** » (mot en dégradé), sous-titre en français (« Tes clips, prêts à poster. »), puis à droite le bouton principal « ＋ Nouveau clip » (→ Create). Sous l'en-tête, trois chiffres en verre : clips rendus, clips à valider, vues des 7 derniers jours (si les stats existent).

Trois onglets (pilules) :

1. **Rendus** (onglet par défaut s'il y a au moins un clip rendu) : grille de vignettes **9:16** (cover), 5 à 6 par ligne. Sur chaque vignette : score (pastille orange), durée, créateur, badge GTA VI, et des pastilles TikTok / YouTube / Instagram allumées si `posted`. Survol = lecture muette de la vidéo. Clic → **Édition** (6.4).
2. **À valider** : les clips `proposed` ou `approved` pas encore rendus, groupés par projet, avec score, raison et hook. Clic → écran Projet (6.2) à la bonne carte. Bouton par groupe « Rendre les cochés ».
3. **Projets** : grille de cartes, une par projet. Chaque carte contient : créateur (gros), titre de la vidéo (2 lignes max), date (`updated`), badge de **statut** (`downloaded` = Téléchargé, `analyzed` = Analysé, `selected` = Clips proposés, `rendered` = Clips rendus), « X proposés / Y rendus », badge **GTA VI** si `preset === "gta6"`, badge **LIVE** si `is_live`. Clic → écran Projet (6.2). Menu « ⋯ » sur chaque carte → « 🗑️ Supprimer » : même confirmation et mêmes réponses que dans 6.2 (`DELETE /api/projects/{id}`, `?force=true` seulement après le 409 `published`).

Filtres communs (pilules en haut) : créateur (liste déduite), période, GTA VI oui/non, profil (Vues / Monétisation), score minimum, recherche texte (titre, hook). Tri : plus récent / meilleur score.

État vide : « Aucun clip pour l'instant. Va dans Create et colle un lien YouTube pour commencer. »

Badges sur les vignettes : **« 📈 <trend> »** si `trend` n'est pas vide ; **« ⚔️ Versus »** si `kind === "versus"`, **« 🏆 Ranking »** si `kind === "ranking"`.

#### 6.3.a Versus — « même moment, plusieurs streamers » 🆕
Format très transformé : 2 ou 3 streamers sur le même moment (ex. « Kai vs Speed: same ending 💔 », 15–25 s, ~10 s chacun à 2, ~7 s à 3). Le moteur re-rend chaque segment sur son moment fort, met l'étiquette du créateur en haut (KAI, SPEED), un hook commun au début et crédite tous les créateurs.
- **Suggestions** : en haut de l'onglet Rendus, si `GET /api/versus/suggest` n'est pas vide, une bande « ⚔️ Même moment, plusieurs streamers » : une carte par suggestion (nom de la tendance + les covers côte à côte + créateurs) avec le bouton **« Monter le Versus »** → ouvre la fenêtre ci-dessous préremplie.
- **Sélection manuelle** : bouton **« ⚔️ Versus »** dans l'en-tête de l'onglet Rendus → mode sélection : cases sur les vignettes (`kind` vide seulement), 3 max, et une barre collante « N/3 sélectionnés · Monter le Versus ». Une vignette d'un créateur déjà choisi est grisée (« même créateur »). Le bouton s'active à 2 clips.
- **Fenêtre Versus** : les clips choisis dans l'ordre d'affichage (glisser pour réordonner : le 1er porte le hook), aperçu des étiquettes (« KAI », « SPEED » = premier mot du créateur), champ **Hook commun** facultatif (vide = généré ; compteur de mots, 6 max, même aperçu en carte blanche que 6.4), bouton **« Lancer »** → `POST /api/versus {clips: [key…], hook?}`. Une erreur 400 s'affiche telle quelle (`detail`). Ensuite : panneau Tâches ; à la fin, recharger la Gallery : le Versus apparaît comme un clip rendu (badge ⚔️) qu'on édite, copie et programme comme les autres (6.4).

### 6.4 Édition d'un clip
Seulement pour un clip fait par Clipper (on y arrive depuis la Gallery ou l'écran Projet). Deux colonnes :

**À gauche** : lecteur vidéo **9:16** (hauteur ≈ 640 px, coins 24 px, cadre en verre comme un téléphone posé sur la vitre) du clip rendu (`files.video`), et sous lui la cover actuelle. Si le clip n'est pas encore rendu : un aperçu statique (image `GET /frame?t=start` recadrée en 9:16) et le message « Pas encore rendu ».

**À droite**, des sections repliables (cartes niveau 2) :

1. **Textes à l'écran** — `hook_text` : compteur de **mots** (6 max : vert ≤ 6, orange 7–8, rouge 9+) et de caractères (50 max, emojis compris), casse normale + 1–3 emojis, aperçu en **carte blanche aux coins arrondis, texte noir gras** (comme le rendu, posée sur la jonction facecam/jeu) ; `context_text` (≤ 60). ⚠ Nécessite un nouveau rendu.
2. **Style des sous-titres** — l'éditeur de style (6.5), avec un interrupteur « Utiliser le style du projet » (pas de `style` dans le clip) ou « Style propre à ce clip ». ⚠ Nécessite un nouveau rendu.
3. **Bornes et mise en page** 🆕 — si le clip a `retimed` ([début, fin] choisis par Claude avant le recalage automatique sur le pic), afficher la puce « ✂️ Recalé sur le moment fort » avec les bornes d'origine et un lien « Revenir aux bornes de Claude » (`PATCH {start, end}` avec ces valeurs). `start` et `end` avec des boutons −1 s / −0,5 s / +0,5 s / +1 s et une mini-frise de la plage ; durée affichée avec l'alerte si elle sort du profil (lire `profiles` de `GET /api/config` : `reach` 12–20 s depuis le 29/11, `monetisation` 61–90 s). `layout` (Auto / Facecam / `sbs` / Centré). ⚠ Nécessite un nouveau rendu.
4. **Cover** 🆕 — curseur de temps sur la durée du clip, qui affiche `GET /clips/{n}/frame?t=` (rechargement limité à 1 appel toutes les 250 ms). Case « Ajouter le hook sur la cover » (cochée par défaut). Bouton « Utiliser cette image » → `PUT /clips/{n}/cover {t, with_hook}`, puis rafraîchit la vignette. Pas de nouveau rendu vidéo nécessaire.
5. **Tendance TikTok** 🆕 — liste déroulante « Aucune » + les tendances actives (`GET /api/trends` → `active`) + la valeur actuelle si elle a expiré (marquée « expirée ») → `PATCH {trend}`. Si une tendance est choisie, avertir quand son nom n'est pas dans un titre ou une description (« Reprends les mots exacts “Furries Mission” dans le titre et la description »). Pas de nouveau rendu vidéo nécessaire.
6. **Publication** — titres (si `titles.all`, un seul champ « Partout », avec un bouton « Un titre par plateforme » qui crée `tiktok`, `youtube` et `instagram` ; sinon trois champs), puis onglets TikTok / YouTube / Instagram avec description, hashtags et `post_time` (lecture seule). Bouton **Copier** à côté de chaque champ. Lien « Fiche » (`files.fiche`, rendu Markdown dans une fenêtre). Pas de nouveau rendu vidéo nécessaire (la fiche est regénérée au prochain rendu).

Chaque champ est sauvegardé par `PATCH /clips/{n}` à la perte de focus.

**Barre collante en bas** : dès qu'un réglage marqué ⚠ a changé depuis le dernier rendu, afficher le badge orange « Modifications non rendues » et activer le bouton principal **« Re-rendre ce clip »** → `POST /render {only:[n], layout}`. Pendant le rendu, le lecteur montre « Rendu en cours… » avec la barre hachurée ; à la fin, recharge la vidéo avec `?v=`. Boutons secondaires : « Clip précédent » / « Clip suivant » (même projet).

**Doublon** : si le clip a `dupe_of` (même moment qu'un clip déjà rendu ou publié, dans ce projet ou un autre), afficher en haut un bandeau orange « ⚠️ Même moment que <dupe_of> — il sera refusé à la publication ». Même puce sur sa carte dans l'écran Projet et la Gallery.

### 6.5 Éditeur de style des sous-titres (composant)
Utilisé dans Create (6.1), Projet (6.2 D) et Édition (6.4).
- Rangée de **pastilles** pour les styles de `/api/styles` + une pastille « Perso ».
- « Perso » ouvre deux sélecteurs de couleur : **Couleur du texte** et **Couleur du mot actif / mots importants**, plus un curseur **Taille** (80 % à 130 %).
- **Aperçu en direct** : un mini-écran 9:16 (fond = image du clip si disponible, sinon l'image de fond de l'app) avec la phrase d'exemple « THIS IS **ACTUALLY** CRAZY » en Montserrat 900 majuscules, contour noir épais et ombre, le mot actif coloré. Le style Vice City montre le mot actif en dégradé violet → rose → orange.
- Si le contraste entre le texte et le mot actif est trop faible, petit avertissement « Le mot actif ressort peu ».

### 6.6 Live
- Formulaire : URL du live (live YouTube, ou chaîne Twitch en direct `twitch.tv/kaicenat` ; le chat Twitch est lu sans compte), créateur, GTA VI, mode **Écoute** (défaut, garde seulement les moments forts, peu de disque) ou **Tout enregistrer** (`keep_all`) ; **rendu automatique** des clips ≥ score (curseur de 50 à 95, défaut 75, ou désactivé = `null`) ; sous-titres, style des sous-titres, langue des titres, 720p.
- Bouton principal « Démarrer l'écoute » → `POST /api/record`.
- Pendant le live : pastille « ● EN DIRECT » rouge qui pulse, grand panneau en verre avec le journal en direct (`log`). Mets en évidence les lignes « ⚡ Pic détecté », « 📌 momentNN capturé » et « 🎬 … clip(s) proposé(s) ». Compteurs en haut : durée écoutée, pics détectés, moments capturés, clips proposés.
- Gros bouton rouge **« Arrêter le live »** (`POST /jobs/{id}/stop`). Message : « L'arrêt finalise les derniers moments et le Best of ; ça peut prendre quelques minutes. »
- À la fin : lien vers le projet live (6.2 E) et son Best of.

### 6.7 Stats
- En haut : bouton « Mettre à jour les stats » (`POST /api/stats`) et date de dernière mise à jour (`updated`, en relatif).
- **Filtres** (pilules, barre collante) : plateforme (TikTok / YouTube / Instagram, multi-choix), période (7 j / 30 j / 90 j / tout / dates perso), créateur, profil (Vues / Monétisation), GTA VI oui/non.
- **Cartes chiffres** : vues totales, vues moyennes par clip, taux d'engagement (`(likes + comments) / views`, en %), nombre de clips publiés, meilleur clip (titre + vues, cliquable → Édition si relié), et **Rétention moyenne** 🆕 (médiane de `watch_pct` des posts qui l'ont, avec « objectif ≥ 60 % » : vert si atteint, orange sinon ; « — » s'il n'y a aucune donnée). Chiffres en orange, grands.
- **Graphiques** (recharts, style 5.6, couleurs plateformes 5.3) :
  1. **Vues dans le temps** — courbes par plateforme (somme des `history`), aire en dégradé.
  2. **Vues par plateforme** — barres, avec le % du total.
  3. **Top 10 des clips** — barres horizontales, par vues.
  4. **Par créateur** — vues moyennes par clip.
  5. **Vues vs Monétisation** — vues moyennes et engagement par profil.
  6. **Score Claude vs vues réelles** — nuage de points (un point = un post relié à un clip), pour voir si la notation prédit ce qui marche.
  7. **Rétention** 🆕 — barres horizontales, un post par barre (ceux qui ont `watch_pct`) : `avg_watch` en secondes sur la durée du clip, en %, avec une ligne verticale à 60 % (objectif). Infobulle : titre, plateforme, « 8,7 s sur 20 s ».
- **Tableau** des posts, triable (titre, plateforme, date, vues, likes, commentaires, engagement, **temps moyen** (`avg_watch` s + `watch_pct` %), **portée**, **partages**, **enregistrements**, score), avec lien vers le post s'il existe (les posts Instagram lus par Buffer n'ont pas de lien : afficher « via Buffer »).
- Carte « **Ce qui marche sur ta chaîne** » : `GET /api/insights` (Markdown).
- Note discrète : « Instagram et le temps de visionnage viennent de Buffer (mis à jour une fois par jour). YouTube ne donne pas le temps de visionnage. »
- Comptes suivis (`config.accounts`) en lecture seule, avec la note : « À modifier dans config.toml ».

### 6.8 Settings
- État du moteur (`/api/health`) : version, dossier des clips, Claude Code trouvé ✓/✗, FFmpeg ✓/✗.
- Bouton « Mettre à jour yt-dlp » (`POST /api/update`), avec l'aide : « à faire si les téléchargements YouTube échouent ».
- **Apparence** : interrupteur « Réduire la transparence » (5.7). Emplacement réservé, grisé, « Image de fond — bientôt ».
- Watermark et langues : lecture seule depuis `/api/config`.

### 6.9 À publier maintenant 🆕
Là où l'interface affiche déjà les suggestions « ⚡ À publier maintenant » (`GET /api/buffer/now`) :
- Sur chaque suggestion, une rangée de **cases à cocher par plateforme** : seulement celles de `platforms` (icônes TikTok / YouTube / Instagram, couleurs de 5.3), **toutes cochées par défaut**. Le choix n'est pas mémorisé.
- Bouton principal **« Publier maintenant (N) »** (N = cases cochées, désactivé à 0) → `POST /api/buffer/post-now {key, platforms}` ; si toutes sont cochées, on peut omettre `platforms`. Texte d'aide sous le bouton : « Les plateformes non cochées gardent leur créneau prévu. »
- Si `prime_time` est faux, garder l'avertissement « 🌙 Le public américain dort… » au-dessus du bouton.
- Erreur 400/404 → toast avec `detail`. Ensuite, suivre la tâche ; à la fin, recharger `GET /api/buffer/now` (la suggestion disparaît, ou ne garde que les plateformes non publiées). Le moteur peut refuser une plateforme si un autre post sort dans les 3 h (ligne « ⏳ … » dans le journal de la tâche) : l'afficher dans la notification de fin.

### 6.10 Rankings 🆕
Accès : bouton **« 🏆 Ranking »** dans l'en-tête de l'onglet Rendus de la Gallery (à côté de « ⚔️ Versus »).
- **Thèmes** : une rangée de cartes (`GET /api/rank/themes`), une par thème, avec le libellé, le nombre de clips et un bouton **« Proposer un Top 5 »**. v3.4 : afficher « N clips · U utilisables » ; le bouton est désactivé si `usable < 3`, avec « Déjà publiés seuls : P (2 max par ranking) — trouve de nouveaux clips » et le bouton « 🔎 Trouver des vidéos » du thème. Si `untagged > 0` : bandeau « N clips n'ont pas encore de thème » + bouton **« Donner un thème »** (`POST /api/rank/tag`). Options repliables avant de proposer : nombre d'entrées (3–6), « Ordre à l'aveugle » (`blind`), « Version longue 61–75 s » (`long`), filtre créateur (`creator`).
- **Proposer** → `POST /api/rank/plan` → suivre la tâche, puis recharger `GET /api/rank/plans` et ouvrir le plan le plus récent.
- **Écran du plan** : titre (`texts.titles.youtube`), « classé par {by} ». Liste verticale **#1 en haut** : vignette (cover), créateur, hook, score, vues, badge « déjà publié ». **Glisser-déposer pour réordonner** → `PATCH {order}` (anciens rangs dans le nouvel ordre). Sur chaque entrée, menu « Remplacer » → liste des réserves → `PATCH {replace: {rank, reserve}}`. Aperçu de l'ordre d'affichage (`order`, « #5 → #4 → … → #1 ») et des phrases de voix off (`vo`, `verdict`) en lecture seule.
- Boutons : **« Valider et rendre »** → `PATCH {validate: true}` puis `POST /api/rank/plans/{id}/render` ; « Plus tard » (le plan reste dans la liste « Plans en attente »).
- Après le rendu : lien « Ouvrir le ranking » (`project_id`, écran Édition 6.4), et l'encadré « 🎙️ Enregistre ta voix : clipper voice "{dir}" --outro » avec un bouton Copier (sans voix off, le ranking ne part que sur TikTok).
- **Thème d'un clip** : dans l'Édition (6.4), section « Tendance TikTok », ajouter « Thèmes » : 2 listes déroulantes (vide + les 7 thèmes) → `PATCH {themes}`.

### 6.11 Voix off 🎙️ 🆕
Dans l'Édition d'un clip (6.4), nouvelle section **« 🎙️ Voix off »** (aussi sur l'écran d'un ranking rendu, 6.10). Sans elle, le clip ne part pas sur YouTube ni Instagram.
- Données : `GET /api/projects/{id}/clips/{n}/voice`. Une ligne par phrase de `lines` : le texte à dire (champ modifiable, sauvegardé par `PATCH /clips/{n}` `vo_text` / `vo_outro` ; lecture seule pour un ranking), puis le bouton d'enregistrement. Libellés : « Phrase » (clip), « #5 », « #4 »… « Verdict » (ranking, dans l'ordre de `lines`), « Fin (image figée, facultatif) » pour `outro`.
- **Bouton rond « ● Enregistrer »** : `navigator.mediaDevices.getUserMedia({audio: {echoCancellation: false, noiseSuppression: true}})`, décompte 3-2-1 affiché en grand, puis `MediaRecorder` (audio/webm). Pendant la prise : bouton « ■ Stop » rouge qui pulse, chrono, petite jauge de niveau (AnalyserNode) ; arrêt automatique à 15 s. Le flux du micro est fermé après chaque prise (`track.stop()`).
- **Envoi** : `PUT …/voice?part=K` (ou `?outro=true`) avec le Blob en corps brut et son `Content-Type`. Pendant l'envoi : « Nettoyage… ». Ensuite, lecteur audio de la prise (`file`) + durée, boutons « Refaire » (nouvel enregistrement, il remplace l'ancien) et « Supprimer » (`DELETE`). Erreur 400 (prise vide) → toast avec `detail`.
- **Phrase vide** (`text` = `""`) : bouton **« ✍️ Rédiger la phrase »** → `POST /api/projects/{id}/voice/write {only:[n]}` ; à côté d'une phrase existante, petit bouton « ↻ Autre phrase » → même route avec `force: true`. À la fin de la tâche, relire `GET …/voice`. En haut de l'écran Projet (6.2), si des clips validés n'ont pas de phrase : « ✍️ Rédiger les phrases de voix off (N) » → `POST …/voice/write {}`.
- **Choisir le micro** : liste déroulante des entrées audio (`enumerateDevices`), choix gardé en localStorage (deviceId). Prévenir : « Choisis ton micro (ex. RODE AI-1), pas un câble virtuel ».
- Optionnel : bouton « ▶ Revoir le clip » qui lance le lecteur vidéo du clip avant d'enregistrer.
- Quand la 1re phrase (et pour un ranking, celles des entrées) est enregistrée : bouton principal **« Fabriquer la version YouTube/Instagram »** → `POST …/voice/render` (tâche). À la fin : lecteur de `tx` à côté du lecteur TikTok (onglets « TikTok (brut) » / « YouTube + Instagram (voix off) ») et badge « 🎙️ Voix off prête ».
- Si `rendered` est faux : section grisée, « Rends d'abord le clip ».
- Le navigateur demande l'autorisation du micro la première fois : afficher une aide si elle est refusée (« Autorise le micro dans la barre d'adresse »).

### 6.12 Story / carte d'actu 📰 🆕
Format pour YouTube et Instagram : la vidéo 16:9 entière au milieu, une carte blanche fixe en haut avec le titre-histoire en majuscules, pas de sous-titres. Une story est **un clip du projet** avec `segments` (`[{start, end, role}]`, rôles `setup | escalation | climax | reaction | payoff`), `headline` (≤ 90 car.), `profile: "story"` et `layout: "news"`.
- **Écran Projet (6.2)** : bouton **« 📰 Faire une story »** → petite fenêtre : plage facultative « De / À » (temps de la vidéo, ex. 12:30), durée max (curseur 30–60 s, défaut 45) → `POST /api/projects/{id}/story`. Une tâche `story` se lance (comme un rendu) ; à la fin, recharger le projet.
- **Carte d'une story** (galerie, projet) : badge « 📰 Story », durée = somme des segments, la `headline` en majuscules sous la miniature, et une frise des segments (petits blocs colorés par rôle, avec l'heure de début).
- **Édition d'une story (6.4)** : champ **« Titre de la carte »** (`headline`, 90 car. max, compteur ; sauvegardé par `PATCH /clips/{n}`), puis bouton « Refaire le rendu ». La liste des segments est en lecture seule (rôle, début → fin) avec un bouton **« ↻ Proposer un autre arc »** → `POST …/story {replace: n}`. Pas de section hook / contexte / style des sous-titres pour une story.
- **Voix off (6.11)** : obligatoire pour YouTube/Instagram ; deux phrases (« Intro » = `vo_text`, « Verdict » = `vo_outro`). Sans voix off, afficher « TikTok seulement ».
- **À publier** : la version vaut `story` (badge « 📰 Story »).
- La mise en page **« Carte d'actu (news) »** est aussi proposée dans le sélecteur de mise en page d'un clip normal (`layout: "news"`) ; sans `headline`, le hook sert de titre.

### 6.13 SEO TikTok 🔎 🆕
La recherche TikTok fait ~30 % de nos vues : chaque clip a une phrase de recherche.
- **Édition d'un clip (6.4)**, nouvelle section « 🔎 SEO TikTok » : champ **« Phrase de recherche »** (`search_phrase`, 60 car. max, compteur) avec l'aide « ce qu'on taperait dans la recherche TikTok : créateur + GTA 6 + sujet, ou How to … in GTA 6 » ; indicateurs ✅/⚠️ « En tête de la description TikTok » et « Mot-clé à l'écran » (lus dans `copy.parts.seo` : 5 = les deux, 3 = la description seulement) ; champ **« Série »** (`series`, ex. « GTA 6 Tips », avec le numéro `series_n` en lecture seule : « #3 » / « Part 3 ») ; champ **« Commentaire à épingler »** (`pin_comment`, 80 car., bouton « Copier »). Tout est sauvegardé par `PATCH /clips/{n}`.
- **Créer (6.1)** : case **« 🔥 Priorité (nouvelle vidéo d'un gros créateur) »** → `priority: true` dans `POST /api/projects`.
- **Trending (6.1.c)** : nouvel onglet **« 🔥 < 24 h »** (`GET /api/trending?fresh=24`) : cartes avec le badge « 🔥 < 24 h », l'âge en heures, et un bouton « Clipper maintenant » (création du projet avec `priority: true` et `gta: true`). Bouton « Actualiser » → `POST /api/trending {fresh: 24}`. Si `missing` n'est pas vide : bandeau « Créateurs prioritaires non suivis : … » avec le bouton d'ajout de chaîne.
- **Réglages** : liste des **requêtes de recherche** (`/api/searches`) : nom, jours restants, bouton supprimer, champ d'ajout (même composant que les tendances TikTok).
- **À publier** : afficher `pin` (commentaire à épingler) sous les posts TikTok, avec un bouton « Copier ».

### 6.14 Comptes (GTA / Foot) 🆕
Deux comptes de publication séparés : `gta` (@Tyler_StrikeX, l'actuel) et `foot` (clips foot). Chacun a ses projets, sa file « À publier » (Buffer), ses stats, ses créateurs suivis, ses tendances et recherches.
- **En-tête (toutes les pages)** : un **sélecteur de compte** (pastille avec le libellé `label` du compte actif, ex. « GTA 6 · @Tyler_StrikeX » / « Foot · Stream FC ») lu dans `GET /api/accounts` (`active`, `accounts[]` : `name`, `label`, `root`, `handles`, `buffer_channels`, `watermark`, `preset`). Choisir un compte → `PUT /api/account {name}` puis **recharger toutes les données** (projets, galerie, À publier, stats, trending, réglages). Couleur d'accent : sunset Vice City pour gta, vert gazon `#1DB954` pour foot.
- Les tâches déjà lancées gardent leur compte ; une tâche lancée après le changement est faite sur le nouveau compte.
- **Créer (6.1)** : sur le compte foot, la case « GTA VI » est remplacée par **« ⚽ Preset foot »** (cochée par défaut ; `foot: true` dans `POST /api/projects`).
- **Trending** : les onglets viennent de `modes` (le compte gta a « GTA 6 », le compte foot a « football ») ; bouton « Actualiser » → `POST /api/trending {mode}`. Sur foot, afficher les badges `watchalong` (« 👀 Watch-along ») et `foot_why` (raisons du bonus) dans la vue 🔥 < 24 h.
- **Réglages** : section « Comptes » en lecture seule (pseudos, canaux Buffer : si `buffer_channels` est vide, afficher « canal choisi par pseudo »).
- Un candidat ou un clip avec `bcast: 1` (images TV) : badge rouge « 📺 Images TV — non publiable ».
- **Tendances (Réglages)** : la liste suit le compte actif. Bouton **« 🔎 Chercher les tendances de la semaine »** → `POST /api/trends/discover` (tâche). Les tendances trouvées automatiquement ont `source: "auto"` : badge « 🤖 auto » à côté du nom (supprimables comme les autres).
- **Trending, compte foot** : l'onglet « Mes chaînes » contient aussi les vidéos football de tout YouTube ; chaque vidéo a `source` (`channels` / `topic`) → petit badge « suivie » ou « découverte ». Chaque vidéo peut avoir `fit` (liste de raisons : « créateur foot suivi », « format défi / réaction ») → petites pastilles vertes sous le titre.

### 6.15 Consigne, noms, watermark, bruitages 🆕
- **Créer (6.1)** : champ texte facultatif **« Consigne pour cette vidéo »** (placeholder : `only the fails`, 200 caractères max) → `focus` dans `POST /api/projects`. Sous la consigne, aide grise : « Les moments qui collent passent en premier. » Case **« Sans watermark »** (décochée par défaut) → `watermark: false` (test de portée des Reels).
- **Propositions / édition d'un clip** : si le clip a `focus_match: true`, badge **« 🎯 Consigne »** à côté du score. Si son id correspond à une candidate du digest avec `src` = `text` ou `both`, badge **« 📝 Repéré dans le texte »** (phrase forte dite calmement). Ces badges sont informatifs, rien à cliquer.
- **Réglages → « Noms bien écrits »** : liste lue par `GET /api/names?preset=&creator=` (`names`, `fixes` variante → bon nom). Formulaire « Ajouter » : nom + variantes séparées par des virgules + portée (tous / ce preset / ce créateur) → `POST /api/names {name, variants, creator?, preset?}`. Croix sur un nom → `DELETE /api/names/{name}` (404 = nom du preset, non supprimable ici : afficher « défini dans le preset »). Phrase d'aide : « Aide Whisper sur Lucia, Leonida, les pseudos… et corrige les variantes dans les sous-titres. »
- **Rankings, plan** : interrupteur **« Bruitages »** (vrai par défaut, champ `sfx` de la vue du plan) → `PATCH /api/rank/plans/{id} {sfx: true|false}` avant le rendu.

### 6.16 Cadrage : image entière, facecam, zone de jeu 🆕
- **Mise en page** (édition d'un clip, menu existant « Mise en page ») : nouvelle valeur **`blur`** affichée « 🖼️ Image entière » (la vidéo 16:9 en entier au milieu, la même image floutée en fond). C'est aussi le choix automatique quand la vidéo n'a ni facecam ni visage.
- **Édition d'un clip → bloc « Cadrage »** (sous la mise en page), 3 curseurs, chacun avec « ↺ auto » à côté :
  - « Taille de la facecam » : `cam_h` de 0,25 à 0,45 (défaut 0,375), affiché en % de la hauteur ; visible seulement si la mise en page est facecam (ou auto avec un cadre facecam) ;
  - « Zone de jeu ← → » : `game_x` de 0 (gauche) à 1 (droite), défaut 0,5 ;
  - « Zoom » : `zoom` de 1 à 1,6 (défaut 1).
  Enregistrement → `PATCH /api/projects/{id}/clips/{n} {cam_h, game_x, zoom}` ; « ↺ auto » envoie `null` pour ce champ. Puis bouton « Re-rendre ce clip » (existant).
- **Case « Utiliser pour tous les clips de {créateur} »** sous les curseurs : si cochée, envoie aussi `PUT /api/projects/{id}/framing {cam_h, game_x, zoom}` (mémorisé pour le créateur, ses prochaines vidéos aussi). Valeurs actuelles, défauts et bornes : `GET /api/projects/{id}/framing` (`frame`, `defaults`, `limits`) ; bouton « Oublier pour ce créateur » → `DELETE /api/projects/{id}/framing`.
- **Mini-aperçu 9:16** à côté des curseurs (comme le cadreur, section 7) : bande du haut = facecam sur `cam_h` de la hauteur, bas = zone de jeu (rectangle au centre `game_x`, d'autant plus étroit que `zoom` est grand) ; pour `blur` : image entière au milieu, fond flou autour.

## 7. Le cadreur de facecam (composant clé)

- Modale plein écran (verre niveau 3) avec l'image `GET /frame?t=…`. Lis `X-Width` et `X-Height` (taille réelle de la vidéo) et `X-Duration`.
- **Curseur de temps** sous l'image, de 0 à la durée, pour trouver une image où la cam est bien visible (recharge `frame?t=`).
- L'utilisateur **dessine un rectangle** à la souris (bordure rose, coins en poignées rondes). Il peut ensuite le déplacer et le redimensionner par les coins.
- Conversion : `x_réel = x_affiché × X-Width / largeur_affichée`, et pareil pour y, w et h. Arrondis à l'entier.
- Aperçu en direct à droite : un mini rendu 9:16 avec la zone cadrée en haut (37,5 % de la hauteur, ou `cam_h` du créateur s'il est réglé, voir 6.16) et le reste de l'image (jeu) en bas, pour visualiser le résultat.
- Boutons : « Valider » → `PUT /cam {x,y,w,h, remember}` avec la case **« Mémoriser pour {créateur} »** cochée par défaut ; « Pas de facecam » → `DELETE /cam` ; « Annuler ».

## 8. Ergonomie

- Tout bouton qui lance une tâche se désactive et affiche « En file… » ou « En cours… » tant que la tâche n'est pas terminée.
- Raccourcis : `N` = Create ; `G` = Gallery ; `Espace` = lecture/pause du clip survolé ou ouvert ; `←` / `→` dans l'Édition = clip précédent / suivant.
- Les textes générés restent sélectionnables. Les boutons « Copier » affichent ✓ pendant 1 s.
- États vides soignés sur chaque écran (icône dans une pastille en verre + une phrase + un bouton).
- Squelettes de chargement en verre (reflet qui passe) plutôt que des spinners.
- Durées en `H:MM:SS` (ou `MM:SS` pour un clip). Dates relatives (« il y a 2 h »). Grands nombres abrégés (12,5 k).

## 9. Ce qui n'est pas dans l'interface (ne pas inventer)

- Éditer une vidéo qui n'a pas été faite par Clipper (pour une vidéo du PC → **Create › Vidéo sur le PC**).
- Corriger le texte des sous-titres mot par mot.
- Publier automatiquement sur les plateformes.
- Importer une image perso comme cover (prévu plus tard).
- **Changer l'image de fond** (prévu plus tard, voir 5.1 : le code doit juste le rendre facile).

## 10. Vérification visuelle (à chaque écran)

- Le texte reste lisible sur les zones les plus claires de l'image (le soleil, en bas au centre).
- Il n'y a qu'**un** élément lumineux rose par zone (l'actif), pas dix.
- Avec « Réduire la transparence » activé, tout reste lisible et cohérent.
- La Gallery défile de façon fluide avec 60 vignettes.

## 11. Ordre de construction (une étape à la fois)

1. Jetons de design + composants de verre (5) + fond, puis client API (avec la gestion des 🆕 de 4.3), layout et panneau Tâches.
2. Gallery (6.3), les trois onglets.
3. Create (6.1.a), avec suivi de la tâche jusqu'à l'ouverture du projet.
4. Écran Projet (6.2) : questions, actions, liste des clips, rendu.
5. Éditeur de style (6.5) puis Édition d'un clip (6.4).
6. Cadreur de facecam (7).
7. Live (6.6) et file d'attente (6.1.b).
8. Stats (6.7) et Settings (6.8).
9. Finitions : raccourcis, états vides, squelettes, notifications.
10. v2.6 : tendances TikTok (6.1.c, badges, 6.4 section 5) puis Versus (6.3.a) ; v2.6.1 filtre lives/vidéos (6.1.c) ; v2.6.2 plateformes de « Publier maintenant » (6.9).
11. v2.7 : Twitch (6.1.a, 6.1.c, 6.6).
12. v2.8 : rétention et Instagram dans Stats (6.7).
13. v3.0 : Rankings (6.10) et thèmes dans l'Édition (6.4).
14. v3.1 : Voix off dans l'interface (6.11).
15. v3.2 : mode Rankings dans « Ça buzze » (6.1.c) + bouton dans 6.10.
16. v3.3 : « Rédiger la phrase » dans 6.11 et 6.2.

À chaque étape, teste avec le moteur réel lancé par `clipper ui`.
