import type { BlurLevel } from './blur-level'
import type { Category } from './category'
import type { GameStatus } from './game-status'
import type { TurnPhase } from './turn-phase'

export interface PlayerState {
    id: string
    nickname: string
    characterId: number
    points: number
    connected: boolean
}

export interface TurnState {
    roundNumber: number
    turnIndex: number
    mainPlayerId: string
    activePlayerId: string | null
    imageUrl: string
    phase: TurnPhase
    blurLevel: BlurLevel
    remainingSeconds: number
    handQueue: string[]
    currentTranscript: string
    winnerPlayerId: string | null
    pointsAwarded: number
    resolvedReason: string | null
    revealedTitle: string | null
}

export interface RoomState {
    code: string
    rounds: number
    category: Category
    status: GameStatus
    players: PlayerState[]
    turn: TurnState | null
    winnerIds: string[]
}

export interface PopcornThrowEvent {
    fromPlayerId: string
    targetPlayerId: string
}

export interface TranscriptEvent {
    playerId: string
    transcript: string
    isFinal: boolean
}

export interface TimerEvent {
    remainingSeconds: number
    phase: TurnPhase
    blurLevel: BlurLevel
}

export interface CorrectGuessEvent {
    playerId: string
    points: number
    title: string
}

export interface RoomValidationResult {
    code: string
    status: GameStatus
    canJoin: boolean
}
