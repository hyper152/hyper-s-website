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
    const key = "hyper-os.dino.best";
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
    let run;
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
        ctx.translate(Math.max(0,(width-900)*.25),0);
        for (const rock of rocks) {
            for (let i = 0; i < rock.h; i += 4) {
                const w = Math.min(13, 3 + i);
                rect(ink, rock.x + 13 - w, 148 - rock.h + i, w * 2, 4);
                if (i) rect("#ff6689", rock.x + 16 - w, 148 - rock.h + i, w * 2 - 6, 4);
                if (i > 4 && i < 20) rect("#fff5cd", rock.x+8, 148 - rock.h + i, 4, 4);
            }
        }
        const step = !height && Math.floor(distance / 32) % 2;
        if (sprite.complete && sprite.naturalWidth) ctx.drawImage(sprite, 46, 102 - Math.round(height) - step * 2, 56, 48);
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
        hint.textContent = {ready:"空格或触屏 · 轻按低跳，长按高跳",running:"长按高跳 · P 暂停",paused:"游戏已暂停",over:"本局得分 " + Math.floor(distance/10)}[state];
        draw();
    }
    function pause() {
        if (state !== "running") return;
        held = null;
        cancelAnimationFrame(frame);
        setState("paused");
    }
    function tick(now) {
        const dt = Math.min((now - last) / 1000, 0.04);
        last = now;
        const speed = 490 - 270 * Math.exp(-distance / 4500);
        distance += speed * dt;
        document.body.style.setProperty("--scroll", -(distance * .13 % 480) + "px");
        // Releasing early increases gravity only during ascent.
        const g = velocity > 0 && held === null ? 3000 : gravity;
        height = Math.max(0, Math.min(maxHeight, height + velocity * dt - g * dt * dt / 2));
        velocity -= g * dt;
        if (!height || height >= maxHeight) velocity = 0;
        if (velocity <= 0) held = null;
        if (distance >= next) {
            rocks.push({x:Math.max(560,canvas.width / Math.min(canvas.height/180,canvas.width/560)*.75 + 225), h:Math.random() < .5 ? 28 : 36});
            next = distance + speed * (1.05 + Math.random() * .75);
        }
        const points = Math.floor(distance/10);
        score.textContent = format(points);
        for (const rock of rocks) {
            rock.x -= speed * dt;
            if (rock.x < 95 && rock.x + 24 > 63 && height < rock.h - 4) {
                if (points > best) {
                    best = points;
                    record.textContent = format(best);
                    try { localStorage.setItem(key, String(best)); } catch {}
                }
                setState("over");
                const current = run;
                current.then(async ticket => {
                    if (!ticket?.run) return;
                    try {
                        await ranking({run:ticket.run, score:points});
                        if (current === run && state === "over") hint.textContent = "成绩已提交 · 查看积分榜";
                    } catch {
                        if (current === run && state === "over") hint.textContent = "未能提交，仅本机记录";
                    }
                });
                return;
            }
        }
        if (rocks[0]?.x < -26) rocks.shift();
        draw();
        frame = requestAnimationFrame(tick);
    }
    function reset() {
        held = null;
        cancelAnimationFrame(frame);
        distance = height = velocity = next = 0;
        rocks.length = 0;
        score.textContent = format(0);
        setState("ready");
    }
    function jump(source = null) {
        const resume = state === "paused";
        if (state !== "running") {
            if (!resume) {
                reset();
                run = ranking({action:"start"}).catch(()=>null);
            }
            last = performance.now();
            setState("running");
            frame = requestAnimationFrame(tick);
        }
        if (!resume && !height && !velocity) {
            held = source;
            velocity = Math.sqrt(2 * gravity * maxHeight);
        }
        canvas.focus({preventScroll:true});
    }
    play.onclick = () => state === "running" ? pause() : jump();
    canvas.onpointerdown = event => {
        if (!event.isPrimary || event.button !== 0) return;
        canvas.setPointerCapture(event.pointerId);
        jump(event.pointerId);
    };
    canvas.onlostpointercapture = event => {
        if (held === event.pointerId) held = null;
    };
    document.addEventListener("keyup", event => {
        if (held === event.code) held = null;
    });
    document.addEventListener("keydown", event => {
        if (document.querySelector("dialog[open]") || !game.getClientRects().length || event.altKey || event.ctrlKey || event.metaKey) return;
        if (event.target.closest("a,button,summary") && event.code === "Space") return;
        if (!["Space","ArrowUp","KeyP"].includes(event.code)) return;
        event.preventDefault();
        if (event.repeat) return;
        if (event.code === "KeyP" && state === "running") pause();
        else jump(event.code);
    });
    window.addEventListener("blur", pause);
    window.addEventListener("pagehide", pause);
    document.addEventListener("visibilitychange", () => { if (document.hidden) pause(); });
    sprite.addEventListener("load", draw, {once:true});
    setState("ready");
    return {pause, start:jump};
};
