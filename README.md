# Editorial WordPress Theme

A bilingual WordPress theme for publishing product catalogs, articles and recipes. Readers can compare products, browse galleries and filter recipes by region and ingredient. Editors manage the content and media in WordPress.

## Explore the code

| Feature | Start here | What to look for |
| --- | --- | --- |
| Bilingual pages | [Routes](theme/routes.php) · [Page templates](theme/pages/) · [Reading layouts](theme/layouts/) | How English and Chinese pages share a layout while keeping their own navigation and copy |
| Responsive design | [Cascade order](theme/integration.css) · [Shared modules](theme/styles/) · [Component styles](theme/assets/css/) | Separate spacing rules for images, captions, text and buttons, with system fonts for Chinese |
| Product galleries | [Product view](theme/product-detail.php) · [Scripts](theme/assets/js/) · [Gallery tests](qa/verify_product_gallery.cjs) | How the theme presents product images and handles interaction |
| Content updates | [Content runtime](theme/content-runtime.php) · [Shared blocks](theme/shared-content.php) | How edits and deletions invalidate cached content |
| Releases | [Build scripts](scripts/) · [Offline tests](qa/) · [GitHub Actions workflow](.github/workflows/publish-theme.yml) | How a source commit becomes an installable theme |

For a small example, open the [English](theme/pages/en/new.php) and [Chinese](theme/pages/zh/new.php) new arrivals templates side by side. Follow the shared spacing rules in [spacing.css](theme/styles/spacing.css) to see how the image margins and button spacing change on phones.

Edit [shared styles](theme/styles/) or [homepage styles](theme/assets/css/home/) and list each module once in [integration.css](theme/integration.css) or [home-editorial.css](theme/assets/css/home-editorial.css), respectively. The source theme uses native CSS imports. The build combines the files in their original order. The [style index](scripts/style-index.mjs) records which rules belong to each component. [WordPress](theme/page-styles.php) uses the route and rendered blocks to include the applicable CSS in its original order. Keep shared selectors available everywhere and register components inserted by JavaScript on every route that uses them. Unknown routes use the full cascade.

Shared utility, newsletter and large fixed stylesheets use versioned links in their original positions. The build also writes three reusable detail sheets for article sharing, product sharing and product comparison. WordPress checks the exact selected CSS against each version before linking it. Additional blocks or a missing variant keep the selected rules inline. Keep the original sharing and comparison files for client-side fallback. The [theme cache policy](theme/.htaccess) applies only to static assets. The release check verifies stylesheet links and versions using the same eight public responses.

[Utility styles](theme/assets/css/tailwind.css) are shared by both layouts. Use the existing zero-specificity `:where(.lux-home-root)` and `:where(:root:not(.lux-home-root))` prefixes only for their differences. The build removes those prefixes and keeps the original order in each page variant.

## Build and test locally

Use Node.js 22, npm, PHP CLI 8.2 or later, Python 3 and `zip`. Run these commands from the repository root.

```sh
npm ci --ignore-scripts --no-audit --no-fund
npm run check
```

The check builds the theme, validates the package and runs the PHP and JavaScript tests offline. The unpacked theme and the installation ZIP appear in `.deploy/`. Keep the generated directory name and package identifiers intact so existing WordPress installations can recognize updates.

WordPress owns the menus, product data, articles, logos and media. A fresh installation needs its own content. The [standalone integrations](integrations/) have separate installation and test instructions.

## Editing WordPress fields

- **Navigation** — In Tools → 导航与栏目介绍, move entire entries in `pages` to change their order per language. An empty array keeps the page title. An empty list of pages hides the menu.
- **Recipes** — Choose regions and ingredients in the post editor. The localized options come from the navigation settings. An unclassified recipe stays in the full list.
- **Enquiries** — Tools → 网站展示文案 pairs `inquiry-topic-<id>` with `inquiry-subject-<id>`. Set each form option’s value to the stable ID and edit its visible wording in the WordPress page. The `quote-` prefix restricts an ID to the quotation form. The `contact-` prefix supports both forms. Legacy option values must match the corresponding topic field. A blank topic or subject disables that option.
- **Products** — The product editor controls the card description, packaging and price. Product links use the published WordPress route. A blank card description follows the WordPress excerpt unless the hide option is selected.

## Release a change

1. Make changes on `source`, the default branch. Pull requests run checks only.
2. A push that changes the theme, build tools, tests or release workflow starts GitHub Actions. Documentation changes alone leave the site untouched.
3. After verification, the workflow confirms the source revision is current and publishes the tested files to `main`. That branch contains the installable theme with `style.css` and `functions.php` at its root.
4. Deployer for Git installs the theme from `main`. The workflow checks the build ID, key assets and page cache on the home, product, blog and recipe pages in both languages.

Keep the two branch histories separate. Avoid direct edits to `main` and merges between branches. To roll back a code change, revert it on `source` and publish again. Restore editorial content in WordPress.

## Deployment safeguards

- GitHub Actions uses its built-in token to update `main`. Only the installation step receives the `WORDPRESS_DEPLOY_URL` secret. Avoid a second webhook that deploys every push.
- If the installation result is unclear, check the WordPress deployment log and public build ID before requesting another install. Stop verification on access restrictions, timeouts or server errors.
- The workflow checks the repository and owner IDs. A repository rename preserves those IDs. A fork or transfer requires a separate deployment review.
- Keep the installed theme directory, installer package key and branch stable. The installer downloads directly from [this repository](https://github.com/errpenk/editorial-wordpress-theme) on `main`. Its webhook key identifies the installed theme. [The destination filter](theme/repository-update.php) preserves that folder before the staging plugin runs.
