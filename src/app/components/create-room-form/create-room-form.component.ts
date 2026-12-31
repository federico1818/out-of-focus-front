import { Component, input, output } from '@angular/core'
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms'
import { CATEGORY_OPTIONS, Category } from '../../models/category'
import type { CreateRoomPayload } from '../../services/room.service'

@Component({
    imports: [ReactiveFormsModule],
    selector: 'app-create-room-form',
    styleUrl: './create-room-form.scss',
    templateUrl: './create-room-form.component.html',
})
export class CreateRoomFormComponent {
    public readonly loading = input<boolean>(false)
    public readonly submitted = output<CreateRoomPayload>()

    protected readonly categories = CATEGORY_OPTIONS

    protected readonly form = new FormGroup({
        rounds: new FormControl<number>(3, {
            nonNullable: true,
            validators: [
                Validators.required,
                Validators.min(1),
                Validators.max(30),
            ],
        }),
        category: new FormControl<Category>(Category.MOVIES, {
            nonNullable: true,
            validators: [Validators.required],
        }),
    })

    protected selectCategory(category: Category): void {
        this.form.controls.category.setValue(category)
    }

    protected onSubmit(): void {
        if (this.form.invalid || this.loading()) {
            this.form.markAllAsTouched()
            return
        }

        const raw = this.form.getRawValue()
        this.submitted.emit({
            rounds: Number(raw.rounds),
            category: raw.category,
        })
    }
}
