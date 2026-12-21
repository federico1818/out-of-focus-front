import { Component, OnInit, inject, signal } from '@angular/core'
import { Auth } from '../../services/auth.service'

@Component({
    imports: [],
    selector: 'app-admin',
    styleUrl: './admin.scss',
    templateUrl: './admin.component.html',
})

export class AdminComponent implements OnInit {
    private readonly auth = inject(Auth)

    protected readonly url = signal<string | null>(null)

    public async ngOnInit(): Promise<void> {
        const authUrl = await this.auth.getGoogleAuthUrl()
        this.url.set(authUrl)
    }
}
