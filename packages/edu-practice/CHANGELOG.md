# @wawjs/edu-practice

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

- [#6](https://github.com/WebArtWork/edu-packages/pull/6) [`341c908`](https://github.com/WebArtWork/edu-packages/commit/341c908c0972262034e85f52ba4a0ebe935e6594) Thanks [@CrackerakiUA](https://github.com/CrackerakiUA)! - Question banks: `questionTemplates(questions)` turns written questions into templates, so the rating, the races and the mistakes work with them. New kinds of question: `gap` (a typed word), `order` and `match`. Options may be written in both languages: read them with `optionText(option, lang)`, and pass the language to `answerText(problem, lang)`. `isTyped(problem)` says whether to show a text field. `checkQuestions` in `/testing` checks a whole bank.
