import { afterNextRender, Component, computed, inject, linkedSignal, signal } from '@angular/core';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { answerText, check, Problem, ROUND_SIZE, Verdict } from '@wawjs/edu-practice';
import { AnswerInputComponent } from '../../components/answer-input/answer-input.component';
import { AskLinkComponent } from '../../components/ask-link/ask-link.component';
import { PassageComponent } from '../../components/passage/passage.component';
import { I18nService } from '../../feature/i18n/i18n.service';
import { TPipe } from '../../feature/i18n/t.pipe';
import { PracticeService } from '../../feature/practice/practice.service';
import { Answer, startAnswer } from '../../feature/practice/practice.util';
import { groupLabel, THEORY_GROUPS, theoryByNumber } from '../../feature/theory/theory.catalog';
import { langOf } from '../../feature/theory/theory.util';

/** A round of problems for one topic, for all topics mixed, or for the missed problems that are due. */
@Component({
	imports: [AnswerInputComponent, AskLinkComponent, PassageComponent, RouterLink, TPipe],
	templateUrl: './practice-run.component.html',
})
export class PracticeRunComponent {
	private readonly _i18n = inject(I18nService);
	private readonly _practice = inject(PracticeService);
	protected readonly scope = inject(ActivatedRoute).snapshot.params['scope'] as string;
	protected readonly group = THEORY_GROUPS.find((group) => group.id === this.scope);
	protected readonly lang = computed(() => langOf(this._i18n.language()));
	/** A review is shorter when fewer mistakes are due. */
	protected readonly roundSize = signal(ROUND_SIZE);

	protected readonly problem = signal<Problem | null>(null);
	protected readonly answer = linkedSignal<Answer>(() => startAnswer(this.problem()));
	protected readonly verdict = signal<Verdict | null>(null);
	/** The last check could not read the answer. Cleared by every change of it. */
	protected readonly unreadable = linkedSignal({ source: this.answer, computation: () => false });
	protected readonly index = signal(0);
	protected readonly correctCount = signal(0);
	protected readonly finished = signal(false);
	private readonly _seen: string[] = [];

	protected readonly rating = this._practice.rating;
	protected readonly title = computed(() => {
		if (this.scope === 'mixed') return 'Mixed practice';
		if (this.scope === 'review') return 'Mistakes to review';
		return this.group ? groupLabel(this.group, this.lang()) : 'Practice';
	});
	protected readonly theorySlug = computed(() => {
		const problem = this.problem();
		return problem ? theoryByNumber(problem.theory)?.slug : undefined;
	});
	protected readonly correctText = computed(() => {
		const problem = this.problem();
		return problem ? answerText(problem, this.lang()) : '';
	});

	constructor() {
		// problems are random, so they are made in the browser only and the prerendered page stays the same for everyone
		afterNextRender(() => this._start());
	}

	protected submit() {
		const problem = this.problem();
		if (!problem || this.verdict()) return;
		const verdict = check(problem, this.answer());
		if (verdict.unreadable) {
			this.unreadable.set(true);
			return;
		}
		this._practice.record(problem, verdict, this.scope === 'review');
		if (verdict.correct) this.correctCount.update((count) => count + 1);
		this.verdict.set(verdict);
	}

	protected next() {
		if (this.index() + 1 >= this.roundSize()) {
			this.finished.set(true);
			return;
		}
		this.index.update((value) => value + 1);
		this._load();
	}

	protected again() {
		this.index.set(0);
		this.correctCount.set(0);
		this.finished.set(false);
		this._seen.length = 0;
		this._start();
	}

	private _start() {
		if (this.scope === 'review') this.roundSize.set(Math.min(ROUND_SIZE, this._practice.dueCount()));
		this._load();
	}

	private _load() {
		// a skipped mistake stays due, so a review leaves out everything already shown
		const avoid = this.scope === 'review' ? this._seen : this._seen.slice(-4);
		const problem = this._practice.next(this.scope, avoid);
		this.verdict.set(null);
		this.problem.set(problem);
		if (problem) this._seen.push(problem.id);
		else {
			this.roundSize.set(this.index());
			this.finished.set(true);
		}
	}
}
