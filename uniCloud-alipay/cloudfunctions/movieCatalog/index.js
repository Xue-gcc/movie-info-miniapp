'use strict'

const TMDB_BASE = (process.env.TMDB_API_BASE || 'https://api.themoviedb.org/3').replace(/\/+$/, '')
const TMDB_IMAGE_BASE = (
	process.env.TMDB_IMAGE_BASE || 'https://image.tmdb.org/t/p'
).replace(/\/+$/, '')

function ok(data) {
	return {
		code: 0,
		data
	}
}

function fail(code, message, extra = {}) {
	return {
		code,
		message,
		...extra
	}
}

function configured() {
	return Boolean(process.env.TMDB_API_KEY || process.env.TMDB_BEARER_TOKEN)
}

function image(path, size = 'w500') {
	return path ? `${TMDB_IMAGE_BASE}/${size}${path}` : ''
}

async function request(path, params = {}) {
	if (!configured()) {
		throw Object.assign(new Error('TMDB Key 尚未配置'), {
			code: 503,
			configured: false
		})
	}

	const url = new URL(`${TMDB_BASE}${path}`)
	url.searchParams.set('language', 'zh-CN')
	for (const [key, value] of Object.entries(params)) {
		if (value !== undefined && value !== null && value !== '') {
			url.searchParams.set(key, String(value))
		}
	}

	const headers = {
		Accept: 'application/json'
	}
	if (process.env.TMDB_BEARER_TOKEN) {
		headers.Authorization = `Bearer ${process.env.TMDB_BEARER_TOKEN}`
	} else {
		url.searchParams.set('api_key', process.env.TMDB_API_KEY)
	}

	const response = await uniCloud.httpclient.request(url.toString(), {
		method: 'GET',
		headers,
		dataType: 'json',
		timeout: 12000
	})
	if (response.status < 200 || response.status >= 300) {
		throw new Error(`TMDB request failed: ${response.status}`)
	}
	return typeof response.data === 'string' ? JSON.parse(response.data) : response.data
}

function mapMovie(item = {}) {
	const date = item.release_date || item.first_air_date || ''
	return {
		id: String(item.id),
		title: item.title || item.name || '未命名电影',
		originalTitle: item.original_title || item.original_name || '',
		year: date ? Number(date.slice(0, 4)) : 0,
		releaseDate: date,
		rating: Number(item.vote_average || 0),
		voteCount: Number(item.vote_count || 0),
		genres: (item.genres || []).map((genre) => genre.name),
		duration: Number(item.runtime || 0),
		country: item.production_countries?.[0]?.name || '',
		director:
			item.credits?.crew?.find((member) => member.job === 'Director')?.name || '资料待补充',
		cast: (item.credits?.cast || []).slice(0, 8).map((member) => ({
			name: member.name,
			role: member.character || '演员'
		})),
		overview: item.overview || '暂无剧情简介。',
		poster: image(item.poster_path, 'w500'),
		backdrop: image(item.backdrop_path, 'w780'),
		stills:
			item.images?.backdrops
				?.slice(0, 4)
				.map((still) => image(still.file_path, 'w780')) || [],
		tone: '#2e3731',
		accent: '#b88650',
		reviews: (item.reviews?.results || []).slice(0, 5).map((review) => ({
			id: review.id,
			author: review.author || 'TMDB 用户',
			text: review.content,
			rating: review.author_details?.rating || '-',
			date: review.created_at
		})),
		source: 'cloud-tmdb'
	}
}

async function home() {
	const [trending, playing, soon, rated] = await Promise.all([
		request('/trending/movie/week'),
		request('/movie/now_playing'),
		request('/movie/upcoming'),
		request('/movie/top_rated')
	])
	return ok({
		source: 'cloud-tmdb',
		hero: (trending.results || []).slice(0, 4).map(mapMovie),
		nowPlaying: (playing.results || []).slice(0, 8).map(mapMovie),
		upcoming: (soon.results || []).slice(0, 8).map(mapMovie),
		topRated: (rated.results || []).slice(0, 8).map(mapMovie)
	})
}

async function search(event) {
	const query = String(event.query || '').trim()
	if (query.length < 2) return ok([])
	const data = await request('/search/movie', {
		query,
		include_adult: 'false',
		page: 1
	})
	return ok((data.results || []).map(mapMovie))
}

async function detail(event) {
	const movieId = String(event.movieId || '').trim()
	if (!movieId) return fail(400, '缺少电影 ID')
	const data = await request(`/movie/${movieId}`, {
		append_to_response: 'credits,videos,images,reviews'
	})
	return ok(mapMovie(data))
}

exports.main = async (event = {}) => {
	try {
		if (!configured() && event.action !== 'status') {
			return fail(503, '云端 TMDB Key 尚未配置', {
				configured: false
			})
		}
		switch (event.action) {
			case 'status':
				return ok({ configured: configured() })
			case 'home':
				return await home()
			case 'search':
				return await search(event)
			case 'detail':
				return await detail(event)
			default:
				return fail(400, '未知操作')
		}
	} catch (error) {
		console.error('movieCatalog failed', event.action, error)
		return fail(error.code || 500, error.message || '电影资料服务暂时不可用')
	}
}
