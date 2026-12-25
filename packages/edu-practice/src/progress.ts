import { MIN_RATING, ratingChange, REVIEW_DAYS, START_RATING, XP } from './rating.js';
import type { Problem, Verdict } from './types.js';

const DAY = 24 * 60 * 60 * 1000;

/** A missed problem waiting to be asked again. */
export interface MistakeItem {
	id: string;
	/** The step in REVIEW_DAYS this item is at. */
	step: number;
	/** When it is due, in ms. */
	due: number;
}

export interface TopicStat {
	answered: number;
	correct: number;
}

/** What an app saves about one learner. Plain JSON: the app decides where it is kept. */
export interface Progress {
	rating: number;
	answered: number;
	xp: number;
	streak: number;
	/** The last day (local) with an answer, as yyyy-mm-dd. */
	lastDay: string;
	topics: Record<string, TopicStat>;
	mistakes: MistakeItem[];
}

export const emptyProgress = (): Progress => ({
	rating: START_RATING,
	answered: 0,
	xp: 0,
	streak: 0,
	lastDay: '',
	topics: {},
	mistakes: [],
});

const dayKey = (time: number) => {
	const date = new Date(time);
	return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
};

/** The day before, by the calendar: a day is not always 24 hours long. */
const dayBefore = (time: number) => {
	const date = new Date(time);
	return dayKey(new Date(date.getFullYear(), date.getMonth(), date.getDate() - 1).getTime());
};

/** Days in a row with an answer; 0 once a whole day was skipped. */
export function currentStreak(progress: Progress, now = Date.now()): number {
	const { streak, lastDay } = progress;
	return lastDay === dayKey(now) || lastDay === dayBefore(now) ? streak : 0;
}

/** The missed problems to ask again now. */
export const dueMistakes = (progress: Progress, now = Date.now()): MistakeItem[] =>
	progress.mistakes.filter(item => item.due <= now);

/**
 * The progress after one answer: rating, xp, streak, topic totals and the missed-problem queue. Returns a
 * new object, or the same one when the answer could not be read. `review` marks an answer to a problem that
 * was asked again: only those move a missed problem on.
 */
export function recordAnswer(
	progress: Progress,
	problem: Problem,
	verdict: Verdict,
	{ review = false, now = Date.now() }: { review?: boolean; now?: number } = {},
): Progress {
	if (verdict.unreadable) return progress;
	const today = dayKey(now);
	const stat = progress.topics[problem.group] ?? { answered: 0, correct: 0 };
	const change = ratingChange(progress.rating, problem.rating, verdict.score);
	return {
		...progress,
		rating: Math.max(MIN_RATING, progress.rating + change),
		answered: progress.answered + 1,
		xp: progress.xp + XP.attempt + (verdict.correct ? XP.correct : 0),
		streak:
			progress.lastDay === today
				? progress.streak
				: progress.lastDay === dayBefore(now)
					? progress.streak + 1
					: 1,
		lastDay: today,
		topics: {
			...progress.topics,
			[problem.group]: {
				answered: stat.answered + 1,
				correct: stat.correct + (verdict.correct ? 1 : 0),
			},
		},
		mistakes: nextMistakes(progress.mistakes, problem, verdict.correct, review, now),
	};
}

function nextMistakes(
	mistakes: MistakeItem[],
	{ id, template, fixed }: Problem,
	correct: boolean,
	review: boolean,
	now: number,
): MistakeItem[] {
	// a question of a bank is the same one whatever its seed is, so it waits only once
	const existing = mistakes.find(item =>
		fixed ? item.id.split(':')[0] === template : item.id === id,
	);
	if (!correct) {
		const again = { id, step: 0, due: now + REVIEW_DAYS[0] * DAY };
		return existing
			? mistakes.map(item => (item === existing ? again : item))
			: [...mistakes, again];
	}
	if (!existing || !review) return mistakes;
	const step = existing.step + 1;
	if (step >= REVIEW_DAYS.length) return mistakes.filter(item => item !== existing);
	const later = { id, step, due: now + REVIEW_DAYS[step] * DAY };
	return mistakes.map(item => (item === existing ? later : item));
}
