import { AfterViewInit, ChangeDetectionStrategy, Component, ElementRef, Input, NgZone, OnDestroy, signal } from '@angular/core';
import sprites from '../../../../assets/party/manifest.json';
import { GuestSprite, PartyGuestComponent } from '../party-guest/party-guest.component';

@Component({
  selector: 'app-party-scene', standalone: true,
  imports: [PartyGuestComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './party-scene.component.html',
  styleUrl: './party-scene.component.scss',
  host: { '[class.is-active]': 'dancing', '[class.is-reduced]': 'reducedMotion', '[attr.data-dancing]': 'dancing' },
})
export class PartySceneComponent implements AfterViewInit, OnDestroy {
  @Input() progress = 0;
  @Input() reducedMotion = false;
  readonly paused = signal(false);
  private readonly inView = signal(false);
  private readonly tabVisible = signal(!document.hidden);
  private observer?: IntersectionObserver;
  readonly guests: Record<string, GuestSprite> = Object.fromEntries(sprites.map(sprite => [sprite.id, sprite]));

  constructor(private readonly element: ElementRef<HTMLElement>, private readonly zone: NgZone) {}

  get dancing(): boolean {
    return this.inView() && this.tabVisible() && !this.paused() && !this.reducedMotion;
  }

  layer(speed: number): string {
    return `translate3d(${this.reducedMotion ? 0 : -Math.max(0, Math.min(1, this.progress)) * speed}px, 0, 0)`;
  }

  ngAfterViewInit(): void {
    this.zone.runOutsideAngular(() => {
      this.observer = new IntersectionObserver(([entry]) => {
        this.zone.run(() => this.inView.set(entry.isIntersecting && entry.intersectionRatio > 0.01));
      }, { threshold: [0, 0.01] });
      this.observer.observe(this.element.nativeElement);
      document.addEventListener('visibilitychange', this.onVisibility);
    });
  }

  private readonly onVisibility = (): void => {
    this.zone.run(() => this.tabVisible.set(!document.hidden));
  };

  ngOnDestroy(): void {
    this.observer?.disconnect();
    document.removeEventListener('visibilitychange', this.onVisibility);
  }
}
