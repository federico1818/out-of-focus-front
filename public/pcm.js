class PCM extends AudioWorkletProcessor {
    buffer = new Int16Array(1024)
    offset = 0
    process(inputs) {
        for (const n of inputs[0]?.[0] ?? []) {
            this.buffer[this.offset++] = Math.max(-1, Math.min(1, n)) * 32767
            if (this.offset === this.buffer.length) {
                this.port.postMessage(this.buffer)
                this.offset = 0
            }
        }
        return true
    }
}
registerProcessor('pcm', PCM)
