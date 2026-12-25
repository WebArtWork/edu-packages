# @wawjs/create-edu-app

Starts a new learning app of the EduDB family: bilingual lessons, practice with a rating, a 3D world, sign-in, and "Report or ask" links to EduDB. You add the content.

```bash
npm create @wawjs/edu-app biology.webart.work -- --name Biology --name-ua Біологія --color "#2e7d4f"
cd biology.webart.work
npm install
npm run theories:import
npm start
```

The folder is the address of the app. It may already hold `.git` and `content` with your lessons: they are kept.

| Option      | What it is                                                |
| ----------- | --------------------------------------------------------- |
| `--name`    | The name in English                                       |
| `--name-ua` | The name in Ukrainian                                     |
| `--id`      | The id in EduDB; by default the first part of the address |
| `--color`   | The color of the logo, `#rrggbb`                          |
| `--repo`    | The GitHub repository; by default `WebArtWork/<address>`  |

The preview image that social networks show is a plain one, `src/assets/seo/cover.jpg` (1200 by 630): replace it with your own.

The result is a normal Angular app that you own: later versions of the starter do not change it. Shared logic comes from `@wawjs/edu-practice`, `@wawjs/edu-content` and `@wawjs/edu-world`, which you update with npm.

## Work on the template

`template/` holds the app with `__NAME__`, `__NAME_UA__`, `__ID__`, `__HOST__`, `__REPO__`, `__COLOR__` and `__LETTER__` to fill in. `_gitignore` and `_npmrc` get their dot back, because npm leaves such files out of a package. After a change, make an app from it and run `npm run build:seo` and `npm run check:practice` there.
