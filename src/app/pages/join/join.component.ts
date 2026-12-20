import { Component } from '@angular/core'
import { JoinFormComponent } from '../../components/join-form/join-form.component'

@Component({
    imports: [JoinFormComponent],
    selector: 'app-join',
    styleUrl: './join.scss',
    templateUrl: './join.component.html',
})

export class JoinComponent {
    protected onSubmit(code: string): void {
        void code
    }
}
