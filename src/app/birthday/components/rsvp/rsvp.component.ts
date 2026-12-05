import { ChangeDetectionStrategy, Component, ElementRef, ViewChild, inject, signal } from '@angular/core';
import { FormsModule, type NgForm } from '@angular/forms';
import { MAX_COMPANIONS, MAX_MESSAGE_LENGTH, type Companion, type Rsvp, validateRsvp } from '../../rsvp';
import { RsvpService } from '../../rsvp.service';

@Component({
  selector: 'app-rsvp', standalone: true, imports: [FormsModule],
  templateUrl: './rsvp.component.html', styleUrl: './rsvp.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class RsvpComponent {
  @ViewChild('dialog') private dialog!: ElementRef<HTMLDialogElement>;
  private readonly service = inject(RsvpService);
  readonly busy = signal(false);
  readonly saved = signal(false);
  readonly error = signal('');
  readonly maxCompanions = MAX_COMPANIONS;
  readonly maxMessageLength = MAX_MESSAGE_LENGTH;
  attending: 'sim' | 'nao' | '' = '';
  nome = '';
  sobrenome = '';
  mensagem = '';
  companions: (Companion & { id: number })[] = [];
  private nextId = 0;
  private requestId = '';
  private pendingPayload = '';
  private previousOverflow = '';

  open(): void {
    this.previousOverflow = document.body.style.overflow;
    this.dialog.nativeElement.showModal();
    document.body.style.overflow = 'hidden';
  }

  close(): void {
    if (!this.busy()) this.dialog.nativeElement.close();
  }

  onClosed(): void {
    document.body.style.overflow = this.previousOverflow;
  }

  onCancel(event: Event): void {
    if (this.busy()) event.preventDefault();
  }

  chooseAttendance(): void {
    this.error.set('');
    if (this.attending === 'nao') this.companions = [];
    if (this.attending === 'sim') this.mensagem = '';
  }

  addCompanion(): void {
    if (this.companions.length >= this.maxCompanions) return;
    const id = this.nextId++;
    this.companions = [...this.companions, { id, nome: '', sobrenome: '', tipo: '' }];
    requestAnimationFrame(() => this.dialog.nativeElement.querySelector<HTMLInputElement>(`#companion-name-${id}`)?.focus());
  }

  removeCompanion(id: number): void {
    this.companions = this.companions.filter(guest => guest.id !== id);
    this.error.set('');
  }

  async submit(form: NgForm): Promise<void> {
    if (this.busy() || this.saved()) return;
    if (!this.attending) {
      this.error.set('Escolha se você vai participar.');
      return;
    }
    const value: Rsvp = {
      vaiParticipar: this.attending === 'sim', nome: this.nome, sobrenome: this.sobrenome,
      mensagem: this.mensagem,
      acompanhantes: this.companions.map(({ nome, sobrenome, tipo }) => ({ nome, sobrenome, tipo })),
    };
    const validation = validateRsvp(value);
    if (form.invalid || validation) {
      this.error.set(validation ?? 'Confira os campos antes de enviar.');
      form.control.markAllAsTouched();
      this.dialog.nativeElement.querySelector<HTMLElement>('input.ng-invalid, select.ng-invalid, textarea.ng-invalid')?.focus();
      return;
    }
    this.busy.set(true);
    this.error.set('');
    try {
      // Retries of the same answer reuse the ID, including after a network timeout.
      const payload = JSON.stringify(value);
      if (this.pendingPayload !== payload) {
        this.requestId = crypto.randomUUID();
        this.pendingPayload = payload;
      }
      await this.service.submit(value, this.requestId);
      this.saved.set(true);
    } catch (error) {
      this.error.set(error instanceof Error ? error.message : 'Não foi possível enviar. Tente novamente.');
    } finally {
      this.busy.set(false);
    }
  }
}
