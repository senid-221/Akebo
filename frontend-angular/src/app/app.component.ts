import { Component } from '@angular/core';
import { RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';

@Component({
  selector: 'akebo-root',
  standalone: true,
  imports: [RouterOutlet, RouterLink, RouterLinkActive],
  template: `
    <div class="app-frame">
      <aside class="sidebar sidenav navbar navbar-vertical navbar-expand-xs border-0 fixed-left bg-white">
        <a class="brand navbar-brand" routerLink="/">
          <span class="brand-mark">A</span><span>AKEBO</span>
        </a>
        <div class="nav-caption">MENU</div>
        <nav class="main-nav navbar-nav">
          <a class="nav-link" routerLink="/" routerLinkActive="active" [routerLinkActiveOptions]="{exact:true}"><span class="nav-icon">▦</span> Overview</a>
          <a class="nav-link"><span class="nav-icon">⌂</span> Farms</a>
          <a class="nav-link"><span class="nav-icon">▤</span> Fields &amp; crops</a>
          <a class="nav-link"><span class="nav-icon">✓</span> Tasks</a>
          <a class="nav-link"><span class="nav-icon">♧</span> Harvests</a>
          <a class="nav-link"><span class="nav-icon">◷</span> Weather</a>
          <a class="nav-link"><span class="nav-icon">⌁</span> Soil &amp; sensors</a>
          <a class="nav-link"><span class="nav-icon">♧</span> Crop doctor</a>
          <a class="nav-link"><span class="nav-icon">▣</span> Finance</a>
        </nav>
        <div class="sidebar-bottom">
          <a class="nav-link" routerLink="/login"><span class="nav-icon">↪</span> Sign in</a>
          <span class="version">Angular migration · preview</span>
        </div>
      </aside>
      <main class="main-area main-content">
        <header class="topbar navbar navbar-top navbar-expand">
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
