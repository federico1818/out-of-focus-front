import { Component, inject, viewChild, ElementRef, AfterViewInit, OnDestroy } from '@angular/core'
import { Game } from '../../services/game.service'
import { Cinema, position } from '../../core/cinema'
@Component({
    selector: 'app-theater',
    templateUrl: './theater.component.html',
    styleUrl: './theater.scss',
    providers: [Game],
    host: { '(window:resize)': 'resize()' },
})
export class TheaterComponent implements AfterViewInit, OnDestroy {
    readonly g = inject(Game)
    private canvas = viewChild.required<ElementRef<HTMLCanvasElement>>('screen')
    private cinema?: Cinema
    readonly pos = position
    ngAfterViewInit() {
        this.cinema = new Cinema(this.canvas().nativeElement, () => this.g.room())
        this.g.socket.connect()
        this.g.socket.on<ArrayBuffer>('picture', (data) => this.cinema?.picture(data))
        this.g.socket.on<{ from: string; target: string }>('pop', (e) =>
            this.cinema?.pop(e.from, e.target),
        )
        this.g.listen(true)
    }
    resize() {
        this.cinema?.resize()
    }
    ngOnDestroy() {
        this.cinema?.destroy()
    }
}
