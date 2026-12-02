'use strict'

const crypto = require('node:crypto')

const db = uniCloud.database()
const dbCmd = db.command
const SESSION_DAYS = 30
const MAX_FAVORITES = 100
const MAX_HISTORY = 30
const MAX_REVIEWS = 30

function ok(data = null) {
	return {
		code: 0,
		data
	}
}

function fail(code, message) {
	return {
		code,
		message
	}
}

function normalizeUsername(value) {
	return String(value || '').trim()
}

function validateUsername(username) {
	return /^[A-Za-z0-9_]{4,20}$/.test(username)
}

function validatePassword(password) {
	return typeof password === 'string' && password.length >= 6 && password.length <= 72
}

function hashPassword(password, salt) {
	return crypto.scryptSync(password, salt, 64).toString('hex')
}

function verifyPassword(password, salt, expectedHash) {
	const actual = Buffer.from(hashPassword(password, salt), 'hex')
	const expected = Buffer.from(String(expectedHash || ''), 'hex')
	return actual.length === expected.length && crypto.timingSafeEqual(actual, expected)
}

function hashToken(token) {
	return crypto.createHash('sha256').update(token).digest('hex')
}

function publicUser(user) {
	return {
		id: String(user._id),
		username: user.username,
		displayName: user.displayName || user.username,
		avatarFileID: user.avatarFileID || '',
		role: user.role || 'user',
		createdAt: user.createdAt || null
	}
}

async function getUserById(userId) {
	if (!userId) return null
	const result = await db.collection('app_users').doc(String(userId)).get()
	return result.data?.[0] || null
}

async function issueSession(userId) {
	const token = crypto.randomBytes(32).toString('hex')
	const expiresAt = Date.now() + SESSION_DAYS * 24 * 60 * 60 * 1000
	await db.collection('user_sessions').add({
		userId: String(userId),
		tokenHash: hashToken(token),
		createdAt: new Date(),
		expiresAt: new Date(expiresAt)
	})
	return {
		token,
		expiresAt
	}
}

async function requireUser(event = {}) {
	const token = String(event.token || '').trim()
	if (!token) {
		throw Object.assign(new Error('请先登录'), { code: 401 })
	}

	const result = await db
		.collection('user_sessions')
		.where({
			tokenHash: hashToken(token),
			expiresAt: dbCmd.gt(new Date())
		})
		.limit(1)
		.get()

	const session = result.data?.[0]
	if (!session) {
		throw Object.assign(new Error('登录已过期，请重新登录'), { code: 401 })
	}

	const user = await getUserById(session.userId)
	if (!user || user.status === 'disabled') {
		throw Object.assign(new Error('账号不可用'), { code: 403 })
	}

	return {
		user,
		sessionId: session._id,
		token
	}
}

function normalizeFavoriteIds(favorites) {
	return [...new Set((favorites || []).map(String).filter(Boolean))].slice(0, MAX_FAVORITES)
}

function normalizeHistory(history) {
	const map = new Map()
	for (const item of history || []) {
		const movieId = typeof item === 'string' ? item : String(item?.movieId || '')
		if (!movieId) continue
		const viewedAt = typeof item === 'object' && item?.viewedAt ? item.viewedAt : Date.now()
		map.set(movieId, viewedAt)
	}
	return [...map.entries()]
		.sort((left, right) => Number(right[1]) - Number(left[1]))
		.slice(0, MAX_HISTORY)
		.map(([movieId, viewedAt]) => ({ movieId, viewedAt }))
}

function normalizeReviews(reviews, username) {
	return (reviews || [])
		.filter((item) => item && String(item.text || '').trim())
		.slice(0, MAX_REVIEWS)
		.map((item) => ({
			movieId: String(item.movieId || ''),
			text: String(item.text).trim().slice(0, 220),
			rating: Math.min(5, Math.max(1, Number(item.rating) || 4)),
			author: username,
			createdAt: new Date(item.createdAt || Date.now()),
			updatedAt: new Date()
		}))
		.filter((item) => item.movieId)
}

async function migrateGuestData(user, guestData = {}) {
	const favorites = normalizeFavoriteIds(guestData.favorites)
	const history = normalizeHistory(guestData.history)
	const reviews = normalizeReviews(guestData.reviews, user.displayName || user.username)

	for (const movieId of favorites) {
		const exists = await db
			.collection('user_favorites')
			.where({
				userId: String(user._id),
				movieId
			})
			.limit(1)
			.get()
		if (!exists.data?.length) {
			await db.collection('user_favorites').add({
				userId: String(user._id),
				movieId,
				createdAt: new Date()
			})
		}
	}

	for (const item of history) {
		await db.collection('user_history').add({
			userId: String(user._id),
			movieId: item.movieId,
			viewedAt: new Date(item.viewedAt)
		})
	}

	for (const review of reviews) {
		await db.collection('user_reviews').add({
			userId: String(user._id),
			...review
		})
	}

	return {
		favorites: favorites.length,
		history: history.length,
		reviews: reviews.length
	}
}

async function register(event) {
	const username = normalizeUsername(event.username)
	const password = String(event.password || '')
	if (!validateUsername(username)) {
		return fail(400, '账号需为 4-20 位字母、数字或下划线')
	}
	if (!validatePassword(password)) {
		return fail(400, '密码长度需为 6-72 位')
	}

	const usernameLower = username.toLowerCase()
	const exists = await db
		.collection('app_users')
		.where({ usernameLower })
		.limit(1)
		.get()
	if (exists.data?.length) {
		return fail(409, '该账号已存在')
	}

	const salt = crypto.randomBytes(16).toString('hex')
	const userRecord = {
		username,
		usernameLower,
		displayName: username,
		passwordHash: hashPassword(password, salt),
		salt,
		avatarFileID: '',
		role: 'user',
		status: 'active',
		createdAt: new Date(),
		lastLoginAt: new Date()
	}
	const created = await db.collection('app_users').add(userRecord)
	const user = {
		...userRecord,
		_id: created.id
	}
	const migration = await migrateGuestData(user, event.guestData || {})
	const session = await issueSession(created.id)
	return ok({
		user: publicUser(user),
		session,
		migration
	})
}

async function login(event) {
	const username = normalizeUsername(event.username)
	const password = String(event.password || '')
	if (!username || !password) {
		return fail(400, '请输入账号和密码')
	}

	const result = await db
		.collection('app_users')
		.where({ usernameLower: username.toLowerCase() })
		.limit(1)
		.get()
	const user = result.data?.[0]
	if (
		!user ||
		user.status === 'disabled' ||
		!verifyPassword(password, user.salt, user.passwordHash)
	) {
		return fail(401, '账号或密码不正确')
	}

	await db.collection('app_users').doc(String(user._id)).update({
		lastLoginAt: new Date()
	})
	const session = await issueSession(user._id)
	return ok({
		user: publicUser(user),
		session
	})
}

async function logout(event) {
	const token = String(event.token || '').trim()
	if (token) {
		await db
			.collection('user_sessions')
			.where({ tokenHash: hashToken(token) })
			.remove()
	}
	return ok()
}

async function profile(event) {
	const { user } = await requireUser(event)
	return ok(publicUser(user))
}

async function updateAvatar(event) {
	const { user } = await requireUser(event)
	const fileID = String(event.fileID || '').trim()
	if (!fileID || fileID.length > 500) {
		return fail(400, '头像文件无效')
	}
	await db.collection('app_users').doc(String(user._id)).update({
		avatarFileID: fileID
	})
	return ok({
		...publicUser(user),
		avatarFileID: fileID
	})
}

async function dashboard(event) {
	const { user } = await requireUser(event)
	const userId = String(user._id)
	const [favorites, history, reviews] = await Promise.all([
		db.collection('user_favorites').where({ userId }).orderBy('createdAt', 'desc').get(),
		db.collection('user_history').where({ userId }).orderBy('viewedAt', 'desc').limit(MAX_HISTORY).get(),
		db.collection('user_reviews').where({ userId }).orderBy('createdAt', 'desc').limit(MAX_REVIEWS).get()
	])
	return ok({
		favorites: favorites.data || [],
		history: history.data || [],
		reviews: reviews.data || []
	})
}

async function toggleFavorite(event) {
	const { user } = await requireUser(event)
	const movieId = String(event.movieId || '').trim()
	if (!movieId) return fail(400, '缺少电影 ID')
	const userId = String(user._id)
	const exists = await db
		.collection('user_favorites')
		.where({ userId, movieId })
		.limit(1)
		.get()
	if (exists.data?.length) {
		await db
			.collection('user_favorites')
			.where({ userId, movieId })
			.remove()
		return ok({ favorite: false })
	}
	await db.collection('user_favorites').add({
		userId,
		movieId,
		createdAt: new Date()
	})
	return ok({ favorite: true })
}

async function recordHistory(event) {
	const { user } = await requireUser(event)
	const movieId = String(event.movieId || '').trim()
	if (!movieId) return fail(400, '缺少电影 ID')
	const userId = String(user._id)
	await db.collection('user_history').where({ userId, movieId }).remove()
	await db.collection('user_history').add({
		userId,
		movieId,
		viewedAt: new Date()
	})
	return ok()
}

async function listReviews(event) {
	const { user } = await requireUser(event)
	const result = await db
		.collection('user_reviews')
		.where({ userId: String(user._id) })
		.orderBy('createdAt', 'desc')
		.limit(MAX_REVIEWS)
		.get()
	return ok(result.data || [])
}

async function addReview(event) {
	const { user } = await requireUser(event)
	const movieId = String(event.movieId || '').trim()
	const text = String(event.text || '').trim()
	const rating = Math.min(5, Math.max(1, Number(event.rating) || 4))
	if (!movieId) return fail(400, '缺少电影 ID')
	if (!text || text.length > 220) return fail(400, '短评长度需为 1-220 字')

	const review = {
		userId: String(user._id),
		movieId,
		author: user.displayName || user.username,
		text,
		rating,
		createdAt: new Date(),
		updatedAt: new Date()
	}
	const created = await db.collection('user_reviews').add(review)
	return ok({
		...review,
		_id: created.id
	})
}

async function deleteReview(event) {
	const { user } = await requireUser(event)
	const reviewId = String(event.reviewId || '').trim()
	if (!reviewId) return fail(400, '缺少短评 ID')
	const result = await db
		.collection('user_reviews')
		.where({
			_id: reviewId,
			userId: String(user._id)
		})
		.remove()
	return ok({ removed: Number(result.deleted || 0) })
}

async function listMovieReviews(event) {
	const movieId = String(event.movieId || '').trim()
	if (!movieId) return fail(400, '缺少电影 ID')
	let viewer = null
	if (event.token) {
		try {
			viewer = (await requireUser(event)).user
		} catch (error) {
			viewer = null
		}
	}
	const result = await db
		.collection('user_reviews')
		.where({ movieId })
		.orderBy('createdAt', 'desc')
		.limit(30)
		.get()
	return ok(
		(result.data || []).map((review) => ({
			...review,
			isMine: Boolean(viewer && String(review.userId) === String(viewer._id))
		}))
	)
}

exports.main = async (event = {}) => {
	try {
		switch (event.action) {
			case 'register':
				return await register(event)
			case 'login':
				return await login(event)
			case 'logout':
				return await logout(event)
			case 'profile':
				return await profile(event)
			case 'updateAvatar':
				return await updateAvatar(event)
			case 'dashboard':
				return await dashboard(event)
			case 'toggleFavorite':
				return await toggleFavorite(event)
			case 'recordHistory':
				return await recordHistory(event)
			case 'listReviews':
				return await listReviews(event)
			case 'addReview':
				return await addReview(event)
			case 'deleteReview':
				return await deleteReview(event)
			case 'listMovieReviews':
				return await listMovieReviews(event)
			default:
				return fail(400, '未知操作')
		}
	} catch (error) {
		console.error('userCenter failed', event.action, error)
		return fail(error.code || 500, error.message || '账号服务暂时不可用')
	}
}
