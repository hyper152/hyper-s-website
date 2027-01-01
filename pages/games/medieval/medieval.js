(() => {
    "use strict";
    const button = document.getElementById("copyAddress");
    const addressElement = document.getElementById("serverAddress");
    const state = document.getElementById("copyState");
    if (!button || !addressElement) return;

    const address = addressElement.textContent.trim();
    const defaultState = state ? state.textContent.trim() : "";
    let resetTimer = 0;

    const showDone = () => {
        button.textContent = "已复制 ✓";
        button.classList.add("done");
        if (state) {
            state.textContent = `已复制 ${address} · 打开游戏 → 多人游戏 → 添加服务器，粘贴到「服务器地址」即可。`;
        }
        window.clearTimeout(resetTimer);
        resetTimer = window.setTimeout(() => {
            button.textContent = "复制地址";
            button.classList.remove("done");
            if (state) state.textContent = defaultState;
        }, 3200);
    };

    const showFailed = () => {
        button.textContent = "复制失败";
        if (state) state.textContent = `请手动复制服务器地址：${address}`;
        window.clearTimeout(resetTimer);
        resetTimer = window.setTimeout(() => {
            button.textContent = "复制地址";
            if (state) state.textContent = defaultState;
        }, 3200);
    };

    const fallbackCopy = () => {
        try {
            const textarea = document.createElement("textarea");
            textarea.value = address;
            textarea.setAttribute("readonly", "");
            textarea.style.position = "fixed";
            textarea.style.opacity = "0";
            document.body.appendChild(textarea);
            textarea.select();
            textarea.setSelectionRange(0, address.length);
            const ok = document.execCommand("copy");
            document.body.removeChild(textarea);
            return ok;
        } catch {
            return false;
        }
    };

    button.addEventListener("click", () => {
        if (navigator.clipboard && navigator.clipboard.writeText) {
            navigator.clipboard
                .writeText(address)
                .then(showDone)
                .catch(() => (fallbackCopy() ? showDone() : showFailed()));
        } else if (fallbackCopy()) {
            showDone();
        } else {
            showFailed();
        }
    });
})();
