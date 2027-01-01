# Hyper 的个人网站

基于 Python 的个人博客与数字花园，包含文章、旅行与项目记录、用户系统、留言板、访问统计、Ollama AI 助手。

- 在线网站：[https://hyp.asia/](https://hyp.asia/)
- 本地首页：[http://127.0.0.1:8000/pages/home/](http://127.0.0.1:8000/pages/home/)

根路径 `/`、`/home` 和旧路径 `/home/` 会重定向至 `/pages/home/`。

## 功能

- 多线程 HTTP/HTTPS 服务及 PROXY Protocol 支持
- 注册、登录、邮箱验证码与 Session 管理
- 游客及用户留言板
- 线程安全、持久化的访问统计
- Ollama 本地 AI 聊天
- 真实 IP、限流、路径保护及访客分析

## 环境要求

- Python 3.11
- Ollama（仅 AI 聊天需要）

当前 Windows Python 环境：

```text
C:\Users\23615\.conda\envs\web_env\python.exe
```

## 安装依赖

```powershell
cd E:\projects\web\hyper-s-website-master
C:\Users\23615\.conda\envs\web_env\python.exe -m pip install -r requirements.txt
```

## 启动网站

HTTP：

```powershell
C:\Users\23615\.conda\envs\web_env\python.exe -u main.py -H 127.0.0.1 -p 8000
```

HTTPS：

```powershell
$env:PYTHONUTF8 = "1"
$env:PYTHONIOENCODING = "utf-8"

C:\Users\23615\.conda\envs\web_env\python.exe -u main.py `
  -H 127.0.0.1 `
  -p 8000 `
  --certfile "certs\hyp.asia.crt" `
  --keyfile "certs\hyp.asia.key"
```

其他参数：

```powershell
python main.py --reset-visits
python main.py --force-report      # 启动时立即重新生成访客分析报告
python main.py -H 0.0.0.0 -p 8000
```

## Ollama AI 助手

```powershell
$env:OLLAMA_MODELS = "E:\PC\ollama\models"
ollama serve
```

首次部署或换机器时，先准备人设模型（页面里的 `MODEL_NAME` 必须与之一致）：

```powershell
ollama pull qwen2.5:7b-instruct
ollama create hyper-soul -f data/Modelfile-hyper-soul
```

Ollama 未启动或模型缺失时，AI 问答返回 502 或 404，留言板及其他功能仍可使用。

`/api/ollama/chat` 是流式接口：`main.py` 的 `_stream_flask_response()` 逐块转发，回答边生成边显示；其他 `/api/` 接口仍是整段返回。

## 数据与日志

| 路径 | 内容 |
|---|---|
| `data/site.db` | SQLite：用户、会话、留言、访客、访问计数与 AI 提问 |
| `data/site.db-wal`、`data/site.db-shm` | SQLite 运行期间的辅助文件，不要手动删除 |
| `data/backups/json-before-sqlite-*/` | 迁移前 JSON 原件及校验清单 |
| `logs/` | 网站日志 |

`data/`、`logs/`、媒体和证书包含本地运行数据。

运行日志保留页面和 API 请求。新访客记录由页面脚本 POST /api/visit 产生，按 UUID 去重。
GET /visit-count 只读。浏览器暂存最近 24 小时最多 30 条事件，补报按接收时间、IP 统计。
禁用脚本的访问不会计数。CDN 只缓存公开 HTML，排除后台、私有页面、/api/* 和 /visit-count。
被拦截的请求单独输出安全告警，不计入正常访问记录，已有历史记录保持原样。

所有 HTTP 请求在路由分发前统一检查公开路径、敏感文件、路径穿越和编码绕过。
静态文件仅接受 GET/HEAD，POST/DELETE 仅用于 API，禁止执行 CGI，
拒绝重复或无效 Content-Length、Transfer-Encoding 和超限请求体。
普通请求体上限为 1 MiB，Mask PNG 上传保持 2 MiB；受限项目的 HEAD 请求同样检查账号权限。

SQLite 由 Python 标准库提供，无需安装数据库服务。采用 WAL、独立连接和短事务，
计数增量、留言及访问记录直接逐条提交。常用字段可通过 SQL 查询，`record` 列保留原始字段，
兼容历史记录的额外信息。数据库和备份目录禁止 HTTP GET/HEAD 下载。

从旧版迁移时，先停止网站，执行 `python -m src.migrate_data`，再启动网站。
迁移会备份六个 JSON 文件、在事务中导入并逐条校验；重复执行不会重复导入。
迁移完成后旧 JSON 不再用于运行。本机原始 JSON 已归档到 `data/backups/`。
启动时若发现未迁移的旧数据，会要求先执行迁移，不会静默建立空库。

运行中的数据库请通过 SQLite backup API 备份，不要只复制主数据库文件：

```powershell
python -c "import sqlite3; from datetime import datetime; from pathlib import Path; p=Path('data/backups'); p.mkdir(exist_ok=True); src=sqlite3.connect('data/site.db'); dst=sqlite3.connect(str(p / ('site-' + datetime.now().strftime('%Y%m%d-%H%M%S') + '.db'))); src.backup(dst); dst.close(); src.close()"
```

验证存储与迁移：`python -m unittest discover -s src/tests -p test_storage.py -v`。

## 访客分析

```powershell
python src\analyze_visitor.py                 # 概要输出，完整报告覆盖写入 data/reports/visitor_report.txt
python src\analyze_visitor.py --full          # 直接在控制台打印完整报告
python src\analyze_visitor.py --top 20        # 每个地区只列出请求最多的前 20 个 IP
python src\analyze_visitor.py ip=39.144.109.183
python src\analyze_visitor.py 2026.4.27
python src\analyze_visitor.py 2026.5.1-
```

默认只打印地区排名、请求最多的 IP 等概要（约 30 行），完整明细覆盖写入 `data/reports/visitor_report.txt`（已被 .gitignore 忽略），用 VS Code 打开即可搜索。单 IP 查询默认只显示最近 200 条记录、前 50 个路径和前 10 个 User-Agent，加 `--full` 查看全部。

报告排序为：国内省份（按访问次数降序）→ 国外地区（按访问次数降序）→ 内网。

主程序（`main.py`）启动时会确保该文件存在：文件缺失或距上次生成超过 24 小时才重新覆盖生成，之后由后台线程每 30 分钟检查一次，因此全程只保留这一个文件。加 `--force-report` 启动可强制立即重新生成；设置环境变量 `DISABLE_VISITOR_REPORT=1` 可关闭该后台任务。

### 访问分析页面

页面地址 `/pages/visit/`，首页“总访问次数”徽标和“快速链接”都能进入。页面展示总请求、独立 IP、国内 / 国外占比、异常请求、最近 30 天趋势、国内省份与国外地区分布（可点开看具体 IP）、请求最多的 IP 和热门路径。

数据来自 `/api/visit-stats`，由 `src/analyze_visitor.py` 的 `get_stats_payload()` 生成并缓存 5 分钟；页面“刷新数据”按钮会带 `?refresh=1` 强制重新分析。

访客 IP 属于隐私数据，接口默认要求登录（`main.py` 顶部的 `VISIT_STATS_REQUIRE_LOGIN = True`）。未登录打开页面会看到登录提示并跳转登录页。想公开该页面就把它改成 `False`；想只允许特定账号查看，就填写 `VISIT_STATS_ALLOWED_USERS = {'hyper'}`。

点击任意 IP 会弹出详细记录：归属地、总请求、错误请求、登录用户、首次 / 最后访问、请求方法、访问路径排行，以及最新的访问明细（每页 200 条，“加载更多”继续翻）。该功能只对 `main.py` 里的 `VISIT_DETAIL_ALLOWED_USERS`（默认 `{'hyper'}`）开放，接口 `/api/visit-detail?ip=<IP>` 会独立校验账号，其他账号点击只会看到提示。

## hyper 管理后台

地址 `/pages/admin/`。用原有 `hyper` 账号登录后，首页账号菜单会显示“管理后台”。页面和接口均由服务端校验账号，后来注册的同名账号不会获得权限。

后台只读浏览 `data/site.db` 的留言、访问记录、用户、会话、AI 问答、计数器和元数据，支持搜索、分页、字段结构和完整记录查看。密码与会话令牌会隐藏，不提供任意 SQL、修改或删除接口。

账号注册禁止同名：忽略大小写与首尾空格，服务端检查和 SQLite 唯一索引共同处理，包括同时提交的注册请求。

新留言把主服务识别的客户端 IP 保存在记录的 `ip` 字段中，IP 和补录证据只在后台展示，不通过公共留言接口返回。

AI 问答由 `/api/ollama/chat` 在服务端自动记录，每轮保存完整提问、回答、模型返回的思考内容、多轮上下文、模型、账号、IP 和会话编号。流式与非流式调用都会保存，生成中定期写入已收到的内容，完成、失败和中断状态均可在后台“AI 问答”查看；“查看记录”展示完整内容。旧记录此前只保存了问题，无法恢复当时没有记录的回答。

历史留言可根据提交时间、账号及访问记录 / 日志补录 IP。只处理两秒内且能唯一匹配的记录，冲突、缺少证据或仅有 localhost 代理地址时保持未知；再次执行不会覆盖已有 IP。

```powershell
python -m src.backfill_message_ips           # 预览匹配结果
python -m src.backfill_message_ips --apply   # 先备份数据库，再补录
```

备份保存在 `data/backups/message-ip-before-*.db`。完成部署后重启 `main.py`，后台接口和新留言 IP 记录才会生效。

## 网站旧版归档

开发记录与旧版入口统一放在 `/pages/projects/web/`，原 `personal-blog` 页面及媒体地址会跳转到 `web`。`pages/devlog/` 已合并进 `pages/projects/`，旧 URL 继续跳转，SRTP 正文保留在 `pages/projects/SRTP/`。

四份旧站分别保存在 `pages/projects/web/py.hyper152.love/`、`py.0o0hyper0o0.cyou/`、`hyper152.love/`、`hyper152.cn/`。每个版本都有首页和 `catalog.html` 内容目录；图片、视频、PDF 和字体保存在相同层级的 `media/pages/projects/web/<域名>/`。媒体完整清单见 `media/README.md`。

归档保留当年的页面和交互，旧留言板使用 SQLite 备份生成只读 HTML；保留 381 条历史记录，其中 170 条有留言内容，其余包含直接访问产生的空记录。Python、PHP 服务端源码、数据库、安装模板和配置不放入公开网页目录，原始备份继续保存在 `E:/projects/web/backup/`。

重新生成指定四份旧站快照：

```powershell
python -m src.import_legacy_sites --source E:/projects/web/backup
```

导入摘要和缺失引用检查结果写入 `data/import-manifest.json`。重建媒体文件后同步更新 `media/README.md`；旧地址跳转的服务端改动需重启网站生效。

## 项目结构

```text
├── main.py                       # Web 服务入口
├── requirements.txt              # Python 依赖
├── pages/                        # 内容页面及对应的 CSS、JS
│   ├── _shared/                  # 全站主题、分类样式、返回导航
│   ├── admin/                    # hyper 管理后台及对应资源
│   ├── home/                     # 首页、home.css、home.js
│   ├── login/                    # 登录页面与认证脚本
│   ├── resume/                   # 个人简介与样式
│   ├── talk/                     # AI 助手、留言板及对应资源
│   ├── diy/                      # 装机记录与文章样式
│   ├── travel/                   # 旅行页面、journal.css、journal.js
│   ├── visit/                    # 访问分析页面及对应资源
│   └── ...                       # 其他内容分类
├── src/
│   ├── storage.py                # SQLite 存储与原子读写
│   ├── migrate_data.py           # JSON 备份、导入及一致性校验
│   ├── analyze_visitor.py        # 访客分析
│   ├── auth.py                   # 用户认证
│   ├── message_board.py          # 留言板后端
│   └── ollama.py                 # Ollama API
├── data/                         # 运行数据
├── logs/                         # 运行日志
└── certs/                        # HTTPS 证书
```

页面专用 CSS、JS 与 HTML 放在对应目录；跨页面共用资源放在 `pages/_shared/`。原 `/static/` 资源地址由服务端跳转到新地址（修改服务端后需重启）。

## 常见问题

端口占用：

```powershell
Get-NetTCPConnection -LocalPort 8000 -ErrorAction SilentlyContinue
```

查看日志：

```powershell
Get-Content .\logs\server-stderr.log -Tail 100
```

## 相关链接

- [个人网站](https://hyp.asia/)
- [GitHub 仓库](https://github.com/hyper152/hyper-s-website)

## 许可

MIT © 2026 CQU.hyper


## HTTP 文件访问安全（2026-09-12）

只公开 `pages/`、`static/`、`media/`、`banner/`、`dwcc/` 和明确列出的入口。
根路径精确匹配，不再作为全站放行前缀；GET/HEAD 共用文件保护。
隐藏路径、源码、证书、数据库、备份及越界链接禁止下载，公开目录列表过滤敏感文件。
`robots.txt` 只约束守规矩的爬虫，访问控制由服务端执行。

验证：`python -m unittest discover -s src/tests -v`。
修改 `main.py` 后需要重启网站进程；如果另有静态文件代理，必须确保代理也不公开项目根目录。

HTTP 请求支持标准 `Transfer-Encoding: chunked`，包括代理转发的空请求体。
服务端先解析分块、丢弃尾部字段，再按实际 `Content-Length` 转发给 Flask；请求体上限仍为 1 MiB。
GET/HEAD 只接受空请求体；重复或不支持的传输编码、同时携带传输编码和长度、损坏的分块仍会拒绝。
分块行和附加信息分别限制为 8 KiB、64 KiB，读取设有超时。

### 已暴露凭据的处置

`src/qqmail.py` 和 `src/test_email.py` 曾包含 SMTP 授权码。
必须在 QQ 邮箱端撤销旧码并生成新码，保存在 `data/qq_mail_auth_code.txt`（仅授权码一行），再重启服务。
也可通过 `QQ_MAIL_AUTH_CODE` 环境变量覆盖文件配置。凭据文件已被 Git 忽略，禁止 HTTP 下载。
不要将新码写入源码、提交或访问日志。未配置时邮件验证码服务明确返回未配置错误。
密码登录不依赖此授权码。移除源码中的旧值不会删除 Git 历史，也无法撤回攻击者已下载的数据。

本次有限 Git 历史检查未发现 `certs/`、`.env`、`data/users.json`、`data/sessions.json` 的提交记录；
这不代表运行目录从未被直接下载，也不是完整的密钥审计。
保留访问日志，检查这些路径及 `logs/`、`src/` 的成功下载记录。
如确认私钥、账户数据或会话泄露，应更换对应证书/凭据并使相关会话失效。


## 旅行相册与复习工作台（2026-10-23）

首页已更新为图片与文字结合的内容入口，旅行相册目前收录 21 段旅程。
新增四川、宁波、温州、杭州及百丈漈的精选照片；旅行目录支持搜索、年份与主题筛选，相册支持键盘与滑动浏览。

- `/pages/study/ACM/`：88 道题、131 份原稿或参考源码、12 个算法方向，带版本对照、模板、笔记、收藏及复习进度。
- `/pages/study/math-toolkit/`：离散数学八章与数值计算核心方法，共 16 张知识卡。
- `/pages/projects/shared-parking/`：2026 春季数学建模 B 题的四问路线和结果图。
- `/pages/games/CS/`：2025 年 10 月 11—12 日的 CS2 观赛相册，修复原有空入口。

ACM 收录状态来自本地文件与目录，原稿、AI 参考、ERROR、空稿分别标注，未重新提交判题。复习记录保存在当前浏览器，可通过页面中的 JSON 导入/导出备份。

更新 ACM 资料与媒体索引：

```powershell
python -m src.import_acm_library --source D:/.hyper/study/CS/ACM
python -m src.update_media_manifest
```

`media/README.md` 记录全部媒体路径。索引脚本默认保留已登记的归档资源，避免在媒体不完整的机器上丢失清单；仅在完整同步的媒体副本上使用 `--prune-missing`。媒体文件按仓库现有规则保存在本地，发布时需同步 `media/` 与页面文件；单独 Git 推送不会带上这些图片。
