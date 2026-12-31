import { Component, inject, signal, OnInit } from '@angular/core'
import { Auth } from '../../services/auth.service'
import { Game } from '../../services/game.service'
import { RoomService } from '../../services/room.service'
import { CreateFormComponent } from '../../components/create-form/create-form.component'
@Component({
    selector: 'app-admin',
    imports: [CreateFormComponent],
    providers: [Game, RoomService],
    templateUrl: './admin.component.html',
    styleUrl: './admin.scss',
})
export class AdminComponent implements OnInit {
    readonly g = inject(Game)
    readonly rooms = inject(RoomService)
    private auth = inject(Auth)
    readonly ready = signal(false)
    async ngOnInit() {
        await this.auth.syncSession()
        if (this.auth.isAdmin()) {
            this.ready.set(true)
            this.g.code = localStorage.getItem('admin-room') ?? ''
            this.g.listen(false, true)
        } else if (location.search.includes('error='))
            this.g.error.set('Acceso denegado. Usá la cuenta administradora.')
    }
    async login() {
        try {
            location.assign(await this.auth.getGoogleAuthUrl())
        } catch {
            this.g.error.set('No se pudo iniciar sesión.')
        }
    }
    remove() {
        if (confirm('¿Finalizar el juego y borrar la sala?')) void this.g.send('delete')
    }
}
