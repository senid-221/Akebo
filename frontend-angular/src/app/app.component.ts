import { Component } from '@angular/core';
import { RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';

@Component({
  selector: 'akebo-root',
  standalone: true,
  imports: [RouterOutlet, RouterLink, RouterLinkActive],
  template: `
    <div class="app-frame">
      <aside class="sidebar">
        <a class="brand" routerLink="/"><span class="brand-mark">A</span><span>AKEBO</span></a>
        <div class="nav-caption">MENU</div>
        <nav class="main-nav">
          <a routerLink="/" routerLinkActive="active" [routerLinkActiveOptions]="{exact:true}"><span class="nav-icon">▦</span> Overview</a>
          <a><span class="nav-icon">⌂</span> Farms</a>
          <a><span class="nav-icon">▤</span> Fields & crops</a>
          <a><span class="nav-icon">✓</span> Tasks</a>
          <a><span class="nav-icon">♧</span> Harvests</a>
          <a><span class="nav-icon">◷</span> Weather</a>
          <a><span class="nav-icon">⌁</span> Soil & sensors</a>
          <a><span class="nav-icon">♧</span> Crop doctor</a>
          <a><span class="nav-icon">▣</span> Finance</a>
        </nav>
        <div class="sidebar-bottom"><a routerLink="/login"><span class="nav-icon">↪</span> Sign in</a><span class="version">Angular migration · preview</span></div>
      </aside>
      <main class="main-area">
        <header class="topbar">
          <div class="mobile-brand"><span class="brand-mark">A</span> AKEBO</div>
          <div class="topbar-search"><span>⌕</span><span>Search dashboard...</span><kbd>⌘ K</kbd></div>
          <div class="topbar-actions"><span class="status-dot"></span><span class="status-label">Preview</span><a class="avatar" routerLink="/login">U</a></div>
        </header>
        <section class="page-content"><router-outlet /></section>
      </main>
    </div>
  `
})
export class AppComponent {}
