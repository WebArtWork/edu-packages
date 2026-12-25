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
	parseNumber,
	parseNumbers,
	rankOf,
	ratingChange,
	recordAnswer,
	standings,
} from '../dist/index.js';
import { checkRounds, checkTemplates } from '../dist/testing.js';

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
