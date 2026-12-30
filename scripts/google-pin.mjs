import {readFileSync,writeFileSync} from 'node:fs'
import {randomBytes,createHash} from 'node:crypto'
const pin=readFileSync(0,'utf8').trim()
if(!/^\d{4}$/.test(pin)) throw Error('Нужны четыре цифры')
const path='private/gas-keys.json'
const keys=JSON.parse(readFileSync(path))
keys.pinSalt=randomBytes(32).toString('hex')
keys.pinHash=createHash('sha256').update(keys.pinSalt+pin).digest('base64')
delete keys.couponKey
writeFileSync(path,JSON.stringify(keys),{mode:0o600})
