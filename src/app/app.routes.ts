import { Routes } from '@angular/router';

export const routes: Routes = [
  {
    path: '', pathMatch: 'full', title: 'A aventura do Luigi · Um aniversário especial',
    loadComponent: () => import('./birthday/birthday-page.component').then(module => module.BirthdayPageComponent),
  },
  {
    path: 'admin/organizacao', title: 'Organização · Aniversário do Luigi',
    loadComponent: () => import('./admin/organization-page.component').then(module => module.OrganizationPageComponent),
  },
  { path: '**', redirectTo: '' },
];
