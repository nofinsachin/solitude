# Solitude

Alone but not lonely. A personal writing site built with Hugo and deployed to GitHub Pages.

- New post: `hugo new content posts/my-post.md`, write it, remove `draft: true`.
- Local preview: `hugo server`
- Deploy: push to `main`. The workflow in `.github/workflows/deploy.yml` builds and publishes.
  In the repo settings, set Pages > Source to "GitHub Actions".
