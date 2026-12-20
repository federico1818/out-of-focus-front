import { Component } from '@angular/core'
import { RouterOutlet } from '@angular/router'
import { Microphone } from './shared/components/microphone/microphone'

@Component({
    imports: [RouterOutlet, Microphone],
    selector: 'app-root',
    styleUrl: './app.css',
    templateUrl: './app.html',
})

export class App {}