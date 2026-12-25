# @wawjs/edu-practice

## 0.2.0

### Minor Changes

- [#6](https://github.com/WebArtWork/edu-packages/pull/6) [`341c908`](https://github.com/WebArtWork/edu-packages/commit/341c908c0972262034e85f52ba4a0ebe935e6594) Thanks [@CrackerakiUA](https://github.com/CrackerakiUA)! - Question banks: `questionTemplates(questions)` turns written questions into templates, so the rating, the races and the mistakes work with them. New kinds of question: `gap` (a typed word), `order` and `match`. Options may be written in both languages: read them with `optionText(option, lang)`, and pass the language to `answerText(problem, lang)`. `isTyped(problem)` says whether to show a text field. `checkQuestions` in `/testing` checks a whole bank.
