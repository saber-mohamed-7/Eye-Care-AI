import { Component, HostListener, AfterViewInit } from '@angular/core';
import { RouterModule } from '@angular/router';

@Component({
  selector: 'app-services-page',
  standalone: true,
  imports: [RouterModule],
  templateUrl: './services-page.component.html',
  styleUrls: ['./services-page.component.css'],
})
export class ServicesPageComponent implements AfterViewInit {
  ngAfterViewInit(): void {
    setTimeout(() => this.checkReveal(), 80);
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
