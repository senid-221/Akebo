import { Component, OnInit } from '@angular/core';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { ApiService } from '../core/api.service';

type TaskStatus = 'PENDING' | 'IN_PROGRESS' | 'COMPLETED' | 'CANCELLED';
interface FarmTask { id: string; title: string; description?: string | null; dueDate?: string | null; status: TaskStatus; }
interface TasksResponse { tasks: FarmTask[]; }
@Component({
  standalone: true, selector: 'akebo-field-tasks', imports: [FormsModule, RouterLink],
  template: `
    <div class="page-heading"><div><p class="eyebrow">FIELD OPERATIONS</p><h1>Tasks</h1><p class="muted">{{ fieldName || 'Plan and follow up farm activities.' }}</p></div><button class="btn btn-primary" type="button" (click)="showForm = !showForm">{{ showForm ? 'Cancel' : '+ Add task' }}</button></div>
    <a class="back-link" [routerLink]="['/farms', farmId, 'fields']">← Back to fields</a>
    @if (showForm) { <section class="panel card farm-form-card"><h2>Create task</h2><form class="farm-form" (ngSubmit)="createTask()" #taskForm="ngForm">
      <div><label class="form-control-label" for="taskTitle">Task title *</label><input class="form-control" id="taskTitle" name="taskTitle" [(ngModel)]="draft.title" required minlength="3" maxlength="120" placeholder="e.g. Apply organic fertilizer"></div>
      <div><label class="form-control-label" for="dueDate">Due date</label><input class="form-control" id="dueDate" name="dueDate" type="date" [(ngModel)]="draft.dueDate"></div>
      <div class="task-description"><label class="form-control-label" for="description">Description</label><textarea class="form-control" id="description" name="description" rows="3" [(ngModel)]="draft.description" maxlength="1000" placeholder="Task details (optional)"></textarea></div>
      @if (errorMessage) { <p class="auth-error" role="alert">{{ errorMessage }}</p> }
      <div class="farm-form-actions"><button class="btn btn-primary" type="submit" [disabled]="taskForm.invalid || saving">{{ saving ? 'Saving…' : 'Save task' }}</button></div>
    </form></section> }
    @if (loading) { <div class="panel card loading-panel">Loading tasks…</div> }
    @if (!loading && errorMessage && !showForm) { <p class="auth-error" role="alert">{{ errorMessage }}</p> }
    @if (!loading && !errorMessage && tasks.length === 0) { <section class="panel card empty-state farms-empty"><div class="empty-symbol"><i class="ni ni-check-bold" aria-hidden="true"></i></div><h3>No tasks yet</h3><p>Create tasks for planting, irrigation, fertilizing and other field activities.</p><button class="btn btn-primary" type="button" (click)="showForm = true">Create first task</button></section> }
    @if (tasks.length > 0) { <div class="task-list">@for (task of tasks; track task.id) {
      <article class="panel card task-card"><div class="task-main"><div class="task-title-row"><h2>{{ task.title }}</h2><span class="pill pill-muted">{{ task.status.replace('_', ' ') }}</span></div>@if (task.description) { <p class="muted task-desc">{{ task.description }}</p> }<small class="task-due">Due: {{ dateLabel(task.dueDate) }}</small></div>
        <div class="task-status-actions"><label class="form-control-label" [for]="'task-' + task.id">Status</label><select class="form-control" [id]="'task-' + task.id" [ngModel]="task.status" (ngModelChange)="updateStatus(task, $event)"><option value="PENDING">Pending</option><option value="IN_PROGRESS">In progress</option><option value="COMPLETED">Completed</option><option value="CANCELLED">Cancelled</option></select></div>
      </article>
    }</div> }
  `
})
export class FieldTasksComponent implements OnInit {
  farmId = ''; fieldId = ''; fieldName = ''; tasks: FarmTask[] = [];
  loading = true; saving = false; showForm = false; errorMessage = '';
  draft = { title: '', description: '', dueDate: '' };
  constructor(private readonly route: ActivatedRoute, private readonly api: ApiService) {}
  ngOnInit(): void {
    this.farmId = this.route.snapshot.paramMap.get('farmId') || '';
    this.fieldId = this.route.snapshot.paramMap.get('fieldId') || '';
    if (!this.farmId || !this.fieldId) { this.loading = false; this.errorMessage = 'Farm or field was not selected.'; return; }
    this.api.get<{ fields: { id: string; name: string }[] }>('farms/' + encodeURIComponent(this.farmId) + '/fields').subscribe({ next: r => { this.fieldName = r.fields.find(f => f.id === this.fieldId)?.name || ''; } });
    this.load();
  }
  load(): void {
    this.api.get<TasksResponse>('farms/' + encodeURIComponent(this.farmId) + '/fields/' + encodeURIComponent(this.fieldId) + '/tasks').subscribe({
      next: r => { this.tasks = r.tasks || []; this.loading = false; },
      error: (e: { error?: { error?: string } }) => { this.loading = false; this.errorMessage = e.error?.error || 'Could not load tasks.'; }
    });
  }
  createTask(): void {
    if (this.saving) return;
    this.saving = true; this.errorMessage = '';
    this.api.post<{ task: FarmTask }>('farms/' + encodeURIComponent(this.farmId) + '/fields/' + encodeURIComponent(this.fieldId) + '/tasks', {
      title: this.draft.title.trim(), description: this.draft.description.trim() || null,
      dueDate: this.draft.dueDate ? new Date(this.draft.dueDate + 'T12:00:00.000Z').toISOString() : null
    }).subscribe({
      next: r => { this.tasks = [r.task, ...this.tasks]; this.saving = false; this.showForm = false; this.draft = { title: '', description: '', dueDate: '' }; },
      error: (e: { error?: { error?: string } }) => { this.saving = false; this.errorMessage = e.error?.error || 'Could not save task.'; }
    });
  }
  updateStatus(task: FarmTask, status: TaskStatus): void {
    if (task.status === status) return;
    this.api.patch<{ success: boolean }>('farms/' + encodeURIComponent(this.farmId) + '/fields/' + encodeURIComponent(this.fieldId) + '/tasks', { taskId: task.id, status }).subscribe({
      next: () => { task.status = status; },
      error: (e: { error?: { error?: string } }) => { this.errorMessage = e.error?.error || 'Could not update task status.'; }
    });
  }
  dateLabel(value?: string | null): string { return value ? new Date(value).toLocaleDateString() : 'No due date'; }
}
