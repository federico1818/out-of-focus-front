import { Routes } from '@angular/router'
export const routes: Routes = [
    {
        path: '',
        pathMatch: 'full',
        loadComponent: () => import('./pages/join/join.component').then((m) => m.JoinComponent),
    },
    { path: 'join', redirectTo: '', pathMatch: 'full' },
    {
        path: 'admin',
        loadComponent: () => import('./pages/admin/admin.component').then((m) => m.AdminComponent),
    },
    {
        path: ':code/user',
        loadComponent: () =>
            import('./pages/player/player.component').then((m) => m.PlayerComponent),
    },
    {
        path: ':code',
        loadComponent: () =>
            import('./pages/theater/theater.component').then((m) => m.TheaterComponent),
    },
    { path: '**', redirectTo: '' },
]
