import { Service, computed, inject, signal } from '@angular/core'
import { environment } from '../../environments/environment'
import { GUEST_SESSION, type AuthSession } from '../models/auth-session'
import { UserRole } from '../models/user-role'
import { AuthStorage } from './auth-storage.service'

@Service()
export class Auth {
    private readonly storage = inject(AuthStorage)
    private readonly sessionState = signal<AuthSession>(this.storage.read())

    public readonly session = this.sessionState.asReadonly()
    public readonly isAuthenticated = computed(() => this.sessionState().authenticated)
    public readonly role = computed(() => this.sessionState().role)
    public readonly isAdmin = computed(
        () => this.isAuthenticated() && this.role() === UserRole.ADMIN,
    )

    public async syncSession(): Promise<AuthSession> {
        try {
            const session = await this.fetchSession()
            this.applySession(session)
            return session
        } catch {
            this.applySession(GUEST_SESSION)
            return GUEST_SESSION
        }
    }

    public async getGoogleAuthUrl(): Promise<string> {
        const response = await fetch(`${environment.apiUrl}/auth/google`)
        if (!response.ok) {
            throw new Error('Failed to get Google auth URL')
        }

        const data = (await response.json()) as { url: string }
        return data.url
    }

    private async fetchSession(): Promise<AuthSession> {
        const response = await fetch(`${environment.apiUrl}/auth/session`, {
            credentials: 'include',
        })
        if (!response.ok) {
            return GUEST_SESSION
        }

        return (await response.json()) as AuthSession
    }

    private applySession(session: AuthSession): void {
        this.sessionState.set(session)

        if (session.authenticated) {
            this.storage.write(session)
        } else {
            this.storage.clear()
        }
    }
}
