import {randomBytes} from 'node:crypto'
import {readFileSync, writeFileSync} from 'node:fs'
import {execFileSync} from 'node:child_process'

const file='private/config.json'
const local=JSON.parse(readFileSync(file))
if(!local.couponKey){
  local.couponKey=randomBytes(32).toString('hex')
  writeFileSync(file,JSON.stringify(local,null,2)+'\n')
}
execFileSync(process.env.GH_BIN||'gh',['secret','set','COUPON_KEY','--repo','ichmak/santaway'],{input:local.couponKey})
