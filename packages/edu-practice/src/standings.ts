/** How one player is doing in a race. Their time is `finishedAt - startedAt`. */
export interface RoundResult {
	uid: string;
	name: string;
	answered: number;
	correct: number;
	startedAt: Date | null;
	finishedAt: Date | null;
}

/** One line of the ranking. */
export interface StandingRow extends RoundResult {
	/** Milliseconds from Start to the last answer; `null` while the player is still going. */
	timeMs: number | null;
	rank: number;
}

/**
 * The ranking: most correct answers first, then the fastest finish. A player who is still going ranks
 * below the ones who finished with the same number correct.
 */
export function standings(results: RoundResult[]): StandingRow[] {
	const rows = results.map(result => ({
		...result,
		timeMs:
			result.finishedAt && result.startedAt
				? Math.max(0, result.finishedAt.getTime() - result.startedAt.getTime())
				: null,
		rank: 0,
	}));
	rows.sort((a, b) => {
		if (b.correct !== a.correct) return b.correct - a.correct;
		if (a.timeMs !== null && b.timeMs !== null) return a.timeMs - b.timeMs;
		if (a.timeMs !== null) return -1;
		if (b.timeMs !== null) return 1;
		return b.answered - a.answered;
	});
	let previous: StandingRow | null = null;
	rows.forEach((row, index) => {
		const tied = previous && previous.correct === row.correct && previous.timeMs === row.timeMs;
		row.rank = tied ? previous!.rank : index + 1;
		previous = row;
	});
	return rows;
}
