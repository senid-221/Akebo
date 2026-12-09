import { Component, OnInit } from '@angular/core';
import { RouterLink } from '@angular/router';
import { ApiService } from '../core/api.service';

interface Farm { id: string; name: string; district?: string | null; _count?: { fields: number }; }
interface FarmsResponse { farms: Farm[]; }
interface UserResponse { user: { name?: string; email?: string } | null; }

@Component({
  standalone: true,
  selector: 'akebo-dashboard',
  imports: [RouterLink],
  template: `
    <div class="page-heading">
      <div><p class="eyebrow">AGRICULTURE MANAGEMENT</p><h1>Overview</h1><p class="muted">{{ greeting }}</p></div>
      <a class="btn btn-primary" routerLink="/farms">+ Add farm</a>
    </div>
    @if (errorMessage) { <div class="auth-error" role="alert">{{ errorMessage }}</div> }
    <div class="stats-grid">
      <article class="stat-card card"><div class="stat-top"><span class="stat-label">Total farms</span><span class="stat-icon"><i class="ni ni-shop" aria-hidden="true"></i></span></div><strong>{{ loading ? '…' : farms.length }}</strong><span class="stat-foot">Registered farms</span></article>
      <article class="stat-card card"><div class="stat-top"><span class="stat-label">Active fields</span><span class="stat-icon"><i class="ni ni-ungroup" aria-hidden="true"></i></span></div><strong>{{ loading ? '…' : totalFields }}</strong><span class="stat-foot">Across your farms</span></article>
      <article class="stat-card card"><div class="stat-top"><span class="stat-label">Open tasks</span><span class="stat-icon"><i class="ni ni-check-bold" aria-hidden="true"></i></span></div><strong>—</strong><span class="stat-foot">Task summary not loaded</span></article>
      <article class="stat-card card"><div class="stat-top"><span class="stat-label">Harvests</span><span class="stat-icon"><i class="ni ni-basket" aria-hidden="true"></i></span></div><strong>—</strong><span class="stat-foot">Harvest summary not loaded</span></article>
    </div>
    <div class="content-grid">
      <article class="panel card"><div class="panel-heading"><div><h2>My farms</h2><p class="muted">Your registered farm locations</p></div><a class="btn btn-outline" routerLink="/farms">View all</a></div>
        @if (loading) { <div class="loading-panel">Loading farm records…</div> }
        @if (!loading && farms.length === 0) { <div class="empty-state"><div class="empty-symbol"><i class="ni ni-shop" aria-hidden="true"></i></div><h3>No farms yet</h3><p>Add your first farm to begin tracking fields, crops and activities.</p><a class="btn btn-primary" routerLink="/farms">Register a farm</a></div> }
        @if (!loading && farms.length > 0) { <div class="dashboard-farm-list">@for (farm of farms.slice(0,4); track farm.id) { <div class="dashboard-farm-row"><span class="farm-row-icon"><i class="ni ni-shop" aria-hidden="true"></i></span><div><strong>{{ farm.name }}</strong><small>{{ farm.district || 'Location not provided' }}</small></div><span class="farm-row-count">{{ farm._count?.fields ?? 0 }} fields</span></div> }</div> }
      </article>
      <article class="panel card"><div class="panel-heading"><div><h2>Weather</h2><p class="muted">Location-based forecast</p></div><span class="pill pill-muted">Not loaded</span></div><div class="weather-empty"><span class="weather-symbol"><i class="ni ni-umbrella-13" aria-hidden="true"></i></span><strong>—°</strong><p>Weather data not loaded</p><small>Weather will display when farm location and forecast service are connected.</small></div></article>
    </div>
    <div class="panel lower-panel card"><div class="panel-heading"><div><h2>Field monitoring</h2><p class="muted">Soil, crop health and sensor readings</p></div><span class="pill pill-muted">No sensor data</span></div><div class="monitoring-note">Sensor readings appear only when a real sensor is connected. No sample values are displayed.</div></div>
  `
})
export class DashboardComponent implements OnInit {
  farms: Farm[] = [];
  loading = true;
  errorMessage = '';
  greeting = 'Your farm activity at a glance.';
  constructor(private readonly api: ApiService) {}
  get totalFields(): number { return this.farms.reduce((sum, farm) => sum + (farm._count?.fields ?? 0), 0); }

  ngOnInit(): void {
    this.api.get<UserResponse>('auth/me').subscribe({
      next: ({ user }) => { if (user?.name) this.greeting = 'Welcome back, ' + user.name + '. Here is your farm activity.'; },
      error: () => { this.greeting = 'Sign in to view your farm activity.'; }
    });
    this.api.get<FarmsResponse>('farms').subscribe({
      next: ({ farms }) => { this.farms = farms || []; this.loading = false; },
      error: (error: { status?: number; error?: { error?: string } }) => {
        this.loading = false;
        this.errorMessage = error.status === 401 ? 'Sign in to load your farm records.' : (error.error?.error || 'Could not load farm records.');
      }
    });
  }
}
