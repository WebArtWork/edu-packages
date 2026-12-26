# @wawjs/create-edu-app

## 0.4.2

### Patch Changes

- [#20](https://github.com/WebArtWork/edu-packages/pull/20) [`cb6176a`](https://github.com/WebArtWork/edu-packages/commit/cb6176aaf6e68a433eeb3e74e237e58b8df88806) Thanks [@CrackerakiUA](https://github.com/CrackerakiUA)! - The search box on the Theory page has the border and the background of the other fields.

    Lessons print in black on white in the dark theme too.

## 0.4.1

### Patch Changes

- [#18](https://github.com/WebArtWork/edu-packages/pull/18) [`577b6c5`](https://github.com/WebArtWork/edu-packages/commit/577b6c5b92d13d5141f799ebc310d805d399c29e) Thanks [@CrackerakiUA](https://github.com/CrackerakiUA)! - `"foldAccents": true` in `content/site.json` keeps accented letters in the address of a lesson as plain ones: `Présent` is
  `present`, not `pr-sent`. It is off by default, because it changes the addresses of an app that is already online. New
  apps have it on. The check of the built pages also accepts a non-breaking space.

## 0.4.0

### Minor Changes

- [#16](https://github.com/WebArtWork/edu-packages/pull/16) [`cafbd14`](https://github.com/WebArtWork/edu-packages/commit/cafbd14d4413ba55a79458fbee424b4bb4ac2fb9) Thanks [@CrackerakiUA](https://github.com/CrackerakiUA)! - Reading and words, first of all for the language apps:

    - A question may have a text to read first (`TEXT:` lines), and the new kind `quiz` asks several questions about it or fills its numbered gaps.
    - `match` may have extra targets that are left over.
    - `content/words` holds word lists, and `wordTemplates` asks every word by its meaning, by its translation and in its example.
    - `| =` marks a text that is the same in both languages.
    - Starter: the pages show texts and quizzes, long `match` options are listed by letter, and "Correct", "Partly correct" and "Finish" are translated.

## 0.3.0

### Minor Changes

- [#11](https://github.com/WebArtWork/edu-packages/pull/11) [`0a166c9`](https://github.com/WebArtWork/edu-packages/commit/0a166c9fe0cec39534f0831d7e6af8a5e05d1e68) Thanks [@CrackerakiUA](https://github.com/CrackerakiUA)! - Lessons are shown as drafts until a teacher has checked them. Add checked lessons to `src/app/feature/theory/theory.reviews.ts`.

### Patch Changes

- [#13](https://github.com/WebArtWork/edu-packages/pull/13) [`18be443`](https://github.com/WebArtWork/edu-packages/commit/18be443741ec4cd36ee882e63b26054a92245791) Thanks [@CrackerakiUA](https://github.com/CrackerakiUA)! - The header shows the title of a lesson, and the footer the name of the app, in the chosen language.

## 0.2.0

### Minor Changes

- [#9](https://github.com/WebArtWork/edu-packages/pull/9) [`9647ca0`](https://github.com/WebArtWork/edu-packages/commit/9647ca021d5783f2f7d0cd6eb066f8f9d3fdff8b) Thanks [@CrackerakiUA](https://github.com/CrackerakiUA)! - New apps start in the language of the device: Ukrainian on a Ukrainian device, English on any other, Ukrainian when the device does not say.
