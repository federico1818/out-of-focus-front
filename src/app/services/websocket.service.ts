import { Injectable, OnDestroy, signal } from '@angular/core'
import { environment } from '../../environments/environment'
import { ConnectionState } from '../models/connection-state'

@Injectable({
    providedIn: 'root',
})

export class WebSocketService implements OnDestroy {
    private socket: WebSocket | null = null
    private readonly connectionState = signal<ConnectionState>(ConnectionState.DISCONNECTED)

    public readonly state = this.connectionState.asReadonly()

    public connect(url: string = environment.wsUrl): void {
        if (
            this.socket &&
            (this.socket.readyState === WebSocket.OPEN ||
                this.socket.readyState === WebSocket.CONNECTING)
        ) {
            return
        }

        this.connectionState.set(ConnectionState.CONNECTING)

        const socket = new WebSocket(url)
        this.socket = socket

        socket.addEventListener('open', () => {
            this.connectionState.set(ConnectionState.CONNECTED)
        })

        socket.addEventListener('close', () => {
            if (this.socket === socket) {
                this.socket = null
            }
            this.connectionState.set(ConnectionState.DISCONNECTED)
        })

        socket.addEventListener('error', () => {
            this.connectionState.set(ConnectionState.ERROR)
        })
    }

    public send(payload: unknown): void {
        if (!this.socket || this.socket.readyState !== WebSocket.OPEN) {
            return
        }

        this.socket.send(JSON.stringify(payload))
    }

    public disconnect(): void {
        if (!this.socket) {
            return
        }

        this.socket.close()
        this.socket = null
    }

    public ngOnDestroy(): void {
        this.disconnect()
    }
}
