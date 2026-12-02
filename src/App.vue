<script>
	import { initializeAccount } from '@/services/accountService'

	export default {
		async onLaunch() {
			console.info('Screen Club launched')
			await initializeAccount()
		},
		onShow() {
			console.info('Screen Club visible')
		},
		onHide() {
			console.info('Screen Club hidden')
		},
		onError(error) {
			console.error('Screen Club runtime error', error)
		}
	}
</script>

<style>
	@import './styles/theme.css';
</style>
