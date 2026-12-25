# Contributing

## Local setup

1. Clone the repository.
2. `npm install` (Node.js 24). The packages are npm workspaces, so they use each other from this checkout.

## Scripts

- `npm run build`: every package into `packages/<name>/dist`, in dependency order.
- `npm run typecheck`, `npm run format`, `npm run format:check`.
- `npm test`: the tests of every package, against its `dist` (build first).
- `npm run changeset`: add a changeset interactively.
- `npm run release:dry-run`: check what a release would publish.

## From pull request to release

1. **Branch** from `master` (`fix/<package>-<topic>`, `feat/<package>-<topic>`).
2. **Change and check.** Run `npm run build`, `npm run typecheck` and `npm test`.
3. **Add a changeset** (`.changeset/<package>-<topic>.md`): the packages, the bump and a summary for app
   developers. A pull request that releases nothing but touches package files gets `npx changeset --empty`. A
   pull request that only adds a new package needs none: its first version is set by hand.
4. **Open the pull request.** The title is a conventional commit (`fix(world): ...`).
5. **CI** checks the format and types, builds, checks the changeset and runs a release dry run.
6. **Review and merge** (squash). The changesets wait on `master`.
7. **Release pull request.** The Release workflow opens or updates "chore(release): publish" with the version
   bumps and each package's `CHANGELOG.md`.
8. **Release.** Merging it publishes the changed packages (npm trusted publishing, with provenance), tags them
   (`@wawjs/edu-world@0.1.1`) and creates a GitHub release per package.

## First publish of a package

npm trusted publishing needs the package to exist, so the owner publishes the first version by hand:

```bash
npm login
npm run build
npm publish ./packages/<name> --access public
```

Then, on npmjs.com, open the package settings and add a trusted publisher (GitHub Actions, repository
`WebArtWork/edu-packages`, workflow `release.yml`). Every later version goes through the release pull request.

## Versions

Each package has its own semver. A breaking change to a package's options or theme is a major bump, with a note
for the apps in that package's `BREAKING.md`.
