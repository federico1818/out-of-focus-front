import { Service, inject } from '@angular/core'
import { WebSocketService } from './websocket.service'

export interface CreateRoomResponse {
    code: string
}

@Service()
export class RoomService {
    private readonly webSocket = inject(WebSocketService)

    public async create(): Promise<string> {
        const result = await this.webSocket.request<CreateRoomResponse>('rooms.create')
        return result.code
    }
}
