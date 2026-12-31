import { inject, Injectable } from '@angular/core'
import { Game } from './game.service'
import { Room } from '../core/Room'

@Injectable()
export class RoomService {
    private game = inject(Game)
    async create(options: object) {
        const r = await this.game.send<Room>('create', options)
        if (!r) return
        this.game.code = r.code
        localStorage.setItem('admin-room', r.code)
        this.game.room.set(r)
    }
}
