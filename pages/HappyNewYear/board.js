(() => {
    const byId = id => document.getElementById(id);
    const board = byId('board');
    const form = byId('wish');
    const nickname = form.elements.nickname;
    const feedback = byId('feedback');
    const list = byId('wishes');
    const date = new Intl.DateTimeFormat('zh-CN', {
        timeZone: 'Asia/Shanghai', month:'2-digit', day:'2-digit', hour:'2-digit', minute:'2-digit'
    });
    let refreshId = 0;

    async function post(url, body) {
        const headers = {'Content-Type':'application/json'};
        try {
            const session = localStorage.getItem('session_id');
            if (session) headers.Authorization = 'Session ' + session;
        } catch { /* Cookie 登录仍可用 */ }
        const response = await fetch(url, {method:'POST', headers, body:JSON.stringify(body)});
        return response.json();
    }

    function element(tag, text) {
        const node = document.createElement(tag);
        node.textContent = text;
        return node;
    }

    const streams = [byId('upper'), byId('lower')];
    const reduced = matchMedia('(prefers-reduced-motion: reduce)');
    let messages = [], queue = [], cursor = 0, lane = 0;
    const active = new Set();
    function floatWish() {
        if (document.hidden || board.open || reduced.matches || !messages.length) return;
        const tracks = [];
        for (const parent of streams) {
            const rows = Math.min(3, Math.floor(parent.clientHeight / 38));
            for (let i = 0; i < rows; i++) {
                const top = Math.round((i + .5) * parent.clientHeight / rows - 17);
                tracks.push({parent, top});
            }
        }
        for (let i = 0; i < tracks.length; i++) {
            const {parent, top} = tracks[lane++ % tracks.length];
            const edge = parent.getBoundingClientRect().right;
            if ([...parent.children].some(node => Math.abs(node.offsetTop - top) < 36 &&
                node.getBoundingClientRect().right > edge - 50)) continue;
            let item = queue.shift();
            if (!item) {
                const count = Math.min(30, messages.length);
                for (let n = 0; n < count; n++) {
                    const candidate = messages[cursor++ % count];
                    if (!active.has(candidate.id)) { item = candidate; break; }
                }
            }
            if (!item) return;
            const node = element('span', '');
            const text = Array.from(item.content.replace(/\s+/g,' '));
            node.append(element('b',item.username + (item.is_guest ? ' · 游客' : '')),
                text.slice(0,64).join('') + (text.length > 64 ? '…' : ''));
            node.style.top = top + 'px';
            parent.append(node);
            active.add(item.id);
            const distance = parent.clientWidth + node.offsetWidth;
            const motion = node.animate([{transform:'translateX(0)'}, {transform:'translateX(-' + distance + 'px)'}],
                {duration:distance * 10, easing:'linear'});
            motion.onfinish = motion.oncancel = () => { active.delete(item.id); node.remove(); };
            return;
        }
    }
    function renderList() {
        byId('total').textContent = '大家的祝福 · ' + messages.length;
        const items = messages.map(item => {
            const article = document.createElement('article');
            const header = document.createElement('header');
            header.append(element('b',item.username + (item.is_guest ? ' · 游客' : '')),
                element('time',date.format(item.create_time * 1000)));
            article.append(header,element('p',item.content));
            return article;
        });
        list.replaceChildren(...(items.length ? items : [element('p','还没有留言，来写下第一份祝福吧。')]));
    }
    async function refresh() {
        const id = ++refreshId;
        byId('reload').disabled = true;
        try {
            const after = messages.length ? '?after=' + encodeURIComponent(messages[0].id) : '';
            const result = await (await fetch('/api/newyear/list' + after, {cache:'no-store', signal:AbortSignal.timeout(10000)})).json();
            if (id !== refreshId) return;
            if (result.code !== 200) throw new Error();
            byId('boardTitle').textContent = result.year + ' 跨年留言板';
            if (result.delta && !result.data.length) return;
            const known = new Set(messages.map(m => m.id));
            const incoming = result.data.filter(m => !known.has(m.id));
            if (messages.length) queue.unshift(...incoming);
            messages = result.delta ? result.data.concat(messages) : result.data;
            if (board.open) renderList();
            if (incoming.length) floatWish();
        } catch {
            if (id === refreshId && !messages.length) list.textContent = '暂时无法加载留言，请点刷新重试。';
        } finally {
            if (id === refreshId) byId('reload').disabled = false;
        }
    }
    setInterval(floatWish, 2100);
    function poll() {
        if (!document.hidden && !byId('reload').disabled) refresh();
    }
    setInterval(poll, 5000);
    document.addEventListener('visibilitychange', poll);
    board.addEventListener('close', floatWish);
    refresh();
    byId('openBoard').onclick = async () => {
        board.showModal();
        renderList();
        board.scrollTop = 0;
        refresh();
        try {
            const result = await post('/api/check-login', {});
            if (result.isLogin && result.user?.username) {
                nickname.value = result.user.username;
                nickname.readOnly = true;
            } else if (nickname.readOnly) {
                nickname.value = '';
                nickname.readOnly = false;
            }
        } catch { /* 服务端提交时再次检查身份 */ }
    };
    byId('closeBoard').onclick = () => board.close();
    byId('reload').onclick = refresh;
    form.onsubmit = async event => {
        event.preventDefault();
        const button = form.querySelector('button');
        if (button.disabled) return;
        button.disabled = true;
        feedback.textContent = '正在发送…';
        try {
            const result = await post('/api/newyear/add', {
                nickname: nickname.readOnly ? '' : nickname.value.trim(),
                content: form.elements.content.value.trim()
            });
            if (result.code !== 200) {
                feedback.textContent = result.msg || '发送失败，请稍后重试。';
                if (nickname.readOnly && result.msg?.includes('昵称')) {
                    nickname.readOnly = false;
                    nickname.value = '';
                }
                return;
            }
            form.elements.content.value = '';
            feedback.textContent = '祝福已送出！';
            refresh();
        } catch {
            feedback.textContent = '发送状态未知，请刷新留言确认。';
        } finally {
            button.disabled = false;
        }
    };
})();
