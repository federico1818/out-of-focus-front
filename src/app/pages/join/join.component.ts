import { Component, inject } from '@angular/core'
import { Router } from '@angular/router'
import { JoinFormComponent } from '../../components/join-form/join-form.component'
import { WebSocketService } from '../../services/websocket.service'
import { Game } from '../../services/game.service'
@Component({
    selector: 'app-join',
    imports: [JoinFormComponent],
    providers: [Game, WebSocketService],
    templateUrl: './join.component.html',
    styleUrl: './join.scss',
})
export class JoinComponent {
    protected game = inject(Game)
    private router = inject(Router)
    constructor() {
        this.game.socket.connect()
    }
    async enter(value: string) {
        const code = value.toUpperCase()
        await this.game.send('check', { code, token: sessionStorage.getItem(code) })
        if (!this.game.error()) await this.router.navigate([code, 'user'])
    }
}
