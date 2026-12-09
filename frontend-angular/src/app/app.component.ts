import { Component } from '@angular/core';
import { RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';

@Component({
  selector: 'akebo-root',
  standalone: true,
  imports: [RouterOutlet, RouterLink, RouterLinkActive],
  template: `
    <div class="app-frame">
      <aside class="sidebar sidenav navbar navbar-vertical navbar-expand-xs border-0 bg-white">
        <a class="brand navbar-brand" routerLink="/">
          <span class="brand-mark">A</span><span>AKEBO</span>
        </a>
        <div class="nav-caption">MENU</div>
        <nav class="main-nav navbar-nav">
          <a class="nav-link" routerLink="/" routerLinkActive="active" [routerLinkActiveOptions]="{exact:true}"><i class="ni ni-chart-bar-32 nav-icon" aria-hidden="true"></i> Overview</a>
          <a class="nav-link" routerLink="/farms" routerLinkActive="active"><i class="ni ni-shop nav-icon" aria-hidden="true"></i> Farms</a>
          <a class="nav-link" routerLink="/farms" routerLinkActive="active"><i class="ni ni-ungroup nav-icon" aria-hidden="true"></i> Fields &amp; crops</a>
          <a class="nav-link" routerLink="/farms" routerLinkActive="active"><i class="ni ni-check-bold nav-icon" aria-hidden="true"></i> Tasks</a>
          <a class="nav-link" routerLink="/farms" routerLinkActive="active"><i class="ni ni-basket nav-icon" aria-hidden="true"></i> Harvests</a>
          <a class="nav-link" routerLink="/farms" routerLinkActive="active"><i class="ni ni-cart nav-icon" aria-hidden="true"></i> Inputs &amp; costs</a>
          <a class="nav-link"><i class="ni ni-umbrella-13 nav-icon" aria-hidden="true"></i> Weather</a>
          <a class="nav-link"><i class="ni ni-settings-gear-65 nav-icon" aria-hidden="true"></i> Soil &amp; sensors</a>
          <a class="nav-link"><i class="ni ni-planet nav-icon" aria-hidden="true"></i> Crop doctor</a>
          <a class="nav-link"><i class="ni ni-money-coins nav-icon" aria-hidden="true"></i> Finance</a>
        </nav>
        <div class="sidebar-bottom">
          <a class="nav-link" routerLink="/login"><i class="ni ni-lock-circle-open nav-icon" aria-hidden="true"></i> Sign in</a>
          <a class="nav-link" routerLink="/signup"><i class="ni ni-single-02 nav-icon" aria-hidden="true"></i> Sign up</a>
          <span class="version">Angular migration · preview</span>
        </div>
      </aside>
      <main class="main-area">
        <header class="topbar navbar navbar-top navbar-expand">
          <div class="mobile-brand"><span class="brand-mark">A</span> AKEBO</div>
          <div class="topbar-search"><i class="ni ni-zoom-split-in" aria-hidden="true"></i><span>Search dashboard...</span><kbd>⌘ K</kbd></div>
          <div class="topbar-actions"><span class="status-dot"></span><span class="status-label">Preview</span><a class="avatar" routerLink="/login">U</a></div>
        </header>
        <section class="page-content"><router-outlet /></section>
      </main>
    </div>
  `
})
export class AppComponent {}
