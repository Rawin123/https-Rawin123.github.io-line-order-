'use strict'
const app=document.getElementById('app'), toast=document.getElementById('toast')
const admin=document.body.dataset.view==='admin'
const demo=location.protocol==='file:'||['localhost','127.0.0.1'].includes(location.hostname)
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))
const money=n=>'฿'+Number(n).toLocaleString('th-TH',{maximumFractionDigits:2})
const thai=d=>new Date(d+'T00:00:00Z').toLocaleDateString('th-TH',{weekday:'long',day:'numeric',month:'short',year:'numeric',timeZone:'Asia/Bangkok'})
const stamp=s=>s.slice(0,10).split('-').reverse().join('/')+' '+s.slice(11,16)
const statuses={booked:'รอจัด',ready:'พร้อมรับ',done:'รับแล้ว',cancel:'ยกเลิก',missed:'ไม่มารับ'}
const roles={owner:'เจ้าของร้าน',staff:'พนักงาน',customer:'ลูกค้า'}
const paths={
 pot:'M2 11h20M4 11c0 6 4 9 8 9s8-3 8-9M7 21h10M8 7c-2-2 2-3 0-5m4 5c-2-2 2-3 0-5m4 5c-2-2 2-3 0-5',
 home:'M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z',
 menu:'M4 3v6a3 3 0 006 0V3M7 3v18M19 21V3q-5 3-5 11h5',
 week:'M4 5h16v16H4zM4 10h16M8 3v4m8-4v4M8 14h2m4 0h2m-8 3h2',
 orders:'M5 3h14v18l-3-2-4 2-4-2-3 2zM9 8h6m-6 4h6m-6 4h3',
 stats:'M4 20V9m6 11V4m6 16v-7m5 7H2',
 settings:'M3 6h7m4 0h7M3 12h12m4 0h2M3 18h2m4 0h12M10 4h4v4h-4zM15 10h4v4h-4zM5 16h4v4H5z',
 bag:'M4 8h16l1 13H3zM8 10V6a4 4 0 018 0v4',
 refresh:'M21 5v6h-6M3 19v-6h6M4 8a9 9 0 0117 3M3 13a9 9 0 0017 3',
 arrow:'M4 12h15m-6-6 6 6-6 6',clock:'M12 3a9 9 0 1 1 0 18 9 9 0 1 1 0-18M12 7v5l4 2'
}
const icon=k=>`<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${paths[k]}"/></svg>`
const btn=(a,label,c='',more='')=>`<button type="button" data-act="${esc(a)}" class="${c}" ${more}>${label}</button>`
const input=(title,key,val='',type='text',attrs='')=>`<label>${title}<input type="${type}" name="${key}" value="${esc(val)}" ${attrs}></label>`
const check=(title,k,v)=>`<label class="check"><input type="checkbox" name="${k}" ${v?'checked':''}>${title}</label>`
const opt=(value,label,selected)=>`<option value="${esc(value)}" ${value===selected?'selected':''}>${esc(label)}</option>`
const blank=s=>`<div class="empty">${icon('pot')}<p>${esc(s)}</p></div>`
const tag=s=>`<span class="tag ${s}">${statuses[s]}</span>`
const submit=label=>`<button type="submit" class="primary">${label}</button>`
function notice(msg,bad=false){
  clearTimeout(notice.timer);toast.textContent=msg;toast.className=bad?'show error':'show'
  notice.timer=setTimeout(()=>toast.className='',bad?6500:3500)
}
function art(m){
  // Original dish illustrations for menu items without a photograph.
  const tea=/ชา|กาแฟ/.test(m.name), soup=/แกง|ต้ม/.test(m.name), egg=/ไข่/.test(m.name)
  const plate=tea?'<path d="M32 18h36l-5 66H37Z" fill="#fbf3de"/><path d="M35 28h30l-5 52H40Z" fill="#d97a26"/><path d="M38 36h24l-1 15-22 12Z" fill="#ffb95f"/><path d="M54 33l5-24" stroke="#195545" stroke-width="4"/><path d="M30 18h40" stroke="#fff" stroke-width="5"/>':
    `<circle cx="50" cy="53" r="40" fill="#142d2425"/><circle cx="50" cy="49" r="40" fill="#fffaf0"/><circle cx="50" cy="49" r="33" fill="${soup?'#d85a2c':'#ffdfa4'}"/>
    <path d="M18 53Q24 27 47 34T77 60Q64 88 34 76Q20 69 18 53Z" fill="${soup?'#f79936':egg?'#ab6031':'#eeb04c'}"/>
    ${Array.from({length:18},(_,i)=>`<ellipse cx="${50+Math.sin(i*7)*24}" cy="${49+Math.cos(i*11)*20}" rx="${i%4+2}" ry="3" fill="${['#864123','#59903a','#fae8b1','#dc4425','#e79d43'][i%5]}"/>`).join('')}
    <path d="M23 50Q19 28 38 37Q41 51 23 50M29 46Q36 24 48 29Q45 43 29 46" fill="#42652b"/>
    ${egg?'<path fill="#fffdf4" d="M50 25q11-10 21 0t5 20q-2 11-19 8T45 40q-5-8 5-15"/><circle fill="#ffa300" cx="60" cy="37" r="11"/>':'<path d="M58 50q-9-16 7-17t5 19" fill="none" stroke="#ffceb0" stroke-width="7"/>'}`
  return `<span class="dishpic"><svg viewBox="0 0 100 100" aria-hidden="true">${plate}</svg>${m.photo?`<img loading="lazy" src="${esc(m.photo)}" referrerpolicy="no-referrer" alt="">`:''}</span>`
}
app.addEventListener('error',e=>{if(e.target.tagName==='IMG')e.target.hidden=true},true)
let data, role=admin?(demo?'owner':''):'customer',pin='',profile=null,busy=false
let page=admin?'home':'menu', date='', cart={}, edit='',filter='',category='',query='',draft=null,weekOffset=0,copyFrom='',latest=''
let pendingCart=null
const cartState=()=>JSON.stringify([date,cart,draft])
function resetBasket(){cart={};draft=null;pendingCart=null}
const dish=id=>data.catalog.find(m=>m.id===id)
const day=()=>data.days.find(d=>d.date===date)
const orders=()=>data.orders.filter(o=>o.date===date).sort((a,b)=>a.time.localeCompare(b.time))
const brand=()=>`<div class="brand"><i>${icon('pot')}</i><div><strong>${esc(data?.settings.name||'ร้านข้าวแกงยาย')}</strong><small>${admin?'จัดการหลังร้าน':'จองล่วงหน้า · รับที่หน้าร้าน'}</small></div></div>`
const demoBar=()=>demo?`<div class="demo">โหมดทดลอง · ข้อมูลในเครื่อง <a href="${admin?'index':'admin'}.html">เปิดหน้า${admin?'ลูกค้า':'หลังร้าน'} ↗</a></div>`:''
function login(){
  app.innerHTML=demoBar()+`<div class="login"><form id="login" class="panel stack">${brand()}
    <div><h1>เข้าสู่ระบบหลังร้าน</h1><p>เลือกบัญชีของคุณเพื่อจัดการเมนูและรายการจอง</p></div>
    <label>สิทธิ์เข้าใช้งาน<select name="role"><option value="owner">เจ้าของร้าน</option><option value="staff">พนักงาน</option></select></label>
    ${demo?'':input('รหัสผู้ดูแล','pin','','password','required autocomplete="current-password" maxlength="64"')}
    ${submit('เข้าสู่ระบบ '+icon('arrow'))}<small>เจ้าของเปิดดูรหัสได้จากเมนูร้านข้าวแกงยายใน Google ชีต</small></form></div>`
}
async function loadJS(src){
  return new Promise((resolve,reject)=>{const s=document.createElement('script');s.onload=resolve;s.onerror=reject;s.src=src;document.head.append(s)})
}
async function api(q){
  if(demo)return demoRequest(q,{role,id:admin?undefined:'demo-client'})
  const guest=!admin&&!profile
  if(guest&&q.action!=='view')throw Error('เปิดผ่าน LINE เพื่อจองอาหาร')
  const res=await fetch(API_URL+(guest?'?action=weekend':''),guest?{cache:'no-store'}:{
    method:'POST',headers:{'Content-Type':'text/plain;charset=utf-8'},
    body:JSON.stringify({...q,...(admin?{role,pin}:{token:liff.getAccessToken()})})})
  const out=await res.json()
  if(!out.ok)throw Error(out.error||'บันทึกไม่สำเร็จ')
  if(out.version!==2)throw Error('กำลังอัปเดตระบบ โปรดลองใหม่อีกครั้ง')
  return out
}
async function send(q={action:'view'},after){
  if(busy)return
  busy=true;app.inert=true;document.body.classList.add('busy')
  try{
    let out,guestFallback=false
    try{out=await api({...q,rev:data?.rev})}
    catch(err){
      if(admin||demo||data||!profile||q.action!=='view')throw err
      profile=null;guestFallback=true
      out=await api({action:'view'})
    }
    const previous=data
    data=out.data
    if(admin&&!date)date=data.days.filter(d=>d.date>=data.now.slice(0,10)).sort((a,b)=>a.date.localeCompare(b.date))[0]?.date||saturday()
    let adjusted=false
    if(!admin&&!day()){date=data.days[0]?.date||'';resetBasket();if(page==='cart')page='menu'}
    if(!admin&&q.action==='view'){
      let pending
      try{pending=JSON.parse(localStorage.getItem('pendingReceipt')||'null')}catch(_){}
      const found=pending&&data.orders.find(o=>o.key===pending.key)
      if(found){
        if(pendingCart?.key===found.key&&pendingCart.state===cartState())resetBasket()
        latest=found.id;page='history';localStorage.removeItem('pendingReceipt')
      }
    }
    if(!admin&&day()&&q.action!=='book'){
      for(const id of Object.keys(cart)){
        const line=day().lines.find(l=>l.id===id), old=previous?.catalog.find(m=>m.id===id), next=dish(id)
        if(!line||!next||!old||['price','name','unit'].some(k=>old[k]!==next[k])||cart[id]>line.left){
          delete cart[id];adjusted=true
        }
      }
      if(adjusted&&!cartItems().length)draft=null
    }
    if(after)after(out)
    render()
    if(guestFallback)notice('ดูเมนูได้ แต่ตรวจสอบบัญชีไม่ได้ กรุณาเปิดจาก LINE อีกครั้งเพื่อจอง',true)
    else if(adjusted)notice('เมนูหรือจำนวนเปลี่ยน จึงนำรายการที่ใช้ไม่ได้ออก กรุณาตรวจตะกร้าอีกครั้ง',true)
    else if(out.notified===false)notice('บันทึกแล้ว แต่ส่งข้อความ LINE ไม่สำเร็จ',true)
    else if(q.action==='book'&&out.ticket.status!=='booked')notice('พบใบเดิม · '+statuses[out.ticket.status])
    else if(q.action!=='view')notice(q.action==='book'?'จองสำเร็จ · '+out.ticket.id:'บันทึกเรียบร้อย')
  }catch(err){
    if(!data)admin?login():app.innerHTML=`<div class="login"><section class="panel stack">${brand()}<p>โหลดเมนูไม่ได้ในขณะนี้</p>${btn('reload','ลองอีกครั้ง')}</section></div>`
    notice(err.message||'เชื่อมต่อไม่สำเร็จ',true)
  }finally{busy=false;app.inert=false;document.body.classList.remove('busy')}
}
function saturday(){
  const d=data.now.slice(0,10)
  return shopDate(d,(6-new Date(d).getUTCDay()+7)%7)
}
const navs={home:'ภาพรวม',menu:'คลังเมนู',week:'เมนูประจำสัปดาห์',orders:'รายการจอง',stats:'รายงาน',settings:'ตั้งค่าร้าน'}
const tabs=()=>Object.entries(navs).map(([k,t])=>btn('page:'+k,icon(k)+t,page===k?'active':'')).join('')
function dates(){
  const all=new Set([...data.days,...data.orders].map(d=>d.date))
  all.add(saturday());all.add(shopDate(saturday(),1))
  if(date)all.add(date)
  return `<select aria-label="วันที่รับอาหาร" id="date">${[...all].sort().map(d=>opt(d,thai(d),date)).join('')}</select>`
}
function render(){
  if(!data)return login()
  if(!admin)return customer()
  const content={home:dashboard,menu:catalog,week:weekly,orders:orderList,stats:report,settings:settings}[page]()
  app.innerHTML=demoBar()+`<div class="shell"><aside>${brand()}<nav>${tabs()}</nav><div class="asideFoot">${roles[role]} ${btn('logout','ออกจากระบบ','ghost')}</div></aside>
    <main><div class="row title"><div><small>${roles[role]} · เวลาไทย</small><h1>${navs[page]}</h1></div>
    <div class="row">${['home','orders','stats'].includes(page)?dates():''}${btn('reload',icon('refresh'),'square','aria-label="โหลดใหม่"') }${btn('logout','ออก','mobile')}</div></div>
    ${data.settings.paused?`<div class="warn">ปิดรับจองทั้งร้านอยู่ · ยังจัดแผนขายและดูรายการเดิมได้</div>`:''}
    ${content}</main></div>`
}
function metrics(rows){
  const done=rows.filter(o=>o.status==='done')
  return `<div class="metrics">${[['ทั้งหมด',rows.length,'orders'],['รอจัด',rows.filter(o=>o.status==='booked').length,'clock'],['พร้อมรับ',rows.filter(o=>o.status==='ready').length,'bag'],['รับแล้ว '+done.length+' ใบ',money(done.reduce((n,o)=>n+o.total,0)),'stats']].map(([k,v,i])=>`<div class="metric"><span>${icon(i)}${k}</span><strong>${v}</strong></div>`).join('')}</div>`
}
function prep(rows){
  const list=new Map()
  for(const o of rows.filter(o=>o.status==='booked'))for(const it of o.items){
    const k=it.name+' · '+it.unit;list.set(k,(list.get(k)||0)+it.qty)
  }
  return `<section class="panel"><h2>ต้องจัดเตรียม</h2><p>รวมเฉพาะรายการที่รอจัด</p>${[...list].map(([name,qty])=>`<div class="line"><span>${esc(name)}</span><b>× ${qty}</b></div>`).join('')||blank('ไม่มีรายการรอจัด')}</section>`
}
function dashboard(){
  const rows=orders(), pending=rows.filter(o=>['ready','booked'].includes(o.status))
  const d=day(), lines=d?.lines.filter(l=>l.quota>0&&dish(l.id)?.active)||[]
  const state=data.settings.paused?'ปิดรับจองทั้งร้าน':!d?'ยังไม่ได้จัดเมนูวันนี้':!lines.length?'ไม่มีเมนูเปิดจอง':!shopOpen(d,data.now)?'ยังไม่เปิดรับจอง':lines.some(l=>l.left>0)?'กำลังเปิดรับจอง':'จองเต็มแล้ว'
  return `<div class="hero"><div><small>รอบรับอาหาร · ${thai(date)}</small><h2>${state}</h2>
    ${btn('page:week','จัดเมนูประจำวัน '+icon('arrow'),'white')}</div>${art({name:'ข้าวไข่ดาว'})}</div>
    ${metrics(rows)}<div class="columns"><section class="panel"><div class="row"><h2>คิวรับอาหาร</h2>${btn('page:orders','ดูทั้งหมด '+icon('arrow'),'ghost')}</div>
    ${pending.slice(0,6).map(o=>`<button class="queue" data-act="find:${esc(o.id)}"><b>${o.time}</b><span>${esc(o.name)}<small>${esc(o.id)} · ${money(o.total)}</small></span>${tag(o.status)}</button>`).join('')||blank('ไม่มีคิวค้างในวันนี้')}</section>${prep(rows)}</div>`
}
function catalog(){
  const m=dish(edit)||{active:true,unit:'ถุง',category:'อาหาร'}
  if(edit)return `<form id="dish" class="panel stack"><h2>${m.id?'แก้ไข':'เพิ่ม'}เมนู</h2>
    ${input('ชื่อเมนู','name',m.name,'text','required maxlength="80"')}
    <div class="pair">${input('ราคา (บาท)','price',m.price,'number','required min="0.01" step="0.01" max="99999"') }${input('หน่วยขาย','unit',m.unit,'text','required maxlength="15"')}</div>
    ${input('หมวดหมู่','category',m.category,'text','maxlength="30"') }
    ${input('รายละเอียด','desc',m.desc,'text','maxlength="150"') }
    ${input('ลิงก์รูปอาหาร HTTPS (ถ้ามี)','photo',m.photo,'url','maxlength="500" placeholder="https://…"')}
    <div class="row">${check('พร้อมขาย','active',m.active)}${check('เมนูแนะนำ','featured',m.featured)}</div>
    <div class="row">${submit('บันทึกเมนู') }${btn('page:menu','ย้อนกลับ') }${m.id?btn('archive','ลบเมนู','danger'):''}</div></form>`
  const list=data.catalog.filter(m=>!m.archived)
  return `<div class="row"><h2>อาหารทั้งหมด · ${list.length}</h2>${btn('edit:new','＋ เพิ่มเมนู','primary')}</div>
    <section class="panel stack"><b>รายการ “พร้อมขาย” จะแสดงใน LINE พร้อมราคา</b><p>ให้ลูกค้าจองได้โดยเลือกวัน ติ๊กเมนู ใส่จำนวนเปิดจอง และเปิดรอบในเมนูประจำสัปดาห์</p>${btn('page:week','จัดรอบเสาร์–อาทิตย์ '+icon('arrow'),'soft')}</section>
    <section class="panel">${list.map(m=>`<div class="foodline">${art(m)}<div><b>${esc(m.name)}</b><small>${esc(m.category)} · ${money(m.price)} / ${esc(m.unit)}</small></div>
      ${btn('toggle:'+m.id,m.active?'พร้อมขาย':'ปิดขาย',m.active?'soft':'') }${btn('edit:'+m.id,'แก้ไข')}</div>`).join('')||blank('เริ่มจากการเพิ่มเมนูแรก')}</section>`
}
function weekly(){
  const d=day(), src=copyFrom?data.days.find(x=>x.date===copyFrom):d
  const today=data.now.slice(0,10)
  const days=Array.from({length:58},(_,i)=>shopDate(today,i)).filter(d=>[0,6].includes(new Date(d).getUTCDay()))
  if(!days.includes(date))date=days[0]
  const from=shopDate(date,new Date(date).getUTCDay()===0?-3:-2)+'T08:00'
  return `<div class="row"><select aria-label="วันจัดเมนู" id="date">${days.map(x=>opt(x,thai(x),date)).join('')}</select>
    ${btn('copy','คัดลอกสัปดาห์ก่อน')}</div>
    <form class="stack" id="plan"><section class="panel stack">
      <div class="row"><h2>รอบรับอาหาร</h2>${check('เปิดจองวันนี้','open',d?.open)}</div>
      <div class="pair">${input('เปิดจองตั้งแต่','from',d?.from||from,'datetime-local','required') }${input('ปิดจอง','until',d?.until||date+'T11:30','datetime-local','required')}</div>
      <div class="pair">${input('เริ่มรับอาหาร','start',src?.start||'07:00','time','step="1800" required') }${input('สิ้นสุดรอบสุดท้าย','end',src?.end||'12:00','time','step="1800" required')}</div>
      <p>นัดรับทุก 30 นาที · ตั้งเวลาเปิดจองก่อนรอบสุดท้าย ติ๊กเมนูและใส่จำนวนเปิดจองมากกว่า 0 จึงจะจองได้</p></section>
      <section class="panel"><h2>เลือกอาหารสำหรับรอบนี้</h2>
      ${data.catalog.filter(m=>!m.archived).map(m=>{
        const l=src?.lines.find(x=>x.id===m.id), n=shopUsed(data,date,m.id)
        return `<div class="allocation" data-id="${esc(m.id)}"><div>${check(esc(m.name),'include',!!l)}<small>${m.active?money(m.price)+' / '+esc(m.unit):'ปิดขายในคลัง'} · จองแล้ว ${n}</small></div>
        ${input('ทำทั้งหมด','total',l?.total??0,'number','min="0" max="9999" required') }${input('เปิดจอง','quota',l?.quota??0,'number','min="0" max="9999" required')}
        <label>หน้าร้าน<output>${l?l.total-l.quota:0}</output></label></div>`
      }).join('')}</section>${submit('บันทึกแผนขาย')}</form>`
}

function receipt(o){
  const active=['booked','ready'].includes(o.status)
  const early=!demo&&o.date>data.now.slice(0,10)
  const action=(s,label,cls='')=>btn('status:'+s+':'+o.id,label,cls)
  return `<article class="panel receipt">
    <div class="row"><b>${esc(o.id)}</b>${tag(o.status)}</div>
    <h2>${o.time} น. · ${esc(o.name)}</h2><small>${thai(o.date)} · ${esc(o.phone)}</small>
    ${o.items.map(i=>`<div class="line"><span>${esc(i.name)} · ${i.qty} ${esc(i.unit)}</span><b>${money(i.price*i.qty)}</b></div>`).join('')}
    ${o.note?`<p class="warn">${esc(o.note)}</p>`:''}
    <div class="row sum"><span>รวม · ชำระที่ร้าน</span><b>${money(o.total)}</b></div>
    <div class="row">${admin&&active?(early?'<small>จัดและส่งมอบได้เมื่อถึงวันรับ</small>':o.status==='booked'?action('ready','จัดแล้ว · พร้อมรับ','primary'):action('done','ยืนยันรับอาหารแล้ว','primary')):''}
    ${active&&(admin||o.status==='booked'&&o.date+'T'+o.time>data.now)?action('cancel','ยกเลิกการจอง','danger'):''}
    ${admin&&active&&o.date+'T'+o.time<=data.now?action('missed','ไม่มารับ'):''}</div>
  </article>`
}
function orderList(){
  const rows=orders()
  return `<div class="row"><input aria-label="ค้นหาการจอง" type="search" id="search" placeholder="ชื่อ เลขจอง หรือเบอร์โทร" value="${esc(query)}">
    <select id="filter" aria-label="สถานะ">${opt('','ทุกสถานะ',filter)}${Object.entries(statuses).map(([s,t])=>opt(s,t,filter)).join('')}</select></div>
    <div class="columns"><div class="stack" id="results">${results()}</div>${prep(rows)}</div>`
}
function results(){
  return orders().filter(o=>(!filter||o.status===filter)&&(o.id+o.name+o.phone).toLowerCase().includes(query.toLowerCase())).map(receipt).join('')||blank('ไม่พบรายการจอง')
}
function reportRows(){
  const sat=new Date(date).getUTCDay()===0?shopDate(date,-1):date
  return data.orders.filter(o=>o.date===sat||o.date===shopDate(sat,1))
}
function report(){
  const rows=reportRows(), paid=rows.filter(o=>o.status==='done')
  const counts={},sales={},times={}
  for(const o of data.orders.filter(o=>o.status==='done')){
    const sat=new Date(o.date).getUTCDay()===0?shopDate(o.date,-1):o.date
    sales[sat]=(sales[sat]||0)+o.total
  }
  for(const o of paid)for(const it of o.items)counts['• '+it.name]=(counts['• '+it.name]||0)+it.qty
  for(const o of rows)times[o.time]=(times[o.time]||0)+1
  const rank=obj=>Object.entries(obj).sort((a,b)=>b[1]-a[1])
  const list=Object.entries(sales).sort().slice(-8)
  const max=Math.max(1,...list.map(x=>x[1]))
  const sum=day=>money(paid.filter(o=>new Date(o.date).getUTCDay()===day).reduce((n,o)=>n+o.total,0))
  return `<div class="row"><h2>สรุปเสาร์–อาทิตย์ของสัปดาห์ที่เลือก</h2>${btn('export','ส่งออก CSV')}</div>
  ${metrics(rows)}<div class="columns"><section class="panel"><h2>ยอดรับจริงจากการจองออนไลน์</h2><p>เสาร์ ${sum(6)} · อาทิตย์ ${sum(0)}</p>
   ${list.map(([d,v])=>`<div class="graph"><span>${stamp(d).slice(0,5)}</span><i style="width:${100*v/max}%"></i><b>${money(v)}</b></div>`).join('')||blank('ยังไม่มีรายการส่งมอบ')}</section>
   <section class="panel"><h2>เมนูที่ส่งมอบ</h2>${rank(counts).slice(0,5).map(([k,n])=>`<div class="line">${esc(k)}<b>${n}</b></div>`).join('')||'<p>ยังไม่มีข้อมูล</p>'}
    <p>เวลานัดยอดนิยม ${rank(times)[0]?.[0]||'—'}</p><p>ยกเลิก ${rows.filter(o=>o.status==='cancel').length} ใบ · ไม่มารับ ${rows.filter(o=>o.status==='missed').length} ใบ</p></section></div>`
}
function settings(){
  const s=data.settings
  return `<div class="columns"><form id="settings" class="panel stack"><h2>ข้อมูลร้าน</h2>
  <fieldset ${role==='staff'?'disabled':''} class="stack">${input('ชื่อร้าน','name',s.name,'text','required maxlength="80"') }
  ${input('ประกาศหน้าร้าน','notice',s.notice,'text','maxlength="200"') }
  ${check('ปิดรับจองทั้งร้าน','paused',s.paused)}
  ${role==='owner'?submit('บันทึกการตั้งค่า'):'<p>เฉพาะเจ้าของร้านที่แก้ไขได้</p>'}</fieldset></form>
  <section class="panel"><h2>ประวัติการดำเนินการ</h2>${data.log.slice(0,30).map(e=>`<div class="activity"><small>${stamp(e.at)} · ${roles[e.who]}</small>${esc(e.what)}</div>`).join('')||blank('ยังไม่มีประวัติ')}</section></div>`
}
function cartItems(){
  return Object.keys(cart).filter(id=>cart[id]>0).map(id=>({...dish(id),qty:cart[id]}))
}
function amount(){
  return money(cartItems().reduce((n,it)=>n+it.price*it.qty,0))
}
function customer(){
  app.innerHTML=demoBar()+`<main class="customer"><div class="row">${brand()}${btn('reload',icon('refresh'),'square','aria-label="โหลดใหม่"')}</div>
   <div class="tabs">${btn('page:menu','เลือกอาหาร',page!=='history'?'active':'') }${btn('page:history','รายการจองของฉัน',page==='history'?'active':'')}</div>
   ${data.settings.notice?`<div class="warn">${esc(data.settings.notice)}</div>`:''}
   ${page==='history'?historyView():page==='cart'?checkout():storefront()}</main>`
}
function historyView(){
  if(!profile)return blank('เปิดผ่าน LINE เพื่อดูรายการจองของคุณ')
  const pickup=data.orders.some(o=>o.id===latest&&['booked','ready'].includes(o.status))
  return `${pickup?`<div class="success"><small>แจ้งเลขนี้ตอนรับอาหาร</small><h1>${esc(latest)}</h1></div>`:''}
  <div class="stack">${[...data.orders].reverse().map(receipt).join('')||blank('ยังไม่มีรายการจอง')}</div>`
}
function menuPreview(){
  const onDay=new Set(day()?.lines.map(l=>l.id))
  const list=[...data.catalog,...(data.preview||[])].filter(m=>!onDay.has(m.id))
    .sort((a,b)=>Number(!!b.featured)-Number(!!a.featured))
  if(!list.length)return ''
  return `<section class="stack"><div><h2>${day()?'เมนูอื่นของร้าน':'เมนูของร้าน'} · ${list.length} รายการ</h2>
    <p>${day()?'รายการเหล่านี้ไม่ได้เปิดจองในวันที่เลือก':'ดูราคาได้ก่อน เมนูที่จองได้ขึ้นอยู่กับวันรับอาหาร'}</p></div>
    <div class="products">${list.map(m=>`<article class="product">${art(m)}<div>
    ${m.featured?'<small class="hot">★ เมนูแนะนำ</small>':''}<h3>${esc(m.name)}</h3>
    ${m.desc?`<small>${esc(m.desc)}</small>`:''}<strong>${money(m.price)}</strong> / ${esc(m.unit)}
    </div></article>`).join('')}</div></section>`
}
function storefront(){
  if(!day())return `<section class="hero"><div><small>รับหน้าร้าน · เสาร์และอาทิตย์</small><h2>${data.settings.paused?'ปิดรับจองชั่วคราว':'ยังไม่เปิดรับจอง'}</h2><p>${data.nextOpen?'เปิดจอง '+stamp(data.nextOpen)+' น.':'ติดตามรอบถัดไปได้ที่ LINE ของร้าน'}</p></div>${art({name:'ไข่ดาว'})}</section>${menuPreview()}`
  const list=day().lines.map(l=>({...dish(l.id),left:l.left})).sort((a,b)=>Number(!!b.featured)-Number(!!a.featured))
  const cats=[...new Set(list.map(x=>x.category))]
  if(!cats.includes(category))category=''
  return `<section class="panel stack"><h2>${icon('week')} เลือกวันรับอาหาร</h2>
    <div class="days">${data.days.map(d=>btn('date:'+d.date,thai(d.date),d.date===date?'active':'')).join('')}</div>
    <small>ปิดจอง ${stamp(day().until)} น. · ชำระเงินที่ร้าน</small></section>
    <div class="chips">${['',...cats].map(c=>btn('cat:'+encodeURIComponent(c),esc(c||'ทั้งหมด'),c===category?'active':'')).join('')}</div>
    <div class="products">${list.filter(m=>!category||m.category===category).map(m=>`<article class="product">${art(m)}<div>
    ${m.featured?'<small class="hot">★ เมนูแนะนำ</small>':''}<h3>${esc(m.name)}</h3>
    ${m.desc?`<small>${esc(m.desc)}</small>`:''}<strong>${money(m.price)}</strong> / ${esc(m.unit)}
    <div class="row"><small>${m.left?'เหลือ '+m.left+' '+esc(m.unit):'จองเต็มแล้ว'}</small>
    ${profile?`<div class="stepper">${btn('minus:'+m.id,'−','',`aria-label="ลด ${esc(m.name)}" ${cart[m.id]?'':'disabled'}`)}
     <b>${cart[m.id]||0}</b>${btn('plus:'+m.id,'+','',`aria-label="เพิ่ม ${esc(m.name)}" ${(cart[m.id]||0)>=Math.min(99,m.left)?'disabled':''}`)}</div>`:''}</div></div></article>`).join('')||blank('ไม่มีอาหารพร้อมขาย')}</div>
    ${category?'':menuPreview()}
    <div class="cartbar">${profile?btn('page:cart',icon('bag')+' ตรวจตะกร้า · '+amount(),'primary',cartItems().length?'':'disabled'):'<p>เปิดผ่าน LINE เพื่อจองอาหาร</p>'}</div>`
}
function checkout(){
  if(!day()||!cartItems().length)return storefront()
  return `<form id="checkout" class="panel stack"><h2>ตรวจสอบการจอง</h2><b>${thai(date)}</b>
  ${cartItems().map(m=>`<div class="line"><span>${esc(m.name)} · ${m.qty} ${esc(m.unit)}</span><b>${money(m.price*m.qty)}</b></div>`).join('')}
  <div class="row"><b>รวม ${amount()}</b>${btn('page:menu','แก้ไขตะกร้า')}</div>
  <label>เวลารับอาหาร<select name="time" required><option value="">เลือกเวลา</option>${day().slots.map(t=>opt(t,t+' น.',draft?.time)).join('')}</select></label>
  ${input('ชื่อผู้รับ','name',draft?.name??profile.displayName,'text','required maxlength="80"')}
  ${input('เบอร์โทรศัพท์','phone',draft?.phone??'','tel','pattern="0[0-9]{8,9}" maxlength="10" required inputmode="tel" placeholder="08xxxxxxxx"')}
  ${input('หมายเหตุถึงร้าน','note',draft?.note,'text','maxlength="300"')}
  <small>ชำระเมื่อรับอาหาร · ร้านใช้ชื่อและเบอร์โทรเพื่อติดต่อเรื่องการจองนี้</small>
  ${submit('ยืนยันการจอง · '+amount())}</form>`
}

function exportCsv(){
  const rows=reportRows().map(o=>[o.id,o.date,o.time,statuses[o.status],o.items.map(i=>i.name+' × '+i.qty).join(' / '),o.total,o.status==='done'?o.total:0])
  rows.unshift(['เลขจอง','วันรับ','เวลา','สถานะ','อาหาร','ยอดจอง','รับเงินจริง'])
  const csv=rows.map(r=>r.map(v=>'"'+String(v).replace(/^[\s=+@-]/,"'$&").replaceAll('"','""')+'"').join(',')).join('\r\n')
  const a=document.createElement('a')
  a.href=URL.createObjectURL(new Blob(['\ufeff',csv],{type:'text/csv'}));a.download='weekend-'+date+'.csv';a.click()
  setTimeout(()=>URL.revokeObjectURL(a.href),5000)
}
function selectDate(d){
  if(d!==date&&Object.values(cart).some(Boolean)&&!confirm('การเปลี่ยนวันจะล้างอาหารในตะกร้า เปลี่ยนวันหรือไม่?'))return
  if(d!==date)resetBasket()
  date=d;copyFrom='';filter=query=category=''
  render()
}
app.onchange=e=>{if(e.target.id==='date')selectDate(e.target.value);if(e.target.id==='filter'){filter=e.target.value;render()}}
app.oninput=e=>{
  if(e.target.id==='search'){query=e.target.value;document.getElementById('results').innerHTML=results()}
  const line=e.target.closest('.allocation')
  if(line)line.querySelector('output').textContent=Number(line.querySelector('[name=total]').value)-Number(line.querySelector('[name=quota]').value)
}
app.onclick=async e=>{
  const target=e.target.closest('[data-act]')
  if(!target||busy)return
  const [action,a,b]=target.dataset.act.split(':')
  if(action==='reload'){
    if(!data||(!admin&&!profile)){location.reload();return}
    await send({action:'view'},()=>{resetBasket();copyFrom=edit='';if(page==='cart')page='menu'})
    return
  }
  if(action==='logout'){role=pin='';data=null;page='home';date=edit=query=filter=copyFrom='';login();return}
  if(action==='page'){
    if(page==='cart'&&document.getElementById('checkout'))draft=Object.fromEntries(new FormData(document.getElementById('checkout')))
    page=a;edit=copyFrom=query=filter=latest=''
    if(page==='week'&&(date<data.now.slice(0,10)||date>shopDate(data.now.slice(0,10),57)))date=saturday()
    if(page==='history'||(admin&&['orders','home','stats'].includes(page)))await send()
    else render()
    scrollTo(0,0);return
  }
  if(action==='status'){
    if(!confirm('เปลี่ยน '+b+' เป็น “'+statuses[a]+'” ใช่ไหม?'))return
    await send({action:'status',id:b,status:a,expectedStatus:data.orders.find(o=>o.id===b).status},()=>{latest='';query=''})
    return
  }
  if(action==='copy'){
    const last=shopDate(date,-7)
    if(!data.days.find(d=>d.date===last))return notice('สัปดาห์ก่อนไม่มีแผนสำหรับวันนี้',true)
    copyFrom=last;notice('คัดลอกเป็นร่างแล้ว ตรวจจำนวนและเวลาก่อนบันทึก')
  }
  if(action==='edit')edit=a
  if(action==='toggle'||action==='archive'){
    const m=dish(action==='toggle'?a:edit)
    if(action==='archive'&&!confirm('ลบเมนู '+m.name+' ออกจากคลัง?'))return
    await send({...m,action:'dish',active:!m.active,archived:action==='archive'},()=>edit='')
    return
  }
  if(action==='export')return exportCsv()
  if(action==='find'){page='orders';query=a;filter=''}
  if(action==='date')return selectDate(a)
  if(action==='cat')category=decodeURIComponent(a)
  if(action==='plus'||action==='minus'){
    const max=Math.min(99,day().lines.find(l=>l.id===a).left)
    cart[a]=Math.max(0,Math.min(max,(cart[a]||0)+(action==='plus'?1:-1)))
  }
  render()
}
app.onsubmit=async e=>{
  e.preventDefault()
  if(busy)return
  const f=e.target,v=Object.fromEntries(new FormData(f))
  if(f.id==='login'){role=v.role;pin=v.pin||'';await send();if(!data)pin=''}
  if(f.id==='settings')await send({...v,action:'settings',paused:!!v.paused})
  if(f.id==='dish')await send({...v,id:edit==='new'?null:edit,action:'dish',active:!!v.active,featured:!!v.featured,price:Number(v.price)},()=>edit='')
  if(f.id==='plan'){
    const lines=[...f.querySelectorAll('.allocation')].filter(l=>l.querySelector('[name=include]').checked)
      .map(l=>({id:l.dataset.id,total:Number(l.querySelector('[name=total]').value),quota:Number(l.querySelector('[name=quota]').value)}))
    await send({action:'day',date,lines,start:v.start,end:v.end,from:v.from,until:v.until,open:!!v.open},()=>copyFrom='')
  }
  if(f.id==='checkout'){
    if(!profile||!day()||!cartItems().length)return
    draft=v
    const payload={action:'book',...v,date,items:cartItems().map(({id,qty,price,name,unit})=>({id,qty,price,name,unit}))}
    let requestKey
    try{requestKey=await bookingKey(profile.userId||'demo',payload)}
    catch(_){notice('เบราว์เซอร์ไม่พร้อมเก็บเลขจอง กรุณาเปิดผ่าน LINE อีกครั้ง',true);return}
    pendingCart={key:requestKey,state:cartState()}
    await send({...payload,key:requestKey},out=>{
      resetBasket();localStorage.removeItem('pendingReceipt');latest=out.ticket.id;page='history';scrollTo(0,0)
    })
  }
}
async function start(){
  if(demo){await loadJS('demo.js');profile={displayName:'ลูกค้าทดลอง'}}
  if(admin&&!demo){login();return}
  if(!admin&&!demo){
    try{
      await loadJS('https://static.line-scdn.net/liff/edge/2/sdk.js')
      await liff.init({liffId:LIFF_ID})
      if(liff.isLoggedIn())profile=await liff.getProfile()
      else if(liff.isInClient()){liff.login();return}
    }catch(_){profile=null}
  }
  await send()
  if(!admin)document.addEventListener('visibilitychange',()=>{
    if(!document.hidden&&page!=='cart'&&!busy&&data)send()
  })
}
start().catch(()=>notice('เริ่มระบบไม่ได้ โปรดโหลดหน้าใหม่',true))
