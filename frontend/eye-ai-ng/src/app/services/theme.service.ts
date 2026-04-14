import { Injectable, Renderer2, RendererFactory2 } from '@angular/core';

export type Theme = 'light' | 'dark';

@Injectable({
  providedIn: 'root',
})
export class ThemeService {
  private renderer: Renderer2;
  private currentTheme: Theme = 'light';
  private readonly storageKey = 'eye-ai-theme';

  constructor(rendererFactory: RendererFactory2) {
    this.renderer = rendererFactory.createRenderer(null, null);
    const saved = (localStorage.getItem(this.storageKey) as Theme | null) ?? 'light';
    this.setTheme(saved, false);
  }

  get theme(): Theme {
    return this.currentTheme;
  }

  toggleTheme(): void {
    this.setTheme(this.currentTheme === 'light' ? 'dark' : 'light');
  }

  setTheme(theme: Theme, persist: boolean = true): void {
    this.currentTheme = theme;
    const body = document.body;

    // دعم الـ CSS القديم الذي يعتمد على body.dark
    if (theme === 'dark') {
      this.renderer.addClass(body, 'dark');
    } else {
      this.renderer.removeClass(body, 'dark');
    }

    this.renderer.setAttribute(body, 'data-theme', theme);

    if (persist) {
      localStorage.setItem(this.storageKey, theme);
    }
  }
}

