import { Component, computed, inject, input, linkedSignal, output } from '@angular/core';
import { check, Problem, Verdict } from '@wawjs/edu-practice';
import { I18nService } from '../../feature/i18n/i18n.service';
import { TPipe } from '../../feature/i18n/t.pipe';
import { Answer, startAnswer } from '../../feature/practice/practice.util';
import { langOf } from '../../feature/theory/theory.util';
import { AnswerInputComponent } from '../answer-input/answer-input.component';
import { PassageComponent } from '../passage/passage.component';

/**
 * One problem to answer, without its solution. It resets itself whenever it gets another problem, and emits the
 * verdict once.
 */
@Component({
	selector: 'app-problem-card',
	imports: [AnswerInputComponent, PassageComponent, TPipe],
	templateUrl: './problem-card.component.html',
})
export class ProblemCardComponent {
	private readonly _i18n = inject(I18nService);

	readonly problem = input.required<Problem>();
	readonly submitted = output<Verdict>();

	protected readonly lang = computed(() => langOf(this._i18n.language()));
	protected readonly answer = linkedSignal<Answer>(() => startAnswer(this.problem()));
	/** Cleared by every change of the answer. */
	protected readonly unreadable = linkedSignal({ source: this.answer, computation: () => false });

	protected submit() {
		const verdict = check(this.problem(), this.answer());
		if (verdict.unreadable) this.unreadable.set(true);
		else this.submitted.emit(verdict);
	}
}
