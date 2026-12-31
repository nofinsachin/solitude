# Solitude

Alone but not lonely. A personal writing site built with Hugo and deployed to GitHub Pages.

## Writing a post

The Posts page is a grid of numbered tiles (001, 002, ...). The **file name decides the tile**:

```
hugo new content posts/001.md     # creates a draft that will land on tile 001
```

Edit `content/posts/001.md`. The `title` in the front matter is the heading shown on the tile.

```
---
title: "My first post"
date: 2026-12-31T17:30:00+01:00
description: ""
draft: true        # remove this line, or set it to false, to publish
---

Your markdown here.
```

Publish by committing and pushing to `main`; the workflow builds and deploys the site.

Rules:
- `001.md` goes to tile 001, `007.md` to tile 007, and so on. Empty tiles stay as placeholders.
- A file without a number (`my-post.md`) takes the first free tile, newest first.
- A post with `draft: true`, or with a date in the future, is not published.
- The grid grows in rows of three when a number goes beyond the last row.

## Preview

`hugo server` (add `-D` to see drafts)

## Deploy

Push to `main`. The workflow in `.github/workflows/deploy.yml` builds and publishes.
In the repo settings, Pages > Source must be "GitHub Actions".
