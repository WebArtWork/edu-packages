/** Every new learner starts here; the rating never drops below the floor. */
export const START_RATING = 1000;
export const MIN_RATING = 100;
/** A missed problem comes back after these many days: the step it is on, then the next, then gone. */
export const REVIEW_DAYS = [1, 3, 7] as const;
/** Problems in one practice round. */
export const ROUND_SIZE = 10;

export interface Rank {
	name: string;
	nameUa: string;
	/** The rating needed to reach it: the rank follows the rating, so it drops when the rating does. */
	from: number;
}

/** XP: 1 for every answer, 3 more for a correct one. It rewards the work and never moves the rating or the rank. */
export const XP = { attempt: 1, correct: 3 } as const;

export interface RankProgress {
	rank: Rank;
	next: Rank | null;
	/** Rating still needed for the next rank; 0 at the top. */
	toNext: number;
	/** Share of the way from this rank to the next, 0 to 1; 1 at the top. */
	share: number;
}

/** Where a rating stands on an app's ladder of ranks (lowest first, the first one from 0). */
export function rankOf(ranks: readonly Rank[], rating: number): RankProgress {
	let index = 0;
	while (ranks[index + 1] && rating >= ranks[index + 1].from) index++;
	const rank = ranks[index];
	const next = ranks[index + 1] ?? null;
	if (!next) return { rank, next, toNext: 0, share: 1 };
	return {
		rank,
		next,
		toNext: next.from - rating,
		share: (rating - rank.from) / (next.from - rank.from),
	};
}

/**
 * The EduDB standard rating change for one answer (no Elo, that is chess only). `score` is 1 for solved, 0 for
 * missed, or the share found. A hard problem gives more for a correct answer and costs less when missed;
 * an easy one gives less and costs more. From +8 / -20 at 1000 to +20 / -8 at 2000 and above.
 */
export function ratingChange(player: number, problem: number, score: number): number {
	const weight = Math.min(1, Math.max(0, (problem - 1000) / 1000));
	const gain = 8 + 12 * weight;
	const loss = 20 - 12 * weight;
	const delta = Math.round(score * gain - (1 - score) * loss) || (score >= 0.5 ? 1 : -1);
	return Math.max(MIN_RATING, player + delta) - player;
}
