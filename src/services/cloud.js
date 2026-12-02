export function hasUniCloudRuntime() {
	return typeof uniCloud !== 'undefined' && typeof uniCloud.callFunction === 'function'
}

export async function callCloudFunction(name, data = {}) {
	if (!hasUniCloudRuntime()) {
		throw Object.assign(new Error('当前环境未启用 uniCloud'), {
			code: 'CLOUD_UNAVAILABLE'
		})
	}

	let response
	try {
		let timer
		response = await Promise.race([
			uniCloud.callFunction({
				name,
				data
			}),
			new Promise((_, reject) => {
				timer = setTimeout(() => {
					reject(
						Object.assign(new Error('云端连接超时，请检查服务空间域名配置'), {
							code: 'CLOUD_TIMEOUT'
						})
					)
				}, 12000)
			})
		]).finally(() => clearTimeout(timer))
	} catch (error) {
		throw Object.assign(new Error(error?.message || '云函数调用失败'), {
			code: 'CLOUD_CALL_FAILED',
			cause: error
		})
	}

	const result = response.result || {}
	if (Number(result.code) !== 0) {
		throw Object.assign(new Error(result.message || '云函数返回错误'), {
			code: Number(result.code) || 'CLOUD_RESULT_ERROR',
			result
		})
	}
	return result.data
}

export function callUserCenter(action, data = {}, token = '') {
	return callCloudFunction('userCenter', {
		action,
		token,
		...data
	})
}
