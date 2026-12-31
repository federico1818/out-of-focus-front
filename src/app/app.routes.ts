import { Routes } from '@angular/router'

export const routes: Routes = [
    {
        path: '',
        loadComponent: () =>
            import('./pages/join/join.component').then((m) => m.JoinComponent),
    },
    {
        path: 'admin',
        loadComponent: () =>
            import('./pages/admin/admin.component').then((m) => m.AdminComponent),
    },
    {
        path: ':roomCode/user',
        loadComponent: () =>
            import('./pages/user/user.component').then((m) => m.UserComponent),
    },
    {
        path: ':roomCode',
        loadComponent: () =>
            import('./pages/room/room.component').then((m) => m.RoomComponent),
    },
    {
        path: '**',
        redirectTo: '',
    },
]
