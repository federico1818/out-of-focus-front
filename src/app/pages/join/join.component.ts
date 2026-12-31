import { Component, OnInit, inject, signal } from '@angular/core'
import { Router } from '@angular/router'
import { JoinFormComponent } from '../../components/join-form/join-form.component'
import { RoomService } from '../../services/room.service'
import { WebSocketService } from '../../services/websocket.service'

const ENTRANCE_ANIMATION_MS = 2200

@Component({
    imports: [JoinFormComponent],
    selector: 'app-join',
    styleUrl: './join.scss',
    templateUrl: './join.component.html',
})
export class JoinComponent implements OnInit {
    private readonly router = inject(Router)
    private readonly roomService = inject(RoomService)
    private readonly webSocket = inject(WebSocketService)

    protected readonly showForm = signal(false)
    protected readonly loading = signal(false)
    protected readonly errorMessage = signal<string | null>(null)

    public ngOnInit(): void {
        this.webSocket.connect('')

        setTimeout(() => {
            this.showForm.set(true)
        }, ENTRANCE_ANIMATION_MS)
    }

    protected async onSubmit(code: string): Promise<void> {
        this.errorMessage.set(null)
        this.loading.set(true)

        try {
            const result = await this.roomService.validate(code)
            if (!result.canJoin) {
                this.errorMessage.set('Esta sala ya comenzó o finalizó. No se admiten nuevos jugadores.')
                return
            }

            await this.router.navigate([result.code, 'user'])
        } catch (error) {
            this.errorMessage.set(
                error instanceof Error ? error.message : 'No se pudo validar el código de sala',
            )
        } finally {
            this.loading.set(false)
        }
    }
}
