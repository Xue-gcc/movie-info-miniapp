<template>
	<view class="page-shell profile-page">
		<view class="profile-hero">
			<view class="safe-top" />
			<view class="topbar hero-topbar">
				<view class="brand-lockup">
					<text class="brand-cn light">我的</text>
					<text class="brand-en gold">PROFILE</text>
				</view>
				<text class="profile-source">{{ sourceLabel }}</text>
			</view>

			<view class="identity page-pad">
				<button class="avatar pressable" aria-label="账号头像" @tap="handleAvatarTap">
					<image
						v-if="accountState.user?.avatarFileID"
						class="avatar-image"
						:src="accountState.user.avatarFileID"
						mode="aspectFill"
					/>
					<text v-else class="avatar-letter">{{ avatarLetter }}</text>
					<view class="avatar-dot" />
				</button>
				<view class="identity-copy">
					<text class="identity-name">{{ displayName }}</text>
					<text class="identity-note">{{ identityNote }}</text>
				</view>
				<view class="member-mark">
					<text class="member-line">SC</text>
					<text class="member-year">{{ isGuest ? 'GUEST' : 'MEMBER' }}</text>
				</view>
			</view>

			<view class="stats page-pad">
				<view class="stat-item">
					<text class="stat-value">{{ favoriteMovies.length }}</text>
					<text class="stat-label">收藏</text>
				</view>
				<view class="stat-divider" />
				<view class="stat-item">
					<text class="stat-value">{{ historyItems.length }}</text>
					<text class="stat-label">浏览</text>
				</view>
				<view class="stat-divider" />
				<view class="stat-item">
					<text class="stat-value">{{ reviewItems.length }}</text>
					<text class="stat-label">短评</text>
				</view>
			</view>

			<view class="account-actions page-pad">
				<template v-if="isGuest">
					<button class="account-action primary pressable" @tap="openAccount('login')">
						登录账号
					</button>
					<button class="account-action pressable" @tap="openAccount('register')">
						注册并同步游客数据
					</button>
				</template>
				<template v-else>
					<button class="account-action pressable" @tap="handleAvatarTap">
						上传云端头像
					</button>
					<button class="account-action pressable" @tap="handleLogout">
						退出登录
					</button>
				</template>
			</view>
		</view>

		<view class="profile-body">
			<view class="section-tabs page-pad">
				<button
					v-for="tab in tabs"
					:key="tab.key"
					class="section-tab pressable"
					:class="{ active: activeTab === tab.key }"
					@tap="activeTab = tab.key"
				>
					<text>{{ tab.label }}</text>
					<text class="tab-count">{{ tab.count }}</text>
				</button>
			</view>

			<view v-if="activeTab === 'favorites'" class="tab-panel page-pad">
				<view v-if="favoriteMovies.length" class="favorite-grid">
					<MoviePoster
						v-for="movie in favoriteMovies"
						:key="movie.id"
						:movie="movie"
						variant="grid"
						@select="openMovie"
					/>
				</view>
				<EmptyState
					v-else
					title="还没有收藏电影"
					description="在电影详情页点一下收藏，片单就会出现在这里。"
				/>
			</view>

			<view v-else-if="activeTab === 'history'" class="tab-panel page-pad">
				<view v-if="historyItems.length" class="history-list">
					<button
						v-for="(item, index) in historyItems"
						:key="`${item.movie.id}-${item.viewedAt}`"
						class="history-row pressable"
						@tap="openMovie(item.movie)"
					>
						<text class="row-index">{{ String(index + 1).padStart(2, '0') }}</text>
						<view class="row-thumb">
							<image
								v-if="item.movie.poster"
								class="row-image"
								:src="item.movie.poster"
								mode="aspectFill"
								lazy-load
							/>
							<view
								v-else
								class="row-fallback"
								:style="{ background: item.movie.tone }"
							/>
						</view>
						<view class="row-copy">
							<text class="row-title">{{ item.movie.title }}</text>
							<text class="row-meta">{{ item.movie.year }} · {{ item.movie.genres?.[0] }}</text>
							<text class="row-time">{{ formatDate(item.viewedAt) }} 浏览</text>
						</view>
						<view class="arrow-glyph row-arrow" />
					</button>
				</view>
				<EmptyState
					v-else
					title="还没有浏览记录"
					description="打开任意电影详情，最近浏览会保留在这里。"
				/>
			</view>

			<view v-else class="tab-panel page-pad">
				<view v-if="reviewItems.length" class="review-list">
					<view
						v-for="review in reviewItems"
						:key="review.id"
						class="review-item"
					>
						<view class="review-head">
							<button class="review-movie pressable" @tap="openMovie(review.movie)">
								<text>{{ review.movie?.title || '已下架电影' }}</text>
								<view class="arrow-glyph small-arrow" />
							</button>
							<button
								class="delete-review pressable"
								aria-label="删除短评"
								@tap="removeReview(review.id)"
							>
								删除
							</button>
						</view>
						<view class="review-score">
							<text v-for="star in 5" :key="star" :class="{ filled: star <= review.rating }">★</text>
						</view>
						<text class="review-text">{{ review.text }}</text>
						<text class="review-date">{{ formatDate(review.createdAt) }}</text>
					</view>
				</view>
				<EmptyState
					v-else
					title="还没有写过短评"
					description="在电影详情页写下感受，你的短评会集中在这里。"
				/>
			</view>

			<view class="utility page-pad">
				<view class="utility-heading">
					<text class="eyebrow">{{ isGuest ? 'LOCAL DATA' : 'CLOUD DATA' }}</text>
					<text class="utility-title">{{ isGuest ? '游客数据' : '云端账号数据' }}</text>
				</view>
				<button class="utility-row pressable" @tap="confirmClear">
					<view class="utility-copy">
						<text class="utility-label">{{ isGuest ? '清空游客本地数据' : '清空本机搜索缓存' }}</text>
						<text class="utility-note">
							{{ isGuest ? '收藏、历史与短评将从本机移除' : '云端账号数据不会被删除' }}
						</text>
					</view>
					<view class="chevron" />
				</button>
				<view class="utility-row static">
					<view class="utility-copy">
						<text class="utility-label">数据来源</text>
						<text class="utility-note">{{ sourceLabel }}</text>
					</view>
					<view class="source-badge">{{ cloudCapable ? 'CLOUD' : 'LOCAL' }}</view>
				</view>
				<view class="utility-row static">
					<view class="utility-copy">
						<text class="utility-label">运行与调试</text>
						<text class="utility-note">{{ runtimeLabel }}</text>
					</view>
					<view class="source-badge">{{ isGuest ? 'GUEST' : 'AUTH' }}</view>
				</view>
			</view>
		</view>

		<AppTabBar active="profile" />
	</view>
</template>

<script setup>
	import { computed, ref } from 'vue'
	import { onShow } from '@dcloudio/uni-app'
	import AppTabBar from '@/components/AppTabBar.vue'
	import EmptyState from '@/components/EmptyState.vue'
	import MoviePoster from '@/components/MoviePoster.vue'
	import { findMovieById } from '@/data/movies'
	import { getSourceLabel, hasCloudRuntime } from '@/services/movieService'
	import {
		accountState,
		initializeAccount,
		isLoggedIn,
		logoutAccount,
		updateAccountAvatar
	} from '@/services/accountService'
	import {
		clearLocalGuestData,
		deleteReview,
		loadLibrarySnapshot,
		resetLibraryCache
	} from '@/services/libraryService'
	import { clearSearchHistory } from '@/utils/storage'
	import { formatDate } from '@/utils/format'

	const activeTab = ref('favorites')
	const library = ref({
		favorites: [],
		history: [],
		reviews: []
	})
	const sourceLabel = getSourceLabel()
	const cloudCapable = hasCloudRuntime()
	const runtimeLabel = `${uni.getSystemInfoSync().uniPlatform || 'uni-app'} · ${
		cloudCapable ? 'uniCloud 已接入' : '本地模式'
	}`

	const isGuest = computed(() => !isLoggedIn())
	const displayName = computed(() =>
		isGuest.value ? '银幕游客' : accountState.user?.displayName || accountState.user?.username
	)
	const identityNote = computed(() =>
		isGuest.value ? '游客模式 · 数据保存在本机' : '独立账号 · 数据已连接云端'
	)
	const avatarLetter = computed(() =>
		String(displayName.value || 'S').slice(0, 1).toUpperCase()
	)

	const favoriteMovies = computed(() =>
		library.value.favorites.map((id) => findMovieById(id)).filter(Boolean)
	)

	const historyItems = computed(() =>
		library.value.history
			.map((item) => ({
				...item,
				movie: findMovieById(item.movieId)
			}))
			.filter((item) => item.movie)
	)

	const reviewItems = computed(() =>
		library.value.reviews.map((item) => ({
			...item,
			movie: findMovieById(item.movieId)
		}))
	)

	const tabs = computed(() => [
		{ key: 'favorites', label: '我的收藏', count: favoriteMovies.value.length },
		{ key: 'history', label: '浏览历史', count: historyItems.value.length },
		{ key: 'reviews', label: '我的短评', count: reviewItems.value.length }
	])

	async function refresh(force = true) {
		await initializeAccount()
		try {
			library.value = await loadLibrarySnapshot(force)
		} catch (error) {
			console.warn('Profile library refresh failed', error)
			library.value = {
				favorites: [],
				history: [],
				reviews: []
			}
			if (!isGuest.value) {
				uni.showToast({
					title: '云端数据加载失败',
					icon: 'none'
				})
			}
		}
	}

	function openMovie(movie) {
		if (!movie?.id) return
		uni.navigateTo({
			url: `/pages/detail/detail?id=${movie.id}`
		})
	}

	function removeReview(reviewId) {
		uni.showModal({
			title: '删除短评',
			content: '确定删除这条短评吗？',
			async success(result) {
				if (!result.confirm) return
				try {
					await deleteReview(reviewId)
					resetLibraryCache()
					await refresh()
				} catch (error) {
					uni.showToast({
						title: error?.message || '删除失败',
						icon: 'none'
					})
				}
			}
		})
	}

	function confirmClear() {
		uni.showModal({
			title: '清空本地数据',
			content: isGuest.value
				? '游客收藏、浏览历史和短评都会被清除，是否继续？'
				: '只会清理本机搜索缓存，云端账号数据不会删除。',
			confirmColor: '#d64b36',
			async success(result) {
				if (!result.confirm) return
				clearSearchHistory()
				if (isGuest.value) await clearLocalGuestData()
				resetLibraryCache()
				await refresh()
				uni.showToast({ title: '已清空', icon: 'none' })
			}
		})
	}

	function openAccount(mode = 'login') {
		uni.navigateTo({
			url: `/pages/account/account?mode=${mode}`
		})
	}

	function handleLogout() {
		uni.showModal({
			title: '退出登录',
			content: '退出后将回到游客模式，云端数据会保留。',
			success: async (result) => {
				if (!result.confirm) return
				await logoutAccount()
				resetLibraryCache()
				await refresh()
			}
		})
	}

	function handleAvatarTap() {
		if (isGuest.value) {
			openAccount('register')
			return
		}
		if (!cloudCapable) {
			uni.showToast({
				title: '当前环境未启用云存储',
				icon: 'none'
			})
			return
		}
		uni.chooseImage({
			count: 1,
			sizeType: ['compressed'],
			sourceType: ['album', 'camera'],
			success: async (result) => {
				const filePath = result.tempFilePaths?.[0]
				if (!filePath) return
				uni.showLoading({
					title: '上传头像',
					mask: true
				})
				try {
					const extension = String(filePath).split('.').pop() || 'jpg'
					const upload = await uniCloud.uploadFile({
						filePath,
						cloudPath: `user-avatars/${accountState.user.id}/${Date.now()}.${extension}`
					})
					await updateAccountAvatar(upload.fileID)
					uni.hideLoading()
					uni.showToast({
						title: '头像已同步',
						icon: 'success'
					})
				} catch (error) {
					uni.hideLoading()
					uni.showToast({
						title: error?.message || '头像上传失败',
						icon: 'none'
					})
				}
			}
		})
	}

	onShow(() => {
		refresh(false)
	})
</script>

<style scoped>
	.profile-page {
		padding-bottom: calc(170rpx + env(safe-area-inset-bottom));
	}

	.profile-hero {
		position: relative;
		overflow: hidden;
		background: var(--charcoal);
		color: #fff8ec;
	}

	.profile-hero::before {
		content: "";
		position: absolute;
		right: -130rpx;
		top: 70rpx;
		width: 460rpx;
		height: 460rpx;
		border: 1rpx solid rgba(212, 154, 47, 0.32);
		border-radius: 50%;
	}

	.profile-hero::after {
		content: "";
		position: absolute;
		right: 16rpx;
		top: 190rpx;
		width: 240rpx;
		height: 240rpx;
		border: 1rpx solid rgba(214, 75, 54, 0.28);
		border-radius: 50%;
	}

	.hero-topbar {
		position: relative;
		z-index: 2;
	}

	.brand-cn.light {
		color: #fff8ec;
	}

	.brand-en.gold {
		color: var(--gold);
	}

	.profile-source {
		font-size: 18rpx;
		color: rgba(255, 248, 236, 0.5);
	}

	.identity {
		position: relative;
		z-index: 2;
		display: flex;
		align-items: center;
		gap: 24rpx;
		padding-top: 42rpx;
		padding-bottom: 34rpx;
	}

	.avatar {
		position: relative;
		display: flex;
		align-items: center;
		justify-content: center;
		width: 116rpx;
		height: 116rpx;
		flex-shrink: 0;
		border: 1rpx solid rgba(255, 248, 236, 0.4);
		border-radius: 50%;
		background: #f0dfca;
	}

	.avatar-image {
		width: 100%;
		height: 100%;
		border-radius: 50%;
	}

	.avatar-letter {
		font-family: "Songti SC", "STSong", serif;
		font-size: 62rpx;
		font-weight: 700;
		color: var(--ink);
	}

	.avatar-dot {
		position: absolute;
		right: 6rpx;
		bottom: 6rpx;
		width: 25rpx;
		height: 25rpx;
		border: 4rpx solid var(--charcoal);
		border-radius: 50%;
		background: var(--accent);
	}

	.identity-copy {
		display: flex;
		flex-direction: column;
		gap: 8rpx;
		min-width: 0;
		flex: 1;
	}

	.identity-name {
		font-family: "Songti SC", "STSong", "Noto Serif SC", serif;
		font-size: 44rpx;
		font-weight: 700;
	}

	.identity-note {
		font-size: 21rpx;
		color: rgba(255, 248, 236, 0.56);
	}

	.member-mark {
		display: flex;
		flex-direction: column;
		align-items: flex-end;
		flex-shrink: 0;
	}

	.member-line {
		font-family: "Songti SC", "STSong", serif;
		font-size: 46rpx;
		line-height: 1;
		font-weight: 700;
		color: var(--gold);
	}

	.member-year {
		margin-top: 5rpx;
		font-size: 16rpx;
		color: rgba(255, 248, 236, 0.46);
	}

	.stats {
		position: relative;
		z-index: 2;
		display: grid;
		grid-template-columns: 1fr 1rpx 1fr 1rpx 1fr;
		align-items: center;
		padding-top: 28rpx;
		padding-bottom: 36rpx;
		border-top: 1rpx solid rgba(255, 248, 236, 0.14);
	}

	.stat-item {
		display: flex;
		flex-direction: column;
		align-items: center;
		gap: 7rpx;
	}

	.stat-value {
		font-family: "Songti SC", "STSong", serif;
		font-size: 42rpx;
		font-weight: 700;
	}

	.stat-label {
		font-size: 19rpx;
		color: rgba(255, 248, 236, 0.48);
	}

	.stat-divider {
		width: 1rpx;
		height: 46rpx;
		background: rgba(255, 248, 236, 0.16);
	}

	.account-actions {
		position: relative;
		z-index: 2;
		display: grid;
		grid-template-columns: 1fr 1.35fr;
		gap: 12rpx;
		padding-top: 18rpx;
		padding-bottom: 26rpx;
		border-top: 1rpx solid rgba(255, 248, 236, 0.14);
	}

	.account-action {
		display: flex;
		align-items: center;
		justify-content: center;
		min-height: 72rpx;
		padding: 0 18rpx;
		border: 1rpx solid rgba(255, 248, 236, 0.26);
		border-radius: 8px;
		color: #fff8ec;
		font-size: 21rpx;
		text-align: center;
	}

	.account-action.primary {
		border-color: var(--accent);
		background: var(--accent);
	}

	.profile-body {
		background: var(--canvas);
	}

	.section-tabs {
		display: flex;
		gap: 36rpx;
		padding-top: 34rpx;
		padding-bottom: 0;
		border-bottom: 1rpx solid var(--line);
		overflow-x: auto;
	}

	.section-tab {
		display: flex;
		align-items: center;
		gap: 8rpx;
		flex-shrink: 0;
		height: 76rpx;
		border-bottom: 3rpx solid transparent;
		color: var(--muted);
		font-size: 24rpx;
	}

	.section-tab.active {
		border-bottom-color: var(--accent);
		color: var(--ink);
		font-weight: 700;
	}

	.tab-count {
		font-size: 17rpx;
		color: #aaa297;
	}

	.tab-panel {
		padding-top: 34rpx;
		min-height: 400rpx;
	}

	.favorite-grid {
		display: grid;
		grid-template-columns: repeat(2, minmax(0, 1fr));
		gap: 34rpx 22rpx;
	}

	.history-list,
	.review-list {
		display: flex;
		flex-direction: column;
	}

	.history-row {
		display: flex;
		align-items: center;
		gap: 20rpx;
		width: 100%;
		padding: 22rpx 0;
		border-bottom: 1rpx solid var(--line);
		text-align: left;
	}

	.row-index {
		width: 38rpx;
		flex-shrink: 0;
		font-family: "Songti SC", "STSong", serif;
		font-size: 22rpx;
		font-weight: 700;
		color: var(--accent);
	}

	.row-thumb {
		width: 104rpx;
		height: 148rpx;
		overflow: hidden;
		flex-shrink: 0;
		border-radius: 8px;
		background: var(--charcoal);
	}

	.row-image,
	.row-fallback {
		width: 100%;
		height: 100%;
	}

	.row-copy {
		display: flex;
		flex-direction: column;
		min-width: 0;
		flex: 1;
		gap: 6rpx;
	}

	.row-title {
		font-size: 29rpx;
		font-weight: 700;
		color: var(--ink);
	}

	.row-meta,
	.row-time {
		font-size: 20rpx;
		color: var(--muted);
	}

	.row-time {
		color: #9b9489;
	}

	.row-arrow {
		flex-shrink: 0;
		color: var(--muted);
	}

	.review-item {
		padding: 26rpx 0;
		border-bottom: 1rpx solid var(--line);
	}

	.review-head {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 20rpx;
	}

	.review-movie {
		display: flex;
		align-items: center;
		gap: 12rpx;
		font-size: 28rpx;
		font-weight: 700;
		color: var(--ink);
	}

	.small-arrow {
		transform: scale(0.72);
	}

	.delete-review {
		flex-shrink: 0;
		font-size: 20rpx;
		color: var(--accent);
	}

	.review-score {
		display: flex;
		gap: 4rpx;
		margin-top: 14rpx;
		color: #c9c2b7;
		font-size: 18rpx;
	}

	.review-score .filled {
		color: var(--gold);
	}

	.review-text {
		display: block;
		margin-top: 14rpx;
		font-size: 25rpx;
		line-height: 1.72;
		color: #504b44;
	}

	.review-date {
		display: block;
		margin-top: 14rpx;
		font-size: 19rpx;
		color: #9b9489;
	}

	.utility {
		margin-top: 54rpx;
		padding-bottom: 28rpx;
	}

	.utility-heading {
		display: flex;
		flex-direction: column;
		gap: 8rpx;
		margin-bottom: 20rpx;
	}

	.utility-title {
		font-family: "Songti SC", "STSong", serif;
		font-size: 36rpx;
		font-weight: 700;
	}

	.utility-row {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 24rpx;
		width: 100%;
		min-height: 104rpx;
		border-top: 1rpx solid var(--line);
		text-align: left;
	}

	.utility-row.static {
		border-bottom: 1rpx solid var(--line);
	}

	.utility-copy {
		display: flex;
		flex-direction: column;
		gap: 7rpx;
	}

	.utility-label {
		font-size: 26rpx;
		font-weight: 600;
		color: var(--ink);
	}

	.utility-note {
		font-size: 20rpx;
		color: var(--muted);
	}

	.chevron {
		width: 16rpx;
		height: 16rpx;
		border-top: 2rpx solid var(--muted);
		border-right: 2rpx solid var(--muted);
		transform: rotate(45deg);
	}

	.source-badge {
		padding: 8rpx 14rpx;
		border: 1rpx solid var(--line);
		border-radius: 8px;
		font-size: 17rpx;
		color: var(--muted);
	}
</style>
