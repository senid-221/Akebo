import { Component, OnInit } from '@angular/core';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { ApiService } from '../core/api.service';

interface SoilTestRecord {
  id: string; testDate: string; sourceType: string; labName?: string | null; sampleId?: string | null;
  ph?: number | null; nitrogen?: number | null; nitrogenUnit?: string | null;
  phosphorus?: number | null; phosphorusUnit?: string | null; potassium?: number | null; potassiumUnit?: string | null;
  organicMatter?: number | null; organicMatterUnit?: string | null; notes?: string | null;
  recordedByUser?: { name: string } | null;
}
interface SensorReading {
  measuredAt: string; ph?: number | null; nitrogen?: number | null; nitrogenUnit?: string | null;
  phosphorus?: number | null; phosphorusUnit?: string | null; potassium?: number | null; potassiumUnit?: string | null;
  moisture?: number | null; moistureUnit?: string | null; temperature?: number | null; temperatureUnit?: string | null;
  ec?: number | null; ecUnit?: string | null; calibrationStatus?: string | null; measurementMethod?: string | null;
}
interface SensorDevice {
  id: string; name: string; provider: string; model?: string | null; serialNumber?: string | null;
  status: string; lastSeenAt?: string | null; createdAt: string; readings: SensorReading[];
}
interface LiveSensor {
  id: string; name: string; status: 'LIVE' | 'STALE'; ageSeconds: number | null; reading: SensorReading | null;
}
interface SensorResponse { devices: SensorDevice[]; }
interface LiveResponse { devices: LiveSensor[]; }
interface CreateSensorResponse { device: SensorDevice; ingestUrl: string; apiToken: string; instructions: string; }

@Component({
  standalone: true, selector: 'akebo-soil-management', imports: [FormsModule, RouterLink],
  template: `
    <div class="page-heading"><div><p class="eyebrow">FIELD HEALTH</p><h1>Soil tests & sensors</h1><p class="muted">Manage laboratory results and connected soil monitoring devices.</p></div><button class="btn btn-outline" type="button" (click)="reload()" [disabled]="loading">Refresh data</button></div>
    <a class="back-link" [routerLink]="['/farms', farmId, 'fields']">← Back to fields</a>
    @if (loading) { <section class="panel card loading-panel">Loading soil records and sensor data…</section> }
    @if (errorMessage) { <p class="auth-error" role="alert">{{ errorMessage }}</p> }
    @if (tokenNotice) {
      <section class="panel card sensor-token-panel">
        <div class="token-warning"><strong>Save this device token now.</strong><span>It is shown only once. AKEBO stores only its hash; if lost, register a replacement device.</span></div>
        <label class="form-control-label">Device API token</label><textarea class="form-control token-value" rows="2" readonly [value]="tokenNotice.apiToken"></textarea>
        <label class="form-control-label">Ingest URL</label><input class="form-control" readonly [value]="tokenNotice.ingestUrl">
        <p class="muted">{{ tokenNotice.instructions }}</p>
      </section>
    }
    <div class="soil-section-heading"><div><h2>Soil test records</h2><p class="muted">Laboratory-measured, farmer-entered or estimated values.</p></div><button class="btn btn-primary" type="button" (click)="showTestForm = !showTestForm; showSensorForm = false">{{ showTestForm ? 'Cancel' : '+ Add soil test' }}</button></div>
    @if (showTestForm) {
      <section class="panel card farm-form-card"><h2>New soil test</h2>
        <form class="farm-form" (ngSubmit)="createTest()" #testForm="ngForm">
          <div><label class="form-control-label" for="soilTestDate">Test date *</label><input class="form-control" id="soilTestDate" name="testDate" type="date" [(ngModel)]="testDraft.testDate" required></div>
          <div><label class="form-control-label" for="soilSource">Source *</label><select class="form-control" id="soilSource" name="sourceType" [(ngModel)]="testDraft.sourceType" required><option value="LAB_MEASURED">Laboratory measured</option><option value="FARMER_ENTERED">Farmer entered</option><option value="ESTIMATED">Estimated</option></select></div>
          <div><label class="form-control-label" for="soilLab">Laboratory</label><input class="form-control" id="soilLab" name="labName" [(ngModel)]="testDraft.labName" maxlength="160" placeholder="Optional"></div>
          <div><label class="form-control-label" for="soilSample">Sample ID</label><input class="form-control" id="soilSample" name="sampleId" [(ngModel)]="testDraft.sampleId" maxlength="100" placeholder="Optional"></div>
          <div><label class="form-control-label" for="soilPh">pH (0–14)</label><input class="form-control" id="soilPh" name="ph" type="number" min="0" max="14" step="0.01" [(ngModel)]="testDraft.ph"></div>
          <div><label class="form-control-label" for="soilOrganic">Organic matter (%)</label><input class="form-control" id="soilOrganic" name="organicMatter" type="number" min="0" max="100" step="0.01" [(ngModel)]="testDraft.organicMatter"></div>
          <div><label class="form-control-label" for="soilN">Nitrogen</label><div class="measurement-input"><input class="form-control" id="soilN" name="nitrogen" type="number" min="0" step="0.001" [(ngModel)]="testDraft.nitrogen"><input class="form-control unit-input" name="nitrogenUnit" [(ngModel)]="testDraft.nitrogenUnit" placeholder="Unit"></div></div>
          <div><label class="form-control-label" for="soilP">Phosphorus</label><div class="measurement-input"><input class="form-control" id="soilP" name="phosphorus" type="number" min="0" step="0.001" [(ngModel)]="testDraft.phosphorus"><input class="form-control unit-input" name="phosphorusUnit" [(ngModel)]="testDraft.phosphorusUnit" placeholder="Unit"></div></div>
          <div><label class="form-control-label" for="soilK">Potassium</label><div class="measurement-input"><input class="form-control" id="soilK" name="potassium" type="number" min="0" step="0.001" [(ngModel)]="testDraft.potassium"><input class="form-control unit-input" name="potassiumUnit" [(ngModel)]="testDraft.potassiumUnit" placeholder="Unit"></div></div>
          <div class="task-description"><label class="form-control-label" for="soilNotes">Notes</label><textarea class="form-control" id="soilNotes" name="notes" rows="2" [(ngModel)]="testDraft.notes" maxlength="2000"></textarea></div>
          <div class="farm-form-actions"><button class="btn btn-primary" type="submit" [disabled]="testForm.invalid || saving">{{ saving ? 'Saving…' : 'Save soil test' }}</button></div>
        </form>
        <p class="muted form-hint">Enter units for each N, P or K measurement. Unknown values should remain blank, not be guessed.</p>
      </section>
    }
    @if (!loading && tests.length === 0) { <section class="panel card empty-state soil-empty"><h3>No soil tests recorded</h3><p>Laboratory results and field observations will appear here after they are recorded.</p></section> }
    @if (tests.length > 0) {
      <section class="panel card records-panel"><div class="records-table-wrap"><table class="records-table"><thead><tr><th>Test date / source</th><th>pH</th><th>N</th><th>P</th><th>K</th><th>Organic matter</th><th>Lab / sample</th></tr></thead><tbody>
        @for (test of tests; track test.id) { <tr><td><strong>{{ dateLabel(test.testDate) }}</strong><small>{{ sourceLabel(test.sourceType) }}</small></td><td>{{ value(test.ph) }}</td><td>{{ measure(test.nitrogen, test.nitrogenUnit) }}</td><td>{{ measure(test.phosphorus, test.phosphorusUnit) }}</td><td>{{ measure(test.potassium, test.potassiumUnit) }}</td><td>{{ measure(test.organicMatter, test.organicMatterUnit || '%') }}</td><td><strong>{{ test.labName || '—' }}</strong><small>{{ test.sampleId || 'No sample ID' }}</small></td></tr> }
      </tbody></table></div></section>
    }
    <div class="soil-section-heading sensor-heading"><div><h2>Soil sensors</h2><p class="muted">Connect devices and inspect their latest reported measurements.</p></div><button class="btn btn-primary" type="button" (click)="showSensorForm = !showSensorForm; showTestForm = false">{{ showSensorForm ? 'Cancel' : '+ Register sensor' }}</button></div>
    @if (showSensorForm) {
      <section class="panel card farm-form-card"><h2>Register soil sensor</h2>
        <form class="farm-form" (ngSubmit)="createSensor()" #sensorForm="ngForm">
          <div><label class="form-control-label" for="sensorName">Device name *</label><input class="form-control" id="sensorName" name="name" [(ngModel)]="sensorDraft.name" required minlength="2" maxlength="100" placeholder="e.g. North plot probe"></div>
          <div><label class="form-control-label" for="sensorProvider">Provider *</label><select class="form-control" id="sensorProvider" name="provider" [(ngModel)]="sensorDraft.provider"><option value="CUSTOM_IOT">Custom IoT</option><option value="PLANTAE">Plantae</option><option value="THINGSPEAK">ThingSpeak</option><option value="OTHER">Other</option></select></div>
          <div><label class="form-control-label" for="sensorModel">Model</label><input class="form-control" id="sensorModel" name="model" [(ngModel)]="sensorDraft.model" maxlength="100"></div>
          <div><label class="form-control-label" for="sensorSerial">Serial number</label><input class="form-control" id="sensorSerial" name="serialNumber" [(ngModel)]="sensorDraft.serialNumber" maxlength="100"></div>
          <div class="farm-form-actions"><button class="btn btn-primary" type="submit" [disabled]="sensorForm.invalid || saving">{{ saving ? 'Registering…' : 'Register device' }}</button></div>
        </form>
      </section>
    }
    @if (!loading && sensors.length === 0) { <section class="panel card empty-state soil-empty"><h3>No sensor devices registered</h3><p>Register a compatible device to receive readings. No sensor data is generated by this dashboard.</p></section> }
    @if (sensors.length > 0) {
      <div class="sensor-grid">
        @for (sensor of sensors; track sensor.id) {
          <article class="panel card sensor-card">
            <div class="sensor-card-top"><div><h3>{{ sensor.name }}</h3><p class="muted">{{ sensor.provider }} · {{ sensor.model || 'Model not specified' }}</p></div><span class="sensor-status" [class.live]="liveStatus(sensor.id) === 'LIVE'">{{ liveStatus(sensor.id) === 'LIVE' ? 'Live' : 'No recent data' }}</span></div>
            <p class="sensor-meta">Serial: {{ sensor.serialNumber || '—' }} · Last contact: {{ sensor.lastSeenAt ? dateTimeLabel(sensor.lastSeenAt) : 'Never' }}</p>
            @if (latest(sensor.id); as reading) {
              <div class="sensor-readings">
                <div><small>pH</small><strong>{{ value(reading.ph) }}</strong></div>
                <div><small>Moisture</small><strong>{{ measure(reading.moisture, reading.moistureUnit) }}</strong></div>
                <div><small>Temperature</small><strong>{{ measure(reading.temperature, reading.temperatureUnit) }}</strong></div>
                <div><small>N</small><strong>{{ measure(reading.nitrogen, reading.nitrogenUnit) }}</strong></div>
                <div><small>P</small><strong>{{ measure(reading.phosphorus, reading.phosphorusUnit) }}</strong></div>
                <div><small>K</small><strong>{{ measure(reading.potassium, reading.potassiumUnit) }}</strong></div>
                <div><small>EC</small><strong>{{ measure(reading.ec, reading.ecUnit) }}</strong></div>
                <div><small>Reading time</small><strong>{{ dateTimeLabel(reading.measuredAt) }}</strong></div>
              </div>
              <p class="sensor-footnote">Measurement method: {{ reading.measurementMethod || 'Not supplied' }} · Calibration status: {{ reading.calibrationStatus || 'Not supplied' }}</p>
            } @else { <p class="sensor-no-reading">No readings received yet. Values will appear after the device sends its first valid payload.</p> }
          </article>
        }
      </div>
    }
  `
})
export class SoilManagementComponent implements OnInit {
  farmId = ''; fieldId = ''; tests: SoilTestRecord[] = []; sensors: SensorDevice[] = []; liveSensors: LiveSensor[] = [];
  loading = true; saving = false; showTestForm = false; showSensorForm = false; errorMessage = '';
  tokenNotice: CreateSensorResponse | null = null;
  testDraft = { testDate: new Date().toISOString().slice(0, 10), sourceType: 'LAB_MEASURED', labName: '', sampleId: '', ph: null as number | null, nitrogen: null as number | null, nitrogenUnit: '', phosphorus: null as number | null, phosphorusUnit: '', potassium: null as number | null, potassiumUnit: '', organicMatter: null as number | null, notes: '' };
  sensorDraft = { name: '', provider: 'CUSTOM_IOT', model: '', serialNumber: '' };
  constructor(private readonly route: ActivatedRoute, private readonly api: ApiService) {}
  ngOnInit(): void {
    this.farmId = this.route.snapshot.paramMap.get('farmId') || '';
    this.fieldId = this.route.snapshot.paramMap.get('fieldId') || '';
    if (!this.farmId || !this.fieldId) { this.loading = false; this.errorMessage = 'Farm or field was not selected.'; return; }
    this.reload();
  }
  reload(): void {
    this.loading = true; this.errorMessage = '';
    let completed = 0;
    const finish = () => { completed++; if (completed === 3) this.loading = false; };
    const base = 'fields/' + encodeURIComponent(this.fieldId);
    this.api.get<{ records: SoilTestRecord[] }>(base + '/soil-tests').subscribe({
      next: r => { this.tests = r.records || []; finish(); },
      error: e => { this.errorMessage = this.apiError(e, 'Could not load soil tests.'); finish(); }
    });
    this.api.get<SensorResponse>(base + '/soil-sensors').subscribe({
      next: r => { this.sensors = r.devices || []; finish(); },
      error: e => { this.errorMessage = this.apiError(e, 'Could not load sensor devices.'); finish(); }
    });
    this.api.get<LiveResponse>(base + '/soil-sensors/readings?minutes=1440').subscribe({
      next: r => { this.liveSensors = r.devices || []; finish(); },
      error: e => { this.errorMessage = this.apiError(e, 'Could not load latest sensor readings.'); finish(); }
    });
  }
  createTest(): void {
    if (this.saving) return;
    if (this.testDraft.nitrogen !== null && !this.testDraft.nitrogenUnit.trim() || this.testDraft.phosphorus !== null && !this.testDraft.phosphorusUnit.trim() || this.testDraft.potassium !== null && !this.testDraft.potassiumUnit.trim()) {
      this.errorMessage = 'Choose a unit for every N, P or K value you enter.'; return;
    }
    this.saving = true; this.errorMessage = '';
    const body: Record<string, unknown> = { testDate: this.testDraft.testDate, sourceType: this.testDraft.sourceType, labName: this.testDraft.labName.trim() || null, sampleId: this.testDraft.sampleId.trim() || null, notes: this.testDraft.notes.trim() || null };
    for (const key of ['ph','nitrogen','phosphorus','potassium','organicMatter'] as const) if (this.testDraft[key] !== null) body[key] = Number(this.testDraft[key]);
    for (const key of ['nitrogenUnit','phosphorusUnit','potassiumUnit'] as const) if (this.testDraft[key].trim()) body[key] = this.testDraft[key].trim();
    if (this.testDraft.organicMatter !== null) body['organicMatterUnit'] = '%';
    this.api.post<{ record: SoilTestRecord }>('fields/' + encodeURIComponent(this.fieldId) + '/soil-tests', body).subscribe({
      next: r => { this.tests = [r.record, ...this.tests]; this.saving = false; this.showTestForm = false; this.testDraft = { testDate: new Date().toISOString().slice(0,10), sourceType: 'LAB_MEASURED', labName: '', sampleId: '', ph: null, nitrogen: null, nitrogenUnit: '', phosphorus: null, phosphorusUnit: '', potassium: null, potassiumUnit: '', organicMatter: null, notes: '' }; },
      error: e => { this.saving = false; this.errorMessage = this.apiError(e, 'Could not save soil test.'); }
    });
  }
  createSensor(): void {
    if (this.saving) return;
    this.saving = true; this.errorMessage = ''; this.tokenNotice = null;
    this.api.post<CreateSensorResponse>('fields/' + encodeURIComponent(this.fieldId) + '/soil-sensors', { name: this.sensorDraft.name.trim(), provider: this.sensorDraft.provider, model: this.sensorDraft.model.trim() || null, serialNumber: this.sensorDraft.serialNumber.trim() || null }).subscribe({
      next: r => { this.sensors = [{ ...r.device, readings: [] }, ...this.sensors]; this.tokenNotice = r; this.saving = false; this.showSensorForm = false; this.sensorDraft = { name: '', provider: 'CUSTOM_IOT', model: '', serialNumber: '' }; },
      error: e => { this.saving = false; this.errorMessage = this.apiError(e, 'Could not register sensor device.'); }
    });
  }
  latest(id: string): SensorReading | null { return this.liveSensors.find(x => x.id === id)?.reading || this.sensors.find(x => x.id === id)?.readings?.[0] || null; }
  liveStatus(id: string): string { return this.liveSensors.find(x => x.id === id)?.status || 'STALE'; }
  value(v?: number | null): string { return v == null ? '—' : Number(v).toLocaleString(undefined, { maximumFractionDigits: 2 }); }
  measure(v?: number | null, unit?: string | null): string { return v == null ? '—' : this.value(v) + (unit ? ' ' + unit : ''); }
  sourceLabel(v: string): string { return v.replaceAll('_',' ').toLowerCase().replace(/\b\w/g, c => c.toUpperCase()); }
  dateLabel(v: string): string { return new Date(v).toLocaleDateString(); }
  dateTimeLabel(v: string): string { return new Date(v).toLocaleString(); }
  private apiError(e: { error?: { error?: string } }, fallback: string): string { return e.error?.error || fallback; }
}