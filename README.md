# edu-packages

The shared packages of the EduDB apps (Maths, Chess and the apps that follow), published under the `@wawjs`
scope on npm. The apps keep their lessons, ratings and accounts. The packages hold what every app repeats.

| Package                                            | What it does                                                                                                         |
| -------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------- |
| [`@wawjs/edu-world`](packages/edu-world)           | A walkable Three.js world: rooms with lecterns and tables. The app passes in the theme, the rooms and the callbacks. |
| [`@wawjs/edu-practice`](packages/edu-practice)     | The practice engine: problems, answer checking, rating, ranks, mistakes and races. No framework.                     |
| [`@wawjs/edu-content`](packages/edu-content)       | Lesson tools: bilingual Markdown into app data and page SEO, with checks and the sitemap.                            |
| [`@wawjs/create-edu-app`](packages/create-edu-app) | Starts a new app: `npm create @wawjs/edu-app biology.webart.work`.                                                   |
| [`@wawjs/edu-online`](packages/edu-online)         | Classes, tournaments and live races in Firestore, shared by all apps.                                                |

More packages follow here. An app installs only the ones it wants: its pages and its content stay its own.

## Work on it

```bash
npm install
npm run build
npm test
```

Each package lives in `packages/<name>` with its own `package.json`, `tsconfig.json` and README. Apps install a
package from npm, for example `npm i @wawjs/edu-world`.

## Release a package

Releases go through pull requests with Changesets, like the other WebArtWork packages: see [CONTRIBUTING.md](CONTRIBUTING.md).

License: MIT.
