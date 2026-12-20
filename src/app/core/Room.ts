import { Player } from './Player'

export class Room {
    public players: Player[] = []

    constructor(
        public code: string
    ) {}
}
