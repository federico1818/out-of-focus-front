import {
    AfterViewInit,
    Component,
    ElementRef,
    OnDestroy,
    viewChild,
    inject,
    signal,
} from '@angular/core'
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms'
import { Game } from '../../services/game.service'
import { colors, dispose, mascot, Studio } from '../../core/studio'
@Component({
    selector: 'app-player-form',
    imports: [ReactiveFormsModule],
    templateUrl: './player-form.component.html',
    styleUrl: './player-form.scss',
})
export class PlayerFormComponent implements AfterViewInit, OnDestroy {
    readonly g = inject(Game)
    readonly colors = colors
    readonly avatar = signal(0)
    readonly form = new FormGroup({
        name: new FormControl('', {
            nonNullable: true,
            validators: [Validators.pattern(/^\p{L}[\p{L}0-9 _-]{0,13}$/u), Validators.required],
        }),
    })
    private canvas = viewChild.required<ElementRef<HTMLCanvasElement>>('preview')
    private studio?: Studio
    used(id: number) {
        return this.g.room()?.players.some((p) => p.avatar === id)
    }
    move(step: number) {
        for (let i = 1; i <= 20; i++) {
            const id = (this.avatar() + step * i + 20) % 20
            if (!this.used(id)) {
                this.avatar.set(id)
                break
            }
        }
    }
    ngAfterViewInit() {
        if (this.used(0)) this.move(1)
        const studio = (this.studio = new Studio(this.canvas().nativeElement))
        let id = -1
        let model: ReturnType<typeof mascot>
        studio.loop((t) => {
            if (id !== this.avatar()) {
                if (model) dispose(model)
                id = this.avatar()
                model = mascot(id)
                model.scale.setScalar(24)
                studio.scene.add(model)
            }
            model.position.y = Math.sin(3 * t) * 1.2
            model.rotation.y = 0.43 * Math.sin(2 * t)
        })
    }
    async submit() {
        if (this.form.invalid) return
        const p = await this.g.send<{ id: string; token: string }>('join', {
            name: this.form.controls.name.value,
            avatar: this.avatar(),
        })
        if (p) {
            sessionStorage.setItem(this.g.code, p.token)
            this.g.me.set(p.id)
        }
    }
    ngOnDestroy() {
        this.studio?.destroy()
    }
}
