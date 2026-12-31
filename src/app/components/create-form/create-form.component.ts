import { Component, output } from '@angular/core'
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms'
import { categories } from '../../core/Room'
@Component({
    selector: 'app-create-form',
    imports: [ReactiveFormsModule],
    templateUrl: './create-form.component.html',
    styleUrl: './create-form.scss',
})
export class CreateFormComponent {
    readonly submitted = output<{ rounds: number; categories: string[] }>()
    readonly choices = Object.entries(categories)
    readonly form = new FormGroup({
        rounds: new FormControl(3, {
            nonNullable: true,
            validators: [
                Validators.required,
                Validators.min(1),
                Validators.max(250),
                Validators.pattern(/^\d+$/),
            ],
        }),
        categories: new FormControl(['movies'], {
            nonNullable: true,
            validators: [Validators.required],
        }),
    })
    toggle(key: string) {
        const c = this.form.controls.categories
        c.setValue(c.value.includes(key) ? c.value.filter((v) => v !== key) : [...c.value, key])
    }
}
