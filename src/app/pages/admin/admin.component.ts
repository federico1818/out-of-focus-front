import { Component, OnDestroy, OnInit, computed, inject, signal } from '@angular/core'
import { ActivatedRoute } from '@angular/router'
import { CreateRoomFormComponent } from '../../components/create-room-form/create-room-form.component'
import { CATEGORY_OPTIONS } from '../../models/category'
import { GameStatus } from '../../models/game-status'
import type { RoomState, TimerEvent, TranscriptEvent } from '../../models/room-state'
import { TurnPhase } from '../../models/turn-phase'
import { Auth } from '../../services/auth.service'
import { type CreateRoomPayload, RoomService } from '../../services/room.service'
import { WebSocketService } from '../../services/websocket.service'

@Component({
    imports: [CreateRoomFormComponent],
    selector: 'app-admin',
    styleUrl: './admin.scss',
    templateUrl: './admin.component.html',
})
export class AdminComponent implements OnInit, OnDestroy {
    private readonly auth = inject(Auth)
    private readonly route = inject(ActivatedRoute)
    private readonly roomService = inject(RoomService)
    private readonly webSocket = inject(WebSocketService)

    protected readonly GameStatus = GameStatus
    protected readonly TurnPhase = TurnPhase

    protected readonly isAdmin = this.auth.isAdmin
    protected readonly url = signal<string | null>(null)
    protected readonly authError = signal<string | null>(null)
    protected readonly actionError = signal<string | null>(null)
    protected readonly loading = signal<boolean>(false)
    protected readonly copied = signal<boolean>(false)
    protected readonly room = signal<RoomState | null>(null)

    protected readonly categoryLabel = computed(() => {
        const current = this.room()
        if (!current) {
            return ''
        }
        return CATEGORY_OPTIONS.find((c) => c.value === current.category)?.label ?? current.category
    })

    protected readonly activePlayerName = computed(() => {
        const current = this.room()
        const activeId = current?.turn?.activePlayerId
        if (!current || !activeId) {
            return '—'
        }
        return current.players.find((p) => p.id === activeId)?.nickname ?? '—'
    })

    protected readonly screenUrl = computed(() => {
        const code = this.room()?.code
        return code ? `/${code}` : ''
    })

    private readonly handleRoomState = (state: RoomState): void => {
        this.room.set(state)
    }

    private readonly handleTimer = (event: TimerEvent): void => {
        this.room.update((current) => {
            if (!current?.turn) {
                return current
            }
            return {
                ...current,
                turn: {
                    ...current.turn,
                    remainingSeconds: event.remainingSeconds,
                    phase: event.phase,
                    blurLevel: event.blurLevel,
                },
            }
        })
    }

    private readonly handleTranscript = (event: TranscriptEvent): void => {
        this.room.update((current) => {
            if (!current?.turn) {
                return current
            }
            return {
                ...current,
                turn: {
                    ...current.turn,
                    currentTranscript: event.transcript,
                },
            }
        })
    }

    private readonly handleRoomDeleted = (): void => {
        this.room.set(null)
    }

    public async ngOnInit(): Promise<void> {
        const errorParam = this.route.snapshot.queryParamMap.get('error')
        if (errorParam === 'unauthorized') {
            this.authError.set('Solo el administrador autorizado puede ingresar.')
        } else if (errorParam === 'auth_failed') {
            this.authError.set('Error al iniciar sesión con Google. Intentá nuevamente.')
        }

        await this.auth.syncSession()

        if (this.isAdmin()) {
            await this.initAdminSocket()
            return
        }

        await this.loadGoogleAuthUrl()
    }

    public ngOnDestroy(): void {
        this.webSocket.off('room.state', this.handleRoomState)
        this.webSocket.off('game.timer', this.handleTimer)
        this.webSocket.off('game.transcript', this.handleTranscript)
        this.webSocket.off('room.deleted', this.handleRoomDeleted)
    }

    protected async createRoom(payload: CreateRoomPayload): Promise<void> {
        this.actionError.set(null)
        this.loading.set(true)
        try {
            const created = await this.roomService.create(payload)
            this.room.set(created)
        } catch (error) {
            this.actionError.set(
                error instanceof Error ? error.message : 'No se pudo crear la sala',
            )
        } finally {
            this.loading.set(false)
        }
    }

    protected async startGame(): Promise<void> {
        const code = this.room()?.code
        if (!code) {
            return
        }

        this.actionError.set(null)
        try {
            const updated = await this.roomService.start(code)
            this.room.set(updated)
        } catch (error) {
            this.actionError.set(
                error instanceof Error ? error.message : 'No se pudo iniciar la partida',
            )
        }
    }

    protected async endGame(): Promise<void> {
        const code = this.room()?.code
        if (!code) {
            return
        }

        this.actionError.set(null)
        try {
            const updated = await this.roomService.end(code)
            this.room.set(updated)
        } catch (error) {
            this.actionError.set(
                error instanceof Error ? error.message : 'No se pudo finalizar el juego',
            )
        }
    }

    protected async deleteRoom(): Promise<void> {
        const code = this.room()?.code
        if (!code) {
            return
        }

        this.actionError.set(null)
        try {
            await this.roomService.delete(code)
            this.room.set(null)
        } catch (error) {
            this.actionError.set(
                error instanceof Error ? error.message : 'No se pudo borrar la sala',
            )
        }
    }

    protected async awardScore(
        playerId: string,
        points: number,
        markCorrect: boolean = false,
        advanceTurn: boolean = false,
    ): Promise<void> {
        const code = this.room()?.code
        if (!code) {
            return
        }

        this.actionError.set(null)
        try {
            const updated = await this.roomService.assignScore({
                code,
                playerId,
                points,
                markCorrect,
                advanceTurn,
            })
            this.room.set(updated)
        } catch (error) {
            this.actionError.set(
                error instanceof Error ? error.message : 'No se pudo actualizar el puntaje',
            )
        }
    }

    protected async skipTurn(): Promise<void> {
        const code = this.room()?.code
        if (!code) {
            return
        }

        this.actionError.set(null)
        try {
            const updated = await this.roomService.skipTurn(code)
            this.room.set(updated)
        } catch (error) {
            this.actionError.set(
                error instanceof Error ? error.message : 'No se pudo saltar el turno',
            )
        }
    }

    protected async copyRoomCode(): Promise<void> {
        const code = this.room()?.code
        if (!code) {
            return
        }

        try {
            await navigator.clipboard.writeText(code)
            this.copied.set(true)
            setTimeout(() => this.copied.set(false), 1800)
        } catch {
            // Clipboard API not available
        }
    }

    protected getHandOrder(playerId: string): number {
        const queue = this.room()?.turn?.handQueue ?? []
        const index = queue.indexOf(playerId)
        return index === -1 ? 0 : index + 1
    }

    private async initAdminSocket(): Promise<void> {
        this.webSocket.connect('/admin')
        try {
            await this.webSocket.waitUntilConnected()
            this.webSocket.on<RoomState>('room.state', this.handleRoomState)
            this.webSocket.on<TimerEvent>('game.timer', this.handleTimer)
            this.webSocket.on<TranscriptEvent>('game.transcript', this.handleTranscript)
            this.webSocket.on('room.deleted', this.handleRoomDeleted)

            const rooms = await this.roomService.list()
            if (rooms.length > 0) {
                this.room.set(rooms[0] ?? null)
            }
        } catch (error) {
            this.actionError.set(
                error instanceof Error ? error.message : 'Error al conectar con el servidor',
            )
        }
    }

    private async loadGoogleAuthUrl(): Promise<void> {
        try {
            const authUrl = await this.auth.getGoogleAuthUrl()
            this.url.set(authUrl)
        } catch {
            this.authError.set('No se pudo cargar el acceso con Google.')
        }
    }
}
