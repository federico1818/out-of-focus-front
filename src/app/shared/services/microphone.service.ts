import { Injectable, OnDestroy, computed, effect, inject, signal } from '@angular/core'
import { MicrophoneState } from '../models/microphone-state'
import { SpeechStreamingService } from './speech-streaming.service'

export const DEFAULT_MAX_LISTENING_SECONDS = 20

export interface MicrophoneStartOptions {
    maxListeningSeconds?: number
}

@Injectable({
    providedIn: 'root',
})

export class MicrophoneService implements OnDestroy {
    public readonly maxListeningSeconds = signal<number>(DEFAULT_MAX_LISTENING_SECONDS)
    
    private readonly speechStreamingService = inject(SpeechStreamingService)
    private maxDurationTimerId: ReturnType<typeof setTimeout> | null = null

    public readonly state = computed<MicrophoneState>(() => {
        switch (this.speechStreamingService.status()) {
            case 'connecting':
            case 'streaming':
                return MicrophoneState.LISTENING
            case 'stopping':
                return MicrophoneState.PROCESSING
            default:
                return MicrophoneState.IDLE
        }
    })

    public readonly finalTranscript = this.speechStreamingService.finalTranscript.asReadonly()
    public readonly interimTranscript = this.speechStreamingService.interimTranscript.asReadonly()
    public readonly errorMessage = this.speechStreamingService.errorMessage.asReadonly()

    public readonly transcript = computed<string>(() =>
        [this.finalTranscript(), this.interimTranscript()]
            .filter((part) => part.length > 0)
            .join(' '),
    )

    public constructor() {
        effect(() => {
            if (this.state() !== MicrophoneState.LISTENING) {
                this.clearMaxDurationTimer()
            }
        })
    }

    public setMaxListeningSeconds(seconds: number): void {
        if (!Number.isFinite(seconds) || seconds <= 0) {
            return
        }
        this.maxListeningSeconds.set(seconds)
    }

    public async startListening(options?: MicrophoneStartOptions): Promise<void> {
        if (this.state() !== MicrophoneState.IDLE) {
            return
        }

        const customMax = options?.maxListeningSeconds
        const effectiveMaxSeconds =
            customMax !== undefined && Number.isFinite(customMax) && customMax > 0
                ? customMax
                : this.maxListeningSeconds()

        this.startMaxDurationTimer(effectiveMaxSeconds)

        await this.speechStreamingService.startStreaming()

        if (this.state() !== MicrophoneState.LISTENING) {
            this.clearMaxDurationTimer()
        }
    }

    public stopListening(): void {
        this.clearMaxDurationTimer()
        if (this.state() !== MicrophoneState.LISTENING) {
            return
        }
        this.speechStreamingService.stopStreaming()
    }

    public clearTranscript(): void {
        this.speechStreamingService.clearTranscript()
    }

    public ngOnDestroy(): void {
        this.clearMaxDurationTimer()
    }

    private startMaxDurationTimer(seconds: number): void {
        this.clearMaxDurationTimer()
        this.maxDurationTimerId = setTimeout(() => {
            this.stopListening()
        }, seconds * 1000)
    }

    private clearMaxDurationTimer(): void {
        if (this.maxDurationTimerId !== null) {
            clearTimeout(this.maxDurationTimerId)
            this.maxDurationTimerId = null
        }
    }
}
