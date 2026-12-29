import {
  ChangeDetectionStrategy,
  Component,
  computed,
  input,
} from '@angular/core';

/** The shape of a trend on a card. Decoration: the card says the numbers. */
@Component({
  selector: 'hh-sparkline',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <svg viewBox="0 0 100 32" preserveAspectRatio="none" aria-hidden="true">
      <path [attr.d]="path() + ' L100 32 L0 32 Z'" class="area" />
      <path [attr.d]="path()" class="line" />
    </svg>
  `,
  styles: `
    :host {
      display: block;
      color: var(--hh-accent);
    }
    svg {
      display: block;
      width: 100%;
      height: 34px;
    }
    .area {
      fill: currentColor;
      opacity: 0.08;
    }
    .line {
      fill: none;
      stroke: currentColor;
      stroke-width: 2;
      stroke-linejoin: round;
      vector-effect: non-scaling-stroke;
    }
  `,
})
export class SparklineComponent {
  /** At least two values. */
  readonly points = input.required<readonly number[]>();

  protected readonly path = computed(() => {
    const points = this.points();
    const min = Math.min(...points);
    const span = Math.max(...points) - min || 1;
    return points
      .map((value, i) => {
        const x = (i / (points.length - 1)) * 100;
        const y = 28 - ((value - min) / span) * 26;
        return `${i ? 'L' : 'M'}${x.toFixed(1)} ${y.toFixed(1)}`;
      })
      .join(' ');
  });
}
