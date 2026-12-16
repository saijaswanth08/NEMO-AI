const url=process.env.EXPO_PUBLIC_API_URL
if(process.env.EAS_BUILD_PLATFORM==='android'){
if(!url||!url.startsWith('https://')||/localhost|127\.0\.0\.1|example\.(com|org)/i.test(url))throw new Error('Set EXPO_PUBLIC_API_URL to a deployed HTTPS backend in the EAS preview environment.')
const res=await fetch(url.replace(/\/$/,'')+'/health',{signal:AbortSignal.timeout(60000)})
if(!res.ok||!(await res.json()).ok)throw new Error('Backend health check failed')
}
