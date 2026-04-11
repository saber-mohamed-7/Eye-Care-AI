import { Component, HostListener, inject } from '@angular/core';
import { RouterModule } from '@angular/router';
import { ThemeService } from '../../services/theme.service';

@Component({
  selector: 'app-navbar',
  standalone: true,
  imports: [RouterModule],
  templateUrl: './navbar.component.html',
  styleUrls: ['./navbar.component.css'],
})
export class NavbarComponent {
  private themeService = inject(ThemeService);
  mobileMenuOpen = false;
  navShadow = false;

  get isDark(): boolean {
    return this.themeService.theme === 'dark';
  }

  toggleTheme(): void {
    this.themeService.toggleTheme();
  }

  toggleMob(): void {
    this.mobileMenuOpen = !this.mobileMenuOpen;
  }

  @HostListener('window:scroll')
  onScroll(): void {
    this.navShadow = window.scrollY > 20;
  }
}
