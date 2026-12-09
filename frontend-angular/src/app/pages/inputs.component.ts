import { Component, OnInit } from '@angular/core';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { ApiService } from '../core/api.service';

interface FieldOption { id: string; name: string; }
interface InputRecord { id: string; name: string; category: string; unit: string; quantity: number; usedQuantity: number; remainingQuantity: number; unitCostRwf: string; totalCostRwf: string; purchasedAt: string; supplier?: string | null; field: FieldOption; }
interface ExpenseRecord { id: string; category: string; description?: string | null; amountRwf: string; expenseDate: string; field: FieldOption; }
interface InputsResponse { inputs: InputRecord[]; summary: { inputCount: number; totalPurchasedValueRwf: string; remainingStockValueRwf: string; recordedExpensesRwf: string; expenseCount: number }; }
interface ExpensesResponse { expenses: ExpenseRecord[]; summary: { totalRwf: string; count: number }; }
const categories = ['SEEDS','FERTILIZER','CROP_PROTECTION','FUEL','TOOLS','IRRIGATION','OTHER'];
@Component({
  standalone: true, selector: 'akebo-inputs', imports: [FormsModule, RouterLink],
  template: `
    <div class="page-heading"><div><p class="eyebrow">FARM RESOURCES</p><h1>Inputs & costs</h1><p class="muted">Track purchases, remaining stock and farm expenses.</p></div><div class="heading-actions"><button class="btn btn-outline" type="button" (click)="showExpenseForm = !showExpenseForm; showForm = false">{{ showExpenseForm ? 'Cancel' : '+ Add expense' }}</button><button class="btn btn-primary" type="button" (click)="showForm = !showForm; showExpenseForm = false">{{ showForm ? 'Cancel' : '+ Add purchase' }}</button></div></div>
    <a class="back-link" [routerLink]="['/farms', farmId, 'fields']">← Back to fields</a>
    @if (loading) { <div class="panel card loading-panel">Loading farm inventory…</div> }
    @if (!loading && errorMessage && !showForm) { <p class="auth-error" role="alert">{{ errorMessage }}</p> }
    @if (!loading && !errorMessage) {
      <div class="stats-grid inputs-stats">
        <article class="stat-card"><div class="stat-top"><span class="stat-label">Purchases value</span><span class="stat-icon"><i class="ni ni-cart" aria-hidden="true"></i></span></div><strong>{{ money(summary.totalPurchasedValueRwf) }}</strong><span class="stat-foot">RWF · {{ summary.inputCount }} records</span></article>
        <article class="stat-card"><div class="stat-top"><span class="stat-label">Remaining stock value</span><span class="stat-icon"><i class="ni ni-box-2" aria-hidden="true"></i></span></div><strong>{{ money(summary.remainingStockValueRwf) }}</strong><span class="stat-foot">RWF · estimated at purchase cost</span></article>
        <article class="stat-card"><div class="stat-top"><span class="stat-label">Recorded expenses</span><span class="stat-icon"><i class="ni ni-money-coins" aria-hidden="true"></i></span></div><strong>{{ money(summary.recordedExpensesRwf) }}</strong><span class="stat-foot">RWF · {{ summary.expenseCount }} expense entries</span></article>
      </div>
    }
    @if (showExpenseForm) {
      <section class="panel card farm-form-card"><h2>Record farm expense</h2>
        <form class="farm-form" (ngSubmit)="createExpense()" #expenseForm="ngForm">
          <div><label class="form-control-label" for="expenseField">Field *</label><select class="form-control" id="expenseField" name="fieldId" [(ngModel)]="expenseDraft.fieldId" required><option value="">Select field</option>@for (field of fields; track field.id) { <option [value]="field.id">{{ field.name }}</option> }</select></div>
          <div><label class="form-control-label" for="expenseCategory">Category *</label><input class="form-control" id="expenseCategory" name="category" [(ngModel)]="expenseDraft.category" required minlength="2" maxlength="80" placeholder="e.g. Transport"></div>
          <div><label class="form-control-label" for="expenseAmount">Amount (RWF) *</label><input class="form-control" id="expenseAmount" name="amountRwf" type="number" min="0.01" step="0.01" [(ngModel)]="expenseDraft.amountRwf" required></div>
          <div><label class="form-control-label" for="expenseDate">Expense date</label><input class="form-control" id="expenseDate" name="expenseDate" type="date" [(ngModel)]="expenseDraft.expenseDate"></div>
          <div class="task-description"><label class="form-control-label" for="expenseDescription">Description</label><textarea class="form-control" id="expenseDescription" name="description" rows="2" [(ngModel)]="expenseDraft.description" maxlength="1000" placeholder="Optional details"></textarea></div>
          @if (errorMessage) { <p class="auth-error" role="alert">{{ errorMessage }}</p> }
          <div class="farm-form-actions"><button class="btn btn-primary" type="submit" [disabled]="expenseForm.invalid || saving || fields.length === 0">{{ saving ? 'Saving…' : 'Save expense' }}</button></div>
        </form>
      </section>
    }
    @if (showForm) {
      <section class="panel card farm-form-card"><h2>Record input purchase</h2>
        <form class="farm-form" (ngSubmit)="createPurchase()" #inputForm="ngForm">
          <div><label class="form-control-label" for="inputField">Field *</label><select class="form-control" id="inputField" name="fieldId" [(ngModel)]="draft.fieldId" required><option value="">Select field</option>@for (field of fields; track field.id) { <option [value]="field.id">{{ field.name }}</option> }</select></div>
          <div><label class="form-control-label" for="inputName">Input name *</label><input class="form-control" id="inputName" name="name" [(ngModel)]="draft.name" required minlength="2" maxlength="120" placeholder="e.g. NPK fertilizer"></div>
          <div><label class="form-control-label" for="inputCategory">Category *</label><select class="form-control" id="inputCategory" name="category" [(ngModel)]="draft.category" required>@for (category of categoryOptions; track category) { <option [value]="category">{{ categoryLabel(category) }}</option> }</select></div>
          <div><label class="form-control-label" for="inputUnit">Unit *</label><input class="form-control" id="inputUnit" name="unit" [(ngModel)]="draft.unit" required maxlength="30" placeholder="kg, L, bags, pieces"></div>
          <div><label class="form-control-label" for="inputQuantity">Quantity purchased *</label><input class="form-control" id="inputQuantity" name="quantity" type="number" min="0.001" step="0.001" [(ngModel)]="draft.quantity" required></div>
          <div><label class="form-control-label" for="inputCost">Unit cost (RWF) *</label><input class="form-control" id="inputCost" name="unitCostRwf" type="number" min="0" step="0.01" [(ngModel)]="draft.unitCostRwf" required></div>
          <div><label class="form-control-label" for="inputDate">Purchase date</label><input class="form-control" id="inputDate" name="purchasedAt" type="date" [(ngModel)]="draft.purchasedAt"></div>
          <div><label class="form-control-label" for="inputSupplier">Supplier</label><input class="form-control" id="inputSupplier" name="supplier" [(ngModel)]="draft.supplier" maxlength="120" placeholder="Optional"></div>
          <div class="task-description"><label class="form-control-label" for="inputNotes">Notes</label><textarea class="form-control" id="inputNotes" name="notes" rows="2" [(ngModel)]="draft.notes" maxlength="1000" placeholder="Optional purchase notes"></textarea></div>
          @if (errorMessage) { <p class="auth-error" role="alert">{{ errorMessage }}</p> }
          <div class="farm-form-actions"><button class="btn btn-primary" type="submit" [disabled]="inputForm.invalid || saving || fields.length === 0">{{ saving ? 'Saving…' : 'Save purchase' }}</button></div>
        </form>
        @if (fields.length === 0) { <p class="muted form-hint">Add a field before recording a purchase.</p> }
      </section>
    }
    @if (!loading && inputs.length === 0 && !errorMessage) { <section class="panel card empty-state farms-empty"><div class="empty-symbol"><i class="ni ni-cart" aria-hidden="true"></i></div><h3>No input purchases</h3><p>Record seed, fertilizer, fuel and other purchases to manage farm stock.</p><button class="btn btn-primary" type="button" (click)="showForm = true">Add first purchase</button></section> }
    @if (inputs.length > 0) {
      <section class="panel card records-panel"><div class="panel-heading"><div><h2>Input inventory</h2><p class="muted">Update used quantities to keep stock accurate.</p></div></div>
        <div class="records-table-wrap"><table class="records-table"><thead><tr><th>Input / field</th><th>Purchased</th><th>Used</th><th>Remaining</th><th>Update used</th></tr></thead><tbody>@for (item of inputs; track item.id) { <tr><td><strong>{{ item.name }}</strong><small>{{ categoryLabel(item.category) }} · {{ item.field.name }}</small></td><td>{{ number(item.quantity) }} {{ item.unit }}</td><td>{{ number(item.usedQuantity) }} {{ item.unit }}</td><td>{{ number(item.remainingQuantity) }} {{ item.unit }}</td><td><div class="stock-update"><input class="form-control" type="number" min="0" [max]="item.quantity" step="0.001" [ngModel]="stockDraft[item.id] ?? item.usedQuantity" (ngModelChange)="stockDraft[item.id] = $event" [name]="'used-' + item.id" [attr.aria-label]="'Used quantity for ' + item.name"><button class="btn btn-outline" type="button" (click)="updateStock(item)">Save</button></div></td></tr> }</tbody></table></div>
      </section>
    }
    @if (expenses.length > 0) {
      <section class="panel card records-panel expenses-panel"><div class="panel-heading"><div><h2>Expense history</h2><p class="muted">Purchases are added automatically; other recorded expenses appear here.</p></div></div>
        <div class="records-table-wrap"><table class="records-table"><thead><tr><th>Expense</th><th>Field</th><th>Date</th><th>Amount (RWF)</th></tr></thead><tbody>@for (expense of expenses; track expense.id) { <tr><td><strong>{{ expense.category }}</strong><small>{{ expense.description || '—' }}</small></td><td>{{ expense.field.name }}</td><td>{{ dateLabel(expense.expenseDate) }}</td><td>{{ money(expense.amountRwf) }}</td></tr> }</tbody></table></div>
      </section>
    }
  `
})
export class InputsComponent implements OnInit {
  farmId = ''; fields: FieldOption[] = []; inputs: InputRecord[] = []; expenses: ExpenseRecord[] = [];
  summary = { inputCount: 0, totalPurchasedValueRwf: '0', remainingStockValueRwf: '0', recordedExpensesRwf: '0', expenseCount: 0 };
  loading = true; saving = false; showForm = false; showExpenseForm = false; errorMessage = '';
  categoryOptions = categories; stockDraft: Record<string, number> = {};
  draft = { fieldId: '', name: '', category: 'SEEDS', unit: 'kg', quantity: null as number | null, unitCostRwf: null as number | null, purchasedAt: '', supplier: '', notes: '' };
  expenseDraft = { fieldId: '', category: '', amountRwf: null as number | null, expenseDate: '', description: '' };
  constructor(private readonly route: ActivatedRoute, private readonly api: ApiService) {}
  ngOnInit(): void {
    this.farmId = this.route.snapshot.paramMap.get('farmId') || '';
    if (!this.farmId) { this.loading = false; this.errorMessage = 'Farm was not selected.'; return; }
    this.api.get<{ fields: FieldOption[] }>('farms/' + encodeURIComponent(this.farmId) + '/fields').subscribe({ next: r => this.fields = r.fields || [] });
    this.load();
  }
  load(): void {
    const base = 'farms/' + encodeURIComponent(this.farmId);
    let received = 0; let failed = false;
    const finish = () => { received++; if (received === 2) this.loading = false; };
    this.api.get<InputsResponse>(base + '/inputs').subscribe({
      next: r => { this.inputs = r.inputs || []; this.summary = r.summary || this.summary; finish(); },
      error: (e: { error?: { error?: string } }) => { failed = true; this.errorMessage = e.error?.error || 'Could not load input inventory.'; finish(); }
    });
    this.api.get<ExpensesResponse>(base + '/expenses').subscribe({
      next: r => { this.expenses = r.expenses || []; if (!this.summary.recordedExpensesRwf || this.summary.recordedExpensesRwf === '0') this.summary.recordedExpensesRwf = r.summary?.totalRwf || '0'; finish(); },
      error: (e: { error?: { error?: string } }) => { failed = true; this.errorMessage = e.error?.error || 'Could not load expense history.'; finish(); }
    });
  }
  createPurchase(): void {
    if (this.saving || !this.draft.fieldId || this.draft.quantity == null || this.draft.unitCostRwf == null) return;
    this.saving = true; this.errorMessage = '';
    const body: Record<string, unknown> = {
      fieldId: this.draft.fieldId, name: this.draft.name.trim(), category: this.draft.category,
      unit: this.draft.unit.trim(), quantity: Number(this.draft.quantity), unitCostRwf: Number(this.draft.unitCostRwf),
      supplier: this.draft.supplier.trim() || null, notes: this.draft.notes.trim() || null
    };
    if (this.draft.purchasedAt) body['purchasedAt'] = new Date(this.draft.purchasedAt + 'T12:00:00.000Z').toISOString();
    this.api.post<{ input: InputRecord }>('farms/' + encodeURIComponent(this.farmId) + '/inputs', body).subscribe({
      next: () => { this.saving = false; this.showForm = false; this.draft = { fieldId: '', name: '', category: 'SEEDS', unit: 'kg', quantity: null, unitCostRwf: null, purchasedAt: '', supplier: '', notes: '' }; this.loading = true; this.load(); },
      error: (e: { error?: { error?: string } }) => { this.saving = false; this.errorMessage = e.error?.error || 'Could not save purchase.'; }
    });
  }
  createExpense(): void {
    if (this.saving || !this.expenseDraft.fieldId || this.expenseDraft.amountRwf == null) return;
    this.saving = true; this.errorMessage = '';
    const body: Record<string, unknown> = {
      fieldId: this.expenseDraft.fieldId, category: this.expenseDraft.category.trim(),
      amountRwf: Number(this.expenseDraft.amountRwf), description: this.expenseDraft.description.trim() || null
    };
    if (this.expenseDraft.expenseDate) body['expenseDate'] = new Date(this.expenseDraft.expenseDate + 'T12:00:00.000Z').toISOString();
    this.api.post<{ expense: ExpenseRecord }>('farms/' + encodeURIComponent(this.farmId) + '/expenses', body).subscribe({
      next: () => { this.saving = false; this.showExpenseForm = false; this.expenseDraft = { fieldId: '', category: '', amountRwf: null, expenseDate: '', description: '' }; this.loading = true; this.load(); },
      error: (e: { error?: { error?: string } }) => { this.saving = false; this.errorMessage = e.error?.error || 'Could not save farm expense.'; }
    });
  }
  updateStock(item: InputRecord): void {
    const usedQuantity = Number(this.stockDraft[item.id] ?? item.usedQuantity);
    if (!Number.isFinite(usedQuantity) || usedQuantity < 0 || usedQuantity > item.quantity) { this.errorMessage = 'Used quantity must be between zero and the purchased quantity.'; return; }
    this.errorMessage = '';
    this.api.patch<{ input: InputRecord }>('farms/' + encodeURIComponent(this.farmId) + '/inputs', { inputId: item.id, usedQuantity }).subscribe({
      next: r => { Object.assign(item, r.input); item.remainingQuantity = r.input.remainingQuantity ?? Math.max(0, item.quantity - usedQuantity); this.stockDraft[item.id] = usedQuantity; },
      error: (e: { error?: { error?: string } }) => { this.errorMessage = e.error?.error || 'Could not update stock usage.'; }
    });
  }
  categoryLabel(value: string): string { return value.replaceAll('_', ' ').toLowerCase().replace(/\b\w/g, c => c.toUpperCase()); }
  number(value: string | number): string { return Number(value).toLocaleString(undefined, { maximumFractionDigits: 3 }); }
  money(value: string | number): string { return Number(value).toLocaleString(undefined, { maximumFractionDigits: 0 }); }
  dateLabel(value: string): string { return new Date(value).toLocaleDateString(); }
}