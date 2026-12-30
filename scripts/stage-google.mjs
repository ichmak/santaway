import {copyFileSync,readFileSync,writeFileSync,existsSync} from 'node:fs'
import {randomBytes} from 'node:crypto'
const dir='private/gas-project/'
const keys='private/gas-keys.json'
if(!existsSync(keys)) writeFileSync(keys,JSON.stringify({
  couponKey:randomBytes(32).toString('hex'),pair:randomBytes(8).toString('hex')
}),{mode:0o600})
const {couponKey,pair}=JSON.parse(readFileSync(keys))
for(const file of ['Code.gs','appsscript.json']) copyFileSync('google/'+file,dir+file)
writeFileSync(dir+'Settings.gs','const COUPON_KEY='+JSON.stringify(couponKey)+'\nconst PAIR_CODE='+JSON.stringify(pair)+'\n',{mode:0o600})
const url=JSON.parse(readFileSync(keys)).url
if(url) writeFileSync(dir+'Endpoint.gs','const APP_URL='+JSON.stringify(url)+'\n')
