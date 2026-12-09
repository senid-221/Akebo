import { Component } from '@angular/core';
import { RouterLink } from '@angular/router';

@Component({
  standalone: true,
  selector: 'akebo-login',
  imports: [RouterLink],
  template: `
    <div class="auth-wrap">
      <a class="brand auth-brand" routerLink="/"><span class="brand-mark">A</span><span>AKEBO</span></a>
      <section class="auth-card">
        <p class="eyebrow">WELCOME BACK</p><h1>Sign in</h1><p class="muted">Access your agriculture workspace.</p>
        <form>
          <label for="email">Email address</label><input id="email" type="email" autocomplete="email" placeholder="name@example.com">
          <label for="password">Password</label><input id="password" type="password" autocomplete="current-password" placeholder="Enter password">
          <button class="btn btn-primary auth-submit" type="button">Sign in</button>
        </form>
        <div class="auth-note">Authentication will connect to the existing AKEBO API in the next migration step.</div>
      </section>
    </div>
  `
})
export class LoginComponent {}
