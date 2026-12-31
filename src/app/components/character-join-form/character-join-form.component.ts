import { Component, input, output } from '@angular/core'
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms'

@Component({
    imports: [ReactiveFormsModule],
    selector: 'app-character-join-form',
    styleUrl: './character-join-form.scss',
    templateUrl: './character-join-form.component.html',
})
export class CharacterJoinFormComponent {
    public readonly loading = input<boolean>(false)
    public readonly errorMessage = input<string | null>(null)
    public readonly submitted = output<string>()

    protected readonly form = new FormGroup({
        nickname: new FormControl('', {
            nonNullable: true,
            validators: [
                Validators.required,
                Validators.minLength(2),
                Validators.maxLength(20),
            ],
        }),
    })

    protected onSubmit(): void {
        if (this.form.invalid || this.loading()) {
            this.form.markAllAsTouched()
            return
        }

        this.submitted.emit(this.form.controls.nickname.value.trim())
    }
}
