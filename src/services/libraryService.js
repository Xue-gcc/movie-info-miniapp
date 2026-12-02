import { accountState, isLoggedIn } from '@/services/accountService'
import { callUserCenter } from '@/services/cloud'
import {
	addReview as addGuestReview,
	clearGuestLibrary,
	deleteReview as deleteGuestReview,
	getFavoriteIds as getGuestFavoriteIds,
	getHistory as getGuestHistory,
	getReviews as getGuestReviews,
	getReviewsByMovie as getGuestReviewsByMovie,
	isFavorite as isGuestFavorite,
	recordHistory as recordGuestHistory,
	toggleFavorite as toggleGuestFavorite
} from '@/utils/storage'

let cacheOwner = ''
let libraryCache = {
	favorites: [],
	history: [],
	reviews: []
}

function ownerKey() {
	return isLoggedIn() ? `user:${accountState.user.id}` : 'guest'
}

function invalidateCache() {
	cacheOwner = ''
}

function normalizeCloudReview(review) {
	return {
		id: String(review._id || review.id),
		movieId: String(review.movieId),
		text: review.text,
		rating: Number(review.rating || 4),
		author: review.author || '银幕用户',
		createdAt: review.createdAt,
		date: review.createdAt,
		isMine: Boolean(review.isMine)
	}
}

function normalizeDashboard(data = {}) {
	return {
		favorites: (data.favorites || []).map((item) => String(item.movieId)),
		history: (data.history || []).map((item) => ({
			movieId: String(item.movieId),
			viewedAt: item.viewedAt
		})),
		reviews: (data.reviews || []).map(normalizeCloudReview)
	}
}

function getGuestSnapshot() {
	return {
		favorites: getGuestFavoriteIds(),
		history: getGuestHistory(),
		reviews: getGuestReviews()
	}
}

async function loadCloudLibrary(force = false) {
	const currentOwner = ownerKey()
	if (!force && cacheOwner === currentOwner) return libraryCache
	const data = await callUserCenter('dashboard', {}, accountState.token)
	libraryCache = normalizeDashboard(data)
	cacheOwner = currentOwner
	return libraryCache
}

export async function loadLibrarySnapshot(force = false) {
	if (isLoggedIn()) return loadCloudLibrary(force)
	libraryCache = getGuestSnapshot()
	cacheOwner = ownerKey()
	return libraryCache
}

export async function getFavoriteIds(force = false) {
	return (await loadLibrarySnapshot(force)).favorites
}

export async function isFavorite(movieId) {
	const favorites = await getFavoriteIds()
	return favorites.some((id) => String(id) === String(movieId))
}

export async function toggleFavorite(movieId) {
	const id = String(movieId)
	if (!isLoggedIn()) {
		const added = toggleGuestFavorite(id)
		invalidateCache()
		return added
	}
	const result = await callUserCenter(
		'toggleFavorite',
		{
			movieId: id
		},
		accountState.token
	)
	invalidateCache()
	return Boolean(result.favorite)
}

export async function recordHistory(movieId) {
	const id = String(movieId)
	if (!isLoggedIn()) {
		recordGuestHistory(id)
		invalidateCache()
		return
	}
	await callUserCenter(
		'recordHistory',
		{
			movieId: id
		},
		accountState.token
	)
	invalidateCache()
}

export async function getHistory() {
	return (await loadLibrarySnapshot()).history
}

export async function getReviews() {
	return (await loadLibrarySnapshot()).reviews
}

export async function getReviewsByMovie(movieId) {
	const reviews = await getReviews()
	return reviews.filter((item) => String(item.movieId) === String(movieId))
}

export async function getMovieReviews(movieId) {
	if (!isLoggedIn()) {
		return getGuestReviewsByMovie(movieId)
	}
	const reviews = await callUserCenter(
		'listMovieReviews',
		{
			movieId: String(movieId)
		},
		accountState.token
	)
	return (reviews || []).map(normalizeCloudReview)
}

export async function addReview(movieId, text, rating = 4) {
	const content = String(text || '').trim()
	if (!content) return false
	if (!isLoggedIn()) {
		const created = addGuestReview(movieId, content, rating)
		invalidateCache()
		return created
	}
	await callUserCenter(
		'addReview',
		{
			movieId: String(movieId),
			text: content,
			rating: Number(rating) || 4
		},
		accountState.token
	)
	invalidateCache()
	return true
}

export async function deleteReview(reviewId) {
	if (!isLoggedIn()) {
		deleteGuestReview(reviewId)
		invalidateCache()
		return
	}
	await callUserCenter(
		'deleteReview',
		{
			reviewId
		},
		accountState.token
	)
	invalidateCache()
}

export async function clearLocalGuestData() {
	if (!isLoggedIn()) {
		clearGuestLibrary()
		invalidateCache()
	}
}

export function resetLibraryCache() {
	invalidateCache()
}
