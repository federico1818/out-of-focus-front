import { Component, output } from '@angular/core'
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms'

@Component({
    imports: [ReactiveFormsModule],
    selector: 'app-join-form',
    styleUrl: './join-form.scss',
    templateUrl: './join-form.component.html',
})

export class JoinFormComponent {
    public readonly joinSubmit = output<string>()

    protected readonly form = new FormGroup({
        roomCode: new FormControl('', {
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

        this.joinSubmit.emit(this.form.controls.roomCode.value)
    }
}
