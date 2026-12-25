# @wawjs/edu-practice

The practice engine of the EduDB apps. Plain TypeScript: no framework, no storage, no network. Take the parts you
want and write the rest yourself.

| Part                                                            | What it does                                                                                               |
| --------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------- |
| `createBank(templates)`                                         | Builds problems from your templates: near a rating, for one theory, again by id, or the same race for all. |
| `questionTemplates(questions)`                                  | Written questions (from `edu-content import`) as templates, with shuffled options.                         |
| `check(problem, input)`                                         | Checks a typed or chosen answer: `3/4` equals `0,75`, several answers in any order, part scores.           |
| `ratingChange`, `rankOf(ranks, rating)`                         | The EduDB standard rating, and your own ladder of ranks.                                                   |
| `recordAnswer`, `emptyProgress`, `currentStreak`, `dueMistakes` | One learner's progress as plain JSON: rating, xp, streak, topics, mistakes that come back.                 |
| `standings(results)`                                            | The ranking of a race.                                                                                     |
| `optionText`, `answerText`, `isTyped`                           | What to show: an option or the right answer in one language, and whether the answer is typed.              |
| `@wawjs/edu-practice/testing`                                   | `checkTemplates`, `checkQuestions` and `checkRounds`: thousands of problems checked in seconds.            |

```ts
import { check, createBank, emptyProgress, recordAnswer, type Template } from '@wawjs/edu-practice';

const templates: Template[] = [
	{
		id: 'add-to-20',
		theory: 1,
		group: 'arithmetic',
		level: 0,
		rating: 1000,
		kind: 'number',
		make: rng => {
			const [a, b] = [rng.int(1, 10), rng.int(1, 10)];
			return {
				text: { en: `Calculate ${a} + ${b}.`, ua: `Обчисліть ${a} + ${b}.` },
				solution: { en: `${a} + ${b} = ${a + b}`, ua: `Маємо ${a} + ${b} = ${a + b}` },
				answer: a + b,
			};
		},
	},
];

const bank = createBank(templates);
let progress = emptyProgress();
const problem = bank.pick('mixed', progress.rating)!;
progress = recordAnswer(progress, problem, check(problem, '12'));
```

Kinds of question: `number`, `roots` and `gap` are typed; `choice` and `multi` take the chosen option indexes; `order`
takes all the option indexes in the learner's order; `match` takes a target index for every option.

`recordAnswer` returns a new object. Where it is saved (the browser, Firestore, the API) is up to the app.

License: MIT.
