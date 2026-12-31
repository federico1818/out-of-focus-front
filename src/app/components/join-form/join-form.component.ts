import { Component, input, output } from '@angular/core'
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms'

@Component({
    imports: [ReactiveFormsModule],
    selector: 'app-join-form',
    styleUrl: './join-form.scss',
    templateUrl: './join-form.component.html',
})
export class JoinFormComponent {
    readonly error = input('')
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

    protected onSubmit(): void {
        if (this.form.invalid) {
            this.form.markAllAsTouched()
            return
        }

        this.submitted.emit(this.form.controls.code.value)
    }
}
