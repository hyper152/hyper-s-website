"use strict";
document.getElementById("year").textContent = new Date().getFullYear();
const account = document.querySelector(".account");
document.addEventListener("click", (event) => {
    if (!account.contains(event.target)) account.open = false;
});
document.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && account.open) {
        account.open = false;
        account.querySelector("summary").focus();
    }
});
async function initAccount() {
    try {
        const status = await Auth.checkLoginStatus();
        if (status.isLogin) {
            document.getElementById("usernameDisplay").textContent = status.user.username || "用户";
            document.getElementById("loginItem").hidden = true;
            document.getElementById("registerItem").hidden = true;
            document.getElementById("logoutItem").hidden = false;
            document.getElementById("adminItem").hidden = status.canAdmin !== true;
        }
    } catch (error) {
        console.warn("登录状态暂时不可用", error);
    }
}
document.getElementById("logoutItem").addEventListener("click", async () => {
    const result = await Auth.logout();
    if (result.success) window.location.reload();
});
async function loadVisitCount(initial = false) {
    const number = document.getElementById("heroVisitNumber");
    const unit = document.getElementById("heroVisitUnit");
    const retry = document.getElementById("retryVisitCount");
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 8000);
    number.textContent = "加载中…";
    unit.hidden = true;
    retry.hidden = true;
    try {
        const reported = initial === true && await window.pageVisit;
        if (Number.isSafeInteger(reported?.count)) {
            number.textContent = reported.count.toLocaleString("zh-CN");
            unit.hidden = false;
            return;
        }
        const response = await fetch(`/visit-count?t=${Date.now()}`, {
            cache: "no-store",
            signal: controller.signal,
        });
        if (!response.ok) throw new Error("访问统计请求失败");
        const data = await response.json();
        const rawCount = data?.data?.total_visits ?? data?.data?.count ?? data?.total_visits ?? data?.count;
        const count = Number(rawCount);
        if (rawCount == null || rawCount === "" || !Number.isSafeInteger(count) || count < 0) {
            throw new Error("访问统计格式无效");
        }
        number.textContent = count.toLocaleString("zh-CN");
        unit.hidden = false;
    } catch {
        number.textContent = "暂时不可用";
        retry.hidden = false;
    } finally {
        clearTimeout(timeout);
    }
}
document.getElementById("retryVisitCount").addEventListener("click", loadVisitCount);
loadVisitCount(true);
initAccount();


const panel = document.querySelector(".window");
const titleBar = panel.querySelector(".bar");
const task = document.getElementById("task");
const start = document.getElementById("start");
const game = document.getElementById("game");
const about = document.getElementById("about");
const clock = document.querySelector("time");
function updateClock() {
    const now = new Date();
    clock.textContent = now.toTimeString().slice(0, 5);
    clock.title = now.toLocaleDateString("zh-CN");
    setTimeout(updateClock, 60000 - now.getSeconds() * 1000);
}
updateClock();
let runner;
function center() { panel.style.translate = ""; }
function openApp(name) {
    start.open = false;
    if (name === "dino") {
        game.scrollIntoView({block:"nearest"});
        game.querySelector("canvas").focus({preventScroll:true});
        runner.start();
        return;
    }
    panel.hidden = false;
    task.setAttribute("aria-pressed","true");
    center();
    panel.scrollIntoView({block:"nearest"});
}
function minimize() {

    panel.hidden = true;
    task.setAttribute("aria-pressed", "false");
    task.focus({preventScroll:true});
}
document.addEventListener("click", event => {
    if (!start.contains(event.target)) start.open = false;
    const icon = event.target.closest("[data-app]");
    if (!icon) return;
    if (icon === task && !panel.hidden) minimize();
    else openApp(icon.dataset.app);
});
document.getElementById("close").onclick = () => {
    minimize();

    task.dataset.app = "about";
    task.textContent = "关于我.txt";
    if (location.hash === "#dino") history.replaceState(null, "", location.pathname + location.search);
};
document.addEventListener("keydown", event => {
    if (event.key === "Escape") start.open = false;
});
window.addEventListener("resize", center);
titleBar.addEventListener("pointerdown", event => {
    if (event.button || event.target.closest("button") || matchMedia("(max-width:900px)").matches) return;
    const box = panel.getBoundingClientRect();
    const x = event.clientX - box.left;
    const y = event.clientY - box.top;
    titleBar.setPointerCapture(event.pointerId);
    titleBar.onpointermove = move => {
        const left = Math.max(0, Math.min(innerWidth - box.width - 10, move.clientX - x));
        const top = Math.max(0, Math.min(document.querySelector("footer").offsetTop - box.height - 10, move.pageY - y));
        panel.style.translate = (left - panel.offsetLeft) + "px " + (top - panel.offsetTop) + "px";
    };
    titleBar.onlostpointercapture = () => titleBar.onpointermove = null;
});
const board = document.querySelector("#board");
async function ranking(payload, mode="challenge") {
    const session = Auth.getLocalSessionId();
    const response = await fetch("/api/dino?mode="+mode, {
        method:payload ? "POST" : "GET", cache:"no-store",
        headers:{"Content-Type":"application/json",Authorization:session ? "Session "+session : ""},
        body:payload ? JSON.stringify(payload) : undefined
    });
    if (!response.ok) throw Error("积分榜暂不可用");
    const result = await response.json();
    if (mode==="challenge" && !result.challenge) throw Error("请更新后台");
    return result;
}
let requestId=0;
document.querySelector("#ranking").onclick = async () => {
    runner.pause();
    board.showModal();
    showBoard("challenge");
};
board.querySelectorAll("[data-mode]").forEach(b=>b.onclick=()=>showBoard(b.dataset.mode));
async function showBoard(mode){
    const id=++requestId;
    board.querySelectorAll("[data-mode]").forEach(b=>b.classList.toggle("yellow",b.dataset.mode===mode));
    const note = board.querySelector("p");
    const list = board.querySelector("ol");
    list.replaceChildren();
    note.textContent = "读取中…";
    try {
        await runner.saved();
        const data = await ranking(null,mode);
        if(id!==requestId)return;
        for (const entry of data.top) {
            const line = document.createElement("li");
            const points = document.createElement("b");
            points.textContent = entry.points + " 分";
            const label=document.createElement("span");
            label.textContent=(["","🥇","🥈","🥉"][entry.rank] || "#"+entry.rank)+"　"+entry.name;
            if(data.challenge){
                const stats=document.createElement("small");
                stats.textContent=entry.games+" 局 · 越过 "+entry.cleared+" 个 · 最长 "+entry.longest+" 秒 · 历史最高 #"+entry.peak;
                label.append(stats);
            }
            line.append(label,points);
            list.append(line);
        }
        note.textContent = (data.top.length ? "" : "暂无成绩。") + (data.mine ?
            "我的排名 #" + data.mine.rank + " · " + data.mine.points + " 分" :
            data.logged ? "完成一局即可上榜" : "登录后按个人最高分排名");
    } catch { if(id===requestId)note.textContent = "积分榜暂不可用，请稍后重试"; }
};
window.addEventListener("DOMContentLoaded", () => {
    runner = window.createRunner(game, document.querySelector(".apps img"), ranking);
    if (location.hash === "#dino") openApp("dino");
});
