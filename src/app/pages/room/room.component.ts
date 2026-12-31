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
import { BlurLevel } from '../../models/blur-level'
import { CATEGORY_OPTIONS } from '../../models/category'
import { GameStatus } from '../../models/game-status'
import type {
    CorrectGuessEvent,
    PlayerState,
    PopcornThrowEvent,
    RoomState,
    TimerEvent,
    TranscriptEvent,
} from '../../models/room-state'
import { TurnPhase } from '../../models/turn-phase'
import { RoomService } from '../../services/room.service'
import { WebSocketService } from '../../services/websocket.service'
import { type CharacterRig, createCharacterRig } from '../../three/character-factory'

interface SeatedPlayerVisual {
    playerId: string
    characterId: number
    seatPosition: THREE.Vector3
    rig: CharacterRig
    labelSprite: THREE.Sprite
    labelSignature: string
}

interface PopcornProjectile {
    mesh: THREE.Mesh
    start: THREE.Vector3
    end: THREE.Vector3
    progress: number
    speed: number
    peakHeight: number
}

interface RainKernel {
    mesh: THREE.Mesh
    velocityY: number
    spinX: number
    spinZ: number
}

@Component({
    imports: [],
    selector: 'app-room',
    styleUrl: './room.scss',
    templateUrl: './room.component.html',
})
export class RoomComponent implements OnInit, AfterViewInit, OnDestroy {
    private readonly route = inject(ActivatedRoute)
    private readonly router = inject(Router)
    private readonly roomService = inject(RoomService)
    private readonly webSocket = inject(WebSocketService)

    private readonly cinemaCanvasRef = viewChild<ElementRef<HTMLCanvasElement>>('cinemaCanvas')

    protected readonly GameStatus = GameStatus
    protected readonly BlurLevel = BlurLevel
    protected readonly TurnPhase = TurnPhase

    protected readonly roomCode = signal<string>('')
    protected readonly room = signal<RoomState | null>(null)
    protected readonly errorMessage = signal<string | null>(null)
    protected readonly celebrationBanner = signal<string | null>(null)
    protected readonly liveTranscript = signal<string>('')

    protected readonly categoryLabel = computed(() => {
        const current = this.room()
        if (!current) {
            return ''
        }
        return CATEGORY_OPTIONS.find((c) => c.value === current.category)?.label ?? current.category
    })

    protected readonly winnerNames = computed(() => {
        const current = this.room()
        if (!current || current.winnerIds.length === 0) {
            return ''
        }
        return current.players
            .filter((p) => current.winnerIds.includes(p.id))
            .map((p) => p.nickname)
            .join(' & ')
    })

    protected readonly activePlayerNickname = computed(() => {
        const current = this.room()
        const activeId = current?.turn?.activePlayerId
        if (!current || !activeId) {
            return null
        }
        return current.players.find((p) => p.id === activeId)?.nickname ?? null
    })

    private renderer: THREE.WebGLRenderer | null = null
    private scene: THREE.Scene | null = null
    private camera: THREE.PerspectiveCamera | null = null
    private animFrameId: number | null = null
    private clock = new THREE.Clock()

    private screenCanvas: HTMLCanvasElement | null = null
    private screenCtx: CanvasRenderingContext2D | null = null
    private screenTexture: THREE.CanvasTexture | null = null
    private loadedImageUrl: string = ''
    private loadedImageElement: HTMLImageElement | null = null
    private lastRenderedBlur: BlurLevel | null = null

    private readonly seatPositions: THREE.Vector3[] = []
    private readonly playerVisuals = new Map<string, SeatedPlayerVisual>()
    private readonly projectiles: PopcornProjectile[] = []
    private readonly rainKernels: RainKernel[] = []
    private popcornGeometry = new THREE.DodecahedronGeometry(0.11, 0)
    private popcornMaterial = new THREE.MeshStandardMaterial({
        color: 0xfff3c4,
        roughness: 0.7,
        emissive: 0x78350f,
        emissiveIntensity: 0.12,
    })

    private celebratingPlayerId: string | null = null
    private celebrationUntil: number = 0
    private lastGameOverThrowTime: number = 0

    private readonly handleResize = (): void => {
        if (!this.renderer || !this.camera) {
            return
        }
        const width = window.innerWidth
        const height = window.innerHeight
        this.camera.aspect = width / height
        this.camera.updateProjectionMatrix()
        this.renderer.setSize(width, height, false)
    }

    private readonly handleRoomState = (state: RoomState): void => {
        const previousTurnUrl = this.room()?.turn?.imageUrl
        this.room.set(state)
        this.syncSeatedPlayers(state)

        if (state.status === GameStatus.PLAYING && state.turn) {
            if (state.turn.imageUrl !== previousTurnUrl) {
                this.liveTranscript.set('')
                this.celebrationBanner.set(null)
                this.loadScreenImage(state.turn.imageUrl, state.turn.blurLevel)
            } else if (state.turn.blurLevel !== this.lastRenderedBlur) {
                this.redrawScreenTexture(state.turn.blurLevel)
            }
        } else if (state.status === GameStatus.WAITING) {
            this.drawCinemaStandbyScreen(state.code)
        } else if (state.status === GameStatus.FINISHED) {
            this.drawGameOverScreen()
            this.spawnPopcornRain(160)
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

        if (event.blurLevel !== this.lastRenderedBlur) {
            this.redrawScreenTexture(event.blurLevel)
        }
    }

    private readonly handleTranscript = (event: TranscriptEvent): void => {
        this.liveTranscript.set(event.transcript)
    }

    private readonly handleLobbyPopcorn = (event: PopcornThrowEvent): void => {
        if (this.room()?.status !== GameStatus.WAITING) {
            return
        }
        this.spawnPopcornThrow(event.fromPlayerId, event.targetPlayerId)
    }

    private readonly handleCorrectGuess = (event: CorrectGuessEvent): void => {
        const player = this.room()?.players.find((p) => p.id === event.playerId)
        this.celebratingPlayerId = event.playerId
        this.celebrationUntil = performance.now() + 4800
        this.celebrationBanner.set(
            `🍿 ¡${player?.nickname ?? 'Jugador'} adivinó "${event.title}" (+${event.points} pts)!`,
        )
        this.redrawScreenTexture(BlurLevel.NONE)
        this.spawnPopcornRain(140)
    }

    private readonly handleRoomDeleted = (): void => {
        void this.router.navigate(['/'])
    }

    public ngOnInit(): void {
        const code = (this.route.snapshot.paramMap.get('roomCode') ?? '').toUpperCase()
        this.roomCode.set(code)

        this.webSocket.connect('')
        this.webSocket.on<RoomState>('room.state', this.handleRoomState)
        this.webSocket.on<TimerEvent>('game.timer', this.handleTimer)
        this.webSocket.on<TranscriptEvent>('game.transcript', this.handleTranscript)
        this.webSocket.on<PopcornThrowEvent>('lobby.popcorn', this.handleLobbyPopcorn)
        this.webSocket.on<CorrectGuessEvent>('game.correct', this.handleCorrectGuess)
        this.webSocket.on('room.deleted', this.handleRoomDeleted)

        void this.joinScreenRoom(code)
    }

    public ngAfterViewInit(): void {
        this.initCinemaScene()
        window.addEventListener('resize', this.handleResize)
    }

    public ngOnDestroy(): void {
        window.removeEventListener('resize', this.handleResize)
        if (this.animFrameId !== null) {
            cancelAnimationFrame(this.animFrameId)
        }
        this.webSocket.off('room.state', this.handleRoomState)
        this.webSocket.off('game.timer', this.handleTimer)
        this.webSocket.off('game.transcript', this.handleTranscript)
        this.webSocket.off('lobby.popcorn', this.handleLobbyPopcorn)
        this.webSocket.off('game.correct', this.handleCorrectGuess)
        this.webSocket.off('room.deleted', this.handleRoomDeleted)

        if (this.renderer) {
            this.renderer.dispose()
            this.renderer = null
        }
    }

    private async joinScreenRoom(code: string): Promise<void> {
        try {
            const state = await this.roomService.joinScreen(code)
            this.handleRoomState(state)
        } catch (error) {
            this.errorMessage.set(
                error instanceof Error ? error.message : 'No se pudo cargar la sala',
            )
        }
    }

    private initCinemaScene(): void {
        const canvas = this.cinemaCanvasRef()?.nativeElement
        if (!canvas) {
            return
        }

        const width = window.innerWidth
        const height = window.innerHeight

        this.scene = new THREE.Scene()
        this.scene.background = new THREE.Color(0x06060b)
        this.scene.fog = new THREE.Fog(0x06060b, 14, 32)

        this.camera = new THREE.PerspectiveCamera(45, width / height, 0.1, 60)
        this.camera.position.set(0, 3.6, 8.8)
        this.camera.lookAt(0, 3.5, -8)

        this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true })
        this.renderer.setSize(width, height, false)
        this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2))

        // Lighting
        const ambient = new THREE.AmbientLight(0xfff1e0, 0.6)
        this.scene.add(ambient)

        const screenGlow = new THREE.PointLight(0xfffbeb, 1.35, 26)
        screenGlow.position.set(0, 5.4, -5.0)
        this.scene.add(screenGlow)

        // Warm ceiling spotlights
        for (const x of [-6, 0, 6]) {
            for (const z of [-4, 2]) {
                const bulb = new THREE.Mesh(
                    new THREE.SphereGeometry(0.13, 12, 10),
                    new THREE.MeshBasicMaterial({ color: 0xfde68a }),
                )
                bulb.position.set(x, 10.4, z)
                this.scene.add(bulb)

                const light = new THREE.PointLight(0xfde68a, 0.45, 13)
                light.position.set(x, 9.9, z)
                this.scene.add(light)
            }
        }

        // Auditorium walls, ceiling & floor
        const wallMat = new THREE.MeshStandardMaterial({ color: 0x0b0c14, roughness: 0.92 })
        const floor = new THREE.Mesh(new THREE.PlaneGeometry(28, 28), wallMat)
        floor.rotation.x = -Math.PI / 2
        floor.position.set(0, -0.8, 1)
        this.scene.add(floor)

        const ceiling = new THREE.Mesh(new THREE.PlaneGeometry(28, 28), wallMat)
        ceiling.rotation.x = Math.PI / 2
        ceiling.position.set(0, 10.6, 1)
        this.scene.add(ceiling)

        const backWall = new THREE.Mesh(new THREE.PlaneGeometry(28, 14), wallMat)
        backWall.position.set(0, 4.5, -8.4)
        this.scene.add(backWall)

        // Large cinema projection screen (~2/3 of viewport height, no curtains)
        this.screenCanvas = document.createElement('canvas')
        this.screenCanvas.width = 1280
        this.screenCanvas.height = 720
        this.screenCtx = this.screenCanvas.getContext('2d')
        this.screenTexture = new THREE.CanvasTexture(this.screenCanvas)
        this.screenTexture.colorSpace = THREE.SRGBColorSpace

        const screenFrame = new THREE.Mesh(
            new THREE.BoxGeometry(15.1, 8.6, 0.18),
            new THREE.MeshStandardMaterial({ color: 0x11131d, roughness: 0.8 }),
        )
        screenFrame.position.set(0, 5.7, -8.15)
        this.scene.add(screenFrame)

        const screenMesh = new THREE.Mesh(
            new THREE.PlaneGeometry(14.6, 8.2),
            new THREE.MeshBasicMaterial({ map: this.screenTexture }),
        )
        screenMesh.position.set(0, 5.7, -8.02)
        this.scene.add(screenMesh)

        // Compact rows of plush red cinema seats in the lower third of the viewport
        this.buildCinemaSeats()

        this.drawCinemaStandbyScreen(this.roomCode())

        const currentRoom = this.room()
        if (currentRoom) {
            this.syncSeatedPlayers(currentRoom)
        }

        this.clock.start()
        const animate = (): void => {
            this.animFrameId = requestAnimationFrame(animate)
            const delta = Math.min(this.clock.getDelta(), 0.05)
            const elapsed = this.clock.getElapsedTime()
            this.updateScene(delta, elapsed)
            if (this.renderer && this.scene && this.camera) {
                this.renderer.render(this.scene, this.camera)
            }
        }
        animate()
    }

    private buildCinemaSeats(): void {
        if (!this.scene) {
            return
        }

        const seatMat = new THREE.MeshStandardMaterial({ color: 0x7f161b, roughness: 0.82 })
        const seatAccentMat = new THREE.MeshStandardMaterial({ color: 0x5c0f13, roughness: 0.88 })

        const rows = [
            { z: -1.5, y: -0.45, cols: 9 },
            { z: 0.2, y: 0.05, cols: 9 },
            { z: 1.9, y: 0.62, cols: 9 },
        ]

        const preferredRows = [1, 0, 2]
        const preferredColOrder = [4, 3, 5, 2, 6, 1, 7, 0, 8]

        for (const row of rows) {
            for (let c = 0; c < row.cols; c++) {
                const x = (c - (row.cols - 1) / 2) * 1.18
                const seatGroup = new THREE.Group()
                seatGroup.position.set(x, row.y, row.z)
                seatGroup.scale.setScalar(0.76)

                const cushion = new THREE.Mesh(new THREE.BoxGeometry(1.12, 0.25, 0.9), seatMat)
                cushion.position.set(0, 0.3, 0)
                seatGroup.add(cushion)

                const backrest = new THREE.Mesh(new THREE.BoxGeometry(1.16, 1.05, 0.24), seatMat)
                backrest.position.set(0, 0.82, 0.36)
                seatGroup.add(backrest)

                for (const side of [-1, 1]) {
                    const armrest = new THREE.Mesh(
                        new THREE.BoxGeometry(0.16, 0.42, 0.82),
                        seatAccentMat,
                    )
                    armrest.position.set(side * 0.56, 0.55, 0.04)
                    seatGroup.add(armrest)
                }

                this.scene.add(seatGroup)
            }
        }

        for (const rIdx of preferredRows) {
            const row = rows[rIdx]!
            for (const cIdx of preferredColOrder) {
                const x = (cIdx - (row.cols - 1) / 2) * 1.18
                this.seatPositions.push(new THREE.Vector3(x, row.y + 0.22, row.z - 0.02))
            }
        }
    }

    private syncSeatedPlayers(state: RoomState): void {
        if (!this.scene) {
            return
        }

        const activeIds = new Set(state.players.map((p) => p.id))
        for (const [id, visual] of this.playerVisuals.entries()) {
            if (!activeIds.has(id)) {
                this.scene.remove(visual.rig.root)
                this.scene.remove(visual.labelSprite)
                this.playerVisuals.delete(id)
            }
        }

        state.players.forEach((player, index) => {
            const seatPos =
                this.seatPositions[index % this.seatPositions.length] ??
                new THREE.Vector3(0, 0.5, 1)

            let visual = this.playerVisuals.get(player.id)
            if (!visual) {
                const rig = createCharacterRig(player.characterId)
                rig.root.scale.setScalar(0.76)
                rig.root.position.copy(seatPos)
                rig.root.rotation.y = Math.PI
                this.scene!.add(rig.root)

                const labelSprite = this.createPlayerLabelSprite(player, false, 0)
                labelSprite.position.set(seatPos.x, seatPos.y + 1.62, seatPos.z)
                this.scene!.add(labelSprite)

                visual = {
                    playerId: player.id,
                    characterId: player.characterId,
                    seatPosition: seatPos.clone(),
                    rig,
                    labelSprite,
                    labelSignature: '',
                }
                this.playerVisuals.set(player.id, visual)
            }

            const isTurnActive =
                state.status === GameStatus.PLAYING &&
                state.turn?.activePlayerId === player.id
            const handOrder =
                state.status === GameStatus.PLAYING && state.turn
                    ? state.turn.handQueue.indexOf(player.id) + 1
                    : 0

            const signature = `${player.nickname}|${player.points}|${isTurnActive}|${handOrder}`
            if (visual.labelSignature !== signature) {
                visual.labelSignature = signature
                this.updatePlayerLabelSprite(visual.labelSprite, player, isTurnActive, handOrder)
            }

            const shouldDim =
                state.status === GameStatus.PLAYING &&
                Boolean(state.turn?.activePlayerId) &&
                !isTurnActive

            for (const mat of visual.rig.materials) {
                mat.emissive.setHex(isTurnActive ? 0x3b2f0b : 0x000000)
                mat.emissiveIntensity = isTurnActive ? 0.55 : 0
                mat.opacity = shouldDim ? 0.55 : 1
                mat.transparent = shouldDim
            }
        })
    }

    private createPlayerLabelSprite(
        player: PlayerState,
        isActive: boolean,
        handOrder: number,
    ): THREE.Sprite {
        const material = new THREE.SpriteMaterial({ transparent: true, depthTest: false })
        const sprite = new THREE.Sprite(material)
        sprite.scale.set(1.32, 0.56, 1)
        this.updatePlayerLabelSprite(sprite, player, isActive, handOrder)
        return sprite
    }

    private updatePlayerLabelSprite(
        sprite: THREE.Sprite,
        player: PlayerState,
        isActive: boolean,
        handOrder: number,
    ): void {
        const canvas = document.createElement('canvas')
        canvas.width = 360
        canvas.height = 152
        const ctx = canvas.getContext('2d')
        if (!ctx) {
            return
        }

        ctx.clearRect(0, 0, canvas.width, canvas.height)

        // Arrow indicator for active turn or hand raise badge
        if (isActive) {
            ctx.fillStyle = '#fbbf24'
            ctx.font = 'bold 32px sans-serif'
            ctx.textAlign = 'center'
            ctx.fillText('▼', 180, 34)
        } else if (handOrder > 0) {
            ctx.fillStyle = '#fbbf24'
            ctx.font = 'bold 28px sans-serif'
            ctx.textAlign = 'center'
            ctx.fillText(`✋ #${handOrder}`, 180, 32)
        }

        // Compact pill background
        ctx.fillStyle = isActive ? 'rgba(251, 191, 36, 0.94)' : 'rgba(15, 18, 34, 0.88)'
        ctx.strokeStyle = isActive ? '#fffbeb' : 'rgba(251, 191, 36, 0.55)'
        ctx.lineWidth = 3
        ctx.beginPath()
        ctx.roundRect(18, 44, 324, 96, 20)
        ctx.fill()
        ctx.stroke()

        // Nickname
        ctx.fillStyle = isActive ? '#111827' : '#ffffff'
        ctx.font = 'bold 32px sans-serif'
        ctx.textAlign = 'center'
        ctx.fillText(player.nickname.slice(0, 14), 180, 86)

        // Score
        ctx.fillStyle = isActive ? '#7f1d1d' : '#fbbf24'
        ctx.font = 'bold 26px sans-serif'
        ctx.fillText(`${player.points} pts`, 180, 124)

        const texture = new THREE.CanvasTexture(canvas)
        texture.colorSpace = THREE.SRGBColorSpace
        const mat = sprite.material as THREE.SpriteMaterial
        mat.map?.dispose()
        mat.map = texture
        mat.needsUpdate = true
    }

    private spawnPopcornThrow(fromPlayerId: string, targetPlayerId: string): void {
        if (!this.scene) {
            return
        }

        const fromVisual = this.playerVisuals.get(fromPlayerId)
        const targetVisual = this.playerVisuals.get(targetPlayerId)
        if (!fromVisual || !targetVisual) {
            return
        }

        for (let i = 0; i < 6; i++) {
            const mesh = new THREE.Mesh(this.popcornGeometry, this.popcornMaterial)
            const start = fromVisual.seatPosition.clone().add(
                new THREE.Vector3((Math.random() - 0.5) * 0.25, 0.95, 0),
            )
            const end = targetVisual.seatPosition.clone().add(
                new THREE.Vector3((Math.random() - 0.5) * 0.35, 1.0, 0),
            )
            mesh.position.copy(start)
            this.scene.add(mesh)

            this.projectiles.push({
                mesh,
                start,
                end,
                progress: -i * 0.06,
                speed: 1.55 + Math.random() * 0.35,
                peakHeight: 1.3 + Math.random() * 0.7,
            })
        }
    }

    private spawnPopcornRain(count: number): void {
        if (!this.scene) {
            return
        }

        for (let i = 0; i < count; i++) {
            const mesh = new THREE.Mesh(this.popcornGeometry, this.popcornMaterial)
            mesh.position.set(
                (Math.random() - 0.5) * 16,
                10.0 + Math.random() * 5,
                -4 + Math.random() * 10,
            )
            mesh.scale.setScalar(0.85 + Math.random() * 0.6)
            this.scene.add(mesh)

            this.rainKernels.push({
                mesh,
                velocityY: 2.2 + Math.random() * 2.5,
                spinX: (Math.random() - 0.5) * 6,
                spinZ: (Math.random() - 0.5) * 6,
            })
        }
    }

    private updateScene(delta: number, elapsed: number): void {
        const state = this.room()
        const now = performance.now()
        const isFinished = state?.status === GameStatus.FINISHED
        const winnerIds = new Set(state?.winnerIds ?? [])

        // Game over continuous popcorn throws from winner(s) to losers
        if (isFinished && now - this.lastGameOverThrowTime > 900 && state) {
            this.lastGameOverThrowTime = now
            const winners = state.players.filter((p) => winnerIds.has(p.id))
            const losers = state.players.filter((p) => !winnerIds.has(p.id))
            for (const winner of winners) {
                for (const loser of losers) {
                    this.spawnPopcornThrow(winner.id, loser.id)
                }
            }
        }

        // Character animations (idle, celebrating, crying)
        for (const visual of this.playerVisuals.values()) {
            const isCelebrating =
                (this.celebratingPlayerId === visual.playerId && now < this.celebrationUntil) ||
                (isFinished && winnerIds.has(visual.playerId))
            const isCrying = isFinished && !winnerIds.has(visual.playerId)

            if (isCelebrating) {
                const bounce = Math.abs(Math.sin(elapsed * 8)) * 0.65
                visual.rig.root.position.y = visual.seatPosition.y + bounce
                visual.rig.leftArm.rotation.z = 2.6 + Math.sin(elapsed * 12) * 0.25
                visual.rig.rightArm.rotation.z = -2.6 - Math.sin(elapsed * 12) * 0.25
                visual.rig.headGroup.rotation.x = 0
                visual.rig.tears.visible = false
                if (isFinished) {
                    visual.rig.root.rotation.y = Math.sin(elapsed * 3) * 0.4
                }
            } else if (isCrying) {
                visual.rig.root.position.y = visual.seatPosition.y
                visual.rig.root.rotation.y = 0
                visual.rig.headGroup.rotation.x = 0.52 + Math.sin(elapsed * 6) * 0.06
                visual.rig.leftArm.rotation.z = 0.2
                visual.rig.rightArm.rotation.z = -0.2
                visual.rig.tears.visible = true
                visual.rig.tears.position.y = -((elapsed * 0.35) % 0.28)
            } else {
                const idleBob = Math.sin(elapsed * 2 + visual.seatPosition.x) * 0.03
                visual.rig.root.position.y = visual.seatPosition.y + idleBob
                visual.rig.root.rotation.y = Math.PI
                visual.rig.headGroup.rotation.x = 0
                visual.rig.leftArm.rotation.z = 0
                visual.rig.rightArm.rotation.z = 0
                visual.rig.tears.visible = false
            }
        }

        // Update popcorn throw arcs
        for (let i = this.projectiles.length - 1; i >= 0; i--) {
            const p = this.projectiles[i]!
            p.progress += delta * p.speed

            if (p.progress < 0) {
                continue
            }

            if (p.progress >= 1) {
                this.scene?.remove(p.mesh)
                this.projectiles.splice(i, 1)
                continue
            }

            const t = p.progress
            p.mesh.position.lerpVectors(p.start, p.end, t)
            p.mesh.position.y += Math.sin(t * Math.PI) * p.peakHeight
            p.mesh.rotation.x += delta * 8
            p.mesh.rotation.z += delta * 6
        }

        // Update popcorn rain
        for (let i = this.rainKernels.length - 1; i >= 0; i--) {
            const k = this.rainKernels[i]!
            k.mesh.position.y -= k.velocityY * delta
            k.mesh.rotation.x += k.spinX * delta
            k.mesh.rotation.z += k.spinZ * delta

            if (k.mesh.position.y < -0.5) {
                this.scene?.remove(k.mesh)
                this.rainKernels.splice(i, 1)
            }
        }
    }

    private loadScreenImage(url: string, blurLevel: BlurLevel): void {
        this.loadedImageUrl = url
        this.loadedImageElement = null
        this.drawLoadingScreen()

        const img = new Image()
        img.crossOrigin = 'anonymous'
        img.onload = (): void => {
            if (this.loadedImageUrl !== url) {
                return
            }
            this.loadedImageElement = img
            this.redrawScreenTexture(blurLevel)
        }
        img.onerror = (): void => {
            if (this.loadedImageUrl !== url) {
                return
            }
            this.drawCinemaStandbyScreen(this.roomCode())
        }
        img.src = url
    }

    private redrawScreenTexture(blurLevel: BlurLevel): void {
        if (!this.screenCtx || !this.screenCanvas || !this.screenTexture) {
            return
        }

        this.lastRenderedBlur = blurLevel
        const ctx = this.screenCtx
        const { width, height } = this.screenCanvas

        ctx.save()
        ctx.filter = 'none'
        ctx.fillStyle = '#090a12'
        ctx.fillRect(0, 0, width, height)

        if (this.loadedImageElement) {
            const img = this.loadedImageElement
            const scale = Math.min(width / img.naturalWidth, height / img.naturalHeight)
            const drawW = img.naturalWidth * scale
            const drawH = img.naturalHeight * scale
            const dx = (width - drawW) / 2
            const dy = (height - drawH) / 2

            if (blurLevel === BlurLevel.HIGH) {
                ctx.filter = 'blur(18px)'
            } else if (blurLevel === BlurLevel.LOW) {
                ctx.filter = 'blur(6px)'
            } else {
                ctx.filter = 'none'
            }

            ctx.drawImage(img, dx, dy, drawW, drawH)
        }

        ctx.restore()
        this.screenTexture.needsUpdate = true
    }

    private drawLoadingScreen(): void {
        if (!this.screenCtx || !this.screenCanvas || !this.screenTexture) {
            return
        }
        const ctx = this.screenCtx
        const { width, height } = this.screenCanvas
        ctx.fillStyle = '#0d0f1d'
        ctx.fillRect(0, 0, width, height)
        ctx.fillStyle = '#fbbf24'
        ctx.font = 'bold 48px sans-serif'
        ctx.textAlign = 'center'
        ctx.fillText('Cargando escena...', width / 2, height / 2)
        this.screenTexture.needsUpdate = true
    }

    private drawCinemaStandbyScreen(code: string): void {
        if (!this.screenCtx || !this.screenCanvas || !this.screenTexture) {
            return
        }
        const ctx = this.screenCtx
        const { width, height } = this.screenCanvas
        ctx.fillStyle = '#111322'
        ctx.fillRect(0, 0, width, height)
        ctx.fillStyle = '#fbbf24'
        ctx.font = 'bold 64px sans-serif'
        ctx.textAlign = 'center'
        ctx.fillText('FUERA DE FOCO', width / 2, height / 2 - 40)
        ctx.fillStyle = '#f8fafc'
        ctx.font = 'bold 42px sans-serif'
        ctx.fillText(`SALA: ${code}`, width / 2, height / 2 + 45)
        this.screenTexture.needsUpdate = true
    }

    private drawGameOverScreen(): void {
        if (!this.screenCtx || !this.screenCanvas || !this.screenTexture) {
            return
        }
        const ctx = this.screenCtx
        const { width, height } = this.screenCanvas
        ctx.fillStyle = '#140c18'
        ctx.fillRect(0, 0, width, height)
        ctx.fillStyle = '#fbbf24'
        ctx.font = 'bold 62px sans-serif'
        ctx.textAlign = 'center'
        ctx.fillText('🏆 ¡FIN DE LA FUNCIÓN! 🏆', width / 2, height / 2 - 30)
        ctx.fillStyle = '#ffffff'
        ctx.font = 'bold 54px sans-serif'
        ctx.fillText(this.winnerNames() || '¡Gracias por jugar!', width / 2, height / 2 + 55)
        this.screenTexture.needsUpdate = true
    }
}
