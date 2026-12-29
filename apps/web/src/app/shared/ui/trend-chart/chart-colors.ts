import { DOCUMENT } from '@angular/common';
import {
  computed,
  DestroyRef,
  inject,
  type Signal,
  signal,
} from '@angular/core';
import { ThemeService } from '../../../core/theme/theme.service';

/** Reads a design token, e.g. "--hh-accent". */
export type ReadToken = (name: string) => string;

/**
 * ECharts needs real colours, not CSS variables. The signal changes when the
 * theme does, so charts are recoloured. Call it in an injection context.
 */
export function injectTokens(): Signal<ReadToken> {
  const document = inject(DOCUMENT);
  const theme = inject(ThemeService);
  const systemDark = signal(false);
  const media = document.defaultView?.matchMedia?.(
    '(prefers-color-scheme: dark)',
  );
  if (media) {
    systemDark.set(media.matches);
    const update = () => systemDark.set(media.matches);
    media.addEventListener('change', update);
    inject(DestroyRef).onDestroy(() =>
      media.removeEventListener('change', update),
    );
  }
  return computed(() => {
    theme.preference();
    systemDark();
    const style = getComputedStyle(document.documentElement);
    return (name) => style.getPropertyValue(name).trim();
  });
}
