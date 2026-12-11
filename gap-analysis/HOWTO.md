This article is [now available here](https://w3c.github.io/i18n-drafts/pages/documenting_gaps).

## Updating the Chinese and Japanese matrix rows

With Node.js 20 or later and Google Chrome installed, run these commands from the repository root.

```sh
npm ci --prefix gap-analysis/scripts
node gap-analysis/scripts/update-clreq.mjs
node gap-analysis/scripts/update-jlreq.mjs
git diff -- gap-analysis/language-matrix-data/language-matrix-data.js
```

The updaters use **Show summary** from the [Chinese editor’s draft](https://www.w3.org/International/clreq/gap-analysis/) and the [Japanese editor’s draft](https://www.w3.org/International/jlreq/gap-analysis/). Pass `--summary` to either script to print the validated draft rows without writing the matrix file.

The [GitHub Actions workflow](../.github/workflows/update-language-matrix.yml) runs daily at 08:00 UTC and can also be run manually from the Actions tab. It creates or updates a pull request when the scores differ from the default branch.
