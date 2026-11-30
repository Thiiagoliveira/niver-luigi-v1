import { ChangeDetectionStrategy, Component, Input } from '@angular/core';
import { ActorState } from '../../journey';
import spriteAtlas from '../../../../assets/luigi/frames.json';

@Component({
  selector: 'app-luigi-character',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<div class="actor" [style.width.px]="width" [style.height.px]="height"
      [style.transform]="position" [style.clip-path]="'inset(0 0 ' + pose.clip + 'px 0)'"
      [attr.data-frame]="frame" [attr.data-mode]="frame === spriteAtlas.jump ? 'jumping' : frame === spriteAtlas.thumbsUp ? 'thumbs-up' : 'journey'"
      [attr.data-clip]="pose.clip" [attr.data-direction]="direction" role="img"
      [attr.aria-label]="frame === 8 ? 'Luigi dando joinha' : 'Luigi'">
      <div class="sprite" [style.background-position-x.%]="frame * 100 / (spriteAtlas.frames.length - 1)"
        [style.background-image]="'url(/' + spriteAtlas.atlas + ')'"
        [style.background-size]="spriteAtlas.frames.length * 100 + '% 100%'"
        [style.transform]="'scaleX(' + (frame === 7 || frame === 8 ? 1 : -direction) + ')'">
      </div>
    </div>`,
  styles: `
    :host { position: absolute; inset: 0; z-index: 40; pointer-events: none; }
    .actor { position: absolute; left: 0; top: 0; will-change: transform, clip-path; }
    .sprite { width: 100%; height: 100%; background-repeat: no-repeat;
      filter: drop-shadow(2px 3px 1px #24452a2b); }
  `,
})
export class LuigiCharacterComponent {
  @Input({ required: true }) pose!: ActorState;
  @Input() height = 152;
  @Input() direction = 1;
  @Input() moving = false;
  readonly spriteAtlas = spriteAtlas;

  get width(): number { return this.height * 160 / 272; }
  get frame(): number { return this.pose.walking && !this.moving ? 0 : this.pose.frame; }
  get position(): string {
    return `translate3d(${this.pose.x - this.width / 2}px, ${this.pose.feet - this.height}px, 0)`;
  }
}
