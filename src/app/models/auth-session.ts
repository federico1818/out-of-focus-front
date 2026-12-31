import { UserRole } from './user-role'

export interface AuthSession {
    authenticated: boolean
    role: UserRole
}

export const GUEST_SESSION: AuthSession = {
    authenticated: false,
    role: UserRole.USER,
}
