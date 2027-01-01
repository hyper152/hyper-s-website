"use strict";
// The desktop track only animates during a run.
window.createRunner = function (game, sprite, ranking) {
    const canvas = game.querySelector("canvas");
    const ctx = canvas.getContext("2d");
    ctx.imageSmoothingEnabled = false;
    const play = game.querySelector("#play");
    const hint = game.querySelector("#hint");
    const score = game.querySelector("#score");
    const record = game.querySelector("#best");
    const key = "hyper-os.dino.challenge.best";
    let best = 0;
    try { best = Number(localStorage.getItem(key)) || 0; } catch {}
    const format = n => String(n).padStart(5, "0");
    record.textContent = format(best);
    let state = "ready", frame, last, height = 0, velocity = 0, distance = 0, next = 0;
    const maxHeight = 96;
    const gravity = 1450;
    let held = null;
    const rocks = [];
    const ink = "#211936";
    function rect(color, x, y, w, h) {
        ctx.fillStyle = color;
        ctx.fillRect(Math.round(x), Math.round(y), w, h);
    }
    const stages = [
        [0, "入门", "sunset", ["green"]],
        [200, "简单", "sunset", ["green","gold","double"]],
        [500, "普通", "dusk", ["green","red","double","pair"]],
        [1000, "困难", "night", ["bat","duck","high","red","pair"]],
        [2000, "极难", "meteor", ["gate","duck","pair","triple","red"]],
        [3000, "地狱", "storm", ["dive","gate","bat","triple","pair"]],
        [5000, "无尽", "eclipse", ["dive","gate","bat","high","duck","pair","triple","red"]]
    ];
    let stage=-1, elapsed=0, cleared=0, previous="", submission=Promise.resolve();
    const down=new Set();
    const climate=document.getElementById("climate");
    const calm=matchMedia("(prefers-reduced-motion: reduce)").matches;
    function level(points){
        const index=stages.findLastIndex(item=>points>=item[0]);
        if(stage!==index){
            stage=index;
            document.body.dataset.sky=stages[index][2];
            climate.textContent=stages[index][1]+" · "+["黄昏","黄昏","落日","夜城","流星","雷雨","赤夜"][index];
        }
        return stages[index][3];
    }
    // Each group has one safe action sequence. Reserve a full recovery gap after it.
    function spawn(kind,x,speed){
        let tail=0;
        function add(offset,h,bottom=0,count=1){
            tail=Math.max(tail,offset);
            rocks.push({x:x+offset,h,bottom,count,w:bottom?38:count*26});
        }
        switch(kind){
            case "gold": add(0,48); break;
            case "red": add(0,72); break;
            case "double": add(0,36,0,2); break;
            case "triple": add(0,40,0,3); break;
            case "pair": add(0,28); add(speed*.61,28); break;
            case "bat": add(0,18,12); break;
            case "duck": add(0,20,28); break;
            case "high": add(0,20,82); break;
            case "gate": add(0,28); add(0,18,112); break;
            case "dive": add(0,72); add(speed*.49,20,28); break;
            default: add(0,28);
        }
        return tail;
    }
    function obstacle(o){
        if(o.bottom){
            const x=o.x,y=148-o.bottom-o.h;
            const wing=Math.floor(distance/38)%2?0:7;
            rect("#fff6cb",x+5,y,28,20);
            rect(ink,x+7,y+2,24,16);
            for(const dx of [0,26]){
                rect("#fff6cb",x+dx-1,y+wing-2,14,14);
                rect("#ac5eff",x+dx,y+wing,12,10);
            }
            rect("#ff855c",x+4,y+10,7,4);
            rect("#fff8cb",x+12,y+6,5,5);
            rect("#dcabff",x+20,y+5,8,9);
            return;
        }
        const color=o.h>=70?"#ff526a":o.h>=48?"#ffd451":"#5de1ad";
        for(let k=0;k<o.count;k++){
            const x=o.x+26*k;
            for(let i=0;i<o.h;i+=4){
                const w=Math.min(13,3+i),y=148-o.h+i;
                rect(ink,x+13-w,y,w*2,4);
                if(i)rect(color,x+16-w,y,w*2-6,4);
                if(i>4&&i<20)rect("#fff5cd",x+8,y,4,4);
            }
        }
    }
    function collides(o){
        const top=height+(down.size && !height?21:40);
        return o.x+3<95 && o.x+o.w-3>63 && height<o.bottom+o.h-4 && top>o.bottom+2;
    }
    let run, lane=980;
    function draw() {
        if (canvas.width !== canvas.clientWidth || canvas.height !== canvas.clientHeight) {
            canvas.width = canvas.clientWidth;
            canvas.height = canvas.clientHeight;
        }
        const scale = Math.min(canvas.height/180,canvas.width/560);
        ctx.resetTransform();
        ctx.clearRect(0,0,canvas.width,canvas.height);
        ctx.translate(0,canvas.height-180*scale);
        ctx.scale(scale,scale);
        ctx.imageSmoothingEnabled = false;
        const width = canvas.width/scale;
        rect(ink, 0, 148, width, 32);
        rect("#96edb4", 0, 151, width, 6);
        for (let x = -distance % 32; x < width; x += 32) rect("#7366a2", x, 165, 14, 4);
        ctx.translate(Math.max(0,width-980)*.25,0);
        for(const o of rocks)obstacle(o);
        const duck=down.size && !height;
        const step = !height && Math.floor(distance / 32) % 2;
        if (sprite.complete && sprite.naturalWidth) ctx.drawImage(sprite, 46, (duck?124:102) - Math.round(height) - step * 2, 56, duck?26:48);
        else rect("#35b879", 60, 110 - height, 34, 38);
        if (step) rect(ink, 60, 142, 10, 6);
        if (state !== "running") {
            ctx.fillStyle = "#201939";
            ctx.font = "bold 19px Microsoft YaHei";
            const label = {ready:"轻按低跳 长按高跳", paused:"已暂停", over:"本局 " + Math.floor(distance/10) + " 分"}[state];
            rect("#ffe074",117,107,176,34);
            ctx.fillStyle = ink;
            ctx.fillText(label, 130, 131);
        }
    }
    window.addEventListener("resize",draw);
    function setState(value) {
        state = value;
        play.textContent = {ready:"开始游戏",running:"暂停",paused:"继续",over:"再来一局"}[state];
        hint.textContent = {ready:"空格或触屏 · 轻按低跳，长按高跳",running:"空格跳 · ↓ 蹲 / 速降 · P 暂停",paused:"游戏已暂停",over:"本局得分 " + Math.floor(distance/10)}[state];
        draw();
    }
    function pause() {
        if (state !== "running") return;
        held = null;
        down.clear();
        cancelAnimationFrame(frame);
        setState("paused");
    }
    function tick(now) {
        const dt = Math.min((now - last) / 1000, 0.04);
        last = now;
        const speed = 490 - 270 * Math.exp(-distance / 4500);
        distance += speed * dt;
        elapsed+=dt;
        const choices=level(Math.floor(distance/10));
        if(!calm) document.body.style.setProperty("--scroll", -(distance * .13 % 480) + "px");
        // Releasing early increases gravity only during ascent.
        const g = velocity > 0 && held === null ? 3000 : gravity;
        height = Math.max(0, Math.min(maxHeight, height + velocity * dt - g * dt * dt / 2));
        velocity -= g * dt;
        if (!height || height >= maxHeight) velocity = 0;
        if (velocity <= 0) held = null;
        if (distance >= next) {
            const options=choices.length>1?choices.filter(k=>k!==previous):choices;
            previous=options[Math.floor(Math.random()*options.length)];
            const tail=spawn(previous,lane,speed);
            const recovery=[1.42,1.3,1.18,1.1,1.02,.97,.92][stage];
            next=distance+tail+speed*(recovery+Math.random()*.38);
        }
        const points = Math.floor(distance/10);
        score.textContent = format(points);
        for (const rock of rocks) {
            rock.x -= speed * dt;
            if(!rock.passed && rock.x+rock.w<=63){
                rock.passed=true;
                cleared++;
            }
            if(collides(rock)){
                if (points > best) {
                    best = points;
                    record.textContent = format(best);
                    try { localStorage.setItem(key, String(best)); } catch {}
                }
                setState("over");
                const current = run;
                const stats={score:points,cleared,elapsed:Math.floor(elapsed)};
                submission=current.then(async ticket => {
                    if (!ticket?.run) return;
                    try {
                        await ranking({run:ticket.run,...stats});
                        if (current === run && state === "over") hint.textContent = "成绩已提交 · 查看积分榜";
                    } catch {
                        if (current === run && state === "over") hint.textContent = "未能提交，仅本机记录";
                    }
                });
                return;
            }
        }
        while(rocks.length && rocks[0].x < -rocks[0].w)rocks.shift();
        draw();
        frame = requestAnimationFrame(tick);
    }
    function reset() {
        held = null;
        down.clear();
        cancelAnimationFrame(frame);
        distance = height = velocity = next = 0;
        const scale=Math.min(canvas.height/180,canvas.width/560);
        lane=980+Math.max(0,canvas.width/scale-980)*.75;
        elapsed=cleared=0;
        previous="";
        level(0);
        rocks.length = 0;
        score.textContent = format(0);
        setState("ready");
    }
    function jump(source = null) {
        const resume = state === "paused";
        if (state !== "running") {
            if (!resume) {
                reset();
                run = submission.then(()=>ranking({action:"start"})).catch(()=>null);
            }
            last = performance.now();
            setState("running");
            frame = requestAnimationFrame(tick);
        }
        if (!resume && !down.size && !height && !velocity) {
            held = source;
            velocity = Math.sqrt(2 * gravity * maxHeight);
        }
        canvas.focus({preventScroll:true});
    }
    play.onclick = () => state === "running" ? pause() : jump();
    function crouch(id){
        down.add(id);
        held=null;
        if(height)velocity=Math.min(velocity,-720);
    }
    function release(id){
        down.delete(id);
        if(held===id)held=null;
    }
    canvas.onpointerdown = event => {
        if(event.button!==0)return;
        canvas.setPointerCapture(event.pointerId);
        if(event.pointerType!=="mouse" && event.offsetX<canvas.clientWidth/2 && state==="running")
            crouch(event.pointerId);
        else jump(event.pointerId);
    };
    canvas.onlostpointercapture = event => release(event.pointerId);
    document.addEventListener("keyup", event=>release(event.code));
    document.addEventListener("keydown", event => {
        if(document.querySelector("dialog[open]") || event.altKey || event.ctrlKey || event.metaKey) return;
        if(event.target.closest("a,button,summary,input,textarea,select") && event.code==="Space")return;
        const code=event.code;
        if(!["Space","ArrowUp","ArrowDown","KeyS","KeyP","KeyR"].includes(code))return;
        if(code==="KeyR" && state!=="over")return;
        if(["ArrowDown","KeyS"].includes(code) && state!=="running")return;
        event.preventDefault();
        if(event.repeat)return;
        if(code==="ArrowDown" || code==="KeyS")crouch(code);
        else if(code==="KeyP"){
            if(state==="running")pause();
            else if(state==="paused")jump();
        }else jump(code);
    });
    window.addEventListener("blur", pause);
    window.addEventListener("pagehide", pause);
    document.addEventListener("visibilitychange", () => { if (document.hidden) pause(); });
    sprite.addEventListener("load", draw, {once:true});
    setState("ready");
    return {pause, start:jump, saved:()=>submission};
};
