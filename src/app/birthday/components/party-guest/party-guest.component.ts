import { ChangeDetectionStrategy, Component, Input } from '@angular/core';

export interface GuestSprite {
  id: string;
  label: string;
  atlas: string;
  frames: number;
  cellWidth: number;
  cellHeight: number;
  duration: number;
}

@Component({
  selector: 'app-party-guest',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="guest" [class.active]="active && !reducedMotion" [class.reduced]="reducedMotion"
      [style.--frames]="sprite.frames" [style.--duration]="sprite.duration + 's'" [style.--delay]="delay + 's'"
      [style.aspect-ratio]="sprite.cellWidth + ' / ' + sprite.cellHeight"
      role="img" [attr.aria-label]="sprite.label" [attr.data-guest]="sprite.id" [attr.data-animated]="active && !reducedMotion">
      <span class="shadow" aria-hidden="true"></span>
      <div class="dance-body"><div class="frame-window">
        <img class="film" [src]="sprite.atlas" alt="" draggable="false"
          [attr.width]="sprite.cellWidth * sprite.frames" [attr.height]="sprite.cellHeight" />
      </div></div>
    </div>`,
  styleUrl: './party-guest.component.scss',
})
export class PartyGuestComponent {
  @Input({ required: true }) sprite!: GuestSprite;
  @Input() active = false;
  @Input() reducedMotion = false;
  @Input() delay = 0;
}
