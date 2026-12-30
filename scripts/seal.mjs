import {readFileSync,writeFileSync} from 'node:fs'
import {randomBytes,pbkdf2Sync,createCipheriv} from 'node:crypto'
const pin=readFileSync(0,'utf8').trim()
if(!/^\d{4}$/.test(pin)) throw Error('Нужны четыре цифры')
const salt=randomBytes(16), iv=randomBytes(12)
const cipher=createCipheriv('aes-256-gcm',pbkdf2Sync(pin,salt,600000,32,'sha256'),iv)
const data=readFileSync('private/config.json')
const {eta}=JSON.parse(data)
const box=Buffer.concat([salt,iv,cipher.update(data),cipher.final(),cipher.getAuthTag()])
writeFileSync('data/config.json',JSON.stringify({eta,box:box.toString('base64')})+'\n')
