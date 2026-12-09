import { Component, OnInit } from '@angular/core';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { ApiService } from '../core/api.service';

interface Field { id: string; name: string; areaHectare?: number | null; soilType?: string | null; }
interface FieldsResponse { fields: Field[]; error?: string; }
interface FarmResponse { farms: { id: string; name: string }[]; }

@Component({
  standalone: true,
  selector: 'akebo-fields',
  imports: [FormsModule, RouterLink],
  template: `
    <div class="page-heading">
      <div><p class="eyebrow">FIELD MANAGEMENT</p><h1>{{ farmName || 'Fields & crops' }}</h1><p class="muted">Record plots, land size and soil type.</p></div>
      <button class="btn btn-primary" type="button" (click)="showForm = !showForm">{{ showForm ? 'Cancel' : '+ Add field' }}</button>
    </div>
    <a class="back-link" routerLink="/farms">← Back to farms</a>
    <div class="farm-quick-links"><a class="farm-manage-link" [routerLink]="['/farms', farmId, 'harvests']">Harvest records</a><a class="farm-manage-link" [routerLink]="['/farms', farmId, 'inputs']">Inputs &amp; costs</a></div>
    @if (showForm) {
      <section class="panel card farm-form-card">
        <h2>Add a field</h2>
        <form class="farm-form" (ngSubmit)="createField()" #fieldForm="ngForm">
          <div><label class="form-control-label" for="fieldName">Field name *</label><input class="form-control" id="fieldName" name="fieldName" [(ngModel)]="draft.name" required minlength="2" maxlength="120" placeholder="e.g. Upper field"></div>
          <div><label class="form-control-label" for="fieldArea">Area (hectares)</label><input class="form-control" id="fieldArea" name="fieldArea" type="number" min="0.01" step="0.01" [(ngModel)]="draft.areaHectare" placeholder="e.g. 0.5"></div>
          <div><label class="form-control-label" for="soilType">Soil type</label><input class="form-control" id="soilType" name="soilType" [(ngModel)]="draft.soilType" maxlength="100" placeholder="e.g. Clay loam"></div>
          @if (errorMessage) { <p class="auth-error" role="alert">{{ errorMessage }}</p> }
          <div class="farm-form-actions"><button class="btn btn-primary" type="submit" [disabled]="fieldForm.invalid || saving">{{ saving ? 'Saving…' : 'Save field' }}</button></div>
        </form>
      </section>
    }
    @if (loading) { <div class="panel card loading-panel">Loading field records…</div> }
    @if (!loading && errorMessage && !showForm) { <div class="auth-error" role="alert">{{ errorMessage }}</div> }
    @if (!loading && !errorMessage && fields.length === 0) {
      <section class="panel card empty-state farms-empty"><div class="empty-symbol"><i class="ni ni-ungroup" aria-hidden="true"></i></div><h3>No fields registered</h3><p>Add a field to this farm to start tracking crop cycles and soil information.</p><button class="btn btn-primary" type="button" (click)="showForm = true">Add first field</button></section>
    }
    @if (fields.length > 0) {
      <div class="farm-list">
        @for (field of fields; track field.id) {
          <article class="panel card farm-item">
            <div class="farm-item-icon"><i class="ni ni-ungroup" aria-hidden="true"></i></div>
            <div class="farm-item-main"><h2>{{ field.name }}</h2><p class="muted">{{ field.soilType || 'Soil type not recorded' }}</p><div class="farm-meta"><span>{{ field.areaHectare ? field.areaHectare + ' ha' : 'Area not recorded' }}</span></div><div class="field-actions"><a class="farm-manage-link" [routerLink]="['/farms', farmId, 'fields', field.id, 'crops']">Crop cycles</a><a class="farm-manage-link" [routerLink]="['/farms', farmId, 'fields', field.id, 'tasks']">Tasks</a><a class="farm-manage-link" [routerLink]="['/farms', farmId, 'fields', field.id, 'soil']">Soil &amp; sensors</a></div></div>
          </article>
        }
      </div>
    }
  `
})
export class FieldsComponent implements OnInit {
  farmId = '';
  farmName = '';
  fields: Field[] = [];
  loading = true;
  saving = false;
  showForm = false;
  errorMessage = '';
  draft: { name: string; areaHectare: number | null; soilType: string } = { name: '', areaHectare: null, soilType: '' };

  constructor(private readonly route: ActivatedRoute, private readonly api: ApiService) {}
  ngOnInit(): void {
    this.farmId = this.route.snapshot.paramMap.get('farmId') || '';
    if (!this.farmId) { this.loading = false; this.errorMessage = 'Farm was not selected.'; return; }
    this.api.get<FarmResponse>('farms').subscribe({ next: ({ farms }) => { this.farmName = farms.find(f => f.id === this.farmId)?.name || ''; } });
    this.loadFields();
  }
  loadFields(): void {
    this.api.get<FieldsResponse>('farms/' + encodeURIComponent(this.farmId) + '/fields').subscribe({
      next: ({ fields }) => { this.fields = fields || []; this.loading = false; },
      error: (error: { error?: { error?: string } }) => { this.loading = false; this.errorMessage = error.error?.error || 'Could not load fields.'; }
    });
  }
  createField(): void {
    if (this.saving) return;
    this.saving = true;
    this.errorMessage = '';
    this.api.post<{ field: Field; error?: string }>('farms/' + encodeURIComponent(this.farmId) + '/fields', {
      name: this.draft.name.trim(),
      areaHectare: this.draft.areaHectare,
      soilType: this.draft.soilType.trim() || null
    }).subscribe({
      next: ({ field }) => {
        this.fields = [field, ...this.fields];
        this.saving = false;
        this.showForm = false;
        this.draft = { name: '', areaHectare: null, soilType: '' };
      },
      error: (error: { error?: { error?: string } }) => { this.saving = false; this.errorMessage = error.error?.error || 'Could not save field.'; }
    });
  }
}
