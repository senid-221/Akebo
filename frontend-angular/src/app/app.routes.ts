import { Routes } from '@angular/router';
import { DashboardComponent } from './pages/dashboard.component';
import { LoginComponent } from './pages/login.component';

export const routes: Routes = [
  { path: 'login', component: LoginComponent, title: 'Akebo | Kwinjira' },
  { path: '', component: DashboardComponent, title: 'Akebo | Overview' },
  { path: '**', redirectTo: '' }
];
