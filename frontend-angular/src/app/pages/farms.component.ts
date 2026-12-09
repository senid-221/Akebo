import { Component, OnInit } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { ApiService } from '../core/api.service';

interface Farm {
  id: string;
  name: string;
  district?: string | null;
  sector?: string | null;
  village?: string | null;
  areaHectare?: number | null;
  _count?: { fields: number };
}
interface FarmsResponse { farms: Farm[]; error?: string; }

@Component({
  standalone: true,
  selector: 'akebo-farms',
  imports: [FormsModule, RouterLink],
  template: `
    <div class="page-heading">
      <div><p class="eyebrow">FARM MANAGEMENT</p><h1>My farms</h1><p class="muted">Manage your registered farms and their locations.</p></div>
      <button class="btn btn-primary" type="button" (click)="showForm = !showForm">{{ showForm ? 'Cancel' : '+ Add farm' }}</button>
    </div>
    @if (showForm) {
      <section class="panel card farm-form-card">
        <h2>Register a farm</h2>
        <form class="farm-form" (ngSubmit)="createFarm()" #farmForm="ngForm">
          <div><label class="form-control-label" for="farmName">Farm name *</label><input class="form-control" id="farmName" name="farmName" [(ngModel)]="draft.name" required minlength="2" maxlength="120" placeholder="e.g. Umucyo Farm"></div>
          <div><label class="form-control-label" for="district">District</label><input class="form-control" id="district" name="district" [(ngModel)]="draft.district" maxlength="100" placeholder="District"></div>
          <div><label class="form-control-label" for="sector">Sector</label><input class="form-control" id="sector" name="sector" [(ngModel)]="draft.sector" maxlength="100" placeholder="Sector"></div>
          <div><label class="form-control-label" for="village">Village</label><input class="form-control" id="village" name="village" [(ngModel)]="draft.village" maxlength="100" placeholder="Village"></div>
          <div><label class="form-control-label" for="area">Area (hectares)</label><input class="form-control" id="area" name="area" type="number" min="0.01" step="0.01" [(ngModel)]="draft.areaHectare" placeholder="e.g. 1.5"></div>
          @if (errorMessage) { <p class="auth-error" role="alert">{{ errorMessage }}</p> }
          <div class="farm-form-actions"><button class="btn btn-primary" type="submit" [disabled]="farmForm.invalid || saving">{{ saving ? 'Saving…' : 'Save farm' }}</button></div>
        </form>
      </section>
    }
    @if (loading) { <div class="panel card loading-panel">Loading farms…</div> }
    @if (!loading && errorMessage && !showForm) { <div class="auth-error" role="alert">{{ errorMessage }}</div> }
    @if (!loading && !errorMessage && farms.length === 0) {
      <section class="panel card empty-state farms-empty"><div class="empty-symbol"><i class="ni ni-shop" aria-hidden="true"></i></div><h3>No farms registered</h3><p>Add your first farm to start recording fields, crops and activities.</p><button class="btn btn-primary" type="button" (click)="showForm = true">Add your first farm</button></section>
    }
    @if (farms.length > 0) {
      <div class="farm-list">
        @for (farm of farms; track farm.id) {
          <article class="panel card farm-item">
            <div class="farm-item-icon"><i class="ni ni-shop" aria-hidden="true"></i></div>
            <div class="farm-item-main"><h2>{{ farm.name }}</h2><p class="muted">{{ location(farm) }}</p><div class="farm-meta"><span>{{ farm._count?.fields ?? 0 }} fields</span>@if (farm.areaHectare) { <span>{{ farm.areaHectare }} ha</span> }</div><a class="farm-manage-link" [routerLink]="['/farms', farm.id, 'fields']">Manage fields →</a></div>
          </article>
        }
      </div>
    }
  `
})
export class FarmsComponent implements OnInit {
  farms: Farm[] = [];
  loading = true;
  saving = false;
  showForm = false;
  errorMessage = '';
  draft: { name: string; district: string; sector: string; village: string; areaHectare: number | null } = {
    name: '', district: '', sector: '', village: '', areaHectare: null
  };

  constructor(private readonly api: ApiService) {}
  ngOnInit(): void { this.loadFarms(); }

  loadFarms(): void {
    this.loading = true;
    this.api.get<FarmsResponse>('farms').subscribe({
      next: (response) => { this.farms = response.farms || []; this.loading = false; this.errorMessage = ''; },
      error: (error: { error?: { error?: string } }) => {
        this.loading = false;
        this.errorMessage = error.error?.error || 'Could not load farms. Sign in and try again.';
      }
    });
  }

  createFarm(): void {
    if (this.saving) return;
    this.saving = true;
    this.errorMessage = '';
    const payload = {
      name: this.draft.name.trim(),
      district: this.draft.district.trim() || null,
      sector: this.draft.sector.trim() || null,
      village: this.draft.village.trim() || null,
      areaHectare: this.draft.areaHectare
    };
    this.api.post<{ farm: Farm; error?: string }>('farms', payload).subscribe({
      next: ({ farm }) => {
        this.farms = [farm, ...this.farms];
        this.saving = false;
        this.showForm = false;
        this.draft = { name: '', district: '', sector: '', village: '', areaHectare: null };
      },
      error: (error: { error?: { error?: string } }) => {
        this.saving = false;
        this.errorMessage = error.error?.error || 'Could not save farm. Please try again.';
      }
    });
  }

  location(farm: Farm): string {
    return [farm.village, farm.sector, farm.district].filter(Boolean).join(', ') || 'Location not provided';
  }
}
