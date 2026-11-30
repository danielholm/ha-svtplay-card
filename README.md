# SVT Play Card

[![HACS Custom](https://img.shields.io/badge/HACS-Custom-41BDF5.svg)](https://hacs.xyz)
[![Latest release](https://img.shields.io/github/v/release/danielholm/ha-svtplay-card?display_name=tag)](https://github.com/danielholm/ha-svtplay-card/releases/latest)
[![GitHub downloads](https://img.shields.io/github/downloads/danielholm/ha-svtplay-card/total)](https://github.com/danielholm/ha-svtplay-card/releases)

[![Open your Home Assistant instance and add this repository to HACS](https://my.home-assistant.io/badges/hacs_repository.svg)](https://my.home-assistant.io/redirect/hacs_repository/?owner=danielholm&repository=ha-svtplay-card&category=plugin)

A Lovelace card that turns SVT Play programme names or links into tap-to-play buttons for your Home Assistant media players.

Type `Aktuellt`, `Trädgårdstider`, or paste a link such as `https://www.svtplay.se/agenda`. The card converts the input to a programme slug and calls the [`svt_play`](https://github.com/lindell/home-assistant-svt-play) integration.

## Requirements

- The [home-assistant-svt-play](https://github.com/lindell/home-assistant-svt-play) integration
- A media player supported by that integration, such as a Chromecast
- Home Assistant 2024.8 or newer

## Installation

### HACS

Use the **Open your Home Assistant instance and add this repository to HACS** button above, or:

1. Open HACS in Home Assistant.
2. Open **Frontend**.
3. Open the menu and select **Custom repositories**.
4. Add `https://github.com/danielholm/ha-svtplay-card` with category **Dashboard**.
5. Find **SVT Play Card**, download it, and reload the browser.

This repository is prepared for inclusion in the HACS default repository catalogue. Until it is listed there, add it as a custom repository.

### Manual installation

1. Download `svtplay-card.js` from the [latest release](https://github.com/danielholm/ha-svtplay-card/releases/latest).
2. Copy it to `/config/www/svtplay-card.js`.
3. Go to **Settings → Dashboards → Resources**.
4. Add `/local/svtplay-card.js` as **JavaScript Module**.
5. Reload the browser.

## Configuration

```yaml
type: custom:svtplay-card
entity: media_player.living_room_tv
columns: 2
programs:
  - Rapport
  - Aktuellt
  - https://www.svtplay.se/agenda
  - program: Trädgårdstider
    image: /local/svtplay/tradgardstider.jpg
  - program: Rapport
    name: Rapport (kitchen)
    entity: media_player.kitchen
    mode: suggested
  - https://www.svtplay.se/kanaler/svt1
```

### Card options

| Option | Default | Description |
|---|---:|---|
| `entity` | – | Default media player; required unless every programme has its own entity |
| `programs` | – | Programme names, SVT Play links, or programme objects |
| `mode` | `latest` | `latest`, `suggested`, `channel`, or `video` |
| `columns` | `2` | Number of columns |
| `aspect_ratio` | `16/9` | Tile aspect ratio |
| `show_names` | `true` | Show names on tiles with images; tiles without images always show names |
| `title` | – | Optional card header |

### Programme options

| Option | Description |
|---|---|
| `program` | Programme name or SVT Play link (`url` is also accepted) |
| `name` | Label shown on the tile |
| `image` | Image URL, such as `/local/...` or an `svtstatic.se` URL |
| `mode` | Overrides the card mode |
| `entity` | Overrides the card media player |
| `category` | Passed to `play_latest` as a category filter |
| `exclude_category` | Passed to `play_latest` to exclude a category |

## Input interpretation

| Input | Result |
|---|---|
| `Trädgårdstider` | `tradgardstider` |
| `Go'kväll` | `go-kvall` |
| `https://www.svtplay.se/agenda` | Programme `agenda` |
| `https://www.svtplay.se/video/<id>/rapport/...` | Exact video ID using `play_videoid` |
| `https://www.svtplay.se/kanaler/svt1` | Channel `svt1` using `play_channel` |

Invalid entries are displayed as disabled, dashed tiles. Hover over or otherwise inspect the tile to see the error.

## Images

The card does not retrieve artwork by itself because SVT APIs are not directly available to the browser. Set `image:` for each programme. Images placed under `/config/www/` remain local and do not depend on SVT changing its image IDs. Tiles without images use a stable colour derived from the programme title.

## Badges

The version badge shows the latest GitHub release tag. The downloads badge counts downloads of assets attached to GitHub releases; it does not count HACS installations. These badges will show meaningful values once releases are published.

## License

MIT
