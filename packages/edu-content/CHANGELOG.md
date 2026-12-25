# @wawjs/edu-content

## 0.4.0

### Minor Changes

- [#18](https://github.com/WebArtWork/edu-packages/pull/18) [`577b6c5`](https://github.com/WebArtWork/edu-packages/commit/577b6c5b92d13d5141f799ebc310d805d399c29e) Thanks [@CrackerakiUA](https://github.com/CrackerakiUA)! - `"foldAccents": true` in `content/site.json` keeps accented letters in the address of a lesson as plain ones: `Présent` is
  `present`, not `pr-sent`. It is off by default, because it changes the addresses of an app that is already online. New
  apps have it on. The check of the built pages also accepts a non-breaking space.

## 0.3.0

### Minor Changes

- [#16](https://github.com/WebArtWork/edu-packages/pull/16) [`cafbd14`](https://github.com/WebArtWork/edu-packages/commit/cafbd14d4413ba55a79458fbee424b4bb4ac2fb9) Thanks [@CrackerakiUA](https://github.com/CrackerakiUA)! - Reading and words, first of all for the language apps:

    - A question may have a text to read first (`TEXT:` lines), and the new kind `quiz` asks several questions about it or fills its numbered gaps.
    - `match` may have extra targets that are left over.
    - `content/words` holds word lists, and `wordTemplates` asks every word by its meaning, by its translation and in its example.
    - `| =` marks a text that is the same in both languages.
    - Starter: the pages show texts and quizzes, long `match` options are listed by letter, and "Correct", "Partly correct" and "Finish" are translated.

## 0.2.1

### Patch Changes

- [#14](https://github.com/WebArtWork/edu-packages/pull/14) [`9a88a94`](https://github.com/WebArtWork/edu-packages/commit/9a88a94a02d8eda2eadeeda65182616f56f5603a) Thanks [@CrackerakiUA](https://github.com/CrackerakiUA)! - The content checks accept lessons with code between backticks and formulas such as NaNO₃.

## 0.2.0

### Minor Changes

- [#6](https://github.com/WebArtWork/edu-packages/pull/6) [`341c908`](https://github.com/WebArtWork/edu-packages/commit/341c908c0972262034e85f52ba4a0ebe935e6594) Thanks [@CrackerakiUA](https://github.com/CrackerakiUA)! - Questions in Markdown: `content/questions/001.md` becomes `src/data/practice/questions.json`, for `questionTemplates` of `@wawjs/edu-practice`. Theory numbers may have gaps, so an app can start with some of its theories and keep their addresses when it grows. `edu-content lint <files>` checks single files while they are written.
