import { Component } from '@angular/core';

@Component({
  standalone: true,
  selector: 'akebo-dashboard',
  template: `
    <div class="page-heading">
      <div><p class="eyebrow">AGRICULTURE MANAGEMENT</p><h1>Overview</h1><p class="muted">Welcome back. Here is your farm activity summary.</p></div>
      <button class="btn btn-primary" type="button">＋ Add farm</button>
    </div>
    <div class="stats-grid">
      <article class="stat-card card"><div class="stat-top"><span class="stat-label">Total farms</span><span class="stat-icon"><i class="ni ni-shop" aria-hidden="true"></i></span></div><strong>—</strong><span class="stat-foot">Connect your farm to view data</span></article>
      <article class="stat-card"><div class="stat-top"><span class="stat-label">Active fields</span><span class="stat-icon"><i class="ni ni-ungroup" aria-hidden="true"></i></span></div><strong>—</strong><span class="stat-foot">Field records will appear here</span></article>
      <article class="stat-card"><div class="stat-top"><span class="stat-label">Open tasks</span><span class="stat-icon"><i class="ni ni-check-bold" aria-hidden="true"></i></span></div><strong>—</strong><span class="stat-foot">No live data loaded</span></article>
      <article class="stat-card"><div class="stat-top"><span class="stat-label">Harvests</span><span class="stat-icon"><i class="ni ni-basket" aria-hidden="true"></i></span></div><strong>—</strong><span class="stat-foot">Season totals</span></article>
    </div>
    <div class="content-grid">
      <article class="panel card"><div class="panel-heading"><div><h2>Farm activity</h2><p class="muted">Your latest farm operations</p></div><button class="btn btn-outline" type="button">View all</button></div><div class="empty-state"><div class="empty-symbol"><i class="ni ni-building" aria-hidden="true"></i></div><h3>Connect your farm</h3><p>Farm activity will show here after connecting your account to the AKEBO API.</p></div></article>
      <article class="panel"><div class="panel-heading"><div><h2>Weather</h2><p class="muted">Location-based forecast</p></div><span class="pill">Live API</span></div><div class="weather-empty"><span class="weather-symbol"><i class="ni ni-umbrella-13" aria-hidden="true"></i></span><strong>—°</strong><p>Weather data not loaded</p><small>Forecast requires location permission and API connection.</small></div></article>
    </div>
    <div class="panel lower-panel card"><div class="panel-heading"><div><h2>Field monitoring</h2><p class="muted">Soil, crop health and sensor readings</p></div><span class="pill pill-muted">No sensor data</span></div><div class="monitoring-note">Sensor readings will appear only when a real sensor is connected. No sample values are displayed.</div></div>
  `
})
export class DashboardComponent {}
