import { Service } from '@angular/core'
import { environment } from '../../environments/environment'

@Service()
export class Auth {
    public async getGoogleAuthUrl(): Promise<string> {
        const response = await fetch(`${environment.apiUrl}/auth/google`)
        if (!response.ok) {
            throw new Error('Failed to get Google auth URL')
        }

        const data = (await response.json()) as { url: string }
        return data.url
    }
}
