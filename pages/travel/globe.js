(() => {
    const root = document.querySelector(".atlas");
    const canvas = root.querySelector("canvas");
    const ctx = canvas.getContext("2d");
    const places = {四川:[104,31],英国:[-1,52],广州:[113,23],黄山:[118,30],北京:[116,40],杭州:[120.16,30.27],无锡:[120.31,31.49],武隆:[107.7,29.3],重庆:[106.55,29.56],温州:[120.7,28],百丈漈:[120,27.8],贵阳:[106.6,26.6],重庆大学:[106.46,29.57],雁荡山:[121,28.4],宁波:[121.55,29.87],上海:[121.47,31.23],南京:[118.8,32.06]};
    const cards = [...document.querySelectorAll(".travel-card")];
    const buttons = new Map();
    const rad = Math.PI/180;
    // Natural Earth layers are kept local. Load regional detail only on zoom.
    const base=new URL(".",document.currentScript.src);
    const layers=new Map();
    const requested=new Set();
    function requestLayer(name){
        if(requested.has(name))return;
        requested.add(name);
        const script=document.createElement("script");
        script.src=new URL("geo-"+name+".js?v=1",base);
        script.onerror=()=>requested.delete(name);
        document.head.append(script);
    }
    window.travelAtlas=([key,[west,south,east,north],scale,paths])=>{
        const tile=document.createElement("canvas");
        const width=tile.width=(east-west)*scale;
        const height=tile.height=(north-south)*scale;
        const brush=tile.getContext("2d");
        brush.fillStyle="#fff";
        brush.fill(new Path2D(paths[0]),"evenodd");
        brush.strokeStyle="#9b9b9b";
        brush.lineWidth=key==="world"?1:1.5;
        brush.stroke(new Path2D(paths[3]));
        brush.fillStyle="#000";
        brush.fill(new Path2D(paths[1]),"evenodd");
        brush.strokeStyle="#333";
        brush.lineWidth=key==="world"?1.3:2.5;
        brush.stroke(new Path2D(paths[2]));
        const rgba=brush.getImageData(0,0,width,height).data;
        const data=new Uint8Array(width*height);
        for(let i=0;i<data.length;i++)data[i]=rgba[4*i]*rgba[4*i+3]/255;
        layers.set(key,{data,west,east,north,south,width,scale});
        queueDraw();
    };
    requestLayer("world");
    const surface=document.createElement("canvas");
    const paint=surface.getContext("2d");
    let lon=120,lat=30,zoom=1,active="",drag,frame;
    const limit=128;
    const clamp=(n,a,b)=>Math.min(b,Math.max(a,n));
    const tools=root.querySelectorAll(".map-tools button");
    function drawLand(){
        const world=layers.get("world");
        const x0=((lon+180)%360+360)%360-180;
        const key=x0>85 && x0<140 && lat>8 && lat<54 ? "east" :
            x0>-23 && x0<16 && lat>36 && lat<72 ? "britain" : "";
        if(zoom>=3 && key)requestLayer(key);
        const detail=zoom>=3 && layers.get(key);
        const size=drag?280:660;
        surface.width=surface.height=size;
        const image=paint.createImageData(size,size);
        const sin=Math.sin(lat*rad),cos=Math.cos(lat*rad);
        const radius=310*zoom*size/660;
        const center=((lon%360)+720)%360+540;
        for(let y=0;y<size;y++){
            const b=(size/2-y-.5)/radius;
            for(let x=0;x<size;x++){
                const a=(x+.5-size/2)/radius;
                const z2=1-a*a-b*b;
                if(z2<0)continue;
                const z=Math.sqrt(z2);
                const u=(center+Math.atan2(a,z*cos-b*sin)/rad)%360;
                const v=90-Math.asin(clamp(b*cos+z*sin,-1,1))/rad;
                const longitude=u-180,latitude=90-v;
                const region=detail && longitude>detail.west && longitude<detail.east &&
                    latitude>detail.south && latitude<detail.north ? detail : world;
                const j=(y*size+x)*4;
                const shade=.79+.19*z-.11*a+.08*b;
                let value=0;
                if(region){
                    const tx=Math.min(region.width-1.001,(longitude-region.west)*region.scale);
                    const ty=Math.min(region.data.length/region.width-1.001,(region.north-latitude)*region.scale);
                    const idx=Math.floor(ty)*region.width+Math.floor(tx);
                    value=region.data[idx]||0;
                    if(zoom>5){
                        const fx=tx%1,fy=ty%1,row=idx+region.width;
                        value=(1-fy)*(value*(1-fx)+(region.data[idx+1]||0)*fx)
                            +fy*((region.data[row]||0)*(1-fx)+(region.data[row+1]||0)*fx);
                    }
                }
                const blend=value/255;
                const grid=zoom<4 && (Math.abs(longitude/15-Math.round(longitude/15))<.006/zoom ||
                    Math.abs(latitude/15-Math.round(latitude/15))<.006/zoom) ? 14 : 0;
                const rim=zoom<2 ? 42*Math.pow(1-z,3) : 0;
                image.data[j]=(52+78*blend)*shade+grid+rim;
                image.data[j+1]=(53+166*blend)*shade+grid+rim;
                image.data[j+2]=(132+61*blend)*shade+grid+rim;
                image.data[j+3]=255;
            }
        }
        paint.putImageData(image,0,0);
        ctx.drawImage(surface,0,0,660,660);
    }
    function project([x,y]){
        const a=(x-lon)*rad,b=y*rad,t=lat*rad;
        const z=Math.cos(b)*Math.cos(a);
        if(z*Math.cos(t)+Math.sin(b)*Math.sin(t)<0) return null;
        return [330+310*zoom*Math.cos(b)*Math.sin(a),330-310*zoom*(Math.sin(b)*Math.cos(t)-z*Math.sin(t))];
    }
    const regions=[
        [["英国"],0,0], [["北京"],-8,-58],
        [["四川","重庆","重庆大学","武隆","贵阳"],-83,6],
        [["广州"],-48,84],
        [["上海","南京","无锡","黄山","杭州","宁波"],85,-18],
        [["温州","雁荡山","百丈漈"],70,71]
    ];
    let markers=[];
    function draw(){
        frame=null;
        ctx.clearRect(0,0,660,660);
        ctx.beginPath();ctx.arc(330,330,310*zoom,0,Math.PI*2);
        ctx.strokeStyle="#b8a7ff";ctx.lineWidth=8;ctx.stroke();
        drawLand();
        markers=[];
        const overview=zoom<2.8;
        const groups=overview?regions:Object.keys(places).map(n=>[[n],0,0]);
        for(const [names,dx,dy] of groups){
            const points=names.map(n=>project(places[n])).filter(Boolean);
            if(!points.length)continue;
            const avg=k=>points.reduce((s,p)=>s+p[k],0)/points.length;
            const px=avg(0),py=avg(1);
            if(px<0||py<0||px>660||py>660)continue;
            let x=clamp(px+dx,32,628),y=clamp(py+dy,32,628);
            const group=markers.find(m=>Math.hypot(x-m.x,y-m.y)<72);
            if(group && zoom<limit){
                group.names.push(...names);
                continue;
            }
            if(group)x=clamp(x+(x>group.x?75:-75),32,628);
            markers.push({x,y,px,py,names:[...names]});
        }
        ctx.textAlign="center";ctx.textBaseline="middle";
        ctx.font="bold 25px Consolas,monospace";
        for(const marker of markers){
            const {x,y,px,py,names}=marker;
            ctx.beginPath();ctx.moveTo(px,py);ctx.lineTo(x,y);
            ctx.strokeStyle="#211939";ctx.lineWidth=3;ctx.stroke();
            ctx.beginPath();ctx.arc(px,py,5,0,Math.PI*2);ctx.fillStyle="#211939";ctx.fill();
            const label=names.length>1||overview?String(names.length):names[0];
            const w=Math.max(58,ctx.measureText(label).width+24);
            const left=clamp(x-w/2,2,658-w);
            marker.left=left;marker.right=left+w;
            ctx.beginPath();ctx.roundRect(left,y-27,w,54,26);
            ctx.fillStyle=names.includes(active)?"#ff956e":"#ffe074";
            ctx.fill();ctx.stroke();
            ctx.fillStyle="#211939";ctx.fillText(label,left+w/2,y+1);
        }
        const labels = zoom<3 ?
            [["太平洋",158,17],["印度洋",79,-18],["亚洲",87,48],["澳大利亚",134,-25]] :
            [["浙江",119.6,28.95],["江苏",119.35,33.05],["安徽",117.1,31.25],["福建",117.8,26.2],
             ["江西",115.6,27.55],["广东",113.7,24.1],["四川",102.8,30.2],["贵州",106.9,27.5],
             ["湖北",112.7,31.3],["湖南",111.6,27.65],["山东",118.2,36.4],["河北",115.5,38.4],
             ["东海",123.2,29],["黄海",123.5,34.8],["太湖",120.16,31.16],["鄱阳湖",116.24,29.1],
             ["英格兰",-1.9,52.9],["苏格兰",-4.4,56.8],["威尔士",-3.6,52.2],["北海",2.3,55.9]];
        const used=[];
        ctx.font="600 18px Microsoft YaHei,sans-serif";
        for(const [name,lng,latitude] of labels){
            const p=project([lng,latitude]);
            if(!p)continue;
            const [x,y]=p;
            if(x<48||x>612||y<22||y>638||
                markers.some(m=>x>m.left-42&&x<m.right+42&&Math.abs(y-m.y)<48)||
                used.some(([a,b])=>Math.abs(a-x)<84&&Math.abs(b-y)<32))continue;
            used.push(p);
            ctx.lineWidth=4;
            ctx.strokeStyle="rgba(32,25,57,.65)";
            ctx.strokeText(name,x,y);
            ctx.fillStyle="#fff9e9";ctx.fillText(name,x,y);
        }
        tools[0].disabled=zoom===1;
        tools[2].disabled=zoom===limit;
    }
    function queueDraw(){
        if(!frame)frame=requestAnimationFrame(draw);
    }
    function changeZoom(value){
        zoom=clamp(value,1,limit);
        if(zoom<2.8)nearby(null);
        queueDraw();
    }
    tools[0].onclick=()=>changeZoom(zoom/1.75);
    tools[1].onclick=()=>{lon=120;lat=30;changeZoom(1)};
    tools[2].onclick=()=>changeZoom(zoom*1.75);
    canvas.addEventListener("wheel",e=>{
        if(e.ctrlKey)return;
        const delta=e.deltaY*(e.deltaMode===1?16:e.deltaMode===2?660:1);
        if((zoom===1&&delta>0)||(zoom===limit&&delta<0))return;
        e.preventDefault();
        const box=canvas.getBoundingClientRect();
        const next=clamp(zoom*Math.exp(-clamp(delta,-180,180)*.0035),1,limit);
        const factor=(1/zoom-1/next)*660/(310*rad*box.width);
        lon+=(e.clientX-box.left-box.width/2)*factor/Math.max(.25,Math.cos(lat*rad));
        lat=clamp(lat-(e.clientY-box.top-box.height/2)*factor,-85,85);
        changeZoom(next);
    },{passive:false});
    function focusGroup(names){
        const coords=names.map(n=>places[n]);
        const xs=coords.map(p=>p[0]),ys=coords.map(p=>p[1]);
        lon=(Math.max(...xs)+Math.min(...xs))/2;
        lat=(Math.max(...ys)+Math.min(...ys))/2;
        const span=Math.max(Math.max(...xs)-Math.min(...xs),Math.max(...ys)-Math.min(...ys),.1);
        nearby(names);
        changeZoom(Math.max(zoom*2,78/span));
    }
    const all=document.createElement("button");
    all.className="show-all";
    all.textContent="← 全部地点";
    all.hidden=true;
    function nearby(names){
        for(const [name,button] of buttons) button.hidden=!!names && !names.includes(name);
        all.hidden=!names;
    }
    all.onclick=tools[1].onclick;
    root.querySelector(".places").append(all);
    window.addEventListener("resize",queueDraw);
    function select(name){
        active=name;
        [lon,lat]=places[name];
        for(const [n,b] of buttons) b.setAttribute("aria-pressed",String(n===name));
        const links=cards.filter(c=>c.dataset.place===name).map(c=>{
            const a=document.createElement("a");
            a.href=c.href;
            a.append(c.querySelector("time").cloneNode(true),c.querySelector("h2").textContent+" ↗");
            return a;
        });
        root.querySelector(".trips").replaceChildren(...links);
        draw();
    }
    for(const name of Object.keys(places)){
        const b=document.createElement("button");
        b.textContent=name;b.onclick=()=>select(name);
        buttons.set(name,b);root.querySelector(".places").append(b);
    }
    canvas.onpointerdown=e=>{
        canvas.setPointerCapture(e.pointerId);
        drag={x:e.clientX,y:e.clientY,lon,lat};
    };
    canvas.onpointermove=e=>{
        if(!drag)return;
        lon=drag.lon-(e.clientX-drag.x)*180/(canvas.clientWidth*zoom);
        lat=Math.max(-85,Math.min(85,drag.lat+(e.clientY-drag.y)*180/(canvas.clientWidth*zoom)));
        queueDraw();
    };
    canvas.onlostpointercapture=()=>{drag=null;queueDraw()};
    canvas.onpointerup=e=>{
        if(!drag || Math.hypot(e.clientX-drag.x,e.clientY-drag.y)>5)return;
        const box=canvas.getBoundingClientRect();
        const x=(e.clientX-box.left)*660/box.width;
        const y=(e.clientY-box.top)*660/box.height;
        const hit=markers.find(m=>x>=m.left-3 && x<=m.right+3 && Math.abs(y-m.y)<=32);
        if(!hit)return;
        if(hit.names.length>1){
            select(hit.names.includes(active)?active:hit.names[0]);
            focusGroup(hit.names);
        }else{
            nearby(null);
            if(zoom<2.8)zoom=8;
            select(hit.names[0]);
        }
    };
    select("杭州");
})();
