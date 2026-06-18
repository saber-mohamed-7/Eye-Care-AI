import { Component, HostListener, AfterViewInit } from '@angular/core';
import { RouterModule } from '@angular/router';

@Component({
  selector: 'app-index-page',
  standalone: true,
  imports: [RouterModule],
  templateUrl: './index-page.component.html',
  styleUrls: ['./index-page.component.css'],
})
export class IndexPageComponent implements AfterViewInit {
  toastMsg = '';
  toastVisible = false;
  private toastTimeout: ReturnType<typeof setTimeout> | null = null;

  ngAfterViewInit(): void {
    setTimeout(() => this.checkReveal(), 80);
  }

  toast(msg: string): void {
    this.toastMsg = msg;
    this.toastVisible = true;
    if (this.toastTimeout) clearTimeout(this.toastTimeout);
    this.toastTimeout = setTimeout(() => {
      this.toastVisible = false;
    }, 3200);
  }

  @HostListener('window:scroll')
  onScroll(): void {
    this.checkReveal();
  }

  private checkReveal(): void {
    const els = document.querySelectorAll('.reveal:not(.in)');
    els.forEach(el => {
      const rect = el.getBoundingClientRect();
      if (rect.top < window.innerHeight - 60) {
        el.classList.add('in');
      }
    });
  }
}
