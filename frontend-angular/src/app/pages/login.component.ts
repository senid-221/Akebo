import { Component } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { HttpClient } from '@angular/common/http';

interface LoginResponse { user: { id: string; name: string; email: string }; }
interface ApiError { error?: string; }

@Component({
  standalone: true,
  selector: 'akebo-login',
  imports: [RouterLink, FormsModule],
  template: `
    <div class="auth-wrap">
      <a class="brand auth-brand" routerLink="/"><span class="brand-mark">A</span><span>AKEBO</span></a>
      <section class="auth-card">
        <p class="eyebrow">WELCOME BACK</p><h1>Sign in</h1><p class="muted">Access your agriculture workspace.</p>
        <form (ngSubmit)="signIn()" #loginForm="ngForm">
          <label for="email">Email address</label>
          <input id="email" name="email" type="email" autocomplete="username" [(ngModel)]="email" required email maxlength="254" placeholder="name@example.com">
          <label for="password">Password</label>
          <input id="password" name="password" type="password" autocomplete="current-password" [(ngModel)]="password" required maxlength="128" placeholder="Enter password">
          @if (errorMessage) { <p class="auth-error" role="alert">{{ errorMessage }}</p> }
          <button class="btn btn-primary auth-submit" type="submit" [disabled]="loginForm.invalid || loading">{{ loading ? 'Signing in…' : 'Sign in' }}</button>
        </form>
      </section>
    </div>
  `
})
export class LoginComponent {
  email = '';
  password = '';
  loading = false;
  errorMessage = '';

  constructor(private readonly http: HttpClient, private readonly router: Router) {}

  signIn(): void {
    if (this.loading) return;
    this.loading = true;
    this.errorMessage = '';
    this.http.post<LoginResponse>('/api/auth/login', {
      email: this.email.trim(),
      password: this.password
    }, { withCredentials: true }).subscribe({
      next: () => {
        this.loading = false;
        void this.router.navigateByUrl('/');
      },
      error: (error: { error?: ApiError }) => {
        this.loading = false;
        this.errorMessage = error.error?.error || 'Could not sign in. Please try again.';
      }
    });
  }
}
