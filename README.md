# 👗 Dressform

A lightweight, self-hosted virtual wardrobe web app for visualizing outfits on a custom avatar, organizing clothing items, and picking daily looks—built with Node.js, Express, and SQLite, and designed to run smoothly on desktop browsers or a wall-mounted tablet display.

---

## ✨ Features

- **Interactive Avatar Dressing:** Layer tops, bottoms, outerwear, and footwear onto your avatar to preview full outfits before getting dressed.
- **Precision Fit Controls:** Fine-tune how each garment sits using mesh fit adjustments, trim sliders, mirror toggles, and individual shoe alignment.
- **Outerwear Shirt Masking:** Automatically mask underlying shirts when layering jackets, sweaters, or coats.
- **Outfit Categorization & Editing:** Save, tag, categorize, and update favorite outfits for quick daily selection.
- **Kiosk & Tablet Friendly:** Clean, distraction-free interface suited for a dedicated wall-mounted display.
- **Self-Hosted & Private:** All clothing cutouts, avatar assets, and outfit data stay local in a single `./data` volume backed by SQLite.

---

## 🐳 Quick Start (Docker Compose)

```yaml
services:
  closet:
    image: ghcr.io/zdcentral/closet:latest
    container_name: my-closet
    ports:
      - "8067:3000"
    environment:
      NODE_ENV: production
      PORT: "3000"
      TZ: America/Los_Angeles
    volumes:
      - ./data:/app/data
    restart: unless-stopped
    init: true
    healthcheck:
      test: ["CMD-SHELL", "node -e \"fetch('[http://127.0.0.1:3000/api/state').then(r](http://127.0.0.1:3000/api/state').then(r) => process.exit(r.ok ? 0 : 1)).catch(() => process.exit(1))\""]
      interval: 30s
      timeout: 5s
      retries: 3
      start_period: 15s
```

---

## 📦 Building & Publishing Images

To compile a new version locally and push it to GitHub Container Registry (GHCR):

```bash
git pull
docker build --no-cache -t ghcr.io/zdcentral/closet:latest -t ghcr.io/zdcentral/closet:*** .
docker push ghcr.io/zdcentral/closet:latest
docker push ghcr.io/zdcentral/closet:***
docker compose pull
```
