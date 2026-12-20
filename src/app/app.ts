import { Component, inject, OnInit, signal } from '@angular/core'
import { RouterOutlet } from '@angular/router'
import { WebSocketService } from './services/websocket.service'

@Component({
    imports: [RouterOutlet],
    selector: 'app-root',
    styleUrl: './app.scss',
    templateUrl: './app.html',
})
export class App implements OnInit {
    private readonly webSocketService = inject(WebSocketService)

    protected readonly title = signal('out-of-focus-front')

    public ngOnInit(): void {
        this.webSocketService.connect()
    }
}
