import { Injectable, OnDestroy, signal } from '@angular/core';

export const REALTIME_STREAMING_ACTION = 'Transcribir en tiempo real mediante streaming';

export type StreamingStatus = 'idle' | 'connecting' | 'streaming' | 'stopping' | 'error';

interface ServerSpeechMessage {
  type: 'ready' | 'transcript' | 'stopped' | 'error';
  action?: string;
  transcript?: string;
  isFinal?: boolean;
  confidence?: number;
  message?: string;
}

const TARGET_SAMPLE_RATE = 16000;
const STOP_RESPONSE_TIMEOUT_MS = 5000;

@Injectable({
    providedIn: 'root',
})

export class SpeechStreamingService implements OnDestroy {
  public readonly status = signal<StreamingStatus>('idle');
  public readonly isRecording = signal(false);
  public readonly finalTranscript = signal('');
  public readonly interimTranscript = signal('');
  public readonly errorMessage = signal<string | null>(null);
  public readonly lastSentAction = signal<string | null>(null);

  private socket: WebSocket | null = null;
  private mediaStream: MediaStream | null = null;
  private audioContext: AudioContext | null = null;
  private sourceNode: MediaStreamAudioSourceNode | null = null;
  private processorNode: ScriptProcessorNode | null = null;
  private streamReady = false;
  private abortRequested = false;
  private stopTimeoutId: ReturnType<typeof setTimeout> | null = null;

  public async startStreaming(): Promise<void> {
    if (
      this.isRecording() ||
      this.status() === 'connecting' ||
      this.status() === 'stopping'
    ) {
      return;
    }

    this.abortRequested = false;
    this.clearStopTimeout();
    this.errorMessage.set(null);
    this.interimTranscript.set('');
    this.status.set('connecting');

    if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia) {
      this.fail('Tu navegador no soporta captura de audio desde el micrófono.');
      return;
    }

    try {
      this.mediaStream = await navigator.mediaDevices.getUserMedia({
        audio: {
          channelCount: 1,
          echoCancellation: true,
          noiseSuppression: true,
        },
      });
    } catch {
      if (this.abortRequested) {
        this.cleanup();
        this.status.set('idle');
        return;
      }
      this.fail('No se pudo acceder al micrófono. Verifica los permisos del navegador.');
      return;
    }

    if (this.abortRequested) {
      this.cleanup();
      this.status.set('idle');
      return;
    }

    const wsUrl = this.resolveDefaultWsUrl();

    try {
      this.socket = new WebSocket(wsUrl);
      this.socket.binaryType = 'arraybuffer';
    } catch {
      this.cleanup();
      this.fail('No se pudo abrir la conexión de streaming con el servidor.');
      return;
    }

    this.socket.onopen = () => {
      if (this.abortRequested) {
        this.cleanup();
        this.status.set('idle');
        return;
      }

      const startPayload = {
        type: 'start',
        action: REALTIME_STREAMING_ACTION,
        config: {
          sampleRateHertz: TARGET_SAMPLE_RATE,
        },
      };

      this.lastSentAction.set(REALTIME_STREAMING_ACTION);
      this.socket?.send(JSON.stringify(startPayload));
    };

    this.socket.onmessage = (event: MessageEvent) => {
      if (typeof event.data !== 'string') {
        return;
      }

      let message: ServerSpeechMessage;
      try {
        message = JSON.parse(event.data) as ServerSpeechMessage;
      } catch {
        return;
      }

      this.handleServerMessage(message);
    };

    this.socket.onerror = () => {
      this.fail('Error de conexión con el servidor de transcripción.');
    };

    this.socket.onclose = () => {
      if (
        this.isRecording() ||
        this.status() === 'connecting' ||
        this.status() === 'stopping'
      ) {
        this.cleanup();
        if (this.status() !== 'error') {
          this.status.set('idle');
        }
      }
    };
  }

  public stopStreaming(): void {
    const currentStatus = this.status();
    if (currentStatus === 'idle' || currentStatus === 'stopping' || currentStatus === 'error') {
      return;
    }

    this.stopAudioCapture();

    if (this.socket && this.socket.readyState === WebSocket.OPEN) {
      this.status.set('stopping');
      this.socket.send(JSON.stringify({ type: 'stop' }));
      this.clearStopTimeout();
      this.stopTimeoutId = setTimeout(() => {
        if (this.status() === 'stopping') {
          this.cleanup();
          this.status.set('idle');
        }
      }, STOP_RESPONSE_TIMEOUT_MS);
      return;
    }

    this.abortRequested = true;
    this.cleanup();
    this.status.set('idle');
  }

  public clearTranscript(): void {
    this.finalTranscript.set('');
    this.interimTranscript.set('');
    this.errorMessage.set(null);
  }

  public ngOnDestroy(): void {
    this.cleanup();
  }

  private handleServerMessage(message: ServerSpeechMessage): void {
    switch (message.type) {
      case 'ready':
        if (this.status() !== 'connecting') {
          return;
        }
        this.streamReady = true;
        this.isRecording.set(true);
        this.status.set('streaming');
        this.startAudioCapture();
        break;

      case 'transcript':
        if (!message.transcript) {
          return;
        }
        if (message.isFinal) {
          this.finalTranscript.update((prev) =>
            prev.length > 0 ? `${prev} ${message.transcript}` : message.transcript!,
          );
          this.interimTranscript.set('');
        } else {
          this.interimTranscript.set(message.transcript);
        }
        break;

      case 'stopped':
        this.cleanup();
        this.status.set('idle');
        break;

      case 'error':
        this.fail(message.message ?? 'Error durante la transcripción en tiempo real.');
        break;
    }
  }

  private startAudioCapture(): void {
    if (!this.mediaStream) {
      return;
    }

    const AudioCtx = window.AudioContext;
    this.audioContext = new AudioCtx();
    const inputSampleRate = this.audioContext.sampleRate;

    this.sourceNode = this.audioContext.createMediaStreamSource(this.mediaStream);
    this.processorNode = this.audioContext.createScriptProcessor(4096, 1, 1);

    this.processorNode.onaudioprocess = (event: AudioProcessingEvent) => {
      if (!this.streamReady || !this.socket || this.socket.readyState !== WebSocket.OPEN) {
        return;
      }

      const inputData = event.inputBuffer.getChannelData(0);
      const pcm16 = this.downsampleToPcm16(inputData, inputSampleRate, TARGET_SAMPLE_RATE);
      if (pcm16.byteLength > 0) {
        this.socket.send(pcm16);
      }
    };

    this.sourceNode.connect(this.processorNode);
    this.processorNode.connect(this.audioContext.destination);
  }

  private downsampleToPcm16(
    input: Float32Array,
    inputSampleRate: number,
    targetSampleRate: number,
  ): Int16Array<ArrayBuffer> {
    if (inputSampleRate === targetSampleRate) {
      return this.floatTo16BitPcm(input);
    }

    const ratio = inputSampleRate / targetSampleRate;
    const outputLength = Math.floor(input.length / ratio);
    const result = new Int16Array(outputLength);

    let offsetResult = 0;
    let offsetBuffer = 0;

    while (offsetResult < outputLength) {
      const nextOffsetBuffer = Math.round((offsetResult + 1) * ratio);
      let sum = 0;
      let count = 0;

      for (let i = offsetBuffer; i < nextOffsetBuffer && i < input.length; i++) {
        sum += input[i] ?? 0;
        count += 1;
      }

      const sample = count > 0 ? sum / count : 0;
      const clamped = Math.max(-1, Math.min(1, sample));
      result[offsetResult] = clamped < 0 ? clamped * 0x8000 : clamped * 0x7fff;

      offsetResult += 1;
      offsetBuffer = nextOffsetBuffer;
    }

    return result;
  }

  private floatTo16BitPcm(input: Float32Array): Int16Array<ArrayBuffer> {
    const output = new Int16Array(input.length);
    for (let i = 0; i < input.length; i++) {
      const clamped = Math.max(-1, Math.min(1, input[i] ?? 0));
      output[i] = clamped < 0 ? clamped * 0x8000 : clamped * 0x7fff;
    }
    return output;
  }

  private resolveDefaultWsUrl(): string {
    if (typeof window !== 'undefined' && window.location.protocol === 'https:') {
      return `wss://${window.location.hostname}:3000/ws/speech`;
    }
    return 'ws://localhost:3000/ws/speech';
  }

  private fail(message: string): void {
    this.cleanup();
    this.errorMessage.set(message);
    this.status.set('error');
  }

  private clearStopTimeout(): void {
    if (this.stopTimeoutId !== null) {
      clearTimeout(this.stopTimeoutId);
      this.stopTimeoutId = null;
    }
  }

  private stopAudioCapture(): void {
    this.streamReady = false;
    this.isRecording.set(false);

    if (this.processorNode) {
      this.processorNode.disconnect();
      this.processorNode.onaudioprocess = null;
      this.processorNode = null;
    }

    if (this.sourceNode) {
      this.sourceNode.disconnect();
      this.sourceNode = null;
    }

    if (this.audioContext) {
      void this.audioContext.close();
      this.audioContext = null;
    }

    if (this.mediaStream) {
      for (const track of this.mediaStream.getTracks()) {
        track.stop();
      }
      this.mediaStream = null;
    }
  }

  private cleanup(): void {
    this.clearStopTimeout();
    this.stopAudioCapture();

    if (this.socket) {
      this.socket.onopen = null;
      this.socket.onmessage = null;
      this.socket.onerror = null;
      this.socket.onclose = null;
      if (
        this.socket.readyState === WebSocket.OPEN ||
        this.socket.readyState === WebSocket.CONNECTING
      ) {
        this.socket.close();
      }
      this.socket = null;
    }
  }
}
