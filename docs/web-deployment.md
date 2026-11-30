# Web deployment

The stable web app is the repository's `site/` directory, deployed to Cloudflare Pages project **stormdesk**, with production branch **main** and domain **app.mystormdesk.com**. The **mystormdesk** project is the separate marketing site; do not deploy the application there.

After CI passes and the change is merged to `main`, deploy the matching checkout:

```sh
npx wrangler pages deploy site --project-name stormdesk --branch main --commit-hash "$(git rev-parse HEAD)"
```

Verify the production URL, the gauge style selector and live HookEcho radar. A branch other than `main` creates a preview deployment. Keep the preceding successful production deployment available in Cloudflare Pages for rollback.

Web deployments do not replace native installers or update a user's local collector. Versioned native releases use `.github/workflows/release.yml`; server-only features require a matching desktop/server build. Existing settings, weather archives and the lightweight browser interface remain compatible.

The release workflow builds a versioned Docker image. After the matching GitHub release is published, run the **Promote published container** workflow with that version tag to update `latest`. The same workflow can restore the previous published image if needed.

## Marketing site

Cloudflare Pages deploys `marketing/` to **mystormdesk.com** from GitHub's `main` branch. The **Index changed marketing pages** workflow uses the last successful run as its checkpoint. It waits for production to serve the committed HTML and ownership key before submitting changed canonical URLs. Check that workflow's log for the submitted URLs and the IndexNow response.

For a preview and local checks:

```sh
node marketing/tests/promotion.mjs
npx wrangler pages dev marketing
```

Update `marketing/promotion.json` and `marketing/updates/feed.xml` when publishing a new guide or tour. Keep the tour's thumbnail and video URLs in sync between the watch page and the video sitemap. The linked update card follows the latest accepted publication in the HookEcho promotion state and falls back to the tour when that state is unavailable.
