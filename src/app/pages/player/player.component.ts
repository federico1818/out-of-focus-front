import { Component, inject, effect } from '@angular/core'
import { Game } from '../../services/game.service'
import { MicrophoneService } from '../../services/microphone.service'
import { PlayerFormComponent } from '../../components/player-form/player-form.component'
import { colors } from '../../core/studio'
@Component({
    selector: 'app-player',
    imports: [PlayerFormComponent],
    providers: [Game, MicrophoneService],
    templateUrl: './player.component.html',
    styleUrl: './player.scss',
    host: { '(window:blur)': 'mic.release()' },
})
export class PlayerComponent {
    readonly g = inject(Game)
    readonly mic = inject(MicrophoneService)
    readonly colors = colors
    constructor() {
        this.g.listen()
        this.g.socket.on('failed', () =>
            this.g.error.set('Falló el reconocimiento. El admin puede puntuarte.'),
        )
        effect(() => {
            const r = this.g.room()
            if (r?.phase !== 'playing' || r.active !== this.g.me()) this.mic.release()
        })
    }
}
