import { Component, HostListener, AfterViewInit } from '@angular/core';
import { RouterModule } from '@angular/router';

@Component({
  selector: 'app-contact-page',
  standalone: true,
  imports: [RouterModule],
  templateUrl: './contact-page.component.html',
  styleUrls: ['./contact-page.component.css'],
})
export class ContactPageComponent implements AfterViewInit {
  activeFaq: number | null = null;
  contactLoading = false;
  contactSuccess = false;

  ngAfterViewInit(): void {
    setTimeout(() => this.checkReveal(), 80);
  }

  toggleFaq(index: number): void {
    this.activeFaq = this.activeFaq === index ? null : index;
  }

  onSubmitContact(event: Event): void {
    event.preventDefault();
    const form = event.target as HTMLFormElement;
    this.contactLoading = true;

    setTimeout(() => {
      this.contactLoading = false;
      this.contactSuccess = true;

      setTimeout(() => {
        this.contactSuccess = false;
        form.reset();
      }, 3000);
    }, 1400);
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
