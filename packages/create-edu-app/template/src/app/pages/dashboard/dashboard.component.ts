import { Component, computed, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { TPipe } from '../../feature/i18n/t.pipe';
import { I18nService } from '../../feature/i18n/i18n.service';
import { groupLabel, inGroup, THEORY_GROUPS } from '../../feature/theory/theory.catalog';
import { langOf } from '../../feature/theory/theory.util';
import sampleData from '../../../data/theory/sample.json';

@Component({ imports: [RouterLink, TPipe], templateUrl: './dashboard.component.html' })
export class DashboardComponent {
	protected readonly sample = sampleData;
	private readonly i18n = inject(I18nService);
	protected readonly lang = computed(() => langOf(this.i18n.language()));
	protected readonly groups = computed(() =>
		THEORY_GROUPS.map((group) => ({
			id: group.id,
			label: groupLabel(group, this.lang()),
			first: inGroup(group)[0].slug,
			count: inGroup(group).length,
		})),
	);
}
