'use strict'

const db = uniCloud.database()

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
		duration: Number(payload.duration || 0)
	}
}

async function requestMediaService(movieId) {
	const base = String(process.env.MEDIA_API_BASE || '').replace(/\/+$/, '')
	if (!base) return null
	const headers = {
		Accept: 'application/json'
	}
	if (process.env.MEDIA_API_KEY) {
		headers.Authorization = `Bearer ${process.env.MEDIA_API_KEY}`
	}
	const response = await uniCloud.httpclient.request(
		`${base}/movies/${encodeURIComponent(movieId)}/trailer`,
		{
			method: 'GET',
			headers,
			dataType: 'json',
			timeout: 12000
		}
	)
	if (response.status === 404) return null
	if (response.status < 200 || response.status >= 300) {
		throw new Error(`Media service failed: ${response.status}`)
	}
	const data = typeof response.data === 'string' ? JSON.parse(response.data) : response.data
	return normalizeTrailer(data)
}

exports.main = async (event = {}) => {
	const movieId = String(event.movieId || '').trim()
	if (!movieId) {
		return {
			code: 400,
			message: '缺少 movieId'
		}
	}

	try {
		const result = await db
			.collection('movie_trailers')
			.where({
				movieId,
				enabled: true
			})
			.limit(1)
			.get()

		if (result.data.length) {
			const trailer = result.data[0]
			return {
				code: 0,
				data: {
					playUrl: trailer.playUrl,
					poster: trailer.poster || '',
					provider: trailer.provider || '国内媒体服务',
					duration: Number(trailer.duration || 0)
				}
			}
		}

		const mediaTrailer = await requestMediaService(movieId)
		if (mediaTrailer) {
			return {
				code: 0,
				data: mediaTrailer
			}
		}
		return {
			code: 404,
			message: '该电影暂未配置国内预告片'
		}
	} catch (error) {
		console.error('getMovieTrailer failed', error)
		return {
			code: 500,
			message: '预告片服务暂时不可用'
		}
	}
}
