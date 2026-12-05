import { AfterViewInit, ChangeDetectionStrategy, Component, ElementRef, NgZone, OnDestroy, ViewChild, signal } from '@angular/core';
import { GreenPipeComponent } from './components/green-pipe/green-pipe.component';
import { LuigiCharacterComponent } from './components/luigi-character/luigi-character.component';
import { PaperCutSceneComponent } from './components/paper-cut-scene/paper-cut-scene.component';
import { PartySceneComponent } from './components/party-scene/party-scene.component';
import { RsvpComponent } from './components/rsvp/rsvp.component';
import { clamp, getJourney, journeyProgressForScroll, MOBILE_JOURNEY_SCROLL_SCALE, sceneMetrics, scrollProgressForJourney, STAGES } from './journey';

@Component({
  selector: 'app-birthday-page', standalone: true,
  imports: [GreenPipeComponent, LuigiCharacterComponent, PaperCutSceneComponent, PartySceneComponent, RsvpComponent],
  templateUrl: './birthday-page.component.html',
  styleUrl: './birthday-page.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class BirthdayPageComponent implements AfterViewInit, OnDestroy {
  @ViewChild('journey') private journeyElement!: ElementRef<HTMLElement>;
  @ViewChild('stage') private stageElement!: ElementRef<HTMLElement>;

  readonly metrics = signal(sceneMetrics(window.innerWidth, window.innerHeight));
  readonly state = signal(getJourney(0, this.metrics()));
  readonly moving = signal(false);
  readonly autoPipe = signal(false);
  readonly mobileJourneyScrollScale = MOBILE_JOURNEY_SCROLL_SCALE;
  readonly direction = signal(1);
  readonly reducedMotion = signal(window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  readonly phaseLabels = {
    intro: 'Uma aventura especial está começando...', walking: 'Um passinho de cada vez.',
    jumping: 'Vamos para a próxima fase!', entering: 'Um atalho para a diversão.',
    traveling: 'A festa está logo ali embaixo.', exiting: 'Olá, mundo da festa!', party: 'A melhor aventura é celebrar com você.',
  };
  private readonly motionPreference = window.matchMedia('(prefers-reduced-motion: reduce)');
  private readonly touchLayout = window.matchMedia('(max-width: 600px), (pointer: coarse)');
  private observer?: ResizeObserver;
  private raf = 0;
  private lastScroll = 0;
  private previousY = window.scrollY;
  private start = 0;
  private distance = 1;
  private displayedProgress = 0;
  private lastFrameTime = 0;
  private progressInitialized = false;
  private destroyed = false;
  private manualScrollIntent = false;
  private touching = false;
  private dialogViewportFrozen = false;
  private pipeArmed = true;
  private reversePipeArmed = true;
  private pipeTransit?: { from: number; to: number; direction: 1 | -1; startedAt: number };
  private navigationTarget: number | null = null;
  private readonly dynamicViewport = CSS.supports('height', '100dvh');

  constructor(private readonly zone: NgZone) {}

  ngAfterViewInit(): void {
    this.zone.runOutsideAngular(() => {
      this.measure();
      window.addEventListener('scroll', this.onScroll, { passive: true });
      window.addEventListener('resize', this.measure, { passive: true });
      window.addEventListener('pageshow', this.onPageShow);
      window.addEventListener('touchstart', this.onTouchStart, { passive: true });
      window.addEventListener('touchend', this.onTouchEnd, { passive: true });
      window.addEventListener('touchcancel', this.onTouchEnd, { passive: true });
      window.addEventListener('wheel', this.onManualIntent, { passive: true });
      window.addEventListener('keydown', this.onKeyDown);
      document.addEventListener('visibilitychange', this.onVisibilityChange);
      document.addEventListener('close', this.onDialogClosed, true);
      this.motionPreference.addEventListener('change', this.onMotionPreference);
      this.observer = new ResizeObserver(this.measure);
      this.observer.observe(this.stageElement.nativeElement);
      this.queueFrame();
    });
  }

  private readonly measure = (): void => {
    if (this.destroyed) return;
    const stage = this.stageElement.nativeElement;
    const journey = this.journeyElement.nativeElement;
    const current = this.metrics();
    const progress = this.state().progress;
    const dialogOpen = !!document.querySelector('dialog[open]');
    if (dialogOpen) {
      // Keep the story behind the dialog stable while the keyboard changes the viewport.
      if (!this.dialogViewportFrozen) {
        stage.style.height = `${current.height}px`;
        journey.style.height = `${this.distance + current.height}px`;
        journey.style.minHeight = '0px';
        this.dialogViewportFrozen = true;
      }
      return;
    }
    if (this.dialogViewportFrozen) {
      stage.style.removeProperty('height');
      journey.style.removeProperty('height');
      journey.style.removeProperty('min-height');
      this.dialogViewportFrozen = false;
    }
    // Older browsers use the layout viewport, never the pinch-zoom viewport.
    if (!this.dynamicViewport && !dialogOpen) stage.style.setProperty('--stage-height', `${window.innerHeight}px`);
    this.start = journey.getBoundingClientRect().top + window.scrollY;
    this.distance = Math.max(1, journey.offsetHeight - stage.clientHeight);
    if (current.width !== stage.clientWidth || current.height !== stage.clientHeight) {
      this.zone.run(() => this.metrics.set(sceneMetrics(stage.clientWidth, stage.clientHeight)));
      if (this.progressInitialized && !dialogOpen) {
        // Browser chrome/orientation changes must not advance the story.
        this.writeProgress(progress);
        if (this.navigationTarget !== null) this.scrollToProgress(this.navigationTarget, this.reducedMotion() ? 'instant' : 'smooth');
      }
      if (!this.touchLayout.matches) this.cancelPipeTransit();
    }
    this.queueFrame();
  };

  private readonly onScroll = (): void => {
    const y = window.scrollY;
    if (!this.pipeTransit && Math.abs(y - this.previousY) > 0.25) {
      const direction = y > this.previousY ? 1 : -1;
      this.zone.run(() => this.direction.set(direction));
      this.lastScroll = performance.now();
    }
    this.previousY = y;
    this.queueFrame();
  };

  private readonly onMotionPreference = (event: MediaQueryListEvent): void => {
    this.zone.run(() => this.reducedMotion.set(event.matches));
    this.queueFrame();
  };

  private readonly onPageShow = (): void => {
    this.cancelPipeTransit();
    this.navigationTarget = null;
    this.manualScrollIntent = false;
    this.touching = false;
    this.progressInitialized = false;
    this.measure();
  };

  private readonly onManualIntent = (): void => {
    this.cancelPipeTransit();
    if (this.navigationTarget !== null) {
      window.scrollTo({ top: window.scrollY, behavior: 'instant' });
      this.navigationTarget = null;
    }
    this.manualScrollIntent = true;
    this.queueFrame();
  };

  private readonly onTouchStart = (): void => {
    this.touching = true;
    this.onManualIntent();
  };

  private readonly onTouchEnd = (): void => {
    this.touching = false;
    this.queueFrame();
  };

  private readonly onDialogClosed = (event: Event): void => {
    if (event.target instanceof HTMLDialogElement) this.measure();
  };

  private readonly onKeyDown = (event: KeyboardEvent): void => {
    const target = event.target;
    if (target instanceof HTMLElement && target.closest('input, textarea, select, [contenteditable], dialog[open]')) return;
    if (['ArrowUp', 'ArrowDown', 'PageUp', 'PageDown', 'Home', 'End', ' ', 'Escape'].includes(event.key)) this.onManualIntent();
  };

  private readonly onVisibilityChange = (): void => {
    if (document.hidden) {
      this.cancelPipeTransit();
      this.manualScrollIntent = false;
      this.touching = false;
      if (this.navigationTarget !== null) window.scrollTo({ top: window.scrollY, behavior: 'instant' });
      this.navigationTarget = null;
    }
    this.queueFrame();
  };

  private queueFrame(): void {
    if (!this.raf && !this.destroyed) this.raf = requestAnimationFrame(this.update);
  }

  private readonly update = (now: number): void => {
    this.raf = 0;
    if (document.querySelector('dialog[open]')) {
      this.cancelPipeTransit();
      this.manualScrollIntent = false;
      this.render(this.state().progress, false);
      this.lastFrameTime = 0;
      return;
    }
    if (this.pipeTransit) {
      this.advancePipeTransit(now);
      return;
    }
    const target = clamp((window.scrollY - this.start) / this.distance);
    const elapsed = this.lastFrameTime ? Math.min(now - this.lastFrameTime, 32) : 16;
    this.lastFrameTime = now;
    // Follow native touch scrolling, including inertia, without intercepting gestures.
    // The pipe passage below is the only automatic part of the adventure.
    if (!this.progressInitialized || !this.touchLayout.matches || this.reducedMotion()) {
      this.displayedProgress = target;
      this.progressInitialized = true;
    } else {
      this.displayedProgress += (target - this.displayedProgress) * (1 - Math.exp(-elapsed / 75));
    }
    const following = Math.abs(target - this.displayedProgress) * this.distance > 0.25;
    if (!following) this.displayedProgress = target;
    const moving = following || (now - this.lastScroll < 140 && this.lastScroll > 0);
    const progress = journeyProgressForScroll(this.displayedProgress, this.metrics().width);
    if (progress < STAGES.onPipe) this.pipeArmed = true;
    if (progress > STAGES.leave) this.reversePipeArmed = true;
    if (this.navigationTarget !== null && Math.abs(progress - this.navigationTarget) < 0.001) this.navigationTarget = null;
    if (this.touchLayout.matches && this.manualScrollIntent && this.navigationTarget === null && !document.hidden) {
      const previous = this.state().progress;
      const forwardEntry = this.pipeArmed && previous < STAGES.sink && progress >= STAGES.sink && progress < STAGES.landed;
      const reverseEntry = this.reversePipeArmed && previous > STAGES.emerged && progress <= STAGES.emerged && progress > STAGES.approach;
      if (forwardEntry || reverseEntry) {
        this.startPipeTransit(progress, now, forwardEntry ? 1 : -1);
        this.advancePipeTransit(now);
        return;
      }
    }
    this.render(progress, moving);
    if (moving) this.queueFrame();
    else {
      this.lastFrameTime = 0;
      if (!this.touching) this.manualScrollIntent = false;
    }
  };

  private render(progress: number, moving: boolean): void {
    const journey = getJourney(progress, this.metrics());
    this.zone.run(() => {
      this.state.set(journey);
      this.moving.set(moving);
    });
  }

  private scrollToProgress(progress: number, behavior: ScrollBehavior, snapDirection: -1 | 0 | 1 = 0): void {
    const raw = scrollProgressForJourney(progress, this.metrics().width);
    const top = this.start + raw * this.distance;
    window.scrollTo({ top: snapDirection === 1 ? Math.ceil(top) : snapDirection === -1 ? Math.floor(top) : top, behavior });
  }

  private writeProgress(progress: number, snapDirection: -1 | 0 | 1 = 0): void {
    this.scrollToProgress(progress, 'instant', snapDirection);
    this.displayedProgress = clamp((window.scrollY - this.start) / this.distance);
    this.previousY = window.scrollY;
  }

  private startPipeTransit(from: number, now: number, direction: 1 | -1 = 1): void {
    if (direction === 1) this.pipeArmed = false;
    else this.reversePipeArmed = false;
    this.manualScrollIntent = false;
    this.navigationTarget = null;
    this.lastScroll = 0;
    this.lastFrameTime = 0;
    this.pipeTransit = {
      from: direction === 1 ? clamp(from, STAGES.sink, STAGES.landed) : clamp(from, STAGES.approach, STAGES.emerged),
      to: direction === 1 ? STAGES.landed : STAGES.approach,
      direction, startedAt: now,
    };
    this.zone.run(() => { this.autoPipe.set(true); this.direction.set(direction); });
  }

  private advancePipeTransit(now: number): void {
    const transit = this.pipeTransit!;
    const fullDistance = transit.direction === 1 ? STAGES.landed - STAGES.sink : STAGES.emerged - STAGES.approach;
    const duration = 2400 * Math.abs(transit.to - transit.from) / fullDistance;
    const fraction = this.reducedMotion() || duration <= 0 ? 1 : clamp((now - transit.startedAt) / duration);
    const progress = transit.from + (transit.to - transit.from) * fraction;
    this.writeProgress(progress, fraction === 1 ? transit.direction : 0);
    this.render(fraction === 1 ? journeyProgressForScroll(this.displayedProgress, this.metrics().width) : progress, fraction < 1);
    if (fraction < 1) this.queueFrame();
    else {
      this.cancelPipeTransit();
      this.lastScroll = 0;
      this.lastFrameTime = 0;
    }
  }

  private cancelPipeTransit(): void {
    this.pipeTransit = undefined;
    this.zone.run(() => this.autoPipe.set(false));
  }

  goTo(progress: number): void {
    this.cancelPipeTransit();
    this.manualScrollIntent = false;
    if (this.touchLayout.matches && progress >= STAGES.sink && progress < STAGES.landed) {
      this.writeProgress(progress);
      this.startPipeTransit(progress, performance.now());
      this.queueFrame();
      return;
    }
    this.navigationTarget = clamp(progress);
    this.scrollToProgress(progress, this.reducedMotion() ? 'instant' : 'smooth');
    this.queueFrame();
  }

  ngOnDestroy(): void {
    this.destroyed = true;
    this.cancelPipeTransit();
    cancelAnimationFrame(this.raf);
    this.observer?.disconnect();
    window.removeEventListener('scroll', this.onScroll);
    window.removeEventListener('resize', this.measure);
    window.removeEventListener('pageshow', this.onPageShow);
    window.removeEventListener('touchstart', this.onTouchStart);
    window.removeEventListener('touchend', this.onTouchEnd);
    window.removeEventListener('touchcancel', this.onTouchEnd);
    window.removeEventListener('wheel', this.onManualIntent);
    window.removeEventListener('keydown', this.onKeyDown);
    document.removeEventListener('visibilitychange', this.onVisibilityChange);
    document.removeEventListener('close', this.onDialogClosed, true);
    this.motionPreference.removeEventListener('change', this.onMotionPreference);
  }
}
