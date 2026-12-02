import { reactive } from 'vue'
import { callUserCenter } from '@/services/cloud'
import { clearGuestLibrary } from '@/utils/storage'

const AUTH_KEY = 'screenclub_auth_session'

function readStoredSession() {
	try {
		const value = uni.getStorageSync(AUTH_KEY)
		if (!value || typeof value !== 'object') return null
		if (value.expiresAt && Number(value.expiresAt) <= Date.now()) return null
		if (!value.token || !value.user) return null
		return value
	} catch (error) {
		return null
	}
}

function persistSession(session) {
	try {
		if (session?.token && session?.user) {
			uni.setStorageSync(AUTH_KEY, session)
		} else {
			uni.removeStorageSync(AUTH_KEY)
		}
	} catch (error) {
		console.warn('Auth storage write failed', error)
	}
}

const stored = readStoredSession()

export const accountState = reactive({
	ready: false,
	user: stored?.user || null,
	token: stored?.token || '',
	expiresAt: stored?.expiresAt || 0
})

export function isLoggedIn() {
	return Boolean(accountState.token && accountState.user)
}

function applySession(session) {
	accountState.user = session?.user || null
	accountState.token = session?.token || ''
	accountState.expiresAt = Number(session?.expiresAt || 0)
	accountState.ready = true
	persistSession(
		session?.token && session?.user
			? {
					token: session.token,
					user: session.user,
					expiresAt: session.expiresAt
				}
			: null
	)
}

export function clearAccountSession() {
	applySession(null)
}

export async function initializeAccount(force = false) {
	if (accountState.ready && !force) return accountState.user
	const storedSession = readStoredSession()
	if (!storedSession?.token) {
		applySession(null)
		return null
	}

	accountState.token = storedSession.token
	accountState.user = storedSession.user
	accountState.expiresAt = Number(storedSession.expiresAt || 0)
	try {
		const user = await callUserCenter('profile', {}, storedSession.token)
		applySession({
			token: storedSession.token,
			user,
			expiresAt: storedSession.expiresAt
		})
	} catch (error) {
		console.warn('Saved account session is no longer valid', error)
		clearAccountSession()
	}
	accountState.ready = true
	return accountState.user
}

export async function registerAccount(username, password, guestData = {}) {
	const result = await callUserCenter('register', {
		username,
		password,
		guestData
	})
	applySession({
		...result.session,
		user: result.user
	})
	clearGuestLibrary()
	return result
}

export async function loginAccount(username, password) {
	const result = await callUserCenter('login', {
		username,
		password
	})
	applySession({
		...result.session,
		user: result.user
	})
	return result
}

export async function logoutAccount() {
	const token = accountState.token
	try {
		if (token) await callUserCenter('logout', {}, token)
	} finally {
		clearAccountSession()
	}
}

export async function updateAccountAvatar(fileID) {
	if (!isLoggedIn()) throw new Error('请先登录')
	const user = await callUserCenter(
		'updateAvatar',
		{
			fileID
		},
		accountState.token
	)
	accountState.user = user
	persistSession({
		token: accountState.token,
		user,
		expiresAt: accountState.expiresAt
	})
	return user
}
