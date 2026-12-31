import { Component, OnInit, inject, signal } from '@angular/core'
import { Auth } from '../../services/auth.service'
import { RoomService } from '../../services/room.service'
import { WebSocketService } from '../../services/websocket.service'

@Component({
    imports: [],
    selector: 'app-admin',
    styleUrl: './admin.scss',
    templateUrl: './admin.component.html',
})
export class AdminComponent implements OnInit {
    private readonly auth = inject(Auth)
    private readonly roomService = inject(RoomService)
    private readonly webSocket = inject(WebSocketService)

    protected readonly isAdmin = this.auth.isAdmin
    protected readonly url = signal<string | null>(null)

    public async ngOnInit(): Promise<void> {
        await this.auth.syncSession()

        if (this.isAdmin()) {
            this.webSocket.connect('/admin')
            return
        }

        await this.loadGoogleAuthUrl()
    }

    protected async createRoom(): Promise<void> {
        await this.roomService.create()
    }

    private async loadGoogleAuthUrl(): Promise<void> {
        const authUrl = await this.auth.getGoogleAuthUrl()
        this.url.set(authUrl)
    }
}
