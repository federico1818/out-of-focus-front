import { Injectable, OnDestroy, signal } from '@angular/core'
import { io, type Socket } from 'socket.io-client'
import { environment } from '../../environments/environment'
import { ConnectionState } from '../models/connection-state'
import type { SocketResponse } from '../models/socket-response'

@Injectable({
    providedIn: 'root',
})
export class WebSocketService implements OnDestroy {
    private socket: Socket | null = null
    private currentNamespace: string | null = null
    private readonly connectionState = signal<ConnectionState>(ConnectionState.DISCONNECTED)

    public readonly state = this.connectionState.asReadonly()

    public connect(namespace = '', path: string = environment.wsPath): void {
        if (this.isAlreadyUsingNamespace(namespace)) {
            return
        }

        this.disconnect()
        this.currentNamespace = namespace
        this.connectionState.set(ConnectionState.CONNECTING)

        const socket = io(`${environment.apiUrl}${namespace}`, {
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

    public async waitUntilConnected(timeoutMs: number = 6000): Promise<void> {
        if (this.socket?.connected) {
            return
        }

        const socket = this.socket
        if (!socket) {
            throw new Error('WebSocket no inicializado')
        }

        await new Promise<void>((resolve, reject) => {
            const timer = setTimeout(() => {
                socket.off('connect', onConnect)
                socket.off('connect_error', onError)
                reject(new Error('Tiempo de espera agotado al conectar'))
            }, timeoutMs)

            const onConnect = (): void => {
                clearTimeout(timer)
                socket.off('connect_error', onError)
                resolve()
            }

            const onError = (): void => {
                clearTimeout(timer)
                socket.off('connect', onConnect)
                reject(new Error('Error al conectar con el servidor'))
            }

            socket.once('connect', onConnect)
            socket.once('connect_error', onError)
        })
    }

    public emit(event: string, payload?: unknown): void {
        if (!this.socket?.connected) {
            return
        }

        this.socket.emit(event, payload)
    }

    public async request<TData>(event: string, payload?: unknown): Promise<TData> {
        if (!this.socket?.connected) {
            await this.waitUntilConnected()
        }

        if (!this.socket?.connected) {
            throw new Error('WebSocket is not connected')
        }

        const response = (
            payload === undefined
                ? await this.socket.emitWithAck(event)
                : await this.socket.emitWithAck(event, payload)
        ) as SocketResponse<TData>

        if (!response.ok) {
            throw new Error(response.error)
        }

        return response.data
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
        this.currentNamespace = null
        this.connectionState.set(ConnectionState.DISCONNECTED)
    }

    public ngOnDestroy(): void {
        this.disconnect()
    }

    private isAlreadyUsingNamespace(namespace: string): boolean {
        const isOpenOrConnecting = Boolean(this.socket?.connected || this.socket?.active)
        return isOpenOrConnecting && this.currentNamespace === namespace
    }
}
