import { Routes } from '@angular/router';
import { DashboardComponent } from './pages/dashboard.component';
import { FarmsComponent } from './pages/farms.component';
import { LoginComponent } from './pages/login.component';
import { SignupComponent } from './pages/signup.component';

export const routes: Routes = [
  { path: 'login', component: LoginComponent, title: 'AKEBO | Sign in' },
  { path: 'signup', component: SignupComponent, title: 'AKEBO | Create account' },
  { path: 'farms', component: FarmsComponent, title: 'AKEBO | My farms' },
  { path: '', component: DashboardComponent, title: 'AKEBO | Overview' },
  { path: '**', redirectTo: '' }
];
