import { Component, OnInit } from '@angular/core';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { ApiService } from '../core/api.service';

interface FieldOption { id: string; name: string; }
interface HarvestRecord { id: string; crop: string; quantityKg: string; saleAmountRwf?: string | null; harvestDate: string; field: FieldOption; yieldKgPerHectare?: number | null; }
interface HarvestResponse { harvests: HarvestRecord[]; cropYearSummary: { crop: string; year: number; quantityKg: number; salesRwf: number; yieldKgPerHectare?: number | null }[]; summary: { quantityKg: string; salesRwf: string; count: number }; }
@Component({
  standalone: true, selector: 'akebo-harvests', imports: [FormsModule, RouterLink],
  template: `
    <div class="page-heading"><div><p class="eyebrow">PRODUCTION</p><h1>Harvest records</h1><p class="muted">Record harvested quantities and sales by field.</p></div><button class="btn btn-primary" type="button" (click)="showForm = !showForm">{{ showForm ? 'Cancel' : '+ Record harvest' }}</button></div>
    <a class="back-link" [routerLink]="['/farms', farmId, 'fields']">← Back to fields</a>
    @if (loading) { <div class="panel card loading-panel">Loading harvest records…</div> }
    @if (!loading && errorMessage && !showForm) { <p class="auth-error" role="alert">{{ errorMessage }}</p> }
    @if (!loading && !errorMessage) {
      <div class="stats-grid harvest-stats">
        <article class="stat-card"><div class="stat-top"><span class="stat-label">Total harvested</span><span class="stat-icon"><i class="ni ni-basket" aria-hidden="true"></i></span></div><strong>{{ number(summary.quantityKg) }} kg</strong><span class="stat-foot">Recorded quantity</span></article>
        <article class="stat-card"><div class="stat-top"><span class="stat-label">Recorded sales</span><span class="stat-icon"><i class="ni ni-money-coins" aria-hidden="true"></i></span></div><strong>{{ money(summary.salesRwf) }}</strong><span class="stat-foot">RWF · optional sales records</span></article>
        <article class="stat-card"><div class="stat-top"><span class="stat-label">Harvest entries</span><span class="stat-icon"><i class="ni ni-archive-2" aria-hidden="true"></i></span></div><strong>{{ summary.count }}</strong><span class="stat-foot">All recorded seasons</span></article>
      </div>
    }
    @if (showForm) {
      <section class="panel card farm-form-card"><h2>New harvest record</h2>
        <form class="farm-form" (ngSubmit)="createHarvest()" #harvestForm="ngForm">
          <div><label class="form-control-label" for="harvestField">Field *</label><select class="form-control" id="harvestField" name="fieldId" [(ngModel)]="draft.fieldId" required><option value="">Select field</option>@for (field of fields; track field.id) { <option [value]="field.id">{{ field.name }}</option> }</select></div>
          <div><label class="form-control-label" for="harvestCrop">Crop *</label><input class="form-control" id="harvestCrop" name="crop" [(ngModel)]="draft.crop" required minlength="2" maxlength="100" placeholder="e.g. Beans"></div>
          <div><label class="form-control-label" for="harvestQty">Quantity (kg) *</label><input class="form-control" id="harvestQty" name="quantityKg" type="number" min="0.01" step="0.01" max="9999999999" [(ngModel)]="draft.quantityKg" required></div>
          <div><label class="form-control-label" for="harvestSales">Sales amount (RWF)</label><input class="form-control" id="harvestSales" name="saleAmountRwf" type="number" min="0" step="0.01" [(ngModel)]="draft.saleAmountRwf" placeholder="Optional"></div>
          <div><label class="form-control-label" for="harvestDate">Harvest date</label><input class="form-control" id="harvestDate" name="harvestDate" type="date" [(ngModel)]="draft.harvestDate"></div>
          @if (errorMessage) { <p class="auth-error" role="alert">{{ errorMessage }}</p> }
          <div class="farm-form-actions"><button class="btn btn-primary" type="submit" [disabled]="harvestForm.invalid || saving || fields.length === 0">{{ saving ? 'Saving…' : 'Save record' }}</button></div>
        </form>
        @if (fields.length === 0) { <p class="muted form-hint">Add a field before recording a harvest.</p> }
      </section>
    }
    @if (!loading && records.length === 0 && !errorMessage) { <section class="panel card empty-state farms-empty"><div class="empty-symbol"><i class="ni ni-basket" aria-hidden="true"></i></div><h3>No harvest records</h3><p>Harvest entries will appear here after you record crop quantities.</p><button class="btn btn-primary" type="button" (click)="showForm = true">Record first harvest</button></section> }
    @if (records.length > 0) {
      <section class="panel card records-panel"><div class="panel-heading"><div><h2>Harvest history</h2><p class="muted">Most recent records first</p></div></div>
        <div class="records-table-wrap"><table class="records-table"><thead><tr><th>Crop / field</th><th>Date</th><th>Quantity</th><th>Sales (RWF)</th><th>Yield kg/ha</th></tr></thead><tbody>@for (record of records; track record.id) { <tr><td><strong>{{ record.crop }}</strong><small>{{ record.field.name }}</small></td><td>{{ dateLabel(record.harvestDate) }}</td><td>{{ number(record.quantityKg) }} kg</td><td>{{ record.saleAmountRwf ? money(record.saleAmountRwf) : '—' }}</td><td>{{ record.yieldKgPerHectare == null ? '—' : number(record.yieldKgPerHectare) }}</td></tr> }</tbody></table></div>
      </section>
    }
  `
})
export class HarvestsComponent implements OnInit {
  farmId = ''; fields: FieldOption[] = []; records: HarvestRecord[] = [];
  summary = { quantityKg: '0', salesRwf: '0', count: 0 };
  loading = true; saving = false; showForm = false; errorMessage = '';
  draft = { fieldId: '', crop: '', quantityKg: null as number | null, saleAmountRwf: null as number | null, harvestDate: '' };
  constructor(private readonly route: ActivatedRoute, private readonly api: ApiService) {}
  ngOnInit(): void {
    this.farmId = this.route.snapshot.paramMap.get('farmId') || '';
    if (!this.farmId) { this.loading = false; this.errorMessage = 'Farm was not selected.'; return; }
    this.api.get<{ fields: FieldOption[] }>('farms/' + encodeURIComponent(this.farmId) + '/fields').subscribe({ next: r => this.fields = r.fields || [] });
    this.load();
  }
  load(): void {
    this.api.get<HarvestResponse>('farms/' + encodeURIComponent(this.farmId) + '/harvests').subscribe({
      next: r => { this.records = r.harvests || []; this.summary = r.summary || this.summary; this.loading = false; },
      error: (e: { error?: { error?: string } }) => { this.loading = false; this.errorMessage = e.error?.error || 'Could not load harvest records.'; }
    });
  }
  createHarvest(): void {
    if (this.saving || !this.draft.quantityKg || !this.draft.fieldId) return;
    this.saving = true; this.errorMessage = '';
    const body: Record<string, unknown> = { fieldId: this.draft.fieldId, crop: this.draft.crop.trim(), quantityKg: Number(this.draft.quantityKg) };
    if (this.draft.saleAmountRwf !== null && this.draft.saleAmountRwf !== undefined) body['saleAmountRwf'] = Number(this.draft.saleAmountRwf);
    if (this.draft.harvestDate) body['harvestDate'] = new Date(this.draft.harvestDate + 'T12:00:00.000Z').toISOString();
    this.api.post<{ harvest: HarvestRecord }>('farms/' + encodeURIComponent(this.farmId) + '/harvests', body).subscribe({
      next: () => { this.saving = false; this.showForm = false; this.draft = { fieldId: '', crop: '', quantityKg: null, saleAmountRwf: null, harvestDate: '' }; this.loading = true; this.load(); },
      error: (e: { error?: { error?: string } }) => { this.saving = false; this.errorMessage = e.error?.error || 'Could not save harvest record.'; }
    });
  }
  number(value: string | number): string { return Number(value).toLocaleString(undefined, { maximumFractionDigits: 2 }); }
  money(value: string | number): string { return Number(value).toLocaleString(undefined, { maximumFractionDigits: 0 }); }
  dateLabel(value: string): string { return new Date(value).toLocaleDateString(); }
}