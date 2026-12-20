import { Component, inject, input } from '@angular/core'
import { MicrophoneState } from '../../models/microphone-state'
import { MicrophoneService } from '../../services/microphone.service'

@Component({
    selector: 'app-microphone',
    templateUrl: './microphone.html',
    styleUrl: './microphone.scss',
})

export class Microphone {
    public readonly maxListeningSeconds = input.required<number>()
    
    protected readonly microphoneService = inject(MicrophoneService)

    protected activePointerId: number | null = null
    protected readonly MicrophoneState = MicrophoneState
    protected readonly state = this.microphoneService.state

    protected onPressStart(event: PointerEvent): void {
        if (!this.canStartPress(event)) {
            return
        }

        this.capturePointer(event)
        this.startListening()
    }

    protected onPressEnd(event: PointerEvent): void {
        if (!this.canEndPress(event)) {
            return
        }

        this.releasePointer(event)
        this.stopListening()
    }

    private canStartPress(event: PointerEvent): boolean {
        const isSecondaryMouseButton = event.pointerType === 'mouse' && event.button !== 0
        return !isSecondaryMouseButton && this.state() === MicrophoneState.IDLE
    }

    private canEndPress(event: PointerEvent): boolean {
        return this.activePointerId === null || event.pointerId === this.activePointerId
    }

    private capturePointer(event: PointerEvent): void {
        event.preventDefault()
        this.activePointerId = event.pointerId

        const target = event.currentTarget as HTMLElement | null
        target?.setPointerCapture?.(event.pointerId)
    }

    private releasePointer(event: PointerEvent): void {
        const target = event.currentTarget as HTMLElement | null
        if (target?.hasPointerCapture?.(event.pointerId)) {
            target.releasePointerCapture(event.pointerId)
        }

        this.activePointerId = null
    }

    private startListening(): void {
        void this.microphoneService.startListening({
            maxListeningSeconds: this.maxListeningSeconds(),
        })
    }

    private stopListening(): void {
        void this.microphoneService.stopListening()
    }
}
