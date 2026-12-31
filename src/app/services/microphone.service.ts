import { Injectable, OnDestroy, inject, signal } from '@angular/core'
import { MicrophoneState } from '../models/microphone-state'
import { WebSocketService } from './websocket.service'

const TARGET_SAMPLE_RATE = 16000

@Injectable({
    providedIn: 'root',
})
export class MicrophoneService implements OnDestroy {
    private readonly webSocket = inject(WebSocketService)
    private readonly micState = signal<MicrophoneState>(MicrophoneState.IDLE)
    private readonly errorMessage = signal<string | null>(null)

    private mediaStream: MediaStream | null = null
    private audioContext: AudioContext | null = null
    private sourceNode: MediaStreamAudioSourceNode | null = null
    private processorNode: ScriptProcessorNode | null = null
    private activeRoomCode: string | null = null

    public readonly state = this.micState.asReadonly()
    public readonly error = this.errorMessage.asReadonly()

    public async startRecording(roomCode: string): Promise<void> {
        if (this.micState() === MicrophoneState.LISTENING) {
            return
        }

        this.errorMessage.set(null)
        this.activeRoomCode = roomCode

        try {
            this.mediaStream = await navigator.mediaDevices.getUserMedia({
                audio: {
                    channelCount: 1,
                    echoCancellation: true,
                    noiseSuppression: true,
                    autoGainControl: true,
                },
            })

            const AudioCtx = window.AudioContext
            this.audioContext = new AudioCtx()
            const inputSampleRate = this.audioContext.sampleRate

            await this.webSocket.request<{ started: boolean }>('audio.start', {
                code: roomCode,
                sampleRate: TARGET_SAMPLE_RATE,
            })

            this.sourceNode = this.audioContext.createMediaStreamSource(this.mediaStream)
            this.processorNode = this.audioContext.createScriptProcessor(4096, 1, 1)

            this.processorNode.onaudioprocess = (event: AudioProcessingEvent): void => {
                if (this.micState() !== MicrophoneState.LISTENING) {
                    return
                }

                const channelData = event.inputBuffer.getChannelData(0)
                const pcm16 = this.downsampleToInt16(channelData, inputSampleRate, TARGET_SAMPLE_RATE)
                this.webSocket.emit('audio.chunk', pcm16.buffer)
            }

            this.sourceNode.connect(this.processorNode)
            this.processorNode.connect(this.audioContext.destination)
            this.micState.set(MicrophoneState.LISTENING)
        } catch (error) {
            this.cleanupAudio()
            this.micState.set(MicrophoneState.ERROR)
            this.errorMessage.set(
                error instanceof Error ? error.message : 'No se pudo acceder al micrófono',
            )
        }
    }

    public stopRecording(): void {
        if (this.micState() !== MicrophoneState.LISTENING) {
            return
        }

        const roomCode = this.activeRoomCode
        this.micState.set(MicrophoneState.PROCESSING)
        this.cleanupAudio()

        if (roomCode) {
            this.webSocket.emit('audio.stop', { code: roomCode })
        }

        setTimeout(() => {
            if (this.micState() === MicrophoneState.PROCESSING) {
                this.micState.set(MicrophoneState.IDLE)
            }
        }, 1200)
    }

    public reset(): void {
        this.cleanupAudio()
        this.micState.set(MicrophoneState.IDLE)
        this.errorMessage.set(null)
        this.activeRoomCode = null
    }

    public ngOnDestroy(): void {
        this.cleanupAudio()
    }

    private cleanupAudio(): void {
        if (this.processorNode) {
            this.processorNode.disconnect()
            this.processorNode.onaudioprocess = null
            this.processorNode = null
        }

        if (this.sourceNode) {
            this.sourceNode.disconnect()
            this.sourceNode = null
        }

        if (this.audioContext) {
            void this.audioContext.close()
            this.audioContext = null
        }

        if (this.mediaStream) {
            for (const track of this.mediaStream.getTracks()) {
                track.stop()
            }
            this.mediaStream = null
        }
    }

    private downsampleToInt16(
        buffer: Float32Array,
        inputRate: number,
        outputRate: number,
    ): Int16Array {
        if (inputRate === outputRate) {
            const output = new Int16Array(buffer.length)
            for (let i = 0; i < buffer.length; i++) {
                const s = Math.max(-1, Math.min(1, buffer[i] ?? 0))
                output[i] = s < 0 ? s * 0x8000 : s * 0x7fff
            }
            return output
        }

        const ratio = inputRate / outputRate
        const newLength = Math.round(buffer.length / ratio)
        const result = new Int16Array(newLength)
        let offsetResult = 0
        let offsetBuffer = 0

        while (offsetResult < result.length) {
            const nextOffsetBuffer = Math.round((offsetResult + 1) * ratio)
            let accum = 0
            let count = 0
            for (let i = offsetBuffer; i < nextOffsetBuffer && i < buffer.length; i++) {
                accum += buffer[i] ?? 0
                count++
            }
            const sample = count > 0 ? Math.max(-1, Math.min(1, accum / count)) : 0
            result[offsetResult] = sample < 0 ? sample * 0x8000 : sample * 0x7fff
            offsetResult++
            offsetBuffer = nextOffsetBuffer
        }

        return result
    }
}
