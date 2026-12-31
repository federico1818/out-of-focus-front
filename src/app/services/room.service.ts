import { Service, inject } from '@angular/core'
import type { Category } from '../models/category'
import type { RoomState, RoomValidationResult } from '../models/room-state'
import { WebSocketService } from './websocket.service'

export interface CreateRoomPayload {
    rounds: number
    category: Category
}

export interface AssignScorePayload {
    code: string
    playerId: string
    points: number
    markCorrect?: boolean
    advanceTurn?: boolean
}

export interface JoinPlayerResult {
    playerId: string
    room: RoomState
}

@Service()
export class RoomService {
    private readonly webSocket = inject(WebSocketService)

    public async list(): Promise<RoomState[]> {
        return this.webSocket.request<RoomState[]>('rooms.list')
    }

    public async create(payload: CreateRoomPayload): Promise<RoomState> {
        return this.webSocket.request<RoomState>('rooms.create', payload)
    }

    public async start(code: string): Promise<RoomState> {
        return this.webSocket.request<RoomState>('rooms.start', { code })
    }

    public async end(code: string): Promise<RoomState> {
        return this.webSocket.request<RoomState>('rooms.end', { code })
    }

    public async delete(code: string): Promise<{ code: string }> {
        return this.webSocket.request<{ code: string }>('rooms.delete', { code })
    }

    public async assignScore(payload: AssignScorePayload): Promise<RoomState> {
        return this.webSocket.request<RoomState>('admin.score', payload)
    }

    public async skipTurn(code: string): Promise<RoomState> {
        return this.webSocket.request<RoomState>('admin.skipTurn', { code })
    }

    public async validate(code: string): Promise<RoomValidationResult> {
        return this.webSocket.request<RoomValidationResult>('rooms.validate', { code })
    }

    public async joinScreen(code: string): Promise<RoomState> {
        return this.webSocket.request<RoomState>('screen.join', { code })
    }

    public async joinPlayer(
        code: string,
        nickname: string,
        characterId: number,
    ): Promise<JoinPlayerResult> {
        return this.webSocket.request<JoinPlayerResult>('player.join', {
            code,
            nickname,
            characterId,
        })
    }

    public throwPopcorn(code: string, targetPlayerId: string): void {
        this.webSocket.emit('player.throwPopcorn', { code, targetPlayerId })
    }

    public async raiseHand(code: string): Promise<{ position: number }> {
        return this.webSocket.request<{ position: number }>('game.raiseHand', { code })
    }
}
