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
      <section class="auth-card card shadow border-0">
        <div class="card-body px-lg-5 py-lg-5">
        <p class="eyebrow">WELCOME BACK</p><h1>Sign in</h1><p class="muted">Access your agriculture workspace.</p>
        <form (ngSubmit)="signIn()" #loginForm="ngForm">
          <label class="form-control-label" for="email">Email address</label>
          <input id="email" class="form-control" name="email" type="email" autocomplete="username" [(ngModel)]="email" required email maxlength="254" placeholder="name@example.com">
          <label class="form-control-label" for="password">Password</label>
          <input id="password" class="form-control" name="password" type="password" autocomplete="current-password" [(ngModel)]="password" required maxlength="128" placeholder="Enter password">
          @if (errorMessage) { <p class="auth-error" role="alert">{{ errorMessage }}</p> }
          <button class="btn btn-primary auth-submit btn-block" type="submit" [disabled]="loginForm.invalid || loading">{{ loading ? 'Signing in…' : 'Sign in' }}</button>
        </form>
        <p class="auth-switch">New to AKEBO? <a routerLink="/signup">Create account</a></p>
        </div>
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
