import type { Bilingual, Option, Problem, Template } from './types.js';

/** One written question, as `edu-content import` makes it from `content/questions`. */
export interface Question extends Pick<
	Problem,
	| 'kind'
	| 'text'
	| 'solution'
	| 'answer'
	| 'options'
	| 'targets'
	| 'accepted'
	| 'passage'
	| 'items'
> {
	/** Stays the same while the bank grows: saved mistakes point to it. No colon. */
	id: string;
	theory: number;
	group: string;
	/** 1 to 3, from knowing to solving. */
	level: number;
}

/** The rating of each level: the EduDB standard for a question bank. */
const LEVEL_RATING = [1000, 1200, 1500, 1800];

/** "True" and "False" keep their places. */
const isTrueFalse = (options: readonly Option[]) =>
	options.length === 2 && (options[0] as Bilingual).en === 'True';

/**
 * Written questions as templates, so `createBank`, the rating, the races and the mistakes work with them as with
 * generated problems. The seed only shuffles the options, which are then not learned by their place.
 */
export function questionTemplates(questions: readonly Question[]): Template[] {
	return questions.map(({ id, theory, group, level, kind, ...content }) => ({
		id,
		theory,
		group,
		level,
		rating: LEVEL_RATING[level] ?? LEVEL_RATING[1],
		kind,
		fixed: true,
		make: rng => {
			const { text, solution, options, targets, accepted, answer, passage, items } = content;
			const same = passage ? { text, solution, passage } : { text, solution };
			if (items) {
				// the questions follow the text, only the options of each are shuffled
				const orders = items.map(item => rng.shuffle(item.options.map((_, i) => i)));
				return {
					...same,
					items: items.map((item, i) => ({
						...item,
						options: orders[i].map(option => item.options[option]),
					})),
					answer: (answer as number[]).map((option, i) => orders[i].indexOf(option)),
				};
			}
			if (!options) return { ...same, accepted, answer };
			if (kind === 'match') {
				// the left side stays, the right side is shuffled
				const order = rng.shuffle(targets!.map((_, i) => i));
				return {
					...same,
					options,
					targets: order.map(i => targets![i]),
					answer: (answer as number[]).map(target => order.indexOf(target)),
				};
			}
			if (isTrueFalse(options)) return { ...same, options, answer };
			let order = rng.shuffle(options.map((_, i) => i));
			const moved = (from: number[]) =>
				Array.isArray(answer) ? answer.map(i => from.indexOf(i)) : from.indexOf(answer);
			// steps already in the right order would give the answer away
			if (kind === 'order' && (moved(order) as number[]).every((place, i) => place === i))
				order = [...order].reverse();
			return { ...same, options: order.map(i => options[i]), answer: moved(order) };
		},
	}));
}
