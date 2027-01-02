<p align="center">
  <img src="public/logo.webp" alt="Dressform Logo" height="110" />
</p>

<h1 align="center">Dressform</h1>

<p align="center">
  A lightweight, self-hosted virtual wardrobe and outfit planner for visualizing layered outfits on a custom avatar, fine-tuning garment fit, organizing your closet, and saving real-life lookbook photos.
</p>

<p align="center">
  Built with Node.js, Express, SQLite, and HTML5 Canvas — designed for desktop browsers, wall-mounted 7-inch kiosk tablets, and installable mobile PWAs.
</p>

---

## Screenshots

Drop screenshots into [`docs/screenshots/`](docs/screenshots/) using the filenames below and uncomment the `<img>` tags to display them here:

| Desktop — Saved Outfits & Avatar Stage | Cycle — Multi-Layer Dressing & Style Variants |
| :---: | :---: |
| <!-- <img src="docs/screenshots/desktop-outfits.png" alt="Desktop Saved Outfits and Avatar Stage" width="100%" /> --> *Add screenshot at `docs/screenshots/desktop-outfits.png`* | <!-- <img src="docs/screenshots/cycle-layering.png" alt="Cycle Tab Multi-Layer Dressing" width="100%" /> --> *Add screenshot at `docs/screenshots/cycle-layering.png`* |

| Precision Fit & Customizable Warp Grid Editor | Closet & Real-Life Outfit Photo Gallery |
| :---: | :---: |
| <!-- <img src="docs/screenshots/fit-editor.png" alt="Fit and Warp Grid Editor" width="100%" /> --> *Add screenshot at `docs/screenshots/fit-editor.png`* | <!-- <img src="docs/screenshots/closet-photos.png" alt="Closet and Outfit Photo Gallery" width="100%" /> --> *Add screenshot at `docs/screenshots/closet-photos.png`* |

| Mobile / PWA — Sticky Stage & Bottom Sheet | Settings — 5 Color Palettes & 4-State Avatars |
| :---: | :---: |
| <!-- <img src="docs/screenshots/mobile-sheet.png" alt="Mobile Sticky Stage and Bottom Sheet" width="260" /> --> *Add screenshot at `docs/screenshots/mobile-sheet.png`* | <!-- <img src="docs/screenshots/themes-settings.png" alt="Settings, Themes, and 4-State Avatars" width="100%" /> --> *Add screenshot at `docs/screenshots/themes-settings.png`* |

---

## Features

### Virtual Try-On & Layering
- **4-State Dynamic Avatar Switcher:** Upload up to four avatar variants (**Base / Undergarments**, **Top Mannequin**, **Bottom Mannequin**, and **Full Mannequin**). Dressform preloads all variants in memory and automatically swaps between them with zero flicker based on which clothing layers are equipped (falling back cleanly to Base when optional variants aren't set).
- **Full Multi-Layer Outfits:** Dress your avatar across **Jacket (Outerwear)**, **Overshirt / Mid-Layer**, **Undershirt (Top)**, **Dress / One-Piece**, **Bottom**, **Shoes**, and **unlimited ordered Accessories**.
- **Multi-Category ("OR" Slot) Garments:** Assign any clothing item to multiple interchangeable slots (for example, an overshirt that can also be worn as an undershirt or jacket) with mutually exclusive equipping and automatic slot-aware Z-index layering.
- **Style Variants:** Optionally add alternate ways to wear a garment (such as *Tucked*, *Tied*, or *Rolled*) with independent fit, warp mesh, Z-index, masks, and an optional alternate cutout image — completely invisible on normal items until used.

### Precision Fit Editor
- **Customizable Warp Grids:** Choose per-item and per-variant warp grid density across **`2×2`**, **`3×3`**, **`4×4`** (default), **`5×5`**, **`6×6`**, and **`8×8`** meshes, combining bilinear (`2×2`) and bicubic Catmull-Rom (`3×3`–`8×8`) deformation, **Mirror Left/Right** pin dragging, and **non-destructive resampling** when switching grid sizes.
- **Box Transform & Z-Order:** Interactive drag-to-move, 8-handle resizing, rotation slider, and per-layer Z-index ordering.
- **Avatar & Layer Masking:** Freehand erase brushes to tuck tops, hide underlying garments behind jackets/overshirts, or cleanly mask body edges.
- **Split / Mirror / Clone Pairs:** Opt-in paired controls for **Shoes** and **Accessories** (earrings, cuffs, hair clips) with independent left/right position, scale, rotation, and mirroring.

### Closet, Cropping & Outfit Photos
- **Interactive Garment Cropper:** Built-in mouse- and touch-friendly cropper when adding a new item or recropping an existing closet garment.
- **Automatic WebP Optimization:** New garment cutouts, thumbnails, avatars, and outfit photos are automatically EXIF-rotated, metadata-stripped, resized, and converted to lightweight `.webp` via `sharp` while preserving alpha transparency.
- **Real-Life Outfit Photo Gallery:** Attach real-life photos to saved outfits and/or bidirectionally tag individual closet items, replace photos without losing tags or notes, and **Load on Avatar** in one tap.
- **Outfit Organization:** Filter looks by season, warmth rating, and custom categories (with inline category creation and safe deletion that never removes outfits).

### Themes, Weather & Cross-Device Design
- **5 Built-In Color Palettes:** Switch palettes in Settings — *Rosewater* (default), *Matcha & Oat*, *Chambray & Linen*, *Espresso Velvet* (warm dark), and *Starlight Slate* (cool dark) — with monochrome Unicode icons and lifted dark-mode garment surfaces so dark clothing cutouts stay visible.
- **Optional Local Weather Bar:** Built-in daily forecast powered by Open-Meteo (with Nominatim address fallback, 30-minute caching, and °F/°C toggle) — no API keys required.
- **Responsive Desktop, Kiosk & Mobile PWA:** Clean 2-column desktop/tablet workspace, plus a native-feeling mobile **Sticky Avatar Stage + 3-Detent Draggable Bottom Sheet** with an installable Web App Manifest and strict network-first Service Worker.
- **Self-Hosted, Fast & Hardened:** Everything lives in a single SQLite database (`WAL` mode) and uploads folder with zero external accounts or tracking. Runs as a non-root user inside a read-only container with Helmet strict CSP, CSRF origin protection, and sandboxed uploads.

---

## Quick Start (Plug & Play with Docker Compose)

You don't need to clone the repository to run Dressform. Just save [`docker-compose.yml`](docker-compose.yml) and start it:

```bash
curl -O https://raw.githubusercontent.com/zdcentral/Closet/main/docker-compose.yml
docker compose up -d
```

Then open **`http://localhost:8067`** in your browser (or `http://<your-server-ip>:8067` from your phone or tablet).

### `docker-compose.yml`

```yaml
services:
  dressform:
    image: ghcr.io/zdcentral/closet:latest
    # Uncomment below to build locally from source instead of pulling the prebuilt image:
    # build: .
    container_name: dressform
    ports:
      - "${DRESSFORM_PORT:-8067}:3000"
    environment:
      NODE_ENV: production
      PORT: "3000"
      # Set your local timezone (e.g., America/New_York, America/Los_Angeles, Europe/London)
      TZ: ${TZ:-UTC}
    volumes:
      # Named volume works out-of-the-box on all platforms with zero folder permission issues.
      - dressform_data:/app/data
      # Prefer a host bind mount instead? Comment out the line above, uncomment below,
      # and ensure the folder is writable by UID 1000 (mkdir -p ./data && chown 1000:1000 ./data):
      # - ./data:/app/data
    restart: unless-stopped
    init: true
    read_only: true
    tmpfs:
      - /tmp
    cap_drop:
      - ALL
    security_opt:
      - no-new-privileges:true
    healthcheck:
      test: ["CMD-SHELL", "node -e \"fetch('http://127.0.0.1:3000/healthz').then(r => process.exit(r.ok ? 0 : 1)).catch(() => process.exit(1))\""]
      interval: 30s
      timeout: 5s
      retries: 3
      start_period: 15s

volumes:
  dressform_data:
    name: dressform_data
```

### Optional Customization (`.env`)

Create an optional `.env` file next to `docker-compose.yml` to customize the port or timezone without editing the compose file:

```env
DRESSFORM_PORT=8067
TZ=America/Los_Angeles
```

| Variable | Default | Description |
| --- | --- | --- |
| `DRESSFORM_PORT` | `8067` | Host port exposed on your machine or server |
| `TZ` | `UTC` | Container timezone (IANA format, e.g. `America/New_York`, `Europe/London`) |
| `PORT` | `3000` | Internal Express listen port inside the container |
| `DATA_DIR` | `/app/data` | Directory where `closet.db` and `uploads/` are stored |

### Updating & Backups

- **Update to the latest release:**
  ```bash
  docker compose pull && docker compose up -d
  ```
- **Back up your wardrobe (named volume):**
  ```bash
  docker run --rm -v dressform_data:/data -v "$PWD":/backup alpine \
    tar czf /backup/dressform-backup-$(date +%F).tar.gz -C /data .
  ```
- **Reverse Proxies:** Dressform supports `X-Forwarded-Host` out of the box and works cleanly behind Nginx, Caddy, Traefik, Tailscale Serve, or Cloudflare Tunnel (HTTPS is recommended to enable full PWA installation on iOS/Android).

---

## Local Development (Without Docker)

Requires **Node.js 22+**.

```bash
git clone https://github.com/zdcentral/Closet.git
cd Closet
npm install
npm run build:css
npm start
```

The app starts on `http://localhost:3000` by default and stores data in `./data/`.

---

## Building & Publishing Images

Releases pushed through GitHub automatically build and publish to GHCR via [`.github/workflows/release.yml`](.github/workflows/release.yml). To build and push manually:

```bash
git pull
docker build --no-cache -t ghcr.io/zdcentral/closet:latest -t ghcr.io/zdcentral/closet:<version> .
docker push ghcr.io/zdcentral/closet:latest
docker push ghcr.io/zdcentral/closet:<version>
docker compose pull && docker compose up -d
```

---

## Tech Stack

- **Backend:** Node.js 22, Express, `better-sqlite3` (WAL mode), `sharp` (WebP processing), `multer`, `helmet`, `compression`
- **Frontend:** Vanilla JavaScript, HTML5 Canvas (bicubic/bilinear warp mesh renderer), Tailwind CSS v3, PWA Service Worker
- **Weather:** Open-Meteo Forecast & Geocoding APIs with Nominatim fallback (no API keys required)
