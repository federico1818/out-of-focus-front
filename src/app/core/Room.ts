import type { Player } from './Player'
import type { Phase } from '../models/phase'
export const categories: Record<string, string> = {
    movies: 'Películas',
    objects: 'Objetos cotidianos',
    animals: 'Animales',
    celebrities: 'Famosos',
}
export interface Room {
    code: string
    phase: Phase
    players: Player[]
    round: number
    rounds: number
    seconds: number
    version: number
    queue: string[]
    possible: number
    bonus: boolean
    active: string
    transcript: string
    category: string
    answer: string
    winner: string
    attempts: { id: string; possible: number; score: number; transcript: string }[]
}
