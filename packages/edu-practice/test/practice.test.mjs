// the daylight saving test needs a zone that has it
process.env.TZ = 'Europe/Kyiv';

import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
	answerText,
	check,
	createBank,
	currentStreak,
	dueMistakes,
	emptyProgress,
	isTyped,
	optionText,
	parseNumber,
	parseNumbers,
	questionTemplates,
	rankOf,
	ratingChange,
	recordAnswer,
	standings,
	wordTemplates,
} from '../dist/index.js';
import { checkQuestions, checkRounds, checkTemplates, checkWords } from '../dist/testing.js';

const bi = (en, ua) => ({ en, ua });
const sum = (id, group, theory, rating) => ({
	id,
	group,
	theory,
	rating,
	level: 1,
	kind: 'number',
	make(rng) {
		const [a, b] = [rng.int(1, 99), rng.int(1, 99)];
		return {
			text: bi(`Calculate ${a} + ${b} now.`, `Обчисліть ${a} + ${b} зараз.`),
			solution: bi(`Add them: ${a + b} in total.`, `Додайте: разом ${a + b}.`),
			answer: a + b,
		};
	},
});
const templates = [
	sum('easy', 'one', 1, 1000),
	sum('middle', 'one', 1, 1500),
	sum('hard', 'two', 2, 2000),
];
const right = { correct: true, score: 1 };
const wrong = { correct: false, score: 0 };
const DAY = 86_400_000;
const noon = new Date(2026, 5, 10, 12).getTime();

test('reads numbers the way people type them', () => {
	assert.equal(parseNumber('3/8'), 0.375);
	assert.equal(parseNumber('\u22122,5'), -2.5);
	assert.ok(Number.isNaN(parseNumber('abc')));
	assert.ok(Number.isNaN(parseNumber('1/0')));
	for (const typed of ['2; 3', '2, 3', '2 and 3', '2 і 3', '2 та 3'])
		assert.deepEqual(parseNumbers(typed), [2, 3], typed);
	assert.deepEqual(parseNumbers('2,5; 3'), [2.5, 3]);
	assert.deepEqual(parseNumbers('2; 3;'), [2, 3]);
	const roots = { kind: 'roots', answer: [1, 5] };
	for (const typed of ['1; 5; 1/0', '1; 5; x', 'x = 1; 5'])
		assert.deepEqual(
			check(roots, typed),
			{ correct: false, score: 0, unreadable: true },
			typed,
		);
});

test('checks every kind of answer', () => {
	const roots = { kind: 'roots', answer: [1, 5] };
	assert.deepEqual(check(roots, '5; 1'), right);
	assert.deepEqual(check(roots, '1'), { correct: false, score: 0.5 });
	assert.equal(check(roots, '1; 5; 7').correct, false);
	assert.equal(check({ kind: 'number', answer: 0.75 }, '3/4').correct, true);
	assert.equal(check({ kind: 'number', answer: 1 }, 'x').unreadable, true);
	assert.equal(check({ kind: 'choice', answer: 2 }, [2]).correct, true);
	assert.deepEqual(check({ kind: 'multi', answer: [0, 2] }, [0]), { correct: false, score: 0.5 });
	assert.deepEqual(check({ kind: 'multi', answer: [0, 2] }, [2, 0]), right);
});

test('rebuilds the same problem from its id', () => {
	const bank = createBank(templates);
	assert.deepEqual(bank.build('easy:42'), bank.build('easy:42'));
	assert.equal(bank.build('gone:42'), null);
	assert.equal(bank.build('easy'), null);
});

test('picks near the rating and avoids what was just asked', () => {
	const bank = createBank(templates, () => 0.5);
	assert.equal(bank.pick('mixed', 1000).template, 'easy');
	assert.equal(bank.pick('mixed', 2000).template, 'hard');
	assert.equal(bank.pick('one', 1000, ['easy:1']).template, 'middle');
	assert.equal(bank.pick('two', 1000, ['hard:1']).template, 'hard', 'the only one repeats');
	assert.equal(bank.pick('nothing', 1000), null);
	assert.equal(bank.forTheory(1, 'easy').template, 'middle');
	assert.equal(bank.forTheory(9), null);
});

test('moves the rating by the difficulty of the problem', () => {
	assert.equal(ratingChange(1000, 1000, 1), 8);
	assert.equal(ratingChange(1000, 1000, 0), -20);
	assert.equal(ratingChange(1000, 2000, 1), 20);
	assert.equal(ratingChange(1000, 2500, 0), -8);
	assert.equal(ratingChange(105, 1000, 0), -5, 'never below 100');
});

test('finds the rank of a rating', () => {
	const ranks = [
		{ name: 'A', nameUa: 'А', from: 0 },
		{ name: 'B', nameUa: 'Б', from: 1000 },
		{ name: 'C', nameUa: 'В', from: 1200 },
	];
	assert.deepEqual(rankOf(ranks, 1050), {
		rank: ranks[1],
		next: ranks[2],
		toNext: 150,
		share: 0.25,
	});
	assert.deepEqual(rankOf(ranks, 5000), { rank: ranks[2], next: null, toNext: 0, share: 1 });
});

test('records answers, the streak and the review of mistakes', () => {
	const problem = createBank(templates).build('easy:1');
	const start = emptyProgress();
	const missed = recordAnswer(start, problem, wrong, { now: noon });
	assert.deepEqual(start, emptyProgress(), 'the old progress is not changed');
	assert.equal(missed.rating, 980);
	assert.deepEqual(missed.mistakes, [{ id: 'easy:1', step: 0, due: noon + DAY }]);
	assert.equal(dueMistakes(missed, noon).length, 0);
	assert.equal(dueMistakes(missed, noon + DAY).length, 1);

	const practised = recordAnswer(missed, problem, right, { now: noon });
	assert.equal(practised.mistakes.length, 1, 'only a review clears a mistake');
	let state = missed;
	for (const [day, step] of [
		[1, 1],
		[4, 2],
	]) {
		state = recordAnswer(state, problem, right, { review: true, now: noon + day * DAY });
		assert.equal(state.mistakes[0].step, step);
	}
	state = recordAnswer(state, problem, right, { review: true, now: noon + 11 * DAY });
	assert.deepEqual(state.mistakes, []);
	assert.deepEqual(state.topics, { one: { answered: 4, correct: 3 } });

	const next = recordAnswer(missed, problem, right, { now: noon + DAY });
	assert.equal(next.streak, 2);
	assert.equal(currentStreak(next, noon + 2 * DAY), 2);
	assert.equal(currentStreak(next, noon + 3 * DAY), 0);
	assert.equal(recordAnswer(missed, problem, { ...wrong, unreadable: true }), missed);
});

test('ranks a race by correct answers, then by time', () => {
	const at = seconds => new Date(noon + seconds * 1000);
	const player = (uid, correct, answered, seconds) => ({
		uid,
		name: uid,
		correct,
		answered,
		startedAt: at(0),
		finishedAt: seconds === null ? null : at(seconds),
	});
	const rows = standings([
		player('slow', 9, 10, 120),
		player('fast', 9, 10, 60),
		player('best', 10, 10, 300),
		player('tie', 9, 10, 60),
		player('going', 9, 6, null),
		player('weak', 4, 10, 30),
	]);
	assert.deepEqual(
		rows.map(row => [row.uid, row.rank, row.timeMs]),
		[
			['best', 1, 300_000],
			['fast', 2, 60_000],
			['tie', 2, 60_000],
			['slow', 4, 120_000],
			['going', 5, null],
			['weak', 6, 30_000],
		],
	);
	assert.deepEqual(standings([]), []);
});

test('the template checks pass good templates and catch bad ones', () => {
	const solvers = {
		easy: p => p.text.en.match(/\d+/g).reduce((total, n) => total + Number(n), 0),
	};
	assert.deepEqual(checkTemplates(templates, { seeds: 50, solvers }), {
		problems: 150,
		templates: 3,
		solvers: 1,
	});
	assert.deepEqual(checkRounds(templates), { rounds: 90 });

	const broken = change => [
		{ ...templates[0], make: rng => ({ ...templates[0].make(rng), ...change }) },
	];
	assert.throws(() => checkTemplates(broken({ answer: NaN })), /answer NaN/);
	assert.throws(() => checkTemplates(broken({ answer: 1 / 3 })), /long decimal/);
	assert.throws(
		() => checkTemplates(broken({ solution: bi('The sum is NaN.', 'Сума дорівнює NaN.') })),
		/contains NaN/,
	);
	assert.doesNotThrow(() =>
		checkTemplates(broken({ solution: bi('The salt is NaNO₃.', 'Це сіль NaNO₃.') }), {
			seeds: 50,
		}),
	);
	assert.throws(
		() => checkTemplates(broken({ solution: bi('One \u2014 two, three', 'Один, два, три') })),
		/em dash/,
	);
	assert.throws(
		() => checkTemplates(broken({ answer: 1 }), { solvers }),
		/expected \d+, answer 1/,
	);
	assert.throws(
		() => checkTemplates(templates, { solvers: { nope: () => 1 } }),
		/unknown template/,
	);
});

test('the shown answer is accepted when it is typed back', () => {
	const shown = (kind, answer) => {
		const text = answerText({ kind, answer });
		assert.ok(check({ kind, answer }, text).correct, text);
		return text;
	};
	assert.equal(shown('number', 1 / 3), '1/3');
	assert.equal(shown('number', -22 / 7), '-22/7');
	assert.equal(shown('number', 0.125), '0.125');
	assert.equal(shown('roots', [2 / 3, -4]), '2/3; -4');
	shown('number', Math.PI);
	shown('number', Math.SQRT2 * 1000);
});

test('an option chosen twice counts once', () => {
	const problem = { kind: 'multi', answer: [0, 2], options: ['a', 'b', 'c'] };
	assert.deepEqual(check(problem, [0, 0]), { correct: false, score: 0.5 });
	assert.deepEqual(check(problem, [0, 0, 0]), { correct: false, score: 0.5 });
	assert.deepEqual(check(problem, [2, 0, 2]), { correct: true, score: 1 });
});

test('the streak survives the 23 hour day', () => {
	const problem = { id: 'a:1', group: 'g', rating: 1000 };
	const right = { correct: true, score: 1 };
	const sunday = new Date(2026, 2, 29, 12).getTime();
	const monday = new Date(2026, 2, 30, 0, 30).getTime();
	const first = recordAnswer(emptyProgress(), problem, right, { now: sunday });
	assert.equal(currentStreak(first, monday), 1);
	assert.equal(recordAnswer(first, problem, right, { now: monday }).streak, 2);
});

const question = (id, kind, rest) => ({
	id,
	kind,
	theory: 1,
	group: 'cell',
	level: 2,
	text: bi(`Question ${id} of the cell?`, `Питання ${id} про клітину?`),
	solution: bi('This is the reason.', 'Причина ось у чому.'),
	...rest,
});
const letters = ['a', 'b', 'c', 'd'].map(letter => bi(letter, `${letter}ї`));
const bankQuestions = [
	question('q1-1', 'choice', { options: letters, answer: 2 }),
	question('q1-2', 'multi', { options: letters, answer: [0, 3] }),
	question('q1-3', 'order', { options: letters, answer: [0, 1, 2, 3] }),
	question('q1-4', 'match', {
		options: letters.slice(0, 3),
		targets: [bi('1', 'один'), bi('2', 'два'), bi('3', 'три')],
		answer: [0, 1, 2],
	}),
	question('q1-5', 'gap', {
		text: bi('The ___ makes ATP.', 'АТФ утворює ___.'),
		accepted: { en: ['mitochondrion', 'mitochondria'], ua: ['мітохондрія'] },
		answer: [],
	}),
	question('q1-6', 'choice', {
		options: [bi('True', 'Правда'), bi('False', 'Неправда')],
		answer: 1,
	}),
];

test('written questions work like generated problems', () => {
	assert.deepEqual(checkQuestions(bankQuestions, { theories: [1], perTheory: 6 }), {
		questions: 6,
	});
	const bank = createBank(questionTemplates(bankQuestions));
	for (let seed = 1; seed < 40; seed++) {
		// the right option keeps its text wherever it lands
		assert.equal(answerText(bank.build(`q1-1:${seed}`)), 'c');
		assert.equal(answerText(bank.build(`q1-3:${seed}`), 'ua'), 'aї → bї → cї → dї');
		assert.equal(answerText(bank.build(`q1-4:${seed}`)), 'a: 1; b: 2; c: 3');
		assert.equal(answerText(bank.build(`q1-6:${seed}`)), 'False');
		assert.equal(optionText(bank.build(`q1-6:${seed}`).options[0]), 'True');
		assert.notDeepEqual(bank.build(`q1-3:${seed}`).answer, [0, 1, 2, 3]);
	}
	assert.notDeepEqual(bank.build('q1-1:1').options, bank.build('q1-1:2').options);
	assert.equal(bank.pick('cell', 1500).fixed, true);
});

test('gap, order and match answers', () => {
	const bank = createBank(questionTemplates(bankQuestions));
	const gap = bank.build('q1-5:1');
	for (const typed of ['Mitochondria', ' mitochondrion. ', 'мітохондрія'])
		assert.ok(check(gap, typed).correct, typed);
	assert.equal(check(gap, 'nucleus').correct, false);
	assert.equal(check(gap, '  ').unreadable, true);
	assert.equal(isTyped(gap), true);

	const order = { kind: 'order', answer: [2, 0, 3, 1] };
	assert.deepEqual(check(order, [2, 0, 3, 1]), { correct: true, score: 1 });
	assert.equal(check(order, [0, 3, 1, 2]).score, 2 / 3);
	assert.equal(check(order, [2, 0, 3]).unreadable, true);
	assert.equal(check(order, [2, 0, 3, 1, 2, 0, 3, 1]).unreadable, true);
	assert.equal(check(order, [2, 0, 3, 7]).unreadable, true);

	const match = { kind: 'match', answer: [1, 2, 0] };
	assert.deepEqual(check(match, [1, 2, 0]), { correct: true, score: 1 });
	assert.equal(check(match, [1, 0, 2]).score, 1 / 3);
	assert.equal(check(match, [1, -1, 2]).unreadable, true);
	assert.equal(check(match, [1, , 2]).unreadable, true);
});

test('a written question waits once in the mistakes', () => {
	const bank = createBank(questionTemplates(bankQuestions));
	const wrong = { correct: false, score: 0 };
	let progress = recordAnswer(emptyProgress(), bank.build('q1-1:1'), wrong);
	progress = recordAnswer(progress, bank.build('q1-1:2'), wrong);
	assert.equal(progress.mistakes.length, 1);
	progress = recordAnswer(progress, bank.build('q1-2:2'), wrong);
	assert.equal(progress.mistakes.length, 2);
	progress = recordAnswer(
		progress,
		bank.build('q1-1:3'),
		{ correct: true, score: 1 },
		{ review: true },
	);
	assert.equal(progress.mistakes.find(item => item.id.startsWith('q1-1:')).step, 1);
});

test('finds broken questions', () => {
	const bad = (change, message) =>
		assert.throws(() => checkQuestions([{ ...bankQuestions[0], ...change }]), message);
	bad({ answer: 9 }, /answer index/);
	bad({ options: [letters[0], letters[0], letters[1]] }, /duplicate options/);
	bad({ kind: 'multi', answer: [1] }, /several right options/);
	bad(
		{ kind: 'gap', options: undefined, accepted: { en: ['a'], ua: ['а'] }, answer: [] },
		/one ___/,
	);
	assert.throws(() => checkQuestions([bankQuestions[0], bankQuestions[0]]), /share an id/);
	assert.throws(
		() => checkQuestions([bankQuestions[0], { ...bankQuestions[0], id: 'other' }]),
		/the same question/,
	);
});

const quiz = {
	id: 'q1-1',
	theory: 1,
	group: 'one',
	level: 2,
	kind: 'quiz',
	text: bi('Choose a word for each gap.', 'Виберіть слово для кожного пропуску.'),
	solution: bi('But contrasts, and adds.', 'But протиставляє, and додає.'),
	passage: 'It was late, (1) ___ we stayed.\nWe sat (2) ___ talked.',
	items: [
		{ text: '(1)', options: ['but', 'because', 'unless'] },
		{ text: '(2)', options: ['or', 'and', 'so'] },
	],
	answer: [0, 1],
};

test('a quiz asks several questions about one text', () => {
	assert.deepEqual(checkQuestions([quiz]), { questions: 1 });
	const bank = createBank(questionTemplates([quiz]));
	const orders = new Set();
	for (let seed = 1; seed <= 20; seed++) {
		const problem = bank.build(`q1-1:${seed}`);
		assert.equal(problem.passage, quiz.passage);
		assert.deepEqual(
			problem.items.map(({ options }, i) => options[problem.answer[i]]),
			['but', 'and'],
		);
		orders.add(problem.items[0].options.join());
		assert.deepEqual(check(problem, problem.answer), right);
		assert.equal(check(problem, [problem.answer[0], -1]).unreadable, true);
		const half = [problem.answer[0], (problem.answer[1] + 1) % 3];
		assert.deepEqual(check(problem, half), { correct: false, score: 0.5 });
		assert.equal(answerText(problem), '(1) but; (2) and');
	}
	assert.ok(orders.size > 1);
	assert.throws(() => checkQuestions([{ ...quiz, answer: [0] }]), /not every question/);
	assert.throws(() => checkQuestions([quiz, { ...quiz, id: 'q1-2' }]), /the same question/);
	checkQuestions([quiz, { ...quiz, id: 'q1-2', passage: 'Another text, (1) ___ and (2) ___.' }]);
});

test('a match may have targets that are left over', () => {
	const question = {
		...quiz,
		kind: 'match',
		passage: undefined,
		items: undefined,
		options: ['a', 'b', 'c'],
		targets: ['A', 'B', 'C', 'X', 'Y'],
		answer: [0, 1, 2],
	};
	checkQuestions([question]);
	const problem = createBank(questionTemplates([question])).build('q1-1:7');
	assert.equal(problem.targets.length, 5);
	assert.equal(answerText(problem), 'a: A; b: B; c: C');
});

test('words are asked by meaning, by translation and in their example', () => {
	const word = (n, word, translation, example) => ({
		id: `w1-${n}`,
		theory: 1,
		group: 'one',
		word,
		translation,
		example,
	});
	const words = [
		word(1, 'borrow', 'брати в позику', 'She *borrowed* my pen.'),
		word(2, 'lend', 'давати в позику', 'Can you *lend* me a pen?'),
		word(3, 'own', 'володіти', 'They *own* a shop.'),
		word(4, 'possess', 'володіти', 'They *possess* a farm.'),
	];
	assert.deepEqual(checkWords(words), { words: 4 });
	const bank = createBank(wordTemplates(words));
	const kinds = new Set();
	for (let seed = 1; seed <= 60; seed++) {
		const problem = bank.build(`w1-1:${seed}`);
		kinds.add(problem.kind + problem.text.en.slice(0, 5));
		if (problem.kind === 'gap') {
			assert.equal(problem.text.en.split('___').length, 2);
			assert.deepEqual(check(problem, 'Borrowed'), right);
		}
		// words with one translation are never options against each other
		const own = bank.build(`w1-3:${seed}`);
		assert.ok(!own.options?.includes('possess'));
	}
	assert.equal(kinds.size, 3);
	// a missed word waits as one mistake, whatever way it was asked
	let progress = recordAnswer(emptyProgress(), bank.build('w1-1:1'), wrong, { now: noon });
	progress = recordAnswer(progress, bank.build('w1-1:2'), wrong, { now: noon });
	assert.equal(progress.mistakes.length, 1);
	assert.throws(() => checkWords([words[0], words[0]]), /share an id/);
});
