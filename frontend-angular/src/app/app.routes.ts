import { Routes } from '@angular/router';
import { DashboardComponent } from './pages/dashboard.component';
import { FarmsComponent } from './pages/farms.component';
import { FieldsComponent } from './pages/fields.component';
import { CropCyclesComponent } from './pages/crop-cycles.component';
import { FieldTasksComponent } from './pages/field-tasks.component';
import { HarvestsComponent } from './pages/harvests.component';
import { InputsComponent } from './pages/inputs.component';
import { SoilManagementComponent } from './pages/soil-management.component';
import { LoginComponent } from './pages/login.component';
import { SignupComponent } from './pages/signup.component';

export const routes: Routes = [
  { path: 'login', component: LoginComponent, title: 'AKEBO | Sign in' },
  { path: 'signup', component: SignupComponent, title: 'AKEBO | Create account' },
  { path: 'farms', component: FarmsComponent, title: 'AKEBO | My farms' },
  { path: 'farms/:farmId/fields', component: FieldsComponent, title: 'AKEBO | Fields & crops' },
  { path: 'farms/:farmId/fields/:fieldId/crops', component: CropCyclesComponent, title: 'AKEBO | Crop cycles' },
  { path: 'farms/:farmId/fields/:fieldId/tasks', component: FieldTasksComponent, title: 'AKEBO | Field tasks' },
  { path: 'farms/:farmId/harvests', component: HarvestsComponent, title: 'AKEBO | Harvest records' },
  { path: 'farms/:farmId/inputs', component: InputsComponent, title: 'AKEBO | Inputs & costs' },
  { path: 'farms/:farmId/fields/:fieldId/soil', component: SoilManagementComponent, title: 'AKEBO | Soil tests & sensors' },
  { path: '', component: DashboardComponent, title: 'AKEBO | Overview' },
  { path: '**', redirectTo: '' }
];
