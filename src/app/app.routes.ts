import { Routes } from '@angular/router'

export const routes: Routes = [
    {
        path: 'join',
        loadComponent: () =>
            import('./pages/join/join.component').then((m) => m.JoinComponent),
    },
    {
        path: 'admin',
        loadComponent: () =>
            import('./pages/admin/admin.component').then((m) => m.AdminComponent),
    },
]
