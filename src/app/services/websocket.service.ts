import { Injectable, OnDestroy, signal } from '@angular/core'
import { io, type Socket } from 'socket.io-client'
import { environment } from '../../environments/environment'
import { ConnectionState } from '../models/connection-state'

@Injectable({
    providedIn: 'root',
})
export class WebSocketService implements OnDestroy {
    private socket: Socket | null = null
    private readonly connectionState = signal<ConnectionState>(ConnectionState.DISCONNECTED)

    public readonly state = this.connectionState.asReadonly()

    public connect(url: string = environment.apiUrl, path: string = environment.wsPath): void {
        if (this.socket?.connected || this.socket?.active) {
            return
        }

        this.connectionState.set(ConnectionState.CONNECTING)

        const socket = io(url, {
            path,
            withCredentials: true,
        })
        this.socket = socket

        socket.on('connect', () => {
            this.connectionState.set(ConnectionState.CONNECTED)
        })

        socket.on('disconnect', () => {
            this.connectionState.set(ConnectionState.DISCONNECTED)
        })

        socket.on('connect_error', () => {
            this.connectionState.set(ConnectionState.ERROR)
        })
    }

    public emit(event: string, payload?: unknown): void {
        if (!this.socket?.connected) {
            return
        }

        this.socket.emit(event, payload)
    }

    public on<T = unknown>(event: string, handler: (data: T) => void): void {
        this.socket?.on(event, handler)
    }

    public off<T = unknown>(event: string, handler?: (data: T) => void): void {
        if (!this.socket) {
            return
        }

        if (handler) {
            this.socket.off(event, handler)
        } else {
            this.socket.off(event)
        }
    }

    public disconnect(): void {
        if (!this.socket) {
            return
        }

        this.socket.disconnect()
        this.socket = null
        this.connectionState.set(ConnectionState.DISCONNECTED)
    }

    public ngOnDestroy(): void {
        this.disconnect()
    }
}
