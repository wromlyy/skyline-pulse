const launch = require("./browser.cjs");
(async () => {
  const b = await launch();
  try {
    const page = await b.newPage();
    const result = require("child_process").execFileSync(
      "node_modules/.bin/esbuild",
      ["--bundle", "--minify", "--format=esm"],
      {
        maxBuffer: 16000000,
        input: `
 import * as T from 'three/webgpu'
 import {city,V} from './city'
 import {pressed,down,cam} from './input'
 import {step,worldInit,p,v,anchor,reset,climb,grounded} from './movement'
 import {story,state,begin,target,foes,cinema} from './story'
 const check=(ok,msg)=>{if(!ok)throw Error(msg)}
 window.report=(async()=>{
 const w=await worldInit(),s=new T.Scene();await city(s,w)
 begin(false)
 down.add('web');step(w,.01,0,true,false);check(anchor,'initial anchor');check(v.y>12&&Math.hypot(v.x,v.z)>8,'launch boost')
 for(let i=1;i<80;i++)step(w,.01,i/100,true,false)
 check(p.y>48&&v.length()>5,'swing')
 const launch=v.clone()
 down.clear();step(w,.01,1,true,false);check(!anchor,'release')
 check(Math.abs(v.y-(launch.y+3-.26)*Math.exp(-.00104))<.0001,'release impulse')
 check(Math.abs(v.x-launch.x*Math.exp(-.00104))<.0001,'horizontal inertia')
 reset(new V(0,38,0));v.set(0,-24,-13);cam.yaw=0;down.add('web')
 for(let i=0;i<300;i++){
  step(w,1/120,i/120,true,false)
  check(Number.isFinite(v.length())&&p.y>=0,'dive')
 }
 down.clear()
 reset(new V(8,0,32));cam.yaw=Math.PI/2;down.add('up')
 for(let i=0;i<100;i++)step(w,.01,i*.01,true,false)
 check(climb&&p.y>5,'wall')
 for(let i=0;i<380;i++)step(w,.01,i*.01,true,false)
 check(p.y>=48,'roof')
 down.clear()
 let t=0
 const tick=()=>{story(s,.05,t+=.05);pressed.clear()}
 for(let stage=0;stage<8;stage++){
 reset(target);pressed.add('use');tick();while(cinema>0)tick()
 for(let i=0;i<1200&&state.stage===stage;i++){
 if(foes.length){
 const f=foes[0]
 if(f.gun.visible)pressed.add('web')
 if(f.delay<.25)pressed.add('evade')
 down.add('hit')
 }
 tick()
 }
 check(state.stage===stage+1,'failed stage '+stage+' enemies '+foes.length)
 down.clear()
 }
 begin(true);check(state.stage===8,'saved')
 return state
 })()`,
      },
    );
    await page.route("**/app.js*", (r) =>
      r.fulfill({ body: result, contentType: "application/javascript" }),
    );
    await page.goto("http://127.0.0.1:8080/");
    console.log(await page.evaluate(() => window.report));
  } finally {
    await b.close();
  }
})();
