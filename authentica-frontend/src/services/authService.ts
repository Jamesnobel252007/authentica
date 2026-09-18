import type { AuthUser } from '@/types'

const API_BASE_URL =
  import.meta.env.VITE_API_BASE_URL || 'http://localhost:5000/api'

export interface LoginInput {
  email: string
  password: string
}

interface LoginResponse {
  success: boolean
  token: string
  user: AuthUser
  message?: string
}

export async function login({
  email,
  password,
}: LoginInput): Promise<AuthUser> {
  if (!email.includes('@')) {
    throw new Error('Enter a valid work email address.')
  }

  if (!password) {
    throw new Error('Enter your password.')
  }

  const response = await fetch(`${API_BASE_URL}/auth/login`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      email: email.trim(),
      password,
    }),
  })

  let data: LoginResponse

  try {
    data = await response.json()
  } catch {
    throw new Error('Unable to connect to the authentication server.')
  }

  if (!response.ok || !data.success) {
    throw new Error(data.message || 'Invalid email or password.')
  }

  localStorage.setItem('authToken', data.token)
  localStorage.setItem('authUser', JSON.stringify(data.user))

  return data.user
}

export function logout(): void {
  localStorage.removeItem('authToken')
  localStorage.removeItem('authUser')
}

export function getStoredUser(): AuthUser | null {
  const storedUser = localStorage.getItem('authUser')

  if (!storedUser) {
    return null
  }

  try {
    return JSON.parse(storedUser) as AuthUser
  } catch {
    localStorage.removeItem('authUser')
    return null
  }
}

export function getAuthToken(): string | null {
  return localStorage.getItem('authToken')
}

export async function requestPasswordReset(
  email: string,
): Promise<{ sent: boolean }> {
  // Password reset backend is not implemented yet.
  // Keep the UI flow without pretending an email was actually sent.
  if (!email) {
    throw new Error('Enter your email address first.')
  }

  throw new Error('Password reset is not available yet.')
}