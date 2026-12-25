import { THEORY_INDEX } from './theory.catalog';

/** Who checked a lesson, and when (as a date people read, like 25.12.2026). */
export interface TheoryReview {
	by: string;
	date: string;
}

/**
 * The lessons a teacher has read and approved, by number: `46: { by: 'Name', date: '25.12.2026' }`. Every other lesson
 * is shown as a draft. Add a lesson only after a person has read it, and with their consent to show the name.
 */
export const THEORY_REVIEWS: Record<number, TheoryReview | undefined> = {};

export const HAS_DRAFTS = THEORY_INDEX.some((theory) => !THEORY_REVIEWS[theory.n]);
