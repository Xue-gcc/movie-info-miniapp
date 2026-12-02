import {
	findMovieById,
	heroMovies,
	movies,
	nowPlaying,
	topRated,
	upcoming
} from '@/data/movies'
import { DEMO_TRAILER_URL } from '@/config/media'
import { callCloudFunction, hasUniCloudRuntime } from '@/services/cloud'

function localFeed() {
	return {
		source: 'demo',
		hero: heroMovies,
		nowPlaying,
		upcoming,
		topRated
	}
}

function normalizeTrailer(data) {
	const payload = data?.data || data || {}
	const playUrl =
		payload.playUrl ||
		payload.play_url ||
		payload.videoUrl ||
		payload.video_url ||
		payload.url ||
		''
	if (!playUrl) return null
	return {
		playUrl,
		poster: payload.poster || payload.cover || '',
		provider: payload.provider || '国内媒体服务',
		duration: Number(payload.duration || 0),
		isDemo: false
	}
}

export function hasCloudRuntime() {
	return hasUniCloudRuntime()
}

export async function getHomeFeed() {
	if (hasUniCloudRuntime()) {
		try {
			const data = await callCloudFunction('movieCatalog', {
				action: 'home'
			})
			if (data?.nowPlaying?.length) return data
		} catch (error) {
			console.warn('Cloud movie catalog unavailable, using local data', error)
		}
	}
	return localFeed()
}

export async function getMovieDetail(movieId) {
	const localMovie = findMovieById(movieId)
	if (hasUniCloudRuntime()) {
		try {
			const cloudMovie = await callCloudFunction('movieCatalog', {
				action: 'detail',
				movieId: String(movieId)
			})
			if (cloudMovie) {
				if (!localMovie) return cloudMovie
				return {
					...localMovie,
					...cloudMovie,
					tone: localMovie.tone,
					accent: localMovie.accent,
					reviews: cloudMovie.reviews?.length ? cloudMovie.reviews : localMovie.reviews,
					stills: cloudMovie.stills?.length ? cloudMovie.stills : localMovie.stills
				}
			}
		} catch (error) {
			console.warn('Cloud movie detail unavailable, using local data', error)
		}
	}
	return localMovie || null
}

async function requestCloudTrailer(movieId) {
	if (!hasUniCloudRuntime()) return null
	const data = await callCloudFunction('getMovieTrailer', {
		movieId: String(movieId)
	})
	return normalizeTrailer(data)
}

export async function getMovieTrailer(movieId, fallbackPoster = '') {
	const localMovie = findMovieById(movieId)
	try {
		const cloudTrailer = await requestCloudTrailer(movieId)
		if (cloudTrailer) return cloudTrailer
	} catch (error) {
		console.warn('uniCloud trailer function unavailable', error)
	}

	if (!localMovie?.trailerUrl && !DEMO_TRAILER_URL) {
		return null
	}

	return {
		playUrl: localMovie?.trailerUrl || DEMO_TRAILER_URL,
		poster: localMovie?.trailerPoster || fallbackPoster || localMovie?.backdrop || '',
		provider: localMovie?.trailerProvider || '国内 CDN',
		duration: 0,
		isDemo: !localMovie?.trailerUrl
	}
}

export function searchLocalMovies(keyword) {
	const query = String(keyword || '').trim().toLowerCase()
	if (!query) return []
	return movies.filter((movie) =>
		[movie.title, movie.originalTitle, movie.director, ...(movie.cast || []).map((item) => item.name)]
			.filter(Boolean)
			.some((value) => String(value).toLowerCase().includes(query))
	)
}

export async function searchMovies(keyword) {
	const localResults = searchLocalMovies(keyword)
	if (!hasUniCloudRuntime() || String(keyword || '').trim().length < 2) {
		return localResults
	}
	try {
		const cloudResults = await callCloudFunction('movieCatalog', {
			action: 'search',
			query: String(keyword).trim()
		})
		return cloudResults?.length ? cloudResults : localResults
	} catch (error) {
		return localResults
	}
}

export function getSourceLabel() {
	return hasUniCloudRuntime() ? '云端电影资料 + 本地片库' : '本地演示数据'
}
