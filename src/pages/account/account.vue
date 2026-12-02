<template>
	<view class="page-shell account-page">
		<view class="account-top">
			<view class="safe-top" />
			<view class="account-nav">
				<button class="back-button pressable" aria-label="返回" @tap="goBack">
					<view class="back-arrow" />
				</button>
				<text class="nav-caption">ACCOUNT / 银幕</text>
			</view>

			<view class="account-hero page-pad">
				<text class="eyebrow gold-text">SCREEN CLUB MEMBER</text>
				<text class="account-title">{{ mode === 'login' ? '回到你的片单' : '创建独立账号' }}</text>
				<text class="account-subtitle">
					{{ mode === 'login'
						? '登录后，收藏、浏览历史和短评会在不同设备间同步。'
						: '游客数据会在注册成功后自动迁入云端账号。' }}
				</text>
			</view>
		</view>

		<view class="account-body page-pad">
			<view class="mode-switch">
				<button
					class="mode-button pressable"
					:class="{ active: mode === 'login' }"
					@tap="switchMode('login')"
				>
					登录
				</button>
				<button
					class="mode-button pressable"
					:class="{ active: mode === 'register' }"
					@tap="switchMode('register')"
				>
					注册
				</button>
			</view>

			<view v-if="mode === 'register' && guestSummary" class="guest-migration">
				<text class="migration-title">当前游客数据</text>
				<text class="migration-copy">{{ guestSummary }}</text>
			</view>

			<view class="form">
				<view class="field">
					<text class="field-label">账号</text>
					<input
						v-model="username"
						class="field-input"
						type="text"
						maxlength="20"
						:focus="usernameFocus"
						placeholder="4-20 位字母、数字或下划线"
						placeholder-class="field-placeholder"
						@confirm="focusPassword"
					/>
				</view>

				<view class="field">
					<text class="field-label">密码</text>
					<input
						ref="passwordInput"
						v-model="password"
						class="field-input"
						type="password"
						maxlength="72"
						:focus="passwordFocus"
						placeholder="至少 6 位"
						placeholder-class="field-placeholder"
						@confirm="submit"
					/>
				</view>

				<view v-if="mode === 'register'" class="field">
					<text class="field-label">确认密码</text>
					<input
						v-model="confirmPassword"
						class="field-input"
						type="password"
						maxlength="72"
						placeholder="再次输入密码"
						placeholder-class="field-placeholder"
						@confirm="submit"
					/>
				</view>

				<text v-if="errorMessage" class="form-error">{{ errorMessage }}</text>

				<button class="submit-button pressable" :disabled="submitting" @tap="submit">
					<text>{{ submitting ? '请稍候…' : mode === 'login' ? '登录账号' : '注册并迁移数据' }}</text>
					<view class="submit-arrow" />
				</button>
			</view>

			<button class="guest-button pressable" @tap="continueAsGuest">
				暂不登录，继续使用游客模式
			</button>

			<view class="privacy-note">
				<text>密码只在云端保存加盐哈希，不保存明文。</text>
				<text>游客无需账号即可浏览、收藏和写本机短评。</text>
			</view>
		</view>
	</view>
</template>

<script setup>
	import { computed, ref } from 'vue'
	import { onLoad } from '@dcloudio/uni-app'
	import {
		isLoggedIn,
		loginAccount,
		registerAccount
	} from '@/services/accountService'
	import { getGuestLibrarySnapshot } from '@/utils/storage'

	const mode = ref('login')
	const username = ref('')
	const password = ref('')
	const confirmPassword = ref('')
	const errorMessage = ref('')
	const submitting = ref(false)
	const usernameFocus = ref(false)
	const passwordFocus = ref(false)

	const guestSummary = computed(() => {
		if (mode.value !== 'register') return ''
		const data = getGuestLibrarySnapshot()
		if (!data.favorites.length && !data.history.length && !data.reviews.length) {
			return '本机暂无游客收藏、浏览历史或短评。'
		}
		return `${data.favorites.length} 部收藏 · ${data.history.length} 条浏览记录 · ${data.reviews.length} 条短评`
	})

	function switchMode(nextMode) {
		mode.value = nextMode
		errorMessage.value = ''
		confirmPassword.value = ''
	}

	function focusPassword() {
		passwordFocus.value = true
	}

	function validate() {
		const account = username.value.trim()
		if (!/^[A-Za-z0-9_]{4,20}$/.test(account)) {
			return '账号需为 4-20 位字母、数字或下划线'
		}
		if (password.value.length < 6 || password.value.length > 72) {
			return '密码长度需为 6-72 位'
		}
		if (mode.value === 'register' && password.value !== confirmPassword.value) {
			return '两次输入的密码不一致'
		}
		return ''
	}

	async function submit() {
		if (submitting.value || isLoggedIn()) return
		errorMessage.value = validate()
		if (errorMessage.value) return

		submitting.value = true
		uni.showLoading({
			title: mode.value === 'login' ? '正在登录' : '正在注册',
			mask: true
		})
		try {
			if (mode.value === 'login') {
				await loginAccount(username.value.trim(), password.value)
			} else {
				await registerAccount(
					username.value.trim(),
					password.value,
					getGuestLibrarySnapshot()
				)
			}
			uni.hideLoading()
			uni.showToast({
				title: mode.value === 'login' ? '登录成功' : '账号已创建',
				icon: 'success'
			})
			setTimeout(goBack, 500)
		} catch (error) {
			uni.hideLoading()
			errorMessage.value = error?.message || '操作失败，请稍后重试'
		} finally {
			submitting.value = false
		}
	}

	function continueAsGuest() {
		goBack()
	}

	function goBack() {
		const pages = getCurrentPages()
		if (pages.length > 1) {
			uni.navigateBack()
			return
		}
		uni.reLaunch({
			url: '/pages/profile/profile'
		})
	}

	onLoad((options = {}) => {
		if (options.mode === 'register') {
			mode.value = 'register'
		}
		setTimeout(() => {
			usernameFocus.value = true
		}, 180)
	})
</script>

<style scoped>
	.account-page {
		min-height: 100vh;
		padding-bottom: calc(50rpx + env(safe-area-inset-bottom));
		background: var(--canvas);
	}

	.account-top {
		background: var(--charcoal);
		color: #fff8ec;
	}

	.account-nav {
		display: flex;
		align-items: center;
		justify-content: space-between;
		height: 92rpx;
		padding: 0 32rpx;
	}

	.back-button {
		display: flex;
		align-items: center;
		justify-content: center;
		width: 72rpx;
		height: 72rpx;
		border: 1rpx solid rgba(255, 248, 236, 0.22);
		border-radius: 50%;
	}

	.back-arrow {
		position: relative;
		width: 25rpx;
		height: 2rpx;
		background: currentColor;
	}

	.back-arrow::before {
		content: "";
		position: absolute;
		left: 0;
		top: -5rpx;
		width: 11rpx;
		height: 11rpx;
		border-left: 2rpx solid currentColor;
		border-bottom: 2rpx solid currentColor;
		transform: rotate(45deg);
	}

	.nav-caption {
		font-size: 17rpx;
		color: rgba(255, 248, 236, 0.5);
	}

	.account-hero {
		display: flex;
		flex-direction: column;
		align-items: flex-start;
		padding-top: 28rpx;
		padding-bottom: 54rpx;
	}

	.gold-text {
		color: var(--gold);
	}

	.account-title {
		margin-top: 14rpx;
		font-family: "Songti SC", "STSong", "Noto Serif SC", serif;
		font-size: 58rpx;
		line-height: 1.14;
		font-weight: 700;
	}

	.account-subtitle {
		max-width: 600rpx;
		margin-top: 18rpx;
		font-size: 22rpx;
		line-height: 1.72;
		color: rgba(255, 248, 236, 0.58);
	}

	.account-body {
		padding-top: 34rpx;
	}

	.mode-switch {
		display: grid;
		grid-template-columns: 1fr 1fr;
		gap: 5rpx;
		padding: 5rpx;
		border: 1rpx solid var(--line);
		border-radius: 8px;
		background: var(--paper);
	}

	.mode-button {
		display: flex;
		align-items: center;
		justify-content: center;
		height: 68rpx;
		border-radius: 6px;
		color: var(--muted);
		font-size: 24rpx;
		font-weight: 600;
	}

	.mode-button.active {
		background: var(--ink);
		color: #fff8ec;
	}

	.guest-migration {
		display: flex;
		flex-direction: column;
		gap: 7rpx;
		margin-top: 22rpx;
		padding: 20rpx 22rpx;
		border-left: 4rpx solid var(--gold);
		background: #f7edda;
	}

	.migration-title {
		font-size: 20rpx;
		font-weight: 700;
		color: #7d5b1e;
	}

	.migration-copy {
		font-size: 20rpx;
		line-height: 1.55;
		color: #74664d;
	}

	.form {
		display: flex;
		flex-direction: column;
		gap: 26rpx;
		margin-top: 34rpx;
	}

	.field {
		display: flex;
		flex-direction: column;
		gap: 12rpx;
	}

	.field-label {
		font-size: 20rpx;
		font-weight: 700;
		color: var(--ink);
	}

	.field-input {
		width: 100%;
		height: 96rpx;
		padding: 0 24rpx;
		border: 1rpx solid var(--line);
		border-radius: 8px;
		background: var(--paper);
		font-size: 26rpx;
		color: var(--ink);
	}

	.field-placeholder {
		color: #a29a8e;
	}

	.form-error {
		font-size: 21rpx;
		line-height: 1.55;
		color: var(--accent);
	}

	.submit-button {
		display: flex;
		align-items: center;
		justify-content: space-between;
		height: 92rpx;
		margin-top: 8rpx;
		padding: 0 28rpx;
		border-radius: 8px;
		background: var(--ink);
		color: #fff8ec;
		font-size: 26rpx;
		font-weight: 700;
	}

	.submit-button[disabled] {
		opacity: 0.6;
	}

	.submit-arrow {
		position: relative;
		width: 30rpx;
		height: 2rpx;
		background: currentColor;
	}

	.submit-arrow::after {
		content: "";
		position: absolute;
		right: 0;
		top: -5rpx;
		width: 11rpx;
		height: 11rpx;
		border-top: 2rpx solid currentColor;
		border-right: 2rpx solid currentColor;
		transform: rotate(45deg);
	}

	.guest-button {
		width: 100%;
		height: 80rpx;
		margin-top: 20rpx;
		border: 1rpx solid var(--line);
		border-radius: 8px;
		background: var(--paper);
		color: var(--muted);
		font-size: 22rpx;
	}

	.privacy-note {
		display: flex;
		flex-direction: column;
		gap: 7rpx;
		margin-top: 30rpx;
		padding-bottom: 20rpx;
		font-size: 18rpx;
		line-height: 1.6;
		color: #9b9388;
	}
</style>
