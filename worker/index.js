import { page, assets } from './site-content.js';

const signIn = '/signin-with-chatgpt?return_to=%2Fmanage';
const signOut = '/signout-with-chatgpt?return_to=%2Fmanage';
const maxFile = 8 * 1024 * 1024;
const maxUpload = 40 * 1024 * 1024;
const imageHeaders = { 'cache-control': 'public, max-age=86400', 'x-content-type-options': 'nosniff' };
const text = (body, status = 200) => new Response(body, { status, headers: { 'content-type': 'text/plain; charset=utf-8', 'cache-control': 'no-store' } });
const html = (body, status = 200) => new Response(body, { status, headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store', 'x-content-type-options': 'nosniff' } });

function editorAccess(request, env) {
  const email = request.headers.get('oai-authenticated-user-email')?.trim().toLowerCase();
  if (!email || !request.headers.get('oai-authenticated-user-id')) return 401;
  const editors = (env.ALBUM_EDITORS || '').split(',').map(value => value.trim().toLowerCase());
  return editors.length === 2 && new Set(editors).size === 2 && editors.includes(email) ? 200 : 403;
}

function manage(body, status = 200) {
  return html('<!doctype html><html lang="zh-CN"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>管理相册 · 小qiqi</title><style>body{margin:0;background:#e1ebcc;color:#293e44;font:16px/1.55 system-ui,sans-serif}main{max-width:650px;margin:24px auto;padding:24px;background:#fffbed;border-radius:18px}a{color:#304e70}header{display:flex;justify-content:space-between}label{display:block;margin:16px 0}input,textarea,button{font:inherit}input:not([type=checkbox]),textarea{box-sizing:border-box;width:100%;padding:8px;border:1px solid #9eae89;border-radius:8px}button{background:#c7d9eb;border:1px solid #849bb1;border-radius:8px;padding:8px 20px;cursor:pointer}fieldset{border:1px solid #9eae89;border-radius:8px}#picker{position:relative;cursor:crosshair;background:#c7d9eb;border-radius:10px}#picker img{display:block;width:100%;height:auto}#pin{position:absolute;transform:translate(-50%,-50%);color:#815022;font-size:22px;pointer-events:none}p{margin:8px 0}@media(max-width:700px){main{margin:10px}}</style><main><header><a href="/">返回相册</a><a href="'+signOut+'">退出登录</a></header><h1>管理相册</h1>'+body+'</main></html>',status);
}

const form = `<form action="/manage" method="post" enctype="multipart/form-data">
<label>旅行标题<input name="title" maxlength="60" required></label>
<label>地点<input name="place" maxlength="40" required></label>
<label>日期<input name="date" type="date" min="1900-01-01" max="2100-12-31" required></label>
<label>随记<textarea name="note" rows="3" maxlength="500"></textarea></label>
<label>照片（最多 20 张，第一张作封面）<input name="photos" type="file" accept="image/jpeg,image/png,image/webp" multiple required></label>
<p>支持 JPG、PNG、WebP。单张最多 8 MB，合计最多 38 MB。</p>
<fieldset><legend>在地图上点亮地点（可选）</legend><p>点选位置，或用方向键移动地图上的星标。</p>
<div id="picker" tabindex="0" role="group" aria-label="地图位置"><img src="/assets/travel-map-reference-outline.png" alt="旅行地图"><span id="pin" hidden>★</span></div>
<input type="hidden" name="x"><input type="hidden" name="y"><button type="button" id="clear">清除位置</button></fieldset>
<label><input type="checkbox" name="confirm" required> 我准备好公开发布这组照片了</label>
<button type="submit">发布旅行档案</button><p id="status" role="status"></p>
</form><script>
const form=document.querySelector('form'),picker=document.querySelector('#picker'),pin=document.querySelector('#pin');
function setPin(x,y){x=Math.max(0,Math.min(100,x));y=Math.max(0,Math.min(100,y));form.elements.x.value=x.toFixed(2);form.elements.y.value=y.toFixed(2);pin.style.left=x+'%';pin.style.top=y+'%';pin.hidden=false;}
picker.addEventListener('click',event=>{const box=picker.getBoundingClientRect();setPin((event.clientX-box.left)/box.width*100,(event.clientY-box.top)/box.height*100);});
picker.addEventListener('keydown',event=>{const shifts={ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,-1],ArrowDown:[0,1]};const shift=shifts[event.key];if(!shift)return;event.preventDefault();setPin(Number(form.elements.x.value||50)+shift[0],Number(form.elements.y.value||50)+shift[1]);});
document.querySelector('#clear').onclick=()=>{pin.hidden=true;form.elements.x.value=form.elements.y.value='';};
form.addEventListener('submit',event=>{const files=[...form.elements.photos.files];const status=document.querySelector('#status');if(files.length>20||files.some(file=>file.size>8*1024*1024)||files.reduce((sum,file)=>sum+file.size,0)>38*1024*1024){event.preventDefault();status.textContent='照片数量或大小超出限制。';return;}event.submitter.disabled=true;status.textContent='正在上传并发布，请稍候。';});
</script>`;

function dateParts(value) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return null;
  const date = new Date(value);
  if (!Number.isFinite(date.valueOf()) || date.toISOString().slice(0, 10) !== value) return null;
  const [year, month, day] = value.split('-').map(Number);
  return year >= 1900 && year <= 2100 ? { year, day: month+' 月 '+day+' 日' } : null;
}

async function imageType(file) {
  const bytes = new Uint8Array(await file.slice(0, 12).arrayBuffer());
  if (bytes[0] === 255 && bytes[1] === 216 && bytes[2] === 255) return 'image/jpeg';
  if ([137,80,78,71,13,10,26,10].every((byte, index) => bytes[index] === byte)) return 'image/png';
  if (bytes.length === 12 && String.fromCharCode(...bytes.slice(0,4)) === 'RIFF' && String.fromCharCode(...bytes.slice(8)) === 'WEBP') return 'image/webp';
  return null;
}

async function publish(request, env, url) {
  if (request.headers.get('origin') !== url.origin) return text('来源无效。',403);
  if (!request.headers.get('content-type')?.startsWith('multipart/form-data')) return text('上传格式无效。',415);
  if (Number(request.headers.get('content-length')) > maxUpload) return text('上传内容太大。',413);
  let formData;
  try { formData = await request.formData(); } catch { return text('无法读取表单。',400); }
  const field = name => String(formData.get(name) ?? '').trim();
  const title = field('title'), place = field('place'), note = field('note');
  const date = dateParts(field('date'));
  const images = formData.getAll('photos');
  const x = field('x'), y = field('y');
  const coordinate = value => /^\d{1,3}(?:\.\d{1,2})?$/.test(value) && Number(value) <= 100;
  if (!title || title.length>60 || !place || place.length>40 || note.length>500 || !date || field('confirm')!=='on' ||
      ((x || y) && (!coordinate(x) || !coordinate(y))) || !images.length || images.length>20 ||
      images.some(file=>typeof file==='string'||!file.size||file.size>maxFile) ||
      images.reduce((size,file)=>size+file.size,0)>38*1024*1024) {
    return manage('<p>请返回检查日期、位置、照片和发布选项。</p><a href="/manage">返回表单</a>',400);
  }
  const types = await Promise.all(images.map(imageType));
  if (types.includes(null)) return manage('<p>只能上传 JPG、PNG 或 WebP 照片。</p><a href="/manage">返回表单</a>',400);
  const id = crypto.randomUUID();
  const photos = [];
  const keys = [];
  try {
    for (const [index,file] of images.entries()) {
      const key = 'photos/'+id+'/'+index;
      keys.push(key);
      await env.BUCKET.put(key,await file.arrayBuffer(),{httpMetadata:{contentType:types[index]}});
      photos.push(['/photos/'+id+'/'+index,place+' · '+(index+1)]);
    }
    const trip = {id,title,date:date.year+' 年 '+date.day,year:date.year,note,days:[{date:date.day,place,note:'',photos}]};
    if (x && y) trip.map={ label:place,x:Number(x),y:Number(y) };
    await env.BUCKET.put('trips/'+id,JSON.stringify(trip),{httpMetadata:{contentType:'application/json'}});
  } catch (error) {
    await env.BUCKET.delete(keys).catch(()=>{});
    console.error('Album storage failed',error);
    return manage('<p>发布失败，请稍后重试。</p><a href="/manage">返回表单</a>',503);
  }
  return Response.redirect(new URL('/#trip/'+id,url),303);
}

async function home(env) {
  const trips = [];
  if (env.BUCKET) {
    try {
      let cursor;
      do {
        const listing = await env.BUCKET.list({prefix:'trips/',cursor});
        const entries = await Promise.all(listing.objects.map(item=>env.BUCKET.get(item.key)));
        for (const entry of entries) if (entry) trips.push(await entry.json());
        cursor = listing.truncated ? listing.cursor : undefined;
      } while (cursor);
    } catch (error) {console.error('Could not load album index',error);}
  }
  const safeJson = JSON.stringify(trips).replaceAll('<','\\u003c');
  return html(page.replace('/*PUBLISHED_TRIPS*/[]',()=>safeJson));
}

export default { async fetch(request, env) {
  const url = new URL(request.url);
  const {pathname} = url;
  if (pathname === '/manage') {
    const access = editorAccess(request,env);
    if (request.method === 'GET') {
      if (access === 401) return Response.redirect(new URL(signIn,url),302);
      if (access !== 200) return manage('<p>这个账号没有相册编辑权限，请使用受邀账号登录。</p>',403);
      return env.BUCKET ? manage(form) : manage('<p>照片存储尚未就绪。</p>',503);
    }
    if (request.method === 'POST') {
      if (access !== 200) return text('只有受邀编辑者可以发布。',access);
      return env.BUCKET ? publish(request,env,url) : text('照片存储尚未就绪。',503);
    }
    return text('不支持此请求。',405);
  }
  if (request.method !== 'GET' && request.method !== 'HEAD') return text('不支持此请求。',405);
  if (pathname === '/' || pathname === '/index.html') return home(env);
  const match = pathname.match(/^\/photos\/([a-f0-9-]{36})\/(\d{1,2})$/);
  if (match && env.BUCKET && await env.BUCKET.head('trips/'+match[1])) {
    const object = await env.BUCKET.get(pathname.slice(1));
    if (object) return new Response(request.method==='HEAD'?null:object.body,{headers:{...imageHeaders,'content-type':object.httpMetadata.contentType}});
  }
  if (Object.hasOwn(assets,pathname)) {
    const [type,data] = assets[pathname];
    return new Response(request.method==='HEAD'?null:Uint8Array.from(atob(data),char=>char.charCodeAt(0)),{headers:{...imageHeaders,'content-type':type}});
  }
  return text('页面不存在。',404);
}};


