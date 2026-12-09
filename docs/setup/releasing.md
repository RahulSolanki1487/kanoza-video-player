# Releasing to npm

Four packages are published together, always with the same version: `@kanoza/player`, `@kanoza/react-video-player`, `@kanoza/vue-video-player` and `@kanoza/angular-video-player`. Versions and changelogs are managed with [Changesets](https://github.com/changesets/changesets). Publishing runs in GitHub Actions with npm **provenance**, so each version on npm carries a signed statement of which repository, commit and workflow built it.

The demo apps, the e2e tests and the reference backend are private and are never published or versioned.

## One-time setup (the `@kanoza` organization owner)

1. **Check the repository is public.** npm only issues provenance for public repositories; a private repository makes the publish fail.
2. **Turn on two-factor authentication** for your npm account and for the organization (organization settings, "Require two-factor authentication").
3. **Create a publish token** on npmjs.com: *Access Tokens*, *Generate New Token*, *Granular Access Token*. Give it a short expiry, permission **Read and write** on packages in the `@kanoza` scope only, and (if offered) allow it to bypass two-factor authentication for publishing, because a workflow cannot type a code.
4. **Save it as a repository secret** named `NPM_TOKEN`: GitHub repository, *Settings*, *Secrets and variables*, *Actions*, *New repository secret*.
5. **Let Actions open pull requests:** *Settings*, *Actions*, *General*, *Workflow permissions*: choose *Read and write permissions* and tick *Allow GitHub Actions to create and approve pull requests*.

After the first successful publish you can drop the long-lived token: on npmjs.com open each package, *Settings*, *Trusted Publisher*, and link it to this repository and the workflow file `release.yml`. Then delete the `NPM_TOKEN` secret and the `NODE_AUTH_TOKEN` line in the workflow (npm 11.5 or newer is needed, so also add a step that runs `npm install -g npm@latest`).

## Every change that users will notice

Add a changeset in the same pull request:

```sh
npm run changeset
```

It asks which packages changed (the four are versioned together, so any one bumps all), whether the change is a patch, minor or major, and for a one-line note for the changelog. It writes a small file in `.changeset/`; commit it. Changes users cannot see (tests, docs, CI) need no changeset.

## Making a release

1. On GitHub: *Actions*, *Release*, *Run workflow* on `main`. It runs typecheck, tests, build and the size check first, then opens (or updates) a pull request called **chore: version packages** that bumps the four versions, updates the `@kanoza/player` ranges inside the wrappers, writes the `CHANGELOG.md` files and updates `package-lock.json`.
2. Read that pull request. Merge it.
3. Run *Release* again. This time no changesets are pending, so it publishes every package whose version is not on npm yet, with provenance. Check the package pages on npm for the "Built and signed on GitHub Actions" badge.

## The first release: 1.0.0

The packages are at `0.1.0`. To publish `1.0.0`, add one changeset that marks all four as **major** (`npm run changeset`, select all four, choose major, write "First stable release"), merge it, and follow the steps above. Do this only when the remaining Phase 4 items in the [plan](../plan.md) are done.

## Checking a release before it goes out

```sh
npm run build
cd packages/player && npm pack --dry-run   # lists exactly what would be published; repeat for react, vue, angular
```

Each tarball should contain only `dist/`, `README.md`, `LICENSE` and `package.json`.

## If a publish fails

- *The run says success but `npm view` returns 404*: npm may be holding the version as a **staged release** (the package page says the version is a placeholder awaiting a staged release). Open the package on npmjs.com as an organization owner and approve it. This happened with 1.0.0. Do not re-run *Release* meanwhile.

- *403 or "not allowed to publish"*: the token's scope or the organization role is missing; recreate the token (step 3).
- *"provenance" or "repository" errors*: the repository is private, or `repository.url` in a package no longer matches this repository. Fix and run *Release* again; versions already on npm are skipped.
- A version published by mistake can be deprecated (`npm deprecate`) but not reused; publish a new patch instead.
