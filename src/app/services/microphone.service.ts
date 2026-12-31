import { inject, Injectable, OnDestroy, signal } from '@angular/core'
import { Game } from './game.service'

@Injectable()
export class MicrophoneService implements OnDestroy {
    private game = inject(Game)
    private stream?: MediaStream
    private context?: AudioContext
    private generation = 0
    private started = false
    readonly pressed = signal(false)
    async press(event: PointerEvent) {
        if (this.pressed()) return
        const id = ++this.generation
        const target = event.currentTarget as HTMLElement
        target.setPointerCapture(event.pointerId)
        this.pressed.set(true)
        try {
            const context = (this.context = new AudioContext({ sampleRate: 16000 }))
            await context.resume()
            const stream = await navigator.mediaDevices.getUserMedia({ audio: true })
            if (this.generation !== id) {
                stream.getTracks().forEach((t) => t.stop())
                return
            }
            this.stream = stream
            await context.audioWorklet.addModule('/pcm.js')
            if (this.generation !== id) return
            const node = new AudioWorkletNode(context, 'pcm')
            node.port.onmessage = (e) => {
                if (id === this.generation) this.game.socket.emit('audio', e.data)
            }
            this.started = true
            const request = this.game.send('mic')
            context.createMediaStreamSource(stream).connect(node).connect(context.destination)
            await request
            if (this.generation === id && this.game.error()) this.release()
        } catch {
            if (id === this.generation) {
                this.game.error.set('Habilitá el micrófono en HTTPS o pedile los puntos al admin.')
                this.release()
            }
        }
    }
    release() {
        this.generation++
        if (this.started) this.game.socket.emit('stop')
        this.started = false
        this.pressed.set(false)
        this.stream?.getTracks().forEach((t) => t.stop())
        void this.context?.close().catch(() => {})
    }
    ngOnDestroy() {
        this.release()
    }
}
