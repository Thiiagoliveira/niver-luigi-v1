import { ChangeDetectionStrategy, Component, computed, inject, OnDestroy, OnInit, signal } from '@angular/core';
import { DatePipe, DecimalPipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { OrganizationService } from './organization.service';
import { filterPeople, type OrganizationData, type PersonFilter } from './organization';

@Component({
  selector: 'app-organization-page', standalone: true, imports: [FormsModule, RouterLink, DatePipe, DecimalPipe],
  templateUrl: './organization-page.component.html', styleUrl: './organization-page.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class OrganizationPageComponent implements OnInit, OnDestroy {
  private readonly service = inject(OrganizationService);
  readonly data = signal<OrganizationData | null>(null);
  readonly loading = signal(true);
  readonly error = signal('');
  readonly updatedAt = signal<Date | null>(null);
  readonly query = signal('');
  readonly type = signal<PersonFilter>('todos');
  readonly people = computed(() => filterPeople(this.data()?.pessoas ?? [], this.query(), this.type()));
  private request?: AbortController;
  private destroyed = false;

  ngOnInit(): void { void this.reload(); }

  async reload(): Promise<void> {
    this.request?.abort();
    const request = this.request = new AbortController();
    const timeout = setTimeout(() => request.abort('timeout'), 15000);
    this.loading.set(true);
    this.error.set('');
    try {
      const result = await this.service.load(request.signal);
      if (this.destroyed || request !== this.request) return;
      this.data.set(result);
      this.updatedAt.set(new Date());
    } catch (error) {
      if (this.destroyed || request !== this.request) return;
      this.error.set(request.signal.aborted
        ? 'A consulta demorou mais que o esperado. Tente novamente.'
        : error instanceof Error ? error.message : 'Não foi possível carregar os convidados.');
    } finally {
      clearTimeout(timeout);
      if (!this.destroyed && request === this.request) this.loading.set(false);
    }
  }

  clearFilters(): void { this.query.set(''); this.type.set('todos'); }

  ngOnDestroy(): void { this.destroyed = true; this.request?.abort(); }
}
