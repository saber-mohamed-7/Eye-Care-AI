import { Component } from '@angular/core';
import { RouterOutlet, Router, NavigationEnd } from '@angular/router';
import { NavbarComponent } from './components/navbar/navbar.component';
import { FooterComponent } from './components/footer/footer.component';
import { filter } from 'rxjs/operators';
import { CommonModule } from '@angular/common';

@Component({
  selector: 'app-root',
  standalone: true,
  imports: [RouterOutlet, NavbarComponent, FooterComponent,CommonModule],
  templateUrl: './app.html',
  styleUrl: './app.css',
})
export class App {
  showLayout = true;

private publicRoutes = ['/', '/about', '/services', '/contact', '/admin-dashboard', '/doctor-dashboard'];
  constructor(private router: Router) {
    this.router.events
      .pipe(filter((e): e is NavigationEnd => e instanceof NavigationEnd))
      .subscribe(e => {
        this.showLayout = this.publicRoutes.includes(e.urlAfterRedirects);
      });
  }
}
