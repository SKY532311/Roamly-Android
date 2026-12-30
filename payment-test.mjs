import assert from 'node:assert/strict'
Object.assign(process.env,{DB_PATH:':memory:',PORT:'8191',RZP_ID:'mock',RZP_SECRET:'mock'})
const request=fetch
let amount=10
globalThis.fetch=async(url,opts)=>{
 assert(url.startsWith('https://api.razorpay.com/v1/payment_links'))
 if(opts.body)assert.equal(JSON.parse(opts.body).amount,30000)
 return Response.json({id:'plink_mock',short_url:'https://rzp.io/mock',amount,amount_paid:amount,status:'paid',currency:'INR',reference_id:'roamly-1'})
}
await import('./server.mjs')
async function call(token,action,props={},fail=false){
 const res=await request('http://127.0.0.1:8191/api',{method:'POST',headers:{Authorization:token},body:JSON.stringify({action,...props})})
 const r=await res.json()
 assert.equal(res.ok,!fail,JSON.stringify(r));return r
}
const user=async name=>(await call('','register',{d:{login:name,password:'strong-test-only',name,city:'Delhi'}})).token
const a=await user('Host'),b=await user('Guest'),c=await user('Third')
await call(a,'Hosting',{d:{city:'Delhi',type:'Host',cap:2,price:300,bio:'Room',cover:'home'}})
const booking={to:0,d:{date:'2039-01-01',end:'2039-01-04',guests:1,note:'Hello',price:300}}
await call(b,'request',booking)
await call(b,'Chat',{to:0,d:{msg:'private'}})
let third=await call(c,'state')
assert.equal(third.messages.length+third.requests.length,0)
const accept={key:1,status:'Accepted'}
await call(c,'decide',accept,true)
await call(a,'decide',accept)
await call(c,'request',booking)
await call(a,'decide',{...accept,key:2},true)
await call(c,'pay',{key:1},true)
await call(b,'pay',{key:1})
await call(b,'verify',{key:1},true)
assert.equal((await call(b,'state')).requests[0].status,'Awaiting payment')
amount=30000
assert.equal((await call(b,'verify',{key:1})).requests[0].status,'Paid')
console.log('PASS isolated messages, permissions, conflicts and simulated payment verification')
process.exit(0)
