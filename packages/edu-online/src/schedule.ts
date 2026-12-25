import type { ClassItem } from './types.js';

/**
 * The next `count` lessons that have not finished yet, soonest first, in the time zone of the device. A lesson in
 * progress still counts, so the first one can be "now".
 */
export function upcomingLessons(
	item: Pick<ClassItem, 'days' | 'time' | 'duration'>,
	now: Date,
	count: number,
): Date[] {
	const [hours, minutes] = item.time.split(':').map(Number);
	if (!item.days.length || !(hours >= 0) || !(minutes >= 0)) return [];

	const lessons: Date[] = [];
	const at = (offset: number) =>
		new Date(now.getFullYear(), now.getMonth(), now.getDate() + offset, hours, minutes);
	// from yesterday, whose lesson may run past midnight; a weekly class meets within every 7 days after that
	for (let offset = -1; offset < 8 + 7 * count && lessons.length < count; offset++) {
		const start = at(offset);
		if (!item.days.includes((start.getDay() + 6) % 7)) continue;
		if (start.getTime() + item.duration * 60_000 > now.getTime()) lessons.push(start);
	}
	return lessons;
}

/** `m:ss` for a time in milliseconds, or `h:mm:ss` from an hour. */
export function clock(ms: number): string {
	const total = Math.max(0, Math.round(ms / 1000));
	const two = (value: number) => String(value).padStart(2, '0');
	const minutes = Math.floor(total / 60) % 60;
	const hours = Math.floor(total / 3600);
	return hours ? `${hours}:${two(minutes)}:${two(total % 60)}` : `${minutes}:${two(total % 60)}`;
}
