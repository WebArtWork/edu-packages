import { isTyped, Problem } from '@wawjs/edu-practice';

/** What the learner has entered: the typed text, or option indexes (see `check` of @wawjs/edu-practice). */
export type Answer = string | number[];

/** The answer before the learner touches a problem. */
export function startAnswer(problem: Problem | null): Answer {
	if (!problem || isTyped(problem)) return '';
	if (problem.kind === 'order') return problem.options!.map((_, index) => index);
	if (problem.kind === 'match') return problem.options!.map(() => -1);
	if (problem.kind === 'quiz') return problem.items!.map(() => -1);
	return [];
}

/** What to say when an answer cannot be read. English; the pages translate it. */
export function unreadableHint(problem: Problem): string {
	switch (problem.kind) {
		case 'number':
		case 'roots':
			return 'Enter a number such as 3, 2.5 or 3/4.';
		case 'gap':
			return 'Type a word or a short phrase.';
		case 'match':
			return 'Choose a pair for every item.';
		case 'quiz':
			return 'Answer every question.';
		default:
			return 'Choose an answer first.';
	}
}
