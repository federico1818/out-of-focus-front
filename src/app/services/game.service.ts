import { inject, Injectable, signal, computed, OnDestroy } from '@angular/core'
import { ActivatedRoute } from '@angular/router'
import { Room, categories } from '../core/Room'
import { WebSocketService } from './websocket.service'
import { Phase } from '../models/phase'

@Injectable()
export class Game implements OnDestroy {
    readonly socket = inject(WebSocketService)
    code = inject(ActivatedRoute).snapshot.paramMap.get('code')?.toUpperCase() ?? ''
    readonly room = signal<Room | null>(null)
    readonly error = signal('')
    readonly me = signal('')
    readonly categories = categories
    readonly phase = Phase
    readonly winners = computed(() => {
        const players = this.room()?.players ?? []
        const max = Math.max(...players.map((p) => p.points))
        return players.filter((p) => p.points === max)
    })
    name(id: string) {
        return this.room()?.players.find((p) => p.id === id)?.nickname
    }
    async send<T>(event: string, data: object = {}) {
        this.error.set('')
        try {
            return await this.socket.request<T>(event, {
                code: this.code,
                version: this.room()?.version,
                ...data,
            })
        } catch (e) {
            this.error.set((e as Error).message)
            return undefined
        }
    }
    listen(tv = false, admin = false) {
        this.socket.connect(admin ? '/admin' : '')
        this.socket.on<Room>('state', (r) => {
            if (r.code === this.code) this.room.set(r)
        })
        this.socket.on<string>('closed', (code) => {
            if (code !== this.code) return
            this.room.set(null)
            this.error.set(admin ? '' : 'La sala se cerró.')
            if (admin) localStorage.removeItem('admin-room')
            this.code = ''
        })
        const watch = async () => {
            if (!this.code) return
            const r = await this.send<Room & { me?: string }>('watch', {
                tv,
                token: sessionStorage.getItem(this.code),
            })
            this.room.set(r ?? null)
            this.me.set(r?.me ?? '')
            if (admin && !r) localStorage.removeItem('admin-room')
        }
        this.socket.on('disconnect', () => this.error.set('Reconectando…'))
        this.socket.on('connect_error', () => this.error.set('No se pudo conectar.'))
        this.socket.on('connect', watch)
        if (this.socket.state() === 'connected') void watch()
    }
    ngOnDestroy() {
        this.socket.disconnect()
    }
}
