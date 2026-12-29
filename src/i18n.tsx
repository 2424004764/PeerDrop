import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import type { ReactNode } from 'react';

export type Lang = 'zh' | 'en';

const zh: Record<string, string> = {
  title: 'PeerDrop · 点对点文件直传',
  tagline: '点对点文件直传',
  langBtn: 'EN',

  connectTitle: '扫码连接，直接传文件',
  connectSub: '手机扫码即可与这台设备建立加密通道，之后两边互传文件。',
  step1: '打开手机相机或扫一扫，对准二维码',
  step2: '点击弹出的链接，页面会自动连接',
  step3: '任意一侧选择文件，直接传输',
  or: '或者',
  shareHint: '把链接发给对方',
  copyLink: '复制链接',
  copyCode: '复制配对码',
  copied: '已复制',
  codeLabel: '配对码',
  codeHint: '对方也可以手动输入配对码连接',
  codePlaceholder: '输入 8 位配对码',
  join: '连接',
  scanConnect: '扫码连接',
  scanning: '对准电脑上的二维码',
  close: '关闭',
  scanPermError: '相机权限被拒绝。请在浏览器设置中允许本站使用相机，然后重试。',
  scanNoCamera: '未检测到可用的摄像头。',
  scanBusy: '相机被占用，请关闭其他使用相机的应用后重试。',
  scanEnvError:
    '当前浏览器无法调用相机：需要 HTTPS 且使用系统浏览器（Safari / Chrome 等）。如果在微信内打开，请点右上角菜单选择"在浏览器打开"。',
  scanError: '相机启动失败，请重试。',
  scanInvalid: '这个二维码不是有效的 PeerDrop 配对码，请对准电脑页面上的二维码。',
  waiting: '等待设备接入',
  connectInit: '正在生成配对码',

  joining: '正在连接',
  joiningSub: '与配对设备建立加密通道',
  errTitle: '连接出错了',
  errServer: '暂时无法连接信令服务，请检查网络后重试。',
  errRoom: '找不到这个配对码，可能已过期或输入有误。',
  errIce: '信令正常，但建立直连超时。这通常出现在两侧都是严格网络（如手机流量与海外网络互通）的场景，需要 TURN 中继。请在右上角"网络设置"里配置 TURN 服务器，或让两台设备接入同一网络。',
  errNet: '连接已中断。',
  errFallback: '发生了未知错误，请重试。',
  retry: '重试',
  backHome: '返回首页',

  settings: '网络设置',
  iceLabel: 'TURN / ICE 服务器（JSON 数组，可选）',
  iceHelp: '双方都在严格 NAT 后（手机流量、公司网络、跨境网络）时必须通过 TURN 中继。留空则使用默认 STUN。示例：',
  presetDefault: '默认（仅 STUN）',
  presetOpenrelayAll: 'Open Relay · 全通道',
  presetOpenrelayUdp: 'Open Relay · 仅 UDP',
  presetOpenrelayTcp: 'Open Relay · 仅 TCP',
  presetAnyfirewall: 'AnyFirewall · TCP 备用',
  tabPresets: '备用服务器',
  tabCustom: '自定义',
  descDefault: '同网络与多数家庭宽带够用，无中继',
  descOpenrelayAll: 'openrelay.metered.ca · UDP + TCP 全部入口',
  descOpenrelayUdp: 'openrelay.metered.ca · 仅 UDP 入口',
  descOpenrelayTcp: 'openrelay.metered.ca · 仅 TCP 入口（UDP 被封时用）',
  descAnyfirewall: 'turn.anyfirewall.com · TCP 备用（可能失效）',
  test: '测试',
  testing: '测试中…',
  testOk: '可用',
  testFail: '不通',
  testHint: '"测试"会从当前浏览器发起一次真实的 TURN 分配来验证该服务器是否可达；不通就换一个再试。',
  presetDisclaimer:
    '免费 TURN 由 Metered Open Relay / AnyFirewall 等公共项目提供，无需注册，但属公共共享资源，稳定性和大陆可达性不作保证；生产使用建议自建 TURN 或使用付费服务。',
  signalLabel: '信令服务器（JSON 对象，可选）',
  signalHelp: '默认使用 PeerJS 公共云，大陆网络如遇"无法连接信令服务"可自建 peerjs-server 后填入。示例：',
  invalidJson: 'JSON 格式有误，请检查后重试',
  save: '保存并重新配对',
  saveWarn: '保存会断开当前连接，并用新配置重新生成配对。',
  resetDefaults: '恢复默认',
  icePlaceholder: '[\n  {\n    "urls": "turn:turn.example.com:3478",\n    "username": "user",\n    "credential": "pass"\n  },\n  {\n    "urls": "turn:turn.example.com:443?transport=tcp",\n    "username": "user",\n    "credential": "pass"\n  }\n]',
  signalPlaceholder: '{\n  "host": "my-peer-server.com",\n  "port": 443,\n  "path": "/",\n  "secure": true\n}',

  connectedTitle: '设备已连接',
  connectedSub: '任意一侧都可以发送文件',
  disconnect: '断开连接',
  you: '本机',
  sendTo: '发送到',
  dropTitle: '拖拽文件到这里',
  dropOr: '，或点击选择',
  dropSub: '文件加密直传，不经过服务器，不限大小',
  chooseFiles: '选择文件',
  filesQueued: '{n} 个文件已加入队列',

  textPlaceholder: '输入要发送的文字…',
  textSend: '发送',
  textShortcut: 'Ctrl + Enter 发送',
  copyText: '复制',

  from: '来自 {device}',
  to: '发往 {device}',
  incomingHint: '对方想发送文件给你',
  accept: '接收',
  decline: '拒绝',

  stPending: '排队中',
  stAwait: '等待对方确认',
  stAwaitOut: '等待对方接收',
  stActive: '传输中',
  stDone: '已完成',
  stDeclined: '对方已拒绝',
  stAborted: '已取消',
  stFailed: '传输失败',
  eta: '剩余 {t}',
  cancel: '取消',
  saveAgain: '另存为',
  dismiss: '移除',
  saved: '已保存',

  privacy:
    '文件在你的设备之间点对点直传，由浏览器端到端加密，服务器只协助建立连接，不接触文件内容。',

  reconnectHint: '连接已断开，刷新或重新配对即可继续。',
  newRoom: '生成新的配对码',
  httpsNote: '请通过 HTTPS 访问本页以启用点对点传输。',
};

const en: Record<string, string> = {
  title: 'PeerDrop · P2P file transfer',
  tagline: 'Peer-to-peer file transfer',
  langBtn: '中文',

  connectTitle: 'Scan to pair, send directly',
  connectSub: 'Scan the code with your phone to open an encrypted channel to this device, then transfer files both ways.',
  step1: 'Open the camera app on your phone and point it at the QR code',
  step2: 'Tap the link that pops up, the page connects automatically',
  step3: 'Pick files on either device and they transfer directly',
  or: 'or',
  shareHint: 'Share the link instead',
  copyLink: 'Copy link',
  copyCode: 'Copy code',
  copied: 'Copied',
  codeLabel: 'Pairing code',
  codeHint: 'The other device can also type the pairing code',
  codePlaceholder: 'Enter 8-character code',
  join: 'Connect',
  scanConnect: 'Scan QR code',
  scanning: 'Point the camera at the QR code on the computer',
  close: 'Close',
  scanPermError: 'Camera permission was denied. Allow camera access for this site in the browser settings, then retry.',
  scanNoCamera: 'No usable camera was found.',
  scanBusy: 'The camera is busy. Close other apps using it and retry.',
  scanEnvError:
    'This browser cannot access the camera: HTTPS and a system browser (Safari / Chrome) are required. If opened inside WeChat, use "Open in system browser" from the top-right menu.',
  scanError: 'The camera failed to start. Please retry.',
  scanInvalid: 'That QR code is not a valid PeerDrop pairing code. Aim at the code on the computer page.',
  waiting: 'Waiting for a device',
  connectInit: 'Generating pairing code',

  joining: 'Connecting to',
  joiningSub: 'Establishing an encrypted channel',
  errTitle: 'Connection problem',
  errServer: 'Cannot reach the signaling service. Check your network and try again.',
  errRoom: 'That pairing code was not found. It may have expired or been mistyped.',
  errIce: 'Signaling worked, but the direct connection timed out. This happens when both sides sit behind strict networks (e.g. mobile data to an overseas network) and usually requires a TURN relay. Configure one in network settings, or put both devices on the same network.',
  errNet: 'The connection was interrupted.',
  errFallback: 'Something went wrong. Please try again.',
  retry: 'Retry',
  backHome: 'Back to start',

  settings: 'Network settings',
  iceLabel: 'TURN / ICE servers (JSON array, optional)',
  iceHelp: 'When both sides sit behind strict NATs (mobile data, corporate networks, cross-border links) a TURN relay is required. Leave empty to use the default STUN servers. Example:',
  presetDefault: 'Default (STUN only)',
  presetOpenrelayAll: 'Open Relay · all transports',
  presetOpenrelayUdp: 'Open Relay · UDP only',
  presetOpenrelayTcp: 'Open Relay · TCP only',
  presetAnyfirewall: 'AnyFirewall · TCP backup',
  tabPresets: 'Presets',
  tabCustom: 'Custom',
  descDefault: 'Fine for same-network and most home broadband, no relay',
  descOpenrelayAll: 'openrelay.metered.ca · every UDP and TCP entry',
  descOpenrelayUdp: 'openrelay.metered.ca · UDP entries only',
  descOpenrelayTcp: 'openrelay.metered.ca · TCP entries only (when UDP is blocked)',
  descAnyfirewall: 'turn.anyfirewall.com · TCP backup (may be dead)',
  test: 'Test',
  testing: 'Testing…',
  testOk: 'Reachable',
  testFail: 'Unreachable',
  testHint: '"Test" performs a real TURN allocation from this browser to check reachability. If one fails, just switch to another.',
  presetDisclaimer:
    'The free TURN presets use public projects such as Metered Open Relay and AnyFirewall, shared without signup. Stability and mainland-China reachability are not guaranteed; for production use, self-host TURN or use a paid service.',
  signalLabel: 'Signaling server (JSON object, optional)',
  signalHelp: 'The PeerJS public cloud is used by default. If you see "cannot reach signaling service", self-host peerjs-server and fill in its address. Example:',
  invalidJson: 'Invalid JSON, please check and try again',
  save: 'Save and re-pair',
  saveWarn: 'Saving drops the current connection and re-pairs with the new configuration.',
  resetDefaults: 'Reset to defaults',
  icePlaceholder: '[\n  {\n    "urls": "turn:turn.example.com:3478",\n    "username": "user",\n    "credential": "pass"\n  },\n  {\n    "urls": "turn:turn.example.com:443?transport=tcp",\n    "username": "user",\n    "credential": "pass"\n  }\n]',
  signalPlaceholder: '{\n  "host": "my-peer-server.com",\n  "port": 443,\n  "path": "/",\n  "secure": true\n}',

  connectedTitle: 'Device connected',
  connectedSub: 'Either side can send files now',
  disconnect: 'Disconnect',
  you: 'This device',
  sendTo: 'Send to',
  dropTitle: 'Drop files here',
  dropOr: ', or click to browse',
  dropSub: 'Files stream encrypted, never touch a server, no size limit',
  chooseFiles: 'Choose files',
  filesQueued: '{n} file(s) queued',

  textPlaceholder: 'Type text to send…',
  textSend: 'Send',
  textShortcut: 'Ctrl + Enter to send',
  copyText: 'Copy',

  from: 'From {device}',
  to: 'To {device}',
  incomingHint: 'The other device wants to send you a file',
  accept: 'Accept',
  decline: 'Decline',

  stPending: 'Queued',
  stAwait: 'Waiting for reply',
  stAwaitOut: 'Waiting for the other side',
  stActive: 'Transferring',
  stDone: 'Done',
  stDeclined: 'Declined by the other side',
  stAborted: 'Canceled',
  stFailed: 'Failed',
  eta: '{t} left',
  cancel: 'Cancel',
  saveAgain: 'Save as',
  dismiss: 'Dismiss',
  saved: 'Saved',

  privacy:
    'Files travel directly between your devices, encrypted end to end by the browser. The server only helps establish the connection and never sees your data.',

  reconnectHint: 'Connection lost. Reload or pair again to continue.',
  newRoom: 'New pairing code',
  httpsNote: 'Open this page over HTTPS to enable peer-to-peer transfer.',
};

const dicts: Record<Lang, Record<string, string>> = { zh, en };

interface I18n {
  lang: Lang;
  setLang: (l: Lang) => void;
  t: (key: string, vars?: Record<string, string | number>) => string;
}

const I18nContext = createContext<I18n | null>(null);

function initialLang(): Lang {
  try {
    const saved = localStorage.getItem('peerdrop.lang');
    if (saved === 'zh' || saved === 'en') return saved;
  } catch {
    /* private mode */
  }
  return navigator.language.toLowerCase().startsWith('zh') ? 'zh' : 'en';
}

export function I18nProvider({ children }: { children: ReactNode }) {
  const [lang, setLang] = useState<Lang>(initialLang);

  useEffect(() => {
    try {
      localStorage.setItem('peerdrop.lang', lang);
    } catch {
      /* ignore */
    }
    document.documentElement.lang = lang === 'zh' ? 'zh-CN' : 'en';
    document.title = dicts[lang].title;
  }, [lang]);

  const t = useCallback(
    (key: string, vars?: Record<string, string | number>) => {
      let s = dicts[lang][key] ?? dicts.en[key] ?? key;
      if (vars) {
        for (const [k, v] of Object.entries(vars)) s = s.replaceAll(`{${k}}`, String(v));
      }
      return s;
    },
    [lang],
  );

  const value = useMemo(() => ({ lang, setLang, t }), [lang, t]);
  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
}

export function useI18n(): I18n {
  const ctx = useContext(I18nContext);
  if (!ctx) throw new Error('useI18n must be used within I18nProvider');
  return ctx;
}
