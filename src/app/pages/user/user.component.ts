import {
    AfterViewInit,
    Component,
    ElementRef,
    OnDestroy,
    OnInit,
    computed,
    inject,
    signal,
    viewChild,
} from '@angular/core'
import { ActivatedRoute, Router } from '@angular/router'
import * as THREE from 'three'
import { CharacterJoinFormComponent } from '../../components/character-join-form/character-join-form.component'
import { CHARACTER_PRESETS } from '../../models/character-preset'
import { GameStatus } from '../../models/game-status'
import { MicrophoneState } from '../../models/microphone-state'
import type { RoomState, TimerEvent } from '../../models/room-state'
import { TurnPhase } from '../../models/turn-phase'
import { MicrophoneService } from '../../services/microphone.service'
import { RoomService } from '../../services/room.service'
import { WebSocketService } from '../../services/websocket.service'
import { type CharacterRig, createCharacterRig } from '../../three/character-factory'

@Component({
    imports: [CharacterJoinFormComponent],
    selector: 'app-user',
    styleUrl: './user.scss',
    templateUrl: './user.component.html',
})
export class UserComponent implements OnInit, AfterViewInit, OnDestroy {
    private readonly route = inject(ActivatedRoute)
    private readonly router = inject(Router)
    private readonly roomService = inject(RoomService)
    private readonly webSocket = inject(WebSocketService)
    private readonly microphone = inject(MicrophoneService)

    private readonly previewCanvasRef = viewChild<ElementRef<HTMLCanvasElement>>('previewCanvas')

    protected readonly GameStatus = GameStatus
    protected readonly MicrophoneState = MicrophoneState
    protected readonly totalCharacters = CHARACTER_PRESETS.length

    protected readonly roomCode = signal<string>('')
    protected readonly selectedCharacterId = signal<number>(0)
    protected readonly playerId = signal<string | null>(null)
    protected readonly room = signal<RoomState | null>(null)
    protected readonly joining = signal<boolean>(false)
    protected readonly errorMessage = signal<string | null>(null)
    protected readonly popcornFeedback = signal<string | null>(null)
    protected readonly micState = this.microphone.state
    protected readonly micError = this.microphone.error

    protected readonly selectedPreset = computed(
        () => CHARACTER_PRESETS[this.selectedCharacterId()] ?? CHARACTER_PRESETS[0]!,
    )

    protected readonly otherPlayers = computed(() => {
        const myId = this.playerId()
        return (this.room()?.players ?? []).filter((p) => p.id !== myId)
    })

    protected readonly myPlayer = computed(() => {
        const myId = this.playerId()
        return (this.room()?.players ?? []).find((p) => p.id === myId) ?? null
    })

    protected readonly isMyTurn = computed(() => {
        const current = this.room()
        const myId = this.playerId()
        if (!current || !myId || current.status !== GameStatus.PLAYING || !current.turn) {
            return false
        }

        return (
            current.turn.phase !== TurnPhase.RESOLVED &&
            current.turn.activePlayerId === myId
        )
    })

    protected readonly myHandPosition = computed(() => {
        const myId = this.playerId()
        const queue = this.room()?.turn?.handQueue ?? []
        if (!myId) {
            return 0
        }
        const index = queue.indexOf(myId)
        return index === -1 ? 0 : index + 1
    })

    protected readonly canRaiseHand = computed(() => {
        const turn = this.room()?.turn
        if (!turn || this.isMyTurn() || this.myHandPosition() > 0) {
            return false
        }
        return (
            turn.phase === TurnPhase.MAIN_HIGH_BLUR ||
            turn.phase === TurnPhase.MAIN_LOW_BLUR
        )
    })

    protected readonly isWinner = computed(() => {
        const myId = this.playerId()
        const winners = this.room()?.winnerIds ?? []
        return Boolean(myId && winners.includes(myId))
    })

    private renderer: THREE.WebGLRenderer | null = null
    private scene: THREE.Scene | null = null
    private camera: THREE.PerspectiveCamera | null = null
    private currentRig: CharacterRig | null = null
    private animFrameId: number | null = null

    private readonly handleRoomState = (state: RoomState): void => {
        this.room.set(state)
        if (!this.isMyTurn() && this.micState() === MicrophoneState.LISTENING) {
            this.microphone.stopRecording()
        }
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

    private readonly handleRoomDeleted = (): void => {
        this.microphone.reset()
        void this.router.navigate(['/'])
    }

    public ngOnInit(): void {
        const code = (this.route.snapshot.paramMap.get('roomCode') ?? '').toUpperCase()
        this.roomCode.set(code)

        this.webSocket.connect('')
        this.webSocket.on<RoomState>('room.state', this.handleRoomState)
        this.webSocket.on<TimerEvent>('game.timer', this.handleTimer)
        this.webSocket.on('room.deleted', this.handleRoomDeleted)
    }

    public ngAfterViewInit(): void {
        this.initPreviewCanvas()
    }

    public ngOnDestroy(): void {
        this.disposePreviewCanvas()
        this.microphone.reset()
        this.webSocket.off('room.state', this.handleRoomState)
        this.webSocket.off('game.timer', this.handleTimer)
        this.webSocket.off('room.deleted', this.handleRoomDeleted)
    }

    protected previousCharacter(): void {
        const next =
            (this.selectedCharacterId() - 1 + this.totalCharacters) % this.totalCharacters
        this.selectedCharacterId.set(next)
        this.swapPreviewCharacter(next)
    }

    protected nextCharacter(): void {
        const next = (this.selectedCharacterId() + 1) % this.totalCharacters
        this.selectedCharacterId.set(next)
        this.swapPreviewCharacter(next)
    }

    protected async onJoinSubmitted(nickname: string): Promise<void> {
        this.errorMessage.set(null)
        this.joining.set(true)

        try {
            const result = await this.roomService.joinPlayer(
                this.roomCode(),
                nickname,
                this.selectedCharacterId(),
            )
            this.playerId.set(result.playerId)
            this.room.set(result.room)
            this.disposePreviewCanvas()
        } catch (error) {
            this.errorMessage.set(
                error instanceof Error ? error.message : 'No se pudo unir a la sala',
            )
        } finally {
            this.joining.set(false)
        }
    }

    protected throwPopcornAt(targetPlayerId: string, targetNickname: string): void {
        this.roomService.throwPopcorn(this.roomCode(), targetPlayerId)
        this.popcornFeedback.set(`🍿 ¡Le tiraste pochoclos a ${targetNickname}!`)
        setTimeout(() => this.popcornFeedback.set(null), 1500)
    }

    protected async onMicPressStart(event: Event): Promise<void> {
        event.preventDefault()
        if (!this.isMyTurn()) {
            return
        }
        await this.microphone.startRecording(this.roomCode())
    }

    protected onMicPressEnd(event: Event): void {
        event.preventDefault()
        this.microphone.stopRecording()
    }

    protected async onRaiseHand(): Promise<void> {
        if (!this.canRaiseHand()) {
            return
        }

        try {
            await this.roomService.raiseHand(this.roomCode())
        } catch {
            // Ignored if turn phase changed
        }
    }

    protected getCharacterName(characterId: number): string {
        return CHARACTER_PRESETS[characterId]?.name ?? 'Personaje'
    }

    private initPreviewCanvas(): void {
        const canvas = this.previewCanvasRef()?.nativeElement
        if (!canvas) {
            return
        }

        const width = canvas.clientWidth || 320
        const height = canvas.clientHeight || 300

        this.scene = new THREE.Scene()
        this.camera = new THREE.PerspectiveCamera(38, width / height, 0.1, 50)
        this.camera.position.set(0, 1.15, 3.3)
        this.camera.lookAt(0, 0.9, 0)

        this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true })
        this.renderer.setSize(width, height, false)
        this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2))

        const ambient = new THREE.AmbientLight(0xffffff, 0.85)
        this.scene.add(ambient)

        const keyLight = new THREE.DirectionalLight(0xfff5e0, 1.15)
        keyLight.position.set(2.5, 4, 3.5)
        this.scene.add(keyLight)

        const rimLight = new THREE.DirectionalLight(0x93c5fd, 0.55)
        rimLight.position.set(-2.5, 2.5, -2.5)
        this.scene.add(rimLight)

        const pedestal = new THREE.Mesh(
            new THREE.CylinderGeometry(0.75, 0.85, 0.14, 32),
            new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.5 }),
        )
        pedestal.position.y = -0.07
        this.scene.add(pedestal)

        this.swapPreviewCharacter(this.selectedCharacterId())

        const animate = (): void => {
            this.animFrameId = requestAnimationFrame(animate)
            if (this.currentRig) {
                this.currentRig.root.rotation.y += 0.012
            }
            if (this.renderer && this.scene && this.camera) {
                this.renderer.render(this.scene, this.camera)
            }
        }
        animate()
    }

    private swapPreviewCharacter(characterId: number): void {
        if (!this.scene) {
            return
        }

        if (this.currentRig) {
            this.scene.remove(this.currentRig.root)
        }

        this.currentRig = createCharacterRig(characterId)
        this.scene.add(this.currentRig.root)
    }

    private disposePreviewCanvas(): void {
        if (this.animFrameId !== null) {
            cancelAnimationFrame(this.animFrameId)
            this.animFrameId = null
        }

        if (this.renderer) {
            this.renderer.dispose()
            this.renderer = null
        }

        this.scene = null
        this.camera = null
        this.currentRig = null
    }
}
