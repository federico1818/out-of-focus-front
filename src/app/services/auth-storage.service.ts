import { Service } from '@angular/core'
import { GUEST_SESSION, type AuthSession } from '../models/auth-session'
import { UserRole } from '../models/user-role'

const STORAGE_KEY = 'auth_session'

@Service()
export class AuthStorage {
    public read(): AuthSession {
        const raw = localStorage.getItem(STORAGE_KEY)
        if (!raw) {
            return GUEST_SESSION
        }

        return this.parse(raw)
    }

    public write(session: AuthSession): void {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(session))
    }

    public clear(): void {
        localStorage.removeItem(STORAGE_KEY)
    }

    private parse(raw: string): AuthSession {
        try {
            const data = JSON.parse(raw) as Record<string, unknown>
            return this.normalize(data)
        } catch {
            this.clear()
            return GUEST_SESSION
        }
    }

    private normalize(data: Record<string, unknown>): AuthSession {
        const authenticated = data['authenticated'] === true
        const role = this.isValidRole(data['role']) ? data['role'] : UserRole.USER

        if (!authenticated) {
            return GUEST_SESSION
        }

        return { authenticated: true, role }
    }

    private isValidRole(value: unknown): value is UserRole {
        return value === UserRole.ADMIN || value === UserRole.USER
    }
}
