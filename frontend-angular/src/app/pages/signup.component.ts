import { Component } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { ApiService } from '../core/api.service';

interface RegisterResponse { message?: string; error?: string; }

@Component({
  standalone: true,
  selector: 'akebo-signup',
  imports: [RouterLink, FormsModule],
  template: `
    <div class="auth-wrap">
      <a class="brand auth-brand" routerLink="/"><span class="brand-mark">A</span><span>AKEBO</span></a>
      <section class="auth-card card shadow border-0">
        <div class="card-body px-lg-5 py-lg-5">
          <p class="eyebrow">CREATE YOUR ACCOUNT</p><h1>Sign up</h1>
          <p class="muted">Start managing your farm with AKEBO.</p>
          @if (successMessage) {
            <div class="auth-success" role="status">{{ successMessage }}</div>
          } @else {
            <form (ngSubmit)="register()" #registerForm="ngForm">
              <label class="form-control-label" for="name">Full name</label>
              <input id="name" class="form-control" name="name" [(ngModel)]="name" required minlength="2" maxlength="80" autocomplete="name" placeholder="Your full name">
              <label class="form-control-label" for="email">Email address</label>
              <input id="email" class="form-control" name="email" type="email" [(ngModel)]="email" required email maxlength="254" autocomplete="email" placeholder="name@example.com">
              <label class="form-control-label" for="password">Password</label>
              <input id="password" class="form-control" name="password" type="password" [(ngModel)]="password" required minlength="10" maxlength="128" autocomplete="new-password" placeholder="At least 10 characters">
              @if (errorMessage) { <p class="auth-error" role="alert">{{ errorMessage }}</p> }
              <button class="btn btn-primary auth-submit btn-block" type="submit" [disabled]="registerForm.invalid || loading">{{ loading ? 'Creating account…' : 'Create account' }}</button>
            </form>
          }
          <p class="auth-switch">Already registered? <a routerLink="/login">Sign in</a></p>
        </div>
      </section>
    </div>
  `
})
export class SignupComponent {
  name = '';
  email = '';
  password = '';
  loading = false;
  errorMessage = '';
  successMessage = '';

  constructor(private readonly api: ApiService, private readonly router: Router) {}

  register(): void {
    if (this.loading || this.successMessage) return;
    this.loading = true;
    this.errorMessage = '';
    this.api.post<RegisterResponse>('auth/register', {
      name: this.name.trim(),
      email: this.email.trim(),
      password: this.password
    }).subscribe({
      next: (response) => {
        this.loading = false;
        this.successMessage = response.message || 'Account created. Check your email for a verification link.';
      },
      error: (error: { error?: RegisterResponse }) => {
        this.loading = false;
        this.errorMessage = error.error?.error || 'Could not create your account. Please try again.';
      }
    });
  }
}
