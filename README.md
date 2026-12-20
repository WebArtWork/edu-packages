# edu-packages

The shared packages of the EduDB apps (Maths, Chess and the apps that follow), published under the `@wawjs`
scope on npm. The apps keep their lessons, ratings and accounts. The packages hold what every app repeats.

| Package                                      | What it does                                                                                                                                   |
| -------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------- |
| [`@wawjs/edu-world`](packages/edu-world)     | A walkable Three.js world: rooms with lecterns and tables. The app passes in the theme, the rooms and the callbacks.                           |

More packages follow here: the ngx helpers the apps share, and the EduDB ranking rules.

## Work on it

```bash
npm install
npm run build
```

Each package lives in `packages/<name>` with its own `package.json`, `tsconfig.json` and README. Apps install a
package from npm, for example `npm i @wawjs/edu-world`.

## Release a package

```bash
npm login
npm run build -w @wawjs/edu-world
npm publish -w @wawjs/edu-world
```

Raise the version in the package first. Changes reach `master` through a pull request. License: MIT.
