// Rules shared by the Apps Script server and the offline preview. Dates use Bangkok time.
function newShop(catalog) {
  return {catalog, days:[], orders:[], settings:{name:'ร้านข้าวแกงยาย',notice:'',paused:true}, rev:0, log:[]}
}
function shopDate(date,n=0) {
  return new Date(Date.parse(date+'T00:00:00Z')+86400000*n).toISOString().slice(0,10)
}
function shopSlots(day,now) {
  const slots=[]
  for(let i=0;i<48;i++){
    const t=String(i>>1).padStart(2,'0')+(i%2?':30':':00')
    if(t>=day.start && t<day.end && day.date+'T'+t>now) slots.push(t)
  }
  return slots
}
function shopUsed(db,date,id) {
  return db.orders.filter(o=>o.date===date && o.status!=='cancel')
    .reduce((n,o)=>n+o.items.reduce((s,it)=>s+(it.id===id?it.qty:0),0),0)
}
function shopOpen(d,now){
  return d.open && d.from<=now && now<d.until && shopSlots(d,now).length>0
}
function applyShopEvent(db,e) {
  if(e.type==='settings') db.settings=e.value
  else {
    const rows=db[e.type], k=e.type==='days'?'date':'id'
    const i=rows.findIndex(row=>row[k]===e.value[k])
    if(i<0) rows.push(e.value)
    else rows[i]=e.value
  }
  db.rev++
  db.log.unshift({at:e.at,who:e.who,what:e.what})
  if(db.log.length>80) db.log.pop()
}
function runShop(db,q,actor,now,uuid,simulation=false) {
  function check(ok,msg){if(!ok) throw new Error(msg)}
  function text(v,n=80){return String(v||'').trim().slice(0,n)}
  const admin=['owner','staff'].includes(actor.role), customer=actor.role==='customer' && actor.id
  const date=q.date, action=q.action, dish=id=>db.catalog.find(m=>m.id===id)
  const day=db.days.find(d=>d.date===date)
  const summary=d=>({...d,lines:d.lines.map(l=>({...l,left:l.quota-shopUsed(db,d.date,l.id)}))})
  const nOk=n=>Number.isInteger(n)&&n>=0&&n<=9999
  let event,ticket
  function save(type,value,what){
    event={type,value,what,at:now,who:actor.role}
    applyShopEvent(db,event)
  }
  if(['settings','dish','day'].includes(action)){
    check(admin,'ไม่มีสิทธิ์')
    check(q.rev===db.rev,'ข้อมูลเปลี่ยนแล้ว โปรดโหลดใหม่ก่อนบันทึก')
  }
  if(action==='settings'){
    check(actor.role==='owner','ไม่มีสิทธิ์ตั้งค่าร้าน')
    check(text(q.name),'กรุณาระบุชื่อร้าน')
    save('settings',{name:text(q.name),notice:text(q.notice,200),paused:q.paused===true},'ตั้งค่าร้าน')
  }else if(action==='dish'){
    const name=text(q.name),price=q.price,photo=text(q.photo,500)
    check(!q.id||dish(q.id),'ไม่พบเมนู')
    check(name&&Number.isFinite(price)&&price>0&&price<=99999&&Math.abs(price*100-Math.round(price*100))<1e-6,'ตรวจชื่อและราคา')
    check(!photo||/^https:\/\/[^\s"<>]+$/i.test(photo),'รูปภาพต้องใช้ลิงก์ HTTPS')
    if(q.archived) check(!db.days.some(d=>d.date>=now.slice(0,10)&&d.lines.some(l=>l.id===q.id)),'เอาออกจากแผนขายก่อนลบ หรือใช้ปิดขาย')
    save('catalog',{id:q.id||uuid(),name,price,photo,unit:text(q.unit,15)||'ถุง',category:text(q.category,30)||'ทั่วไป',
      desc:text(q.desc,150),active:q.active===true&&!q.archived,archived:!!q.archived,featured:!!q.featured},(q.archived?'ลบ ':q.id?'แก้ไข ':'เพิ่ม ')+name)
  }else if(action==='day'){
    const validDate=s=>/^\d{4}-\d\d-\d\d$/.test(s)&&!isNaN(Date.parse(s))&&shopDate(s)===s
    const validTime=s=>/^([01]\d|2[0-3]):[0-5]\d$/.test(s)
    const stamp=s=>typeof s==='string'&&s.length===16&&s[10]==='T'&&validDate(s.slice(0,10))&&validTime(s.slice(11))
    check(validDate(date)&&[6,0].includes(new Date(date).getUTCDay())&&date>=now.slice(0,10),'เลือกวันเสาร์หรืออาทิตย์ที่ยังไม่ผ่าน')
    check(validTime(q.start)&&validTime(q.end)&&q.start<q.end&&[q.start,q.end].every(t=>/:(00|30)$/.test(t)),'ตรวจเวลารับทุกครึ่งชั่วโมง')
    check(stamp(q.from)&&stamp(q.until)&&q.from<q.until&&q.until<=date+'T'+q.end,'ตรวจวันเวลาเปิดและปิดจอง')
    check(!q.open||shopSlots(q,q.from>now?q.from:now).length&&now<q.until,'ไม่มีรอบรับหลังเวลาเปิดจอง กรุณาตรวจช่วงเวลาจองและเวลารับ')
    check(Array.isArray(q.lines)&&q.lines.length<=100,'ตรวจรายการ')
    const lines=q.lines.map(({id,total,quota},i)=>{
      const m=dish(id)
      check(m&&!m.archived&&q.lines.findIndex(l=>l.id===id)===i,'ไม่พบเมนูหรือเมนูซ้ำ')
      check(nOk(total)&&nOk(quota)&&quota<=total,'จำนวนเปิดจองเกินจำนวนทำ หรือจำนวนไม่ถูกต้อง')
      return {id,total,quota}
    })
    const active=db.orders.filter(o=>o.date===date&&['booked','ready'].includes(o.status))
    check(active.every(o=>o.time>=q.start&&o.time<q.end),'มีนัดรับอยู่นอกเวลาที่เลือก')
    for(const l of day?day.lines:[]){
      const updated=lines.find(x=>x.id===l.id)
      check((updated?updated.quota:0)>=shopUsed(db,date,l.id),'ลดจำนวนต่ำกว่าที่จองไว้ไม่ได้')
    }
    check(!q.open||lines.some(l=>l.quota>0&&dish(l.id).active),'เลือกเมนูพร้อมขายและจำนวนที่เปิดจอง')
    save('days',{date,open:q.open===true,start:q.start,end:q.end,from:q.from,until:q.until,lines},'จัดเมนู '+date)
  }else if(action==='book'){
    check(customer,'กรุณาเปิดผ่าน LINE')
    check(typeof q.key==='string'&&/^[\w-]{10,80}$/.test(q.key),'ไม่พบรหัสคำขอ')
    ticket=db.orders.find(o=>o.uid===actor.id&&o.key===q.key)
    if(!ticket){
      check(!db.settings.paused&&day&&shopOpen(day,now),'ยังไม่เปิดหรือปิดรับจองแล้ว')
      check(shopSlots(day,now).includes(q.time),'กรุณาเลือกเวลารับใหม่')
      check(text(q.name)&&/^0\d{8,9}$/.test(text(q.phone,20)),'ตรวจชื่อและเบอร์ติดต่อ 9–10 หลัก')
      check(Array.isArray(q.items)&&q.items.length&&q.items.length<=100,'ไม่มีรายการอาหาร')
      const items=q.items.map(({id,price,name,qty,unit},i)=>{
        check(q.items.findIndex(l=>l.id===id)===i,'รายการซ้ำ')
        check(Number.isInteger(qty)&&qty>0&&qty<=99,'จำนวนไม่ถูกต้อง')
        const l=day.lines.find(x=>x.id===id), m=dish(id)
        check(l&&m&&m.active&&m.price===price&&m.name===name,'เมนูหรือราคาเปลี่ยน โปรดตรวจอีกครั้ง')
        check(unit===m.unit,'หน่วยขายเปลี่ยน โปรดโหลดเมนูใหม่ก่อนยืนยัน')
        check(l.quota-shopUsed(db,date,id)>=qty,m.name+' เหลือไม่พอ โปรดโหลดใหม่')
        return {id,price,name,qty,unit:m.unit}
      })
      const total=Math.round(items.reduce((n,it)=>n+it.qty*it.price*100,0))/100
      const id='A'+date.replace(/-/g,'').slice(2)+'-'+String(db.orders.filter(o=>o.date===date).length+1).padStart(3,'0')
      ticket={id,date,time:q.time,uid:actor.id,key:q.key,name:text(q.name),phone:text(q.phone,20),note:text(q.note,300),items,total,status:'booked',created:now}
      save('orders',ticket,'รับจอง '+id)
    }
  }else if(action==='status'){
    const o=db.orders.find(row=>row.id===q.id)
    check(o&&(admin||(customer&&o.uid===actor.id&&o.status==='booked'&&q.status==='cancel'&&o.date+'T'+o.time>now)),'ไม่มีสิทธิ์เปลี่ยนรายการนี้')
    const allowed={booked:['ready','cancel','missed'],ready:['done','cancel','missed']}
    check((allowed[o.status]||[]).includes(q.status)&&q.expectedStatus===o.status,'สถานะเปลี่ยนแล้ว โปรดโหลดใหม่')
    check(q.status!=='missed'||now>=o.date+'T'+o.time,'ยังไม่ถึงเวลานัดรับ')
    check(simulation||!['ready','done'].includes(q.status)||now.slice(0,10)>=o.date,'ยังไม่ถึงวันรับอาหาร')
    ticket={...o,status:q.status,updated:now}
    save('orders',ticket,o.id+' '+({ready:'พร้อมรับ',done:'รับแล้ว',cancel:'ยกเลิก',missed:'ไม่มารับ'})[q.status])
  }else check(action==='view','โปรดโหลดเว็บเวอร์ชันใหม่')
  let data
  if(admin) data={...db,days:db.days.map(summary),role:actor.role,now}
  else {
    const active=db.catalog.filter(m=>m.active&&!m.archived)
    const ids=new Set(active.map(m=>m.id))
    const offered=l=>ids.has(l.id)&&l.quota>0
    const plans=db.settings.paused?[]:db.days.filter(d=>d.open&&d.lines.some(offered))
    const days=plans.filter(d=>shopOpen(d,now)).map(d=>({
      date:d.date,slots:shopSlots(d,now),until:d.until,lines:summary(d).lines.filter(offered).map(l=>({id:l.id,left:l.left}))
    })).sort((a,b)=>a.date.localeCompare(b.date))
    const nextOpen=plans.filter(d=>d.from>now&&shopOpen(d,d.from)).map(d=>d.from).sort()[0]||''
    const catalog=active.filter(m=>days.some(d=>d.lines.some(l=>l.id===m.id)))
    const preview=active.filter(m=>!catalog.includes(m))
    data={settings:db.settings,days,catalog,preview,nextOpen,now,orders:customer?db.orders.filter(o=>o.uid===actor.id):[]}
  }
  return {event,ticket,data}
}

// Browser-only pending receipt. Never persist names or phone numbers.
async function bookingKey(customer,payload){
  const bytes=new TextEncoder().encode(JSON.stringify([customer,payload]))
  const digest=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes))).join('-')
  const pending=JSON.parse(localStorage.getItem('pendingReceipt')||'null')
  if(pending?.digest===digest)return pending.key
  const key=crypto.randomUUID()
  localStorage.setItem('pendingReceipt',JSON.stringify({key,digest}))
  return key
}
