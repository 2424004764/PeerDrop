# PeerDrop

基于 WebRTC 的点对点文件传输工具。电脑打开页面生成二维码，手机扫码即连，文件在两台设备之间
加密直传：不限大小、无需登录、文件不经过任何服务器。

线上地址：<https://peerdrop-bqa.pages.dev>

## 功能特性

- **多种连接方式**：手机可直接在页面内调起相机扫码（内置 jsQR 解码），或用系统相机扫码，也可手动输入 8 位配对码。
- **文本互传**：连接后可直接发送文字（链接、验证码、笔记等），对端即时收到并一键复制。
- **不限文件大小**：文件按 64KB 分块通过 WebRTC 数据通道流式传输，带 `bufferedAmount` 背压控制，无大小上限。
- **端到端加密**：WebRTC 数据通道由浏览器 DTLS 加密；信令服务器只交换连接信息，接触不到文件内容。
- **接收确认**：收到文件时可选择"接收 / 拒绝"，接收端可选保存位置（Chromium 桌面端走 File System Access API 直接流式写盘，其余浏览器自动回退为内存 Blob 下载，支持"另存为"）。
- **实时进度**：每个文件独立进度条、传输速度和剩余时间。
- **断开连接**：连接后任意一侧可主动"断开连接"。电脑端断开后回到配对页（配对码可继续使用）；手机端断开后回到首页并生成新配对码。
- **中英双语**：跟随浏览器语言自动选择，可一键切换并记忆。
- **全端适配**：桌面端与移动端 H5 布局，触屏友好，支持安全区。

## 工作原理

1. 第一台设备连接信令服务器（默认 PeerJS 公共云），注册随机配对码并展示二维码。
2. 第二台设备扫码（或输入配对码）后，双方通过信令服务器交换 WebRTC 描述信息，建立 DTLS 加密的点对点数据通道（默认用 STUN 打洞，文件不经过服务器）。
3. 文件按 64KB 分块传输，接收端按序重组。

## 本地开发

```bash
pnpm install
pnpm run dev        # 开发服务器 http://localhost:5173
pnpm run build      # 类型检查 + 生产构建，输出到 dist/
pnpm run preview    # 本地预览生产构建 http://localhost:4173
```

> WebRTC 需要安全上下文（HTTPS 或 localhost）。两台真机测试请使用局域网 HTTPS 或部署后的线上地址。

## 部署到 Cloudflare Pages

### 方式一：一条命令（推荐）

已登录 wrangler（首次执行 `pnpm exec wrangler login` 授权）后，一条命令完成构建 + 上传：

```bash
pnpm run deploy
```

### 方式二：Git 集成（自动部署）

1. 把仓库推送到 GitHub / GitLab。
2. Cloudflare 控制台：**Workers & Pages → Create → Pages → Connect to Git**。
3. 构建设置：
   - 构建命令：`pnpm run build`（Cloudflare Pages 检测到 `pnpm-lock.yaml` 后会自动用 pnpm 装依赖）
   - 输出目录：`dist`
4. 保存后每次推送自动部署。

### 绑定自定义域名

在 Pages 项目的 **Custom domains** 里添加即可，DNS 由 Cloudflare 自动处理。

## TURN 与信令配置

双侧都处于严格 NAT（如手机流量 + 海外/公司网络互通）时，STUN 打洞会失败，必须配置 TURN 中继。
配置分三层，优先级从高到低：

1. **应用内设置面板**：页面右上角设置图标，粘贴 TURN 的 JSON 数组和/或信令服务器 JSON，保存后自动重新配对。内置免费公共 TURN 预设（Open Relay，一键切换，稳定性不作保证）。
2. **构建时环境变量**（对所有访客默认生效）：

   ```bash
   # Cloudflare Pages 构建环境变量，或本地 .env（参考 .env.example）
   VITE_ICE_SERVERS=[{"urls":["stun:stun.l.google.com:19302"]},{"urls":["turn:turn.example.com:3478","turn:turn.example.com:443?transport=tcp"],"username":"user","credential":"pass"}]
   VITE_SIGNALING_SERVER={"host":"my-peer-server.com","port":443,"path":"/","secure":true}
   ```

3. **localStorage 手动配置**（键名与设置面板一致）：

   ```js
   localStorage.setItem('peerdrop.ice', JSON.stringify([{ urls: 'turn:...', username: 'u', credential: 'p' }]));
   localStorage.setItem('peerdrop.signal', JSON.stringify({ host: 'localhost', port: 9000, path: '/', secure: false }));
   ```

自建 TURN 推荐 [coturn](https://github.com/coturn/coturn)（建议开启 TCP 443 回退端口，大陆网络穿透率更高），也可使用 Twilio、Cloudflare Calls TURN 等付费服务。默认 STUN 已覆盖同网络与大部分家庭宽带场景。

## 目录结构

```
src/
  lib/
    engine.ts      # PeerJS 会话、连接与传输状态机
    protocol.ts    # 传输协议类型与分块常量
    stream.ts      # 分块发送（含背压控制）
    icePresets.ts  # TURN 预设（默认 STUN / 免费 Open Relay）
    util.ts        # id 生成、格式化、下载等工具
  hooks/
    usePeerDrop.ts # 引擎的 React 绑定
  components/
    Header.tsx  ConnectPanel.tsx  GuestPanel.tsx
    ConnectedView.tsx  TransferList.tsx  QrScanner.tsx
    SettingsDialog.tsx  ui.ts
  i18n.tsx         # 中英文词典 + Provider
  App.tsx  main.tsx  styles.css
```

## 说明

- 同一条连接同一时间只传输一个文件（多文件自动排队），协议简单且背压有效。
- 不支持手机之间直接互传：所有设备都连接到生成二维码的主机。
- Blob 回退模式下接收端文件暂存在内存中，手机上传超大文件建议使用 Chromium 浏览器或让电脑端作为接收方。
