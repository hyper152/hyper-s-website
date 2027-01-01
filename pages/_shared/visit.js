(() => {
    if (window.pageVisit || window.top !== window || !/^https?:$/.test(location.protocol)) return;
    const prefix = "pv:v1:";
    const event = {
        event_id: crypto.randomUUID(),
        path: location.pathname,
        referrer: /^https?:/.test(document.referrer) ? new URL(document.referrer).origin : "",
        created: Date.now()
    };
    const key = prefix + event.event_id;
    function pending() {
        try {
            return Object.keys(localStorage).filter(k => k.startsWith(prefix)).map(k => {
                try {
                    const item = JSON.parse(localStorage.getItem(k));
                    if (k === prefix + item.event_id && Date.now() - item.created < 86400000) return item;
                } catch {}
                localStorage.removeItem(k);
            }).filter(Boolean).sort((a,b) => b.created - a.created);
        } catch { return []; }
    }
    try {
        localStorage.setItem(key, JSON.stringify(event));
        for (const old of pending().slice(30)) localStorage.removeItem(prefix + old.event_id);
    } catch {}

    async function send(item) {
        const headers = {"Content-Type": "application/json"};
        try {
            const session = localStorage.getItem("session_id");
            if (session && item.event_id === event.event_id) headers.Authorization = "Session " + session;
        } catch {}
        const controller = new AbortController();
        const timeout = setTimeout(() => controller.abort(), 7000);
        try {
            const response = await fetch("/api/visit", {
                method: "POST", headers, body: JSON.stringify(item), keepalive: true,
                cache: "no-store", signal: controller.signal,
                credentials: item.event_id === event.event_id ? "same-origin" : "omit"
            });
            const data = response.ok ? await response.json() : null;
            if (Number.isSafeInteger(data?.count) || [400, 403, 413].includes(response.status)) {
                try { localStorage.removeItem(prefix + item.event_id); } catch {}
            }
            return data;
        } catch { return null; }
        finally { clearTimeout(timeout); }
    }
    let flushing = false;
    async function flush() {
        if (flushing) return;
        flushing = true;
        try {
            for (const item of pending()) {
                if (!await send(item)) break;
            }
        } finally { flushing = false; }
    }
    window.pageVisit = send(event);
    window.pageVisit.then(result => { if (result) flush(); });
    window.addEventListener("online", flush);
    for (const delay of [15000, 65000, 180000]) setTimeout(flush, delay);
})();
