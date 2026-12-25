---
'@wawjs/edu-practice': minor
---

Question banks: `questionTemplates(questions)` turns written questions into templates, so the rating, the races and the mistakes work with them. New kinds of question: `gap` (a typed word), `order` and `match`. Options may be written in both languages: read them with `optionText(option, lang)`, and pass the language to `answerText(problem, lang)`. `isTyped(problem)` says whether to show a text field. `checkQuestions` in `/testing` checks a whole bank.
