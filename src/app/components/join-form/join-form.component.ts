import { Component, input, output } from '@angular/core'
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms'

@Component({
    imports: [ReactiveFormsModule],
    selector: 'app-join-form',
    styleUrl: './join-form.scss',
    templateUrl: './join-form.component.html',
})
export class JoinFormComponent {
    public readonly errorMessage = input<string | null>(null)
    public readonly loading = input<boolean>(false)
    public readonly submitted = output<string>()

    protected readonly form = new FormGroup({
        code: new FormControl('', {
            nonNullable: true,
            validators: [
                Validators.required,
                Validators.minLength(8),
                Validators.maxLength(8),
                Validators.pattern(/^[a-zA-Z0-9]+$/),
            ],
        }),
    })

    protected onInput(event: Event): void {
        const inputEl = event.target as HTMLInputElement
        const cleaned = inputEl.value.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 8)
        if (cleaned !== this.form.controls.code.value) {
            this.form.controls.code.setValue(cleaned)
        }
    }

    protected onSubmit(): void {
        if (this.form.invalid || this.loading()) {
            this.form.markAllAsTouched()
            return
        }

        this.submitted.emit(this.form.controls.code.value.trim().toUpperCase())
    }
}
