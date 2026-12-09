import { Component, OnInit } from '@angular/core';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { ApiService } from '../core/api.service';

type GrowthStage = 'SEEDLING' | 'VEGETATIVE' | 'FLOWERING' | 'FRUITING' | 'MATURITY' | 'UNKNOWN';
type CropStatus = 'PLANNED' | 'ACTIVE' | 'HARVESTED' | 'CANCELLED';
interface CropCycle { id: string; crop: string; variety?: string | null; plantingDate?: string | null; expectedHarvestDate?: string | null; growthStage?: GrowthStage | null; status: CropStatus; }
interface CropResponse { cropCycles: CropCycle[]; }
const stages: { value: GrowthStage; label: string }[] = [
  { value: 'SEEDLING', label: 'Seedling' }, { value: 'VEGETATIVE', label: 'Vegetative' },
  { value: 'FLOWERING', label: 'Flowering' }, { value: 'FRUITING', label: 'Fruiting' },
  { value: 'MATURITY', label: 'Maturity' }, { value: 'UNKNOWN', label: 'Unknown' }
];

@Component({
  standalone: true,
  selector: 'akebo-crop-cycles',
  imports: [FormsModule, RouterLink],
  template: `
    <div class="page-heading"><div><p class="eyebrow">CROP MANAGEMENT</p><h1>Crop cycles</h1><p class="muted">{{ fieldName || 'Track crops and growing stages for this field.' }}</p></div><button class="btn btn-primary" type="button" (click)="showForm = !showForm">{{ showForm ? 'Cancel' : '+ Add crop' }}</button></div>
    <a class="back-link" [routerLink]="['/farms', farmId, 'fields']">← Back to fields</a>
    @if (showForm) {
      <section class="panel card farm-form-card"><h2>Register crop cycle</h2>
        <form class="farm-form" (ngSubmit)="createCrop()" #cropForm="ngForm">
          <div><label class="form-control-label" for="crop">Crop *</label><input class="form-control" id="crop" name="crop" [(ngModel)]="draft.crop" required minlength="2" maxlength="100" placeholder="e.g. Maize"></div>
          <div><label class="form-control-label" for="variety">Variety</label><input class="form-control" id="variety" name="variety" [(ngModel)]="draft.variety" maxlength="100" placeholder="Crop variety"></div>
          <div><label class="form-control-label" for="planting">Planting date</label><input class="form-control" id="planting" name="planting" type="date" [(ngModel)]="draft.plantingDate"></div>
          <div><label class="form-control-label" for="harvest">Expected harvest</label><input class="form-control" id="harvest" name="harvest" type="date" [(ngModel)]="draft.expectedHarvestDate"></div>
          <div><label class="form-control-label" for="stage">Growth stage</label><select class="form-control" id="stage" name="stage" [(ngModel)]="draft.growthStage">@for (stage of stageOptions; track stage.value) { <option [value]="stage.value">{{ stage.label }}</option> }</select></div>
          <div><label class="form-control-label" for="cropStatus">Status</label><select class="form-control" id="cropStatus" name="cropStatus" [(ngModel)]="draft.status"><option value="ACTIVE">Active</option><option value="PLANNED">Planned</option><option value="HARVESTED">Harvested</option><option value="CANCELLED">Cancelled</option></select></div>
          @if (errorMessage) { <p class="auth-error" role="alert">{{ errorMessage }}</p> }
          <div class="farm-form-actions"><button class="btn btn-primary" type="submit" [disabled]="cropForm.invalid || saving">{{ saving ? 'Saving…' : 'Save crop' }}</button></div>
        </form>
      </section>
    }
    @if (loading) { <div class="panel card loading-panel">Loading crop cycles…</div> }
    @if (!loading && errorMessage && !showForm) { <p class="auth-error" role="alert">{{ errorMessage }}</p> }
    @if (!loading && !errorMessage && crops.length === 0) { <section class="panel card empty-state farms-empty"><div class="empty-symbol"><i class="ni ni-plant" aria-hidden="true"></i></div><h3>No crop cycles yet</h3><p>Register a crop to track its planting date, expected harvest and growth stage.</p><button class="btn btn-primary" type="button" (click)="showForm = true">Add crop cycle</button></section> }
    @if (crops.length > 0) { <div class="farm-list">@for (crop of crops; track crop.id) {
      <article class="panel card crop-card"><div class="farm-item-icon"><i class="ni ni-plant" aria-hidden="true"></i></div><div class="farm-item-main"><div class="crop-title-row"><h2>{{ crop.crop }}</h2><span class="pill pill-muted">{{ crop.status }}</span></div><p class="muted">{{ crop.variety || 'Variety not recorded' }}</p><div class="farm-meta"><span>Planted: {{ dateLabel(crop.plantingDate) }}</span><span>Expected harvest: {{ dateLabel(crop.expectedHarvestDate) }}</span></div><label class="form-control-label stage-label" [for]="'stage-' + crop.id">Growth stage</label><select class="form-control stage-select" [id]="'stage-' + crop.id" [ngModel]="crop.growthStage || 'UNKNOWN'" (ngModelChange)="updateStage(crop, $event)">@for (stage of stageOptions; track stage.value) { <option [value]="stage.value">{{ stage.label }}</option> }</select></div></article>
    }</div> }
  `
})
export class CropCyclesComponent implements OnInit {
  farmId = ''; fieldId = ''; fieldName = '';
  crops: CropCycle[] = []; loading = true; saving = false; showForm = false; errorMessage = '';
  stageOptions = stages;
  draft: { crop: string; variety: string; plantingDate: string; expectedHarvestDate: string; growthStage: GrowthStage; status: CropStatus } = { crop: '', variety: '', plantingDate: '', expectedHarvestDate: '', growthStage: 'UNKNOWN', status: 'ACTIVE' };
  constructor(private readonly route: ActivatedRoute, private readonly api: ApiService) {}
  ngOnInit(): void {
    this.farmId = this.route.snapshot.paramMap.get('farmId') || '';
    this.fieldId = this.route.snapshot.paramMap.get('fieldId') || '';
    if (!this.farmId || !this.fieldId) { this.loading = false; this.errorMessage = 'Farm or field was not selected.'; return; }
    this.api.get<{ fields: { id: string; name: string }[] }>('farms/' + encodeURIComponent(this.farmId) + '/fields').subscribe({ next: r => { this.fieldName = r.fields.find(f => f.id === this.fieldId)?.name || ''; } });
    this.load();
  }
  load(): void {
    this.api.get<CropResponse>('farms/' + encodeURIComponent(this.farmId) + '/fields/' + encodeURIComponent(this.fieldId) + '/crop-cycles').subscribe({
      next: r => { this.crops = r.cropCycles || []; this.loading = false; },
      error: (e: { error?: { error?: string } }) => { this.loading = false; this.errorMessage = e.error?.error || 'Could not load crop cycles.'; }
    });
  }
  createCrop(): void {
    if (this.saving) return;
    this.saving = true; this.errorMessage = '';
    this.api.post<{ cropCycle: CropCycle }>('farms/' + encodeURIComponent(this.farmId) + '/fields/' + encodeURIComponent(this.fieldId) + '/crop-cycles', {
      crop: this.draft.crop.trim(), variety: this.draft.variety.trim() || null,
      plantingDate: this.isoDate(this.draft.plantingDate), expectedHarvestDate: this.isoDate(this.draft.expectedHarvestDate),
      growthStage: this.draft.growthStage, status: this.draft.status
    }).subscribe({
      next: r => { this.crops = [r.cropCycle, ...this.crops]; this.saving = false; this.showForm = false; this.draft = { crop: '', variety: '', plantingDate: '', expectedHarvestDate: '', growthStage: 'UNKNOWN', status: 'ACTIVE' }; },
      error: (e: { error?: { error?: string } }) => { this.saving = false; this.errorMessage = e.error?.error || 'Could not save crop cycle.'; }
    });
  }
  updateStage(crop: CropCycle, growthStage: GrowthStage): void {
    if (crop.growthStage === growthStage) return;
    this.api.patch<{ success: boolean }>('farms/' + encodeURIComponent(this.farmId) + '/fields/' + encodeURIComponent(this.fieldId) + '/crop-cycles', { cropCycleId: crop.id, growthStage }).subscribe({
      next: () => { crop.growthStage = growthStage; },
      error: (e: { error?: { error?: string } }) => { this.errorMessage = e.error?.error || 'Could not update growth stage.'; }
    });
  }
  dateLabel(value?: string | null): string { return value ? new Date(value).toLocaleDateString() : 'Not set'; }
  private isoDate(value: string): string | null { return value ? new Date(value + 'T12:00:00.000Z').toISOString() : null; }
}
