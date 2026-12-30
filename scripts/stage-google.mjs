import {copyFileSync,readFileSync,writeFileSync,existsSync} from 'node:fs'
import {randomBytes} from 'node:crypto'
const dir='private/gas-project/'
const keys='private/gas-keys.json'
if(!existsSync(keys)) writeFileSync(keys,JSON.stringify({
  pair:randomBytes(8).toString('hex')
}),{mode:0o600})
const {pair,pinSalt,pinHash}=JSON.parse(readFileSync(keys))
if(!pinSalt || !pinHash) throw Error('Run scripts/google-pin.mjs before staging')
for(const file of ['Code.gs','appsscript.json']) copyFileSync('google/'+file,dir+file)
writeFileSync(dir+'Settings.gs','const PIN_SALT='+JSON.stringify(pinSalt)+'\nconst PIN_HASH='+JSON.stringify(pinHash)+'\nconst PAIR_CODE='+JSON.stringify(pair)+'\n',{mode:0o600})
const url=JSON.parse(readFileSync(keys)).url
if(url) writeFileSync(dir+'Endpoint.gs','const APP_URL='+JSON.stringify(url)+'\n')
