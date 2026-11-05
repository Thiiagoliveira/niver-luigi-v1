import { ChangeDetectionStrategy, Component, Input } from '@angular/core';
import { ActorState } from '../../journey';
import danceSprite from '../../../../assets/luigi/dance/frames.json';
import { PartyGuestComponent } from '../party-guest/party-guest.component';

@Component({
  selector: 'app-luigi-character',
  standalone: true,
  imports: [PartyGuestComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<div class="actor" [style.width.px]="width" [style.height.px]="height"
      [style.transform]="position" [style.clip-path]="'inset(0 0 ' + pose.clip + 'px 0)'"
      [attr.data-frame]="dance ? 'dance' : frame" [attr.data-mode]="dance ? 'dancing' : 'journey'"
      [attr.data-clip]="pose.clip" [attr.data-direction]="direction" role="img" aria-label="Luigi">
      @if (dance) {
        <app-party-guest class="luigi-dance" [sprite]="danceSprite" [active]="danceActive" [reducedMotion]="reducedMotion" />
      } @else {
        <div class="sprite" [style.background-position-x.%]="frame * 100 / 8"
          [style.transform]="'scaleX(' + (frame === 7 || frame === 8 ? 1 : -direction) + ')'">
        </div>
      }
    </div>`,
  styles: `
    :host { position: absolute; inset: 0; z-index: 40; pointer-events: none; }
    .actor { position: absolute; left: 0; top: 0; will-change: transform, clip-path; }
    .luigi-dance { --guest-width:100%; }
    .sprite { width: 100%; height: 100%; background: url('/assets/luigi/luigi-atlas.png') no-repeat;
      background-size: 900% 100%; filter: drop-shadow(2px 3px 1px #24452a2b); }
  `,
})
export class LuigiCharacterComponent {
  @Input({ required: true }) pose!: ActorState;
  @Input() height = 152;
  @Input() direction = 1;
  @Input() moving = false;
  @Input() dance = false;
  @Input() danceActive = false;
  @Input() reducedMotion = false;
  readonly danceSprite = danceSprite;

  get width(): number { return this.height * (this.dance ? danceSprite.cellWidth / danceSprite.cellHeight : 160 / 272); }
  get frame(): number { return this.pose.walking && !this.moving ? 0 : this.pose.frame; }
  get position(): string {
    return `translate3d(${this.pose.x - this.width / 2}px, ${this.pose.feet - this.height}px, 0)`;
  }
}
