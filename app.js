const state = {
  route: 'garden',
  conversationActive: false,
  chatClosed: false,
  translated: false,
  selectedModelId: 'gpt-4o-mini',
  selectedModelName: 'GPT-4o Mini',
  memoryTimerStarted: false,
  memoryTimerSeconds: 0,
  memoryTimerHandle: null,
  subtitleLoadingTimer: null,
  subtitleLoadingDots: 0,
  showUploadCard: false,
  cardSwipeStartY: 0,
  imageName: '',
  selectedImageUrl: '',
  memorySnapshotId: '',
  messages: [],
  memories: [
    {
      title: 'Seen With Feeling',
      summary: 'The user uploaded a festive image and the AI started a warm conversation around nostalgia, holidays, and emotion.',
      time: '04/12/25 10:49AM',
      previewImage: '',
      dialogue: [
        { role: 'gemini', text: "That sad little tree. What's making you nostalgic for Christmas already?" },
        { role: 'you', text: 'I watch this movie every Christmas.' }
      ]
    }
  ]
};

const MEMORY_STORAGE_KEY = 'memory-garden-memories-v1';
const MEMORY_SNAPSHOT_STORAGE_KEY = 'memory-garden-snapshot-v1';

const el = {
  heroPane: document.getElementById('heroPane'),
  uploadCard: document.getElementById('uploadCard'),
  chatPanel: document.getElementById('chatPanel'),
  memoryView: document.getElementById('memoryView'),
  memoryGrid: document.getElementById('memoryGrid'),
  closeMemoryViewBtn: document.getElementById('closeMemoryViewBtn'),
  imageInput: document.getElementById('imageInput'),
  selectImageBtn: document.getElementById('selectImageBtn'),
  subtitleCard: document.getElementById('subtitleCard'),
  subtitleMain: document.getElementById('subtitleMain'),
  subtitleTranslation: document.getElementById('subtitleTranslation'),
  aiStatus: document.getElementById('aiStatus'),
  modelTrigger: document.getElementById('modelTrigger'),
  modelTriggerLabel: document.getElementById('modelTriggerLabel'),
  modelMenu: document.getElementById('modelMenu'),
  modelOptions: document.querySelectorAll('.model-option'),
  messageInput: document.getElementById('messageInput'),
  sendBtn: document.getElementById('sendBtn'),
  micBtn: document.getElementById('micBtn'),
  replaceImageBtn: document.getElementById('replaceImageBtn'),
  endSessionBtn: document.getElementById('endSessionBtn'),
  selectImageQuickBtn: document.getElementById('selectImageQuickBtn'),
  openChatBtn: document.getElementById('openChatBtn'),
  closeChatBtn: document.getElementById('closeChatBtn'),
  bottomComposer: document.getElementById('bottomComposer'),
  endDecisionModal: document.getElementById('endDecisionModal'),
  discardConfirmModal: document.getElementById('discardConfirmModal'),
  saveAndEndBtn: document.getElementById('saveAndEndBtn'),
  discardFlowBtn: document.getElementById('discardFlowBtn'),
  cancelEndBtn: document.getElementById('cancelEndBtn'),
  confirmDiscardBtn: document.getElementById('confirmDiscardBtn'),
  backToEndChoicesBtn: document.getElementById('backToEndChoicesBtn'),
  particleCanvas: document.getElementById('particleCanvas'),
  navPills: document.querySelectorAll('.nav-pill'),
  panelToggle: document.getElementById('panelToggle'),
  panelToggleIcon: document.getElementById('panelToggleIcon'),
  controlPanel: document.getElementById('controlPanel'),
  resetViewBtn: document.getElementById('resetViewBtn'),
  particleCountControl: document.getElementById('particleCountControl'),
  dispersionControl: document.getElementById('dispersionControl'),
  particleSizeControl: document.getElementById('particleSizeControl'),
  depthControl: document.getElementById('depthControl'),
  interactionRadiusControl: document.getElementById('interactionRadiusControl'),
  flowStrengthControl: document.getElementById('flowStrengthControl'),
  shapeRadiusControl: document.getElementById('shapeRadiusControl'),
  edgeNoiseControl: document.getElementById('edgeNoiseControl')
  ,
  memoryDetail: document.getElementById('memoryDetail'),
  memoryDetailTitle: document.getElementById('memoryDetailTitle'),
  memoryDetailTime: document.getElementById('memoryDetailTime'),
  memoryDetailSummary: document.getElementById('memoryDetailSummary'),
  memoryDetailDialogue: document.getElementById('memoryDetailDialogue'),
  closeMemoryDetailBtn: document.getElementById('closeMemoryDetailBtn'),
  memoryPreviewModal: document.getElementById('memoryPreviewModal'),
  memoryPreviewLoading: document.getElementById('memoryPreviewLoading'),
  memoryPreviewTitle: document.getElementById('memoryPreviewTitle'),
  memoryPreviewTime: document.getElementById('memoryPreviewTime'),
  memoryPreviewSummary: document.getElementById('memoryPreviewSummary'),
  memoryPreviewDialogue: document.getElementById('memoryPreviewDialogue'),
  memoryPreviewSaveBtn: document.getElementById('memoryPreviewSaveBtn'),
  memoryPreviewCopyBtn: document.getElementById('memoryPreviewCopyBtn'),
  memoryPreviewDiscardBtn: document.getElementById('memoryPreviewDiscardBtn')
};

let selectedMemoryIndex = -1;
let memoryGridTouchStartX = 0;
let memoryGridScrollStartLeft = 0;
let pendingMemoryDraft = null;

let imageData = null;
let particles = [];
let scene, camera, renderer, points;
let pointsGeometry, pointsMaterial;
let mouse = new THREE.Vector2(-9999, -9999);
let particleBounds = { width: 600, height: 600 };
const MIN_CARD_REVEAL_DELAY_MS = 1000;
const API_BASE_URL = window.location.origin.startsWith('file:')
  ? 'http://localhost:3000'
  : window.location.origin;
const DEFAULT_COVER_IMAGE = './fengmian.jpg';
const MODEL_PRESETS = {
  'gpt-4o-mini': {
    label: 'GPT-4o Mini',
    config: null
  },
  'gpt-4.1-mini': {
    label: 'GPT-4.1 Mini',
    config: null
  },
  'glm-4.6v-flash': {
    label: 'GLM-4.6V-Flash',
    config: null
  },
  'custom-model': {
    label: 'Custom Model',
    config: null
  }
};

function delay(ms) {
  return new Promise((resolve) => window.setTimeout(resolve, ms));
}

function parseDataUrl(dataUrl) {
  const match = /^data:(.+?);base64,(.+)$/.exec(dataUrl || '');
  if (!match) return null;
  return {
    mimeType: match[1],
    base64: match[2]
  };
}

function isGLMReady() {
  return true;
}

async function postJson(path, payload) {
  const response = await fetch(`${API_BASE_URL}${path}`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json'
    },
    body: JSON.stringify(payload)
  });

  const data = await response.json();
  if (!response.ok) {
    throw new Error(data?.error || 'Request failed.');
  }
  return data;
}

function revealChatPanel(animated = true) {
  el.chatPanel.classList.remove('hidden', 'visible', 'entering');
  if (!animated) {
    el.chatPanel.classList.add('visible');
    return;
  }
  el.chatPanel.classList.add('entering');
  void el.chatPanel.offsetWidth;
  requestAnimationFrame(() => {
    el.chatPanel.classList.add('visible');
    el.chatPanel.classList.remove('entering');
  });
}

const particleConfig = {
  count: 70000,
  dispersion: 1.13,
  particleSize: 7.6,
  depth: 104,
  interactionRadius: 74,
  pushStrength: 50,
  flowStrength: 1.5,
  flowSpeed: 0.1,
  shapeRadius: 0.85,
  edgeNoise: 0.35,
  edgeSoftness: 0.18
};

const DESKTOP_FIT_TARGET_RATIO = 0.62;
const MOBILE_FIT_TARGET_RATIO = 0.9;
const MOBILE_DRAG_SENSITIVITY_MULTIPLIER = 2.5;
const ZOOM_MAX_MULTIPLIER = 10.9;
const DETAIL_STEP = 0.18;
const MAX_DETAIL_LEVEL = 5;
const DETAIL_PARTICLE_COUNT_MULTIPLIER = Math.pow(2, 0.2);
const DETAIL_PARTICLE_SIZE_REDUCTION = 0.1;
const DETAIL_DISPERSION_REDUCTION = 0.1;
const DETAIL_FLOW_REDUCTION = 0.1;
const DETAIL_DEPTH_REDUCTION = 0.1;
const MIN_PARTICLE_SIZE = 0.7;
const OVER_SHRINK_REBOUND_MULTIPLIER = 1.1;

const fidelityState = {
  level: 0,
  baseCount: particleConfig.count,
  baseParticleSize: particleConfig.particleSize,
  baseDispersion: particleConfig.dispersion,
  baseFlowStrength: particleConfig.flowStrength,
  baseDepth: particleConfig.depth,
  appliedCount: particleConfig.count,
  appliedParticleSize: particleConfig.particleSize,
  appliedDispersion: particleConfig.dispersion,
  appliedFlowStrength: particleConfig.flowStrength,
  appliedDepth: particleConfig.depth
};

const transformState = {
  rotationX: 0,
  rotationY: 0,
  rotationVelocityX: 0,
  rotationVelocityY: 0,
  targetRotationX: 0,
  targetRotationY: 0,
  scale: 1,
  scaleVelocity: 0,
  targetScale: 1,
  baseScale: 1,
  panX: 0,
  panY: 0,
  targetPanX: 0,
  targetPanY: 0,
  panVelocityX: 0,
  panVelocityY: 0,
  zoomAnchorX: 0,
  zoomAnchorY: 0,
  isDragging: false,
  isPinching: false,
  lastPointerX: 0,
  lastPointerY: 0,
  lastPinchDistance: 0,
  lastPinchAngle: 0,
  dragMode: 'rotate',
  lastPanClientX: 0,
  lastPanClientY: 0,
  reboundStiffness: 0.02,
  reboundDamping: 0.92,
  dragSensitivityX: 0.0022,
  dragSensitivityY: 0.0018,
  panSensitivity: 0.0032,
  wheelZoomStep: 0.24
};

const vertexShader = `
  uniform float uTime;
  uniform vec2 uMouse;
  uniform float uRadius;
  uniform float uPushStrength;
  uniform float uFlowStrength;
  uniform float uFlowSpeed;
  uniform float uParticleSize;
  attribute float aBrightness;
  attribute vec3 aOriginalPosition;
  varying vec3 vColor;
  varying float vBrightness;

  vec3 mod289(vec3 x) { return x - floor(x * (1.0 / 289.0)) * 289.0; }
  vec4 mod289(vec4 x) { return x - floor(x * (1.0 / 289.0)) * 289.0; }
  vec4 permute(vec4 x) { return mod289(((x*34.0)+1.0)*x); }
  vec4 taylorInvSqrt(vec4 r) { return 1.79284291400159 - 0.85373472095314 * r; }
  float snoise(vec3 v) {
    const vec2 C = vec2(1.0/6.0, 1.0/3.0);
    const vec4 D = vec4(0.0, 0.5, 1.0, 2.0);
    vec3 i = floor(v + dot(v, C.yyy));
    vec3 x0 = v - i + dot(i, C.xxx);
    vec3 g = step(x0.yzx, x0.xyz);
    vec3 l = 1.0 - g;
    vec3 i1 = min(g.xyz, l.zxy);
    vec3 i2 = max(g.xyz, l.zxy);
    vec3 x1 = x0 - i1 + C.xxx;
    vec3 x2 = x0 - i2 + C.yyy;
    vec3 x3 = x0 - D.yyy;
    i = mod289(i);
    vec4 p = permute(permute(permute(i.z + vec4(0.0, i1.z, i2.z, 1.0)) + i.y + vec4(0.0, i1.y, i2.y, 1.0)) + i.x + vec4(0.0, i1.x, i2.x, 1.0));
    vec4 j = p - 49.0 * floor(p * 0.02040816326);
    vec4 x_ = floor(j * 0.14285714285);
    vec4 y_ = floor(j - 7.0 * x_);
    vec4 x = x_ * 0.14285714285 + 0.07142857142;
    vec4 y = y_ * 0.14285714285 + 0.07142857142;
    vec4 h = 1.0 - abs(x) - abs(y);
    vec4 b0 = vec4(x.xy, y.xy);
    vec4 b1 = vec4(x.zw, y.zw);
    vec4 s0 = floor(b0)*2.0 + 1.0;
    vec4 s1 = floor(b1)*2.0 + 1.0;
    vec4 sh = -step(h, vec4(0.0));
    vec4 a0 = b0.xzyw + s0.xzyw*sh.xxyy;
    vec4 a1 = b1.xzyw + s1.xzyw*sh.zzww;
    vec3 p0 = vec3(a0.xy, h.x);
    vec3 p1 = vec3(a0.zw, h.y);
    vec3 p2 = vec3(a1.xy, h.z);
    vec3 p3 = vec3(a1.zw, h.w);
    vec4 norm = taylorInvSqrt(vec4(dot(p0,p0), dot(p1,p1), dot(p2, p2), dot(p3,p3)));
    p0 *= norm.x; p1 *= norm.y; p2 *= norm.z; p3 *= norm.w;
    vec4 m = max(0.6 - vec4(dot(x0,x0), dot(x1,x1), dot(x2,x2), dot(x3,x3)), 0.0);
    m = m * m;
    return 42.0 * dot(m*m, vec4(dot(p0,x0), dot(p1,x1), dot(p2,x2), dot(p3,x3)));
  }

  vec3 curl(vec3 p) {
    float e = 0.1;
    float n1 = snoise(vec3(p.x, p.y + e, p.z));
    float n2 = snoise(vec3(p.x, p.y - e, p.z));
    float n3 = snoise(vec3(p.x, p.y, p.z + e));
    float n4 = snoise(vec3(p.x, p.y, p.z - e));
    float n5 = snoise(vec3(p.x + e, p.y, p.z));
    float n6 = snoise(vec3(p.x - e, p.y, p.z));
    return normalize(vec3(n1 - n2, n3 - n4, n5 - n6));
  }

  void main() {
    vColor = color;
    vBrightness = aBrightness;
    vec3 pos = aOriginalPosition;

    float dist = distance(pos.xy, uMouse);
    if(dist < uRadius) {
      float force = (1.0 - dist / uRadius);
      vec3 delta = pos - vec3(uMouse, 0.0);
      float deltaLength = length(delta);
      vec3 dir = deltaLength > 0.0001 ? delta / deltaLength : vec3(0.0, 0.0, 1.0);
      pos += dir * force * uPushStrength;
    }

    pos += curl(aOriginalPosition * 0.01 + uTime * uFlowSpeed) * uFlowStrength;
    pos += vec3(
      sin(uTime * 0.7 + aOriginalPosition.y * 0.01),
      cos(uTime * 0.8 + aOriginalPosition.x * 0.01),
      sin(uTime * 0.6 + aOriginalPosition.z * 0.02)
    ) * 0.35;

    vec4 mvPosition = modelViewMatrix * vec4(pos, 1.0);
    gl_Position = projectionMatrix * mvPosition;
    gl_PointSize = (uParticleSize * aBrightness + 1.0) * (300.0 / -mvPosition.z);
  }
`;

const fragmentShader = `
  varying vec3 vColor;
  varying float vBrightness;
  void main() {
    float dist = distance(gl_PointCoord, vec2(0.5));
    if (dist > 0.5) discard;
    float alpha = smoothstep(0.5, 0.1, dist) * (vBrightness * 0.6 + 0.4);
    gl_FragColor = vec4(vColor, alpha);
  }
`;

function renderMemories() {
  el.memoryGrid.innerHTML = state.memories.map((memory, index) => `
    <article class="memory-item" data-memory-index="${index}">
      <div class="memory-cover-wrap">
        ${memory.previewImage
          ? `<img class="memory-cover" src="${memory.previewImage}" alt="${memory.title}">`
          : `<div class="memory-cover memory-cover-fallback"></div>`}
      </div>
    </article>
  `).join('');
}

function loadSavedMemories() {
  try {
    const raw = window.localStorage.getItem(MEMORY_STORAGE_KEY);
    if (!raw) return;
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed) || parsed.length === 0) return;
    state.memories = parsed;
  } catch {
    return;
  }
}

function persistMemories() {
  try {
    window.localStorage.setItem(MEMORY_STORAGE_KEY, JSON.stringify(state.memories));
  } catch {
    return;
  }
}

function showRoute(route) {
  state.route = route;
  const showMemory = route === 'memory';
  el.memoryView.classList.toggle('hidden', !showMemory);
  el.uploadCard.classList.toggle('hidden', !state.showUploadCard || state.conversationActive || showMemory);
  el.chatPanel.classList.toggle('hidden', !state.conversationActive || showMemory || state.chatClosed);
  el.bottomComposer.classList.toggle('hidden', showMemory);
  el.navPills.forEach((pill) => pill.classList.toggle('active', pill.dataset.route === route));
}

function closeDecisionModals() {
  el.endDecisionModal.classList.add('hidden');
  el.discardConfirmModal.classList.add('hidden');
}

function setSelectedModel(modelId) {
  const preset = MODEL_PRESETS[modelId];
  if (!preset) return;
  state.selectedModelId = modelId;
  state.selectedModelName = preset.label;
  el.modelTriggerLabel.textContent = preset.label;
  el.modelOptions.forEach((option) => {
    option.classList.toggle('active', option.dataset.modelId === modelId);
  });
}

function closeModelMenu() {
  el.modelMenu.classList.add('hidden');
  el.modelTrigger.setAttribute('aria-expanded', 'false');
}

function toggleModelMenu() {
  const isHidden = el.modelMenu.classList.contains('hidden');
  el.modelMenu.classList.toggle('hidden', !isHidden);
  el.modelTrigger.setAttribute('aria-expanded', String(isHidden));
}

function updateActionBar() {
  const active = state.conversationActive;
  el.micBtn.disabled = false;
  el.messageInput.disabled = false;
  el.sendBtn.disabled = false;
}

function formatMemoryTimer(totalSeconds) {
  const minutes = String(Math.floor(totalSeconds / 60)).padStart(2, '0');
  const seconds = String(totalSeconds % 60).padStart(2, '0');
  return `${minutes}:${seconds}`;
}

function renderMemoryTimer() {
  el.selectImageQuickBtn.textContent = formatMemoryTimer(state.memoryTimerSeconds);
}

function resetMemoryTimer() {
  if (state.memoryTimerHandle) {
    window.clearInterval(state.memoryTimerHandle);
    state.memoryTimerHandle = null;
  }
  state.memoryTimerStarted = false;
  state.memoryTimerSeconds = 0;
  renderMemoryTimer();
}

function startMemoryTimer() {
  if (state.memoryTimerStarted) return;
  state.memoryTimerStarted = true;
  renderMemoryTimer();
  state.memoryTimerHandle = window.setInterval(() => {
    state.memoryTimerSeconds += 1;
    renderMemoryTimer();
  }, 1000);
}

function closeMemoryPreviewModal() {
  el.memoryPreviewModal.classList.add('hidden');
  el.memoryPreviewLoading.classList.add('hidden');
}

function resetConversationState() {
  state.conversationActive = false;
  state.chatClosed = false;
  state.translated = false;
  if (state.subtitleLoadingTimer) {
    window.clearInterval(state.subtitleLoadingTimer);
    state.subtitleLoadingTimer = null;
  }
  state.subtitleLoadingDots = 0;
  state.showUploadCard = false;
  state.messages = [];
  state.imageName = '';
  state.selectedImageUrl = '';
  state.memorySnapshotId = '';
  el.chatPanel.classList.add('hidden');
  el.chatPanel.classList.remove('visible', 'entering');
  el.bottomComposer.classList.add('hidden');
  el.uploadCard.classList.add('hidden');
  el.messageInput.value = '';
  el.subtitleCard.classList.remove('flipped');
  el.subtitleMain.textContent = 'Waiting for conversation...';
  el.subtitleTranslation.textContent = 'Tap to translate';
  pendingMemoryDraft = null;
  resetMemoryTimer();
  updateActionBar();
  loadDefaultCover();
}

async function analyzeUploadedImage({ imageName }) {
  const parsedImage = parseDataUrl(state.selectedImageUrl);
  if (!parsedImage) {
    return {
      statusText: 'REQUEST_ERROR [OPENING_00]',
      openingLine: 'REQUEST_ERROR [OPENING_00]',
      translation: '请求失败 [OPENING_00]'
    };
  }

  try {
    if (!isGLMReady()) throw new Error('GLM not ready.');
    const result = await postJson('/api/opening', {
      imageName,
      imageBase64: parsedImage.base64,
      mimeType: parsedImage.mimeType
    });
    return {
      statusText: result.statusText,
      openingLine: normalizeFrontText(result.openingLine || ''),
      translation: shortenText(result.translation || '', 24)
    };
  } catch (error) {
    return {
      statusText: 'REQUEST_ERROR [OPENING_01]',
      openingLine: 'REQUEST_ERROR [OPENING_01]',
      translation: '请求失败 [OPENING_01]'
    };
  }
}

async function generateMemorySummary({ imageName, messages = [] }) {
  try {
    return await postJson('/api/memory-summary', {
      imageName,
      history: messages
    });
  } catch {
    const lastMessage = messages[messages.length - 1]?.text ?? 'The conversation just began.';
    return {
      title: 'Untitled Memory',
      summary: imageName
        ? `A short memory around ${imageName} and the feelings it brought up.`
        : 'A short memory saved from this conversation.',
      dialogue: messages.map((line) => ({
        role: line.role,
        english: line.text,
        chinese: line.translation || ''
      })).concat(messages.length ? [] : [
        { role: 'gemini', english: 'I am reading the image.', chinese: '我正在读这张图。' },
        { role: 'you', english: lastMessage, chinese: '' }
      ])
    };
  }
}

async function sendChatMessage({ message }) {
  try {
    if (!isGLMReady()) throw new Error('GLM not ready.');
    const result = await postJson('/api/chat', {
      message,
      imageName: state.imageName,
      history: state.messages
    });
    return {
      reply: String(result.reply || '').trim(),
      translation: shortenText(result.translation || '', 24)
    };
  } catch (error) {
    return {
      reply: 'REQUEST_ERROR [CHAT_01]',
      translation: '请求失败 [CHAT_01]'
    };
  }
}

function shortenText(text, maxWords) {
  const cleaned = String(text || '')
    .replace(/^["'“”]+|["'“”]+$/g, '')
    .replace(/\s+/g, ' ')
    .trim();
  if (!cleaned) return '';
  const words = cleaned.split(' ');
  return words.slice(0, maxWords).join(' ');
}

function normalizeFrontText(text) {
  const cleaned = shortenText(text, 7);
  if (!cleaned) return '';
  const stripped = cleaned
    .replace(/^(The image|This image|The scene|This scene)\s+(captures|shows|suggests|feels like|looks like)\s+/i, '')
    .replace(/^(A|The)\s+scene\s+/i, '')
    .trim();
  const firstSentence = stripped.split(/[.!?]/)[0].trim();
  return firstSentence || stripped || cleaned;
}

function setWaitingSubtitle() {
  const frames = ['.', '..', '...'];
  el.subtitleMain.textContent = frames[state.subtitleLoadingDots % frames.length];
  el.subtitleTranslation.textContent = '正在生成…';
  state.subtitleLoadingDots += 1;
}

function startWaitingAnimation() {
  if (state.subtitleLoadingTimer) {
    window.clearInterval(state.subtitleLoadingTimer);
  }
  state.subtitleLoadingDots = 0;
  setWaitingSubtitle();
  state.subtitleLoadingTimer = window.setInterval(setWaitingSubtitle, 360);
}

function stopWaitingAnimation() {
  if (state.subtitleLoadingTimer) {
    window.clearInterval(state.subtitleLoadingTimer);
    state.subtitleLoadingTimer = null;
  }
  state.subtitleLoadingDots = 0;
}

async function withWaitingAnimation(task, { revealDelayMs = 0, onReveal, onResult, onError } = {}) {
  startWaitingAnimation();
  const revealTimer = revealDelayMs > 0
    ? delay(revealDelayMs).then(() => {
        if (typeof onReveal === 'function') onReveal();
      })
    : Promise.resolve();

  try {
    const result = await task();
    await revealTimer;
    stopWaitingAnimation();
    if (typeof onResult === 'function') onResult(result);
    return result;
  } catch (error) {
    await revealTimer;
    stopWaitingAnimation();
    if (typeof onError === 'function') onError(error);
    throw error;
  }
}

async function startConversation() {
  state.conversationActive = true;
  state.chatClosed = false;
  state.translated = false;
  showRoute('garden');
  el.uploadCard.classList.add('hidden');
  el.chatPanel.classList.add('hidden');
  el.chatPanel.classList.remove('visible', 'entering');
  el.subtitleCard.classList.remove('flipped');
  el.aiStatus.querySelector('span:last-child').textContent = 'Analyzing...';
  el.subtitleMain.textContent = '...';
  el.subtitleTranslation.textContent = '正在生成...';
  let revealed = false;

  await withWaitingAnimation(
    () => analyzeUploadedImage({ imageName: state.imageName }),
    {
      revealDelayMs: MIN_CARD_REVEAL_DELAY_MS,
      onReveal: () => {
        if (!state.conversationActive || state.chatClosed || state.route !== 'garden') return;
        revealed = true;
        revealChatPanel(true);
      },
      onResult: (result) => {
        state.messages = [
          { role: 'gemini', text: result.openingLine, translation: result.translation || '' }
        ];
        el.aiStatus.querySelector('span:last-child').textContent = result.statusText;
        el.subtitleMain.textContent = result.openingLine;
        el.subtitleTranslation.textContent = result.translation || '点击翻转查看中文';
        if (!revealed && !state.chatClosed && state.conversationActive && state.route === 'garden') {
          revealChatPanel(true);
        }
      },
      onError: () => {
        const fallback = {
          statusText: 'REQUEST_ERROR [OPENING_02]',
          openingLine: 'REQUEST_ERROR [OPENING_02]',
          translation: '请求失败 [OPENING_02]'
        };
        el.aiStatus.querySelector('span:last-child').textContent = fallback.statusText;
        el.subtitleMain.textContent = fallback.openingLine;
        el.subtitleTranslation.textContent = fallback.translation;
        if (!revealed && !state.chatClosed && state.conversationActive && state.route === 'garden') {
          revealChatPanel(true);
        }
      }
    }
  );
}

function renderMemoryPreviewDialogue(dialogue = []) {
  el.memoryPreviewDialogue.innerHTML = dialogue.map((line) => `
    <div class="memory-preview-line ${line.role === 'you' ? 'you' : 'ai'}">
      <div class="memory-preview-role">${line.role === 'you' ? 'YOU' : 'AI'}</div>
      <div class="memory-preview-bubble">
        <div class="memory-preview-primary">${line.english || line.text || ''}</div>
        <div class="memory-preview-secondary">${line.chinese || line.translation || ''}</div>
      </div>
    </div>
  `).join('');
}

async function openMemoryPreviewModal() {
  closeDecisionModals();
  el.memoryPreviewModal.classList.remove('hidden');
  el.memoryPreviewLoading.classList.remove('hidden');
  el.memoryPreviewTitle.textContent = 'Generating...';
  el.memoryPreviewSummary.textContent = '';
  el.memoryPreviewTime.textContent = new Date().toLocaleString();
  el.memoryPreviewDialogue.innerHTML = '';

  let previewImage = '';
  if (state.memorySnapshotId) {
    try {
      previewImage = window.localStorage.getItem(`${MEMORY_SNAPSHOT_STORAGE_KEY}:${state.memorySnapshotId}`) || '';
    } catch {
      previewImage = '';
    }
  }
  const memory = await generateMemorySummary({ imageName: state.imageName, messages: state.messages });
  pendingMemoryDraft = {
    ...memory,
    previewImage,
    time: new Date().toLocaleString()
  };
  el.memoryPreviewTitle.textContent = pendingMemoryDraft.title || 'Untitled Memory';
  el.memoryPreviewSummary.textContent = pendingMemoryDraft.summary || '';
  el.memoryPreviewTime.textContent = pendingMemoryDraft.time;
  renderMemoryPreviewDialogue(pendingMemoryDraft.dialogue || []);
  el.memoryPreviewLoading.classList.add('hidden');
}

async function saveConversationToMemory() {
  if (!pendingMemoryDraft) {
    await openMemoryPreviewModal();
    return;
  }
  state.memories.unshift(pendingMemoryDraft);
  persistMemories();
  renderMemories();
  if (state.memorySnapshotId) {
    try {
      window.localStorage.removeItem(`${MEMORY_SNAPSHOT_STORAGE_KEY}:${state.memorySnapshotId}`);
    } catch {
      // Ignore cleanup failures.
    }
  }
  closeMemoryPreviewModal();
  closeDecisionModals();
  resetConversationState();
  showRoute('memory');
}

function discardConversation() {
  const snapshotId = state.memorySnapshotId;
  if (snapshotId) {
    try {
      window.localStorage.removeItem(`${MEMORY_SNAPSHOT_STORAGE_KEY}:${snapshotId}`);
    } catch {
      // Ignore cleanup failures.
    }
  }
  closeMemoryPreviewModal();
  closeDecisionModals();
  resetConversationState();
  showRoute('garden');
}

function openEndDecisionModal() {
  if (!state.conversationActive) return;
  el.endDecisionModal.classList.remove('hidden');
  el.discardConfirmModal.classList.add('hidden');
}

function openDiscardConfirmModal() {
  el.endDecisionModal.classList.add('hidden');
  el.discardConfirmModal.classList.remove('hidden');
}

function backToEndChoices() {
  el.discardConfirmModal.classList.add('hidden');
  el.endDecisionModal.classList.remove('hidden');
}

function openMemoryDetail(index) {
  const memory = state.memories[index];
  if (!memory) return;
  selectedMemoryIndex = index;
  el.memoryDetailTitle.textContent = memory.title;
  el.memoryDetailTime.textContent = memory.time;
  el.memoryDetailSummary.textContent = memory.summary;
  el.memoryDetailDialogue.innerHTML = (memory.dialogue || []).map((line) => `
    <div class="memory-line ${line.role === 'you' ? 'you' : 'ai'}">
      <div class="role">${line.role === 'you' ? 'YOU' : 'GEMINI'}</div>
      <div class="text">${line.english || line.text || ''}</div>
      <div class="text translation">${line.chinese || line.translation || ''}</div>
    </div>
  `).join('');
  el.memoryDetail.classList.remove('hidden');
}

function closeMemoryDetail() {
  selectedMemoryIndex = -1;
  el.memoryDetail.classList.add('hidden');
}

function closeMemoryView() {
  showRoute('garden');
}

function handleMemoryGridTouchStart(event) {
  const touch = event.touches?.[0];
  if (!touch) return;
  memoryGridTouchStartX = touch.clientX;
  memoryGridScrollStartLeft = el.memoryGrid.scrollLeft;
}

function handleMemoryGridTouchMove(event) {
  const touch = event.touches?.[0];
  if (!touch) return;
  const deltaX = memoryGridTouchStartX - touch.clientX;
  el.memoryGrid.scrollLeft = memoryGridScrollStartLeft + deltaX;
}

function handleMemoryGridWheel(event) {
  if (!event.shiftKey) return;
  el.memoryGrid.scrollLeft += event.deltaY;
  event.preventDefault();
}

function toggleTranslation() {
  state.translated = !state.translated;
  el.subtitleCard.classList.toggle('flipped', state.translated);
}

function openChatModal() {
  state.chatClosed = false;
  if (state.conversationActive) {
    revealChatPanel(true);
  }
}

function captureAndStoreParticleFrame() {
  if (!renderer || !el.particleCanvas.width || !el.particleCanvas.height) return Promise.resolve('');
  return new Promise((resolve) => {
    requestAnimationFrame(() => {
      requestAnimationFrame(() => {
        try {
          const sourceCanvas = renderer.domElement;
          const exportCanvas = document.createElement('canvas');
          exportCanvas.width = sourceCanvas.width;
          exportCanvas.height = sourceCanvas.height;
          const exportCtx = exportCanvas.getContext('2d', { willReadFrequently: true });
          if (!exportCtx) {
            state.memorySnapshotId = '';
            resolve('');
            return;
          }

          exportCtx.drawImage(sourceCanvas, 0, 0);
          const frame = exportCtx.getImageData(0, 0, exportCanvas.width, exportCanvas.height);
          const pixels = frame.data;

          for (let i = 0; i < pixels.length; i += 4) {
            const r = pixels[i];
            const g = pixels[i + 1];
            const b = pixels[i + 2];
            const brightness = r + g + b;

            // Treat near-black background as transparent while keeping dim particles.
            if (brightness <= 24) {
              pixels[i + 3] = 0;
            } else if (brightness <= 48) {
              pixels[i + 3] = Math.min(pixels[i + 3], 72);
            }
          }

          exportCtx.putImageData(frame, 0, 0);
          let minX = exportCanvas.width;
          let minY = exportCanvas.height;
          let maxX = -1;
          let maxY = -1;

          for (let y = 0; y < exportCanvas.height; y += 1) {
            for (let x = 0; x < exportCanvas.width; x += 1) {
              const alpha = frame.data[(y * exportCanvas.width + x) * 4 + 3];
              if (alpha > 12) {
                if (x < minX) minX = x;
                if (y < minY) minY = y;
                if (x > maxX) maxX = x;
                if (y > maxY) maxY = y;
              }
            }
          }

          const normalizedCanvas = document.createElement('canvas');
          normalizedCanvas.width = 720;
          normalizedCanvas.height = 920;
          const normalizedCtx = normalizedCanvas.getContext('2d');
          if (!normalizedCtx) {
            state.memorySnapshotId = '';
            resolve('');
            return;
          }

          if (maxX >= minX && maxY >= minY) {
            const cropWidth = maxX - minX + 1;
            const cropHeight = maxY - minY + 1;
            const targetPadding = 0.12;
            const targetWidth = normalizedCanvas.width * (1 - targetPadding * 2);
            const targetHeight = normalizedCanvas.height * (1 - targetPadding * 2);
            const scale = Math.min(targetWidth / cropWidth, targetHeight / cropHeight);
            const drawWidth = cropWidth * scale;
            const drawHeight = cropHeight * scale;
            const drawX = (normalizedCanvas.width - drawWidth) / 2;
            const drawY = (normalizedCanvas.height - drawHeight) / 2;

            normalizedCtx.clearRect(0, 0, normalizedCanvas.width, normalizedCanvas.height);
            normalizedCtx.drawImage(
              exportCanvas,
              minX,
              minY,
              cropWidth,
              cropHeight,
              drawX,
              drawY,
              drawWidth,
              drawHeight
            );
          }

          const imageDataUrl = normalizedCanvas.toDataURL('image/png');
          const snapshotId = `snap_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`;
          window.localStorage.setItem(`${MEMORY_SNAPSHOT_STORAGE_KEY}:${snapshotId}`, imageDataUrl);
          state.memorySnapshotId = snapshotId;
          resolve(snapshotId);
        } catch {
          state.memorySnapshotId = '';
          resolve('');
        }
      });
    });
  });
}

function closeChatModal() {
  state.chatClosed = true;
  el.chatPanel.classList.add('hidden');
  el.chatPanel.classList.remove('visible', 'entering');
}

function handleSubtitleCardTouchStart(event) {
  const touch = event.touches?.[0];
  if (!touch) return;
  state.cardSwipeStartY = touch.clientY;
}

function handleSubtitleCardTouchEnd(event) {
  const touch = event.changedTouches?.[0];
  if (!touch) return;
  const deltaY = touch.clientY - state.cardSwipeStartY;
  if (Math.abs(deltaY) > 32) toggleTranslation();
}

function updateStatus() {
  return;
}

function random2D(x, y) {
  const value = Math.sin(x * 127.1 + y * 311.7) * 43758.5453123;
  return value - Math.floor(value);
}

function getOrganicMaskStrength(x, y, width, height) {
  const nx = width > 1 ? x / (width - 1) : 0.5;
  const ny = height > 1 ? y / (height - 1) : 0.5;
  const centeredX = nx - 0.5;
  const centeredY = ny - 0.5;
  const aspect = width / Math.max(height, 1);
  const adjustedX = centeredX * Math.max(1, aspect);
  const adjustedY = centeredY * Math.max(1, 1 / aspect);
  const radialDistance = Math.sqrt(adjustedX * adjustedX + adjustedY * adjustedY) * 2.0;
  const noise = (random2D(nx * 37.0, ny * 53.0) - 0.5) * particleConfig.edgeNoise;
  const maskRadius = particleConfig.shapeRadius + noise;
  const softness = Math.max(0.01, particleConfig.edgeSoftness);
  return THREE.MathUtils.clamp((maskRadius - radialDistance) / softness, 0, 1);
}

function setZoomAnchor(clientX, clientY) {
  const rect = el.heroPane.getBoundingClientRect();
  if (!rect.width || !rect.height) return;
  transformState.zoomAnchorX = ((clientX - rect.left) / rect.width - 0.5) * 2;
  transformState.zoomAnchorY = -(((clientY - rect.top) / rect.height) - 0.5) * 2;
}

function updatePanForZoom(previousScale, nextScale) {
  if (!previousScale || previousScale === nextScale) return;
  const scaleRatio = nextScale / previousScale;
  transformState.targetPanX = transformState.zoomAnchorX - (transformState.zoomAnchorX - transformState.targetPanX) * scaleRatio;
  transformState.targetPanY = transformState.zoomAnchorY - (transformState.zoomAnchorY - transformState.targetPanY) * scaleRatio;
}

function setTargetScale(nextScale) {
  const previousScale = transformState.targetScale;
  const clampedScale = clampScale(nextScale);
  transformState.targetScale = clampedScale;
  updatePanForZoom(previousScale, clampedScale);
}

function resetParticleFidelity() {
  fidelityState.level = 0;
  particleConfig.count = fidelityState.baseCount;
  particleConfig.particleSize = fidelityState.baseParticleSize;
  particleConfig.dispersion = fidelityState.baseDispersion;
  particleConfig.flowStrength = fidelityState.baseFlowStrength;
  particleConfig.depth = fidelityState.baseDepth;
  applyFidelitySettings();
}

function resetView(shouldRegenerate = true) {
  fidelityState.level = 0;
  transformState.targetScale = transformState.baseScale;
  transformState.scale = transformState.baseScale;
  transformState.scaleVelocity = 0;
  transformState.targetRotationX = 0;
  transformState.targetRotationY = 0;
  transformState.rotationX = 0;
  transformState.rotationY = 0;
  transformState.rotationVelocityX = 0;
  transformState.rotationVelocityY = 0;
  transformState.targetPanX = 0;
  transformState.targetPanY = 0;
  transformState.panX = 0;
  transformState.panY = 0;
  transformState.panVelocityX = 0;
  transformState.panVelocityY = 0;
  applyFidelitySettings(shouldRegenerate);
}

function getDetailMultiplier(level, factor) {
  return Math.pow(factor, level);
}

function getEffectiveParticleCount() {
  const nextCount = Math.round(fidelityState.baseCount * getDetailMultiplier(fidelityState.level, DETAIL_PARTICLE_COUNT_MULTIPLIER));
  return THREE.MathUtils.clamp(nextCount, 20000, 160000);
}

function getEffectiveParticleSize() {
  const reduction = 1 - fidelityState.level * DETAIL_PARTICLE_SIZE_REDUCTION;
  return Math.max(MIN_PARTICLE_SIZE, fidelityState.baseParticleSize * reduction);
}

function getEffectiveDispersion() {
  const reduction = 1 - fidelityState.level * DETAIL_DISPERSION_REDUCTION;
  return Math.max(0.24, fidelityState.baseDispersion * reduction);
}

function getEffectiveFlowStrength() {
  const reduction = 1 - fidelityState.level * DETAIL_FLOW_REDUCTION;
  return Math.max(0, fidelityState.baseFlowStrength * reduction);
}

function getEffectiveDepth() {
  const reduction = 1 - fidelityState.level * DETAIL_DEPTH_REDUCTION;
  return Math.max(8, fidelityState.baseDepth * reduction);
}

function getFlowUniformValue(sliderValue) {
  const normalized = THREE.MathUtils.clamp(sliderValue / 6, 0, 1);
  return 6 * Math.pow(normalized, 0.47);
}

function clampScale(value) {
  const minScale = transformState.baseScale;
  const maxScale = transformState.baseScale * ZOOM_MAX_MULTIPLIER;
  return THREE.MathUtils.clamp(value, minScale, maxScale);
}

function applyFidelitySettings(shouldRegenerate = true) {
  fidelityState.appliedCount = getEffectiveParticleCount();
  fidelityState.appliedParticleSize = getEffectiveParticleSize();
  fidelityState.appliedDispersion = getEffectiveDispersion();
  fidelityState.appliedFlowStrength = getEffectiveFlowStrength();
  fidelityState.appliedDepth = getEffectiveDepth();
  particleConfig.count = fidelityState.appliedCount;
  particleConfig.particleSize = fidelityState.appliedParticleSize;
  particleConfig.dispersion = fidelityState.appliedDispersion;
  particleConfig.flowStrength = fidelityState.appliedFlowStrength;
  particleConfig.depth = fidelityState.appliedDepth;
  if (pointsMaterial) {
    pointsMaterial.uniforms.uParticleSize.value = particleConfig.particleSize;
    pointsMaterial.uniforms.uFlowStrength.value = getFlowUniformValue(particleConfig.flowStrength);
  }
  if (shouldRegenerate && imageData) {
    refreshParticleSystem();
  }
}

function setFidelityLevel(nextLevel, shouldRegenerate = true) {
  const clampedLevel = THREE.MathUtils.clamp(nextLevel, 0, MAX_DETAIL_LEVEL);
  if (Math.abs(clampedLevel - fidelityState.level) < 0.001) return false;
  fidelityState.level = clampedLevel;
  applyFidelitySettings(shouldRegenerate);
  return true;
}

function handleDetailZoom(deltaDirection) {
  if (deltaDirection > 0) return setFidelityLevel(fidelityState.level + DETAIL_STEP);
  if (deltaDirection < 0 && fidelityState.level > 0) return setFidelityLevel(fidelityState.level - DETAIL_STEP);
  return false;
}

function getFitTargetRatio() {
  return window.innerWidth <= 768 ? MOBILE_FIT_TARGET_RATIO : DESKTOP_FIT_TARGET_RATIO;
}

function getFittedBaseScale() {
  const width = el.heroPane.clientWidth;
  const height = el.heroPane.clientHeight;
  const contentWidth = particleBounds.width * particleConfig.dispersion;
  const contentHeight = particleBounds.height * particleConfig.dispersion;
  if (!width || !height || !contentWidth || !contentHeight) return 1;
  const fitTargetRatio = getFitTargetRatio();
  const maxDisplayWidth = width * fitTargetRatio;
  const maxDisplayHeight = height * fitTargetRatio;
  return Math.min(maxDisplayWidth / contentWidth, maxDisplayHeight / contentHeight);
}

function applyBaseScale(resetCurrentScale = false) {
  const fittedScale = getFittedBaseScale();
  transformState.baseScale = fittedScale;
  if (transformState.targetScale < fittedScale || fidelityState.level === 0) {
    transformState.targetScale = fittedScale;
  }
  if (resetCurrentScale || transformState.scale < fittedScale) {
    transformState.scale = fittedScale;
    transformState.scaleVelocity = 0;
  }
  if (points) points.scale.setScalar(transformState.scale);
}

function refreshParticleSystem() {
  if (!imageData) return;
  generateParticles();
}

function getPinchDistance(touchA, touchB) {
  return Math.hypot(touchB.clientX - touchA.clientX, touchB.clientY - touchA.clientY);
}

function getPinchAngle(touchA, touchB) {
  return Math.atan2(touchB.clientY - touchA.clientY, touchB.clientX - touchA.clientX);
}

function applyTransformSpring() {
  const stiffness = transformState.reboundStiffness;
  const damping = transformState.reboundDamping;
  transformState.rotationVelocityX += (transformState.targetRotationX - transformState.rotationX) * stiffness;
  transformState.rotationVelocityY += (transformState.targetRotationY - transformState.rotationY) * stiffness;
  transformState.scaleVelocity += (transformState.targetScale - transformState.scale) * stiffness;
  transformState.panVelocityX += (transformState.targetPanX - transformState.panX) * stiffness;
  transformState.panVelocityY += (transformState.targetPanY - transformState.panY) * stiffness;
  transformState.rotationVelocityX *= damping;
  transformState.rotationVelocityY *= damping;
  transformState.scaleVelocity *= damping;
  transformState.panVelocityX *= damping;
  transformState.panVelocityY *= damping;
  transformState.rotationX += transformState.rotationVelocityX;
  transformState.rotationY += transformState.rotationVelocityY;
  transformState.scale = clampScale(transformState.scale + transformState.scaleVelocity);
  transformState.panX += transformState.panVelocityX;
  transformState.panY += transformState.panVelocityY;
  if (points) {
    points.rotation.x = transformState.rotationX;
    points.rotation.y = transformState.rotationY;
    points.scale.setScalar(transformState.scale);
    points.position.x = transformState.panX * 220;
    points.position.y = transformState.panY * 220;
  }
}

function resetInteractionTargets() {
  transformState.isDragging = false;
  transformState.isPinching = false;
  transformState.dragMode = 'rotate';
  transformState.lastPinchDistance = 0;
  transformState.lastPinchAngle = 0;
  if (fidelityState.level > 0) {
    resetParticleFidelity();
    setTargetScale(transformState.baseScale * OVER_SHRINK_REBOUND_MULTIPLIER);
  }
}

function beginDrag(clientX, clientY) {
  transformState.isDragging = true;
  transformState.isPinching = false;
  transformState.dragMode = 'rotate';
  transformState.lastPointerX = clientX;
  transformState.lastPointerY = clientY;
}

function updateDrag(clientX, clientY, sensitivityMultiplier = 1) {
  const deltaX = clientX - transformState.lastPointerX;
  const deltaY = clientY - transformState.lastPointerY;
  transformState.lastPointerX = clientX;
  transformState.lastPointerY = clientY;
  transformState.targetRotationY += deltaX * transformState.dragSensitivityX * sensitivityMultiplier;
  transformState.targetRotationX += deltaY * transformState.dragSensitivityY * sensitivityMultiplier;
  transformState.targetRotationX = THREE.MathUtils.clamp(transformState.targetRotationX, -Math.PI, Math.PI);
}

function beginPan(clientX, clientY) {
  transformState.isDragging = true;
  transformState.isPinching = false;
  transformState.dragMode = 'pan';
  transformState.lastPanClientX = clientX;
  transformState.lastPanClientY = clientY;
}

function updatePan(clientX, clientY, sensitivityMultiplier = 1) {
  const deltaX = clientX - transformState.lastPanClientX;
  const deltaY = clientY - transformState.lastPanClientY;
  transformState.lastPanClientX = clientX;
  transformState.lastPanClientY = clientY;
  transformState.targetPanX += deltaX * transformState.panSensitivity * sensitivityMultiplier;
  transformState.targetPanY -= deltaY * transformState.panSensitivity * sensitivityMultiplier;
}

function beginPinch(touchA, touchB) {
  const centerX = (touchA.clientX + touchB.clientX) / 2;
  const centerY = (touchA.clientY + touchB.clientY) / 2;
  beginPan(centerX, centerY);
}

function updatePinch(touchA, touchB) {
  const centerX = (touchA.clientX + touchB.clientX) / 2;
  const centerY = (touchA.clientY + touchB.clientY) / 2;
  updatePan(centerX, centerY, MOBILE_DRAG_SENSITIVITY_MULTIPLIER);
}

function syncControls() {
  el.particleCountControl.value = String(fidelityState.appliedCount);
  el.dispersionControl.value = String(fidelityState.appliedDispersion);
  el.particleSizeControl.value = String(fidelityState.appliedParticleSize);
  el.depthControl.value = String(fidelityState.appliedDepth);
  el.interactionRadiusControl.value = String(particleConfig.interactionRadius);
  el.flowStrengthControl.value = String(fidelityState.appliedFlowStrength);
  el.shapeRadiusControl.value = String(particleConfig.shapeRadius);
  el.edgeNoiseControl.value = String(particleConfig.edgeNoise);
}

function bindControls() {
  syncControls();
  el.particleCountControl.addEventListener('input', (event) => {
    fidelityState.baseCount = Number(event.target.value);
    applyFidelitySettings();
  });
  el.dispersionControl.addEventListener('input', (event) => {
    fidelityState.baseDispersion = Number(event.target.value);
    applyFidelitySettings();
  });
  el.particleSizeControl.addEventListener('input', (event) => {
    fidelityState.baseParticleSize = Number(event.target.value);
    applyFidelitySettings(false);
    if (pointsMaterial) pointsMaterial.uniforms.uParticleSize.value = particleConfig.particleSize;
  });
  el.depthControl.addEventListener('input', (event) => {
    fidelityState.baseDepth = Number(event.target.value);
    applyFidelitySettings();
  });
  el.interactionRadiusControl.addEventListener('input', (event) => {
    particleConfig.interactionRadius = Number(event.target.value);
    if (pointsMaterial) pointsMaterial.uniforms.uRadius.value = particleConfig.interactionRadius;
  });
  el.flowStrengthControl.addEventListener('input', (event) => {
    fidelityState.baseFlowStrength = Number(event.target.value);
    applyFidelitySettings(false);
    if (pointsMaterial) pointsMaterial.uniforms.uFlowStrength.value = getFlowUniformValue(particleConfig.flowStrength);
  });
  el.shapeRadiusControl.addEventListener('input', (event) => {
    particleConfig.shapeRadius = Number(event.target.value);
    refreshParticleSystem();
  });
  el.edgeNoiseControl.addEventListener('input', (event) => {
    particleConfig.edgeNoise = Number(event.target.value);
    refreshParticleSystem();
  });
}

function toggleControlPanel(forceOpen) {
  const shouldOpen = typeof forceOpen === 'boolean' ? forceOpen : !el.controlPanel.classList.contains('open');
  el.controlPanel.classList.toggle('open', shouldOpen);
  el.panelToggleIcon.classList.toggle('open', shouldOpen);
}

function init() {
  scene = new THREE.Scene();
  const width = el.heroPane.clientWidth;
  const height = el.heroPane.clientHeight;
  camera = new THREE.PerspectiveCamera(75, width / height, 0.1, 2000);
  camera.position.z = 400;
  renderer = new THREE.WebGLRenderer({ canvas: el.particleCanvas, alpha: true, antialias: true });
  renderer.setSize(width, height);
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  pointsMaterial = new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uMouse: { value: new THREE.Vector2(-999, -999) },
      uRadius: { value: particleConfig.interactionRadius },
      uPushStrength: { value: particleConfig.pushStrength },
      uFlowStrength: { value: getFlowUniformValue(particleConfig.flowStrength) },
      uFlowSpeed: { value: particleConfig.flowSpeed },
      uParticleSize: { value: particleConfig.particleSize }
    },
    vertexShader,
    fragmentShader,
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    vertexColors: true
  });
  animate();
}

function animate() {
  requestAnimationFrame(animate);
  if (pointsMaterial) {
    pointsMaterial.uniforms.uTime.value += 0.016;
    pointsMaterial.uniforms.uMouse.value.lerp(mouse, 0.1);
  }
  applyTransformSpring();
  if (renderer && scene && camera) renderer.render(scene, camera);
}

function generateParticles() {
  const { data, width, height } = imageData;
  const targetCount = particleConfig.count;
  const maxAttempts = targetCount * 14;
  particles = [];
  const centerX = width / 2;
  const centerY = height / 2;
  const maxDist = Math.sqrt(centerX ** 2 + centerY ** 2);

  let attempts = 0;
  while (particles.length < targetCount && attempts < maxAttempts) {
    attempts++;
    const x = Math.floor(Math.random() * width);
    const y = Math.floor(Math.random() * height);
    const idx = (y * width + x) * 4;
    if (data[idx + 3] < 128) continue;
    const maskStrength = getOrganicMaskStrength(x, y, width, height);
    if (maskStrength <= 0 || Math.random() > maskStrength) continue;
    const dx = x - centerX;
    const dy = y - centerY;
    const dist = Math.sqrt(dx * dx + dy * dy);
    const radialBias = Math.pow(1 - dist / maxDist, 0.5);
    if (Math.random() > radialBias * (0.45 + maskStrength * 0.55)) continue;
    const lum = (0.2126 * data[idx] + 0.7152 * data[idx + 1] + 0.0722 * data[idx + 2]) / 255;
    particles.push({
      x: dx * particleConfig.dispersion,
      y: -dy * particleConfig.dispersion,
      z: (lum - 0.5) * particleConfig.depth,
      r: data[idx] / 255,
      g: data[idx + 1] / 255,
      b: data[idx + 2] / 255,
      lum
    });
  }

  if (particles.length === 0) return;

  if (points) {
    scene.remove(points);
    pointsGeometry?.dispose();
  }
  pointsGeometry = new THREE.BufferGeometry();
  const pos = new Float32Array(particles.length * 3);
  const orig = new Float32Array(particles.length * 3);
  const col = new Float32Array(particles.length * 3);
  const bri = new Float32Array(particles.length);

  particles.forEach((p, i) => {
    pos[i * 3] = p.x;
    pos[i * 3 + 1] = p.y;
    pos[i * 3 + 2] = p.z;
    orig[i * 3] = p.x;
    orig[i * 3 + 1] = p.y;
    orig[i * 3 + 2] = p.z;
    col[i * 3] = p.r;
    col[i * 3 + 1] = p.g;
    col[i * 3 + 2] = p.b;
    bri[i] = p.lum;
  });

  pointsGeometry.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  pointsGeometry.setAttribute('aOriginalPosition', new THREE.BufferAttribute(orig, 3));
  pointsGeometry.setAttribute('color', new THREE.BufferAttribute(col, 3));
  pointsGeometry.setAttribute('aBrightness', new THREE.BufferAttribute(bri, 1));

  points = new THREE.Points(pointsGeometry, pointsMaterial);
  applyBaseScale(true);
  points.rotation.x = transformState.rotationX;
  points.rotation.y = transformState.rotationY;
  points.scale.setScalar(transformState.scale);
  points.position.x = transformState.panX * 220;
  points.position.y = transformState.panY * 220;
  scene.add(points);
}

function updateRendererSize() {
  if (!renderer || !camera) return;
  const width = el.heroPane.clientWidth;
  const height = el.heroPane.clientHeight;
  if (!width || !height) return;
  camera.aspect = width / height;
  camera.updateProjectionMatrix();
  renderer.setSize(width, height);
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  applyBaseScale();
}

function updateRepulsionPoint(e) {
  const rect = el.heroPane.getBoundingClientRect();
  const point = e.touches ? e.touches[0] : e;
  if (!point || !rect.width || !rect.height) return;
  const scaleX = particleBounds.width / rect.width;
  const scaleY = particleBounds.height / rect.height;
  mouse.x = (point.clientX - rect.left - rect.width / 2) * scaleX;
  mouse.y = -(point.clientY - rect.top - rect.height / 2) * scaleY;
}

function clearRepulsionPoint() {
  mouse.set(-9999, -9999);
}

function isInteractiveOverlayTarget(target) {
  return Boolean(target?.closest('#selectImageBtn, #chatPanel, #memoryView, #bottomComposer'));
}

function handlePointerStart(e) {
  if (isInteractiveOverlayTarget(e.target)) return;
  if (!imageData) return;
  if (e.touches && e.touches.length >= 2) {
    beginPinch(e.touches[0], e.touches[1]);
    clearRepulsionPoint();
  } else {
    const point = e.touches ? e.touches[0] : e;
    if (!point) return;
    if (!e.touches && e.button === 2) beginPan(point.clientX, point.clientY);
    else beginDrag(point.clientX, point.clientY);
    clearRepulsionPoint();
  }
  if (e.cancelable) e.preventDefault();
}

function handlePointerMove(e) {
  if (e.touches && e.touches.length >= 2) {
    updatePinch(e.touches[0], e.touches[1]);
    clearRepulsionPoint();
    if (e.cancelable) e.preventDefault();
    return;
  }

  const point = e.touches ? e.touches[0] : e;
  if (!point) return;

  if (transformState.isDragging) {
    const sensitivityMultiplier = e.touches ? MOBILE_DRAG_SENSITIVITY_MULTIPLIER : 1;
    if (transformState.dragMode === 'pan') updatePan(point.clientX, point.clientY, sensitivityMultiplier);
    else updateDrag(point.clientX, point.clientY, sensitivityMultiplier);
    clearRepulsionPoint();
    if (e.cancelable) e.preventDefault();
    return;
  }

  if (isInteractiveOverlayTarget(e.target)) return;
  updateRepulsionPoint(e);
  if (e.cancelable) e.preventDefault();
}

function handleWheelZoom(e) {
  if (!imageData) return;
  setZoomAnchor(e.clientX, e.clientY);
  const zoomDirection = Math.sign(e.deltaY);
  if (zoomDirection > 0 && transformState.targetScale <= transformState.baseScale + 0.001) {
    handleDetailZoom(1);
    transformState.targetScale = transformState.baseScale;
  } else {
    setTargetScale(transformState.targetScale - zoomDirection * transformState.wheelZoomStep);
    if (zoomDirection < 0 && fidelityState.level > 0) handleDetailZoom(-1);
  }
  clearRepulsionPoint();
  if (e.cancelable) e.preventDefault();
}

function handlePointerEnd() {
  resetInteractionTargets();
  clearRepulsionPoint();
}

async function loadParticleImageFromUrl(url, imageName = 'cover', { startChat = false } = {}) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = async () => {
      if (!img.width || !img.height) {
        reject(new Error('Image failed to load.'));
        return;
      }
      const tempCanvas = document.createElement('canvas');
      const tCtx = tempCanvas.getContext('2d');
      if (!tCtx) {
        reject(new Error('Canvas context unavailable.'));
        return;
      }
      const scale = Math.min(600 / img.width, 600 / img.height);
      tempCanvas.width = Math.max(1, Math.round(img.width * scale));
      tempCanvas.height = Math.max(1, Math.round(img.height * scale));
      tCtx.drawImage(img, 0, 0, tempCanvas.width, tempCanvas.height);
      imageData = tCtx.getImageData(0, 0, tempCanvas.width, tempCanvas.height);
      particleBounds = { width: tempCanvas.width, height: tempCanvas.height };
      fidelityState.level = 0;
      fidelityState.baseCount = 70000;
      fidelityState.baseParticleSize = 7.6;
      fidelityState.baseDispersion = 1.13;
      fidelityState.baseFlowStrength = 1.5;
      fidelityState.baseDepth = 104;
      applyFidelitySettings();
      updateStatus();
      if (points) {
        particleCanvas.classList.remove('hidden');
        particleCanvas.classList.add('opacity-100');
      }
      state.imageName = imageName;
      state.selectedImageUrl = url;
      updateActionBar();
      if (startChat) {
        startConversation();
        captureAndStoreParticleFrame().catch(() => {});
      }
      resolve();
    };
    img.onerror = () => reject(new Error('Image failed to load.'));
    img.src = url;
  });
}

async function loadDefaultCover() {
  try {
    await loadParticleImageFromUrl(DEFAULT_COVER_IMAGE, 'fengmian.jpg');
  } catch {
    return;
  }
}

function openUploadCard() {
  state.showUploadCard = true;
  if (state.route !== 'garden') showRoute('garden');
  el.uploadCard.classList.remove('hidden');
}

function handleImageSelection(event) {
  const file = event.target.files?.[0];
  if (!file) return;
  state.imageName = file.name;
  const reader = new FileReader();
  reader.onload = (event) => {
    const result = event.target?.result;
    if (typeof result !== 'string') return;
    state.selectedImageUrl = result;
    const previousSnapshotId = state.memorySnapshotId;
    if (previousSnapshotId) {
      try {
        window.localStorage.removeItem(`${MEMORY_SNAPSHOT_STORAGE_KEY}:${previousSnapshotId}`);
      } catch {
        // Ignore cleanup failures.
      }
      state.memorySnapshotId = '';
    }
    state.messages = [];
    const img = new Image();
    img.onload = async () => {
      if (!img.width || !img.height) return;
      await loadParticleImageFromUrl(result, file.name, { startChat: true });
      state.showUploadCard = false;
      el.uploadCard.classList.add('hidden');
      updateActionBar();
    };
    img.src = result;
  };
  reader.readAsDataURL(file);
}

function closeMemoryPreviewModal() {
  el.memoryPreviewModal.classList.add('hidden');
  el.memoryPreviewLoading.classList.add('hidden');
  pendingMemoryDraft = null;
}

async function analyzeUploadedImage({ imageName }) {
  const parsedImage = parseDataUrl(state.selectedImageUrl);
  if (!parsedImage) {
    return {
      statusText: 'REQUEST_ERROR [OPENING_00]',
      openingLine: 'REQUEST_ERROR [OPENING_00]',
      translation: '请求失败 [OPENING_00]'
    };
  }

  try {
    if (!isGLMReady()) throw new Error('GLM not ready.');
    const result = await postJson('/api/opening', {
      imageName,
      imageBase64: parsedImage.base64,
      mimeType: parsedImage.mimeType
    });
    return {
      statusText: result.statusText,
      openingLine: normalizeFrontText(result.openingLine || ''),
      translation: shortenText(result.translation || '', 24)
    };
  } catch {
    return {
      statusText: 'REQUEST_ERROR [OPENING_01]',
      openingLine: 'REQUEST_ERROR [OPENING_01]',
      translation: '请求失败 [OPENING_01]'
    };
  }
}

async function generateMemorySummary({ imageName, messages = [] }) {
  try {
    return await postJson('/api/memory-summary', {
      imageName,
      history: messages
    });
  } catch {
    const lastMessage = messages[messages.length - 1]?.text ?? 'The conversation just began.';
    return {
      title: 'Untitled Memory',
      summary: imageName
        ? `A short memory around ${imageName} and the feelings it brought up.`
        : 'A short memory saved from this conversation.',
      dialogue: messages.map((line) => ({
        role: line.role,
        english: line.text,
        chinese: line.translation || ''
      })).concat(messages.length ? [] : [
        { role: 'gemini', english: 'I am reading the image.', chinese: '我正在读取这张图片。' },
        { role: 'you', english: lastMessage, chinese: '' }
      ])
    };
  }
}

async function sendChatMessage({ message }) {
  try {
    if (!isGLMReady()) throw new Error('GLM not ready.');
    const result = await postJson('/api/chat', {
      message,
      imageName: state.imageName,
      history: state.messages
    });
    return {
      reply: String(result.reply || '').trim(),
      translation: shortenText(result.translation || '', 30)
    };
  } catch {
    return {
      reply: 'REQUEST_ERROR [CHAT_01]',
      translation: '请求失败 [CHAT_01]'
    };
  }
}

function setWaitingSubtitle() {
  const frames = ['.', '..', '...'];
  el.subtitleMain.textContent = frames[state.subtitleLoadingDots % frames.length];
  el.subtitleTranslation.textContent = '正在生成...';
  state.subtitleLoadingDots += 1;
}

el.selectImageBtn.addEventListener('click', () => el.imageInput.click());
el.closeChatBtn.addEventListener('click', closeChatModal);
el.imageInput.addEventListener('change', handleImageSelection);
el.subtitleCard.addEventListener('click', toggleTranslation);
el.subtitleCard.addEventListener('touchstart', handleSubtitleCardTouchStart, { passive: true });
el.subtitleCard.addEventListener('touchend', handleSubtitleCardTouchEnd, { passive: true });
el.sendBtn.addEventListener('click', async () => {
  const message = el.messageInput.value.trim();
  if (!message) return;
  if (!state.memoryTimerStarted) startMemoryTimer();
  state.messages.push({ role: 'user', text: message });
  el.subtitleMain.textContent = '...';
  el.subtitleTranslation.textContent = '正在生成...';
  const result = await withWaitingAnimation(() => sendChatMessage({ message }));
  state.messages.push({ role: 'gemini', text: result.reply, translation: result.translation || '' });
  el.subtitleMain.textContent = result.reply;
  el.subtitleTranslation.textContent = result.translation || '点击翻转查看中文';
  state.translated = false;
  el.subtitleCard.classList.remove('flipped');
  el.messageInput.value = '';
});
el.messageInput.addEventListener('keydown', (event) => {
  if (event.key === 'Enter') el.sendBtn.click();
});
el.micBtn.addEventListener('click', () => {
  startMemoryTimer();
});
el.replaceImageBtn.addEventListener('click', openUploadCard);
el.saveAndEndBtn.addEventListener('click', openMemoryPreviewModal);
el.discardFlowBtn.addEventListener('click', openDiscardConfirmModal);
el.cancelEndBtn.addEventListener('click', closeDecisionModals);
el.confirmDiscardBtn.addEventListener('click', discardConversation);
el.backToEndChoicesBtn.addEventListener('click', backToEndChoices);
el.navPills.forEach((pill) => pill.addEventListener('click', () => showRoute(pill.dataset.route)));
el.panelToggle.addEventListener('click', () => toggleControlPanel());
el.resetViewBtn.addEventListener('click', () => resetView());
el.closeMemoryDetailBtn.addEventListener('click', closeMemoryDetail);
el.closeMemoryViewBtn.addEventListener('click', closeMemoryView);
el.memoryPreviewSaveBtn.addEventListener('click', saveConversationToMemory);
el.memoryPreviewCopyBtn.addEventListener('click', async () => {
  const summary = pendingMemoryDraft?.summary || '';
  if (!summary) return;
  try {
    await navigator.clipboard.writeText(summary);
  } catch {
    // Ignore clipboard failures.
  }
});
el.memoryPreviewDiscardBtn.addEventListener('click', discardConversation);
el.memoryGrid.addEventListener('click', (event) => {
  const card = event.target.closest('[data-memory-index]');
  if (!card) return;
  openMemoryDetail(Number(card.dataset.memoryIndex));
});
el.memoryGrid.addEventListener('touchstart', handleMemoryGridTouchStart, { passive: true });
el.memoryGrid.addEventListener('touchmove', handleMemoryGridTouchMove, { passive: false });
el.memoryGrid.addEventListener('wheel', handleMemoryGridWheel, { passive: false });
el.memoryDetail.addEventListener('click', (event) => {
  if (event.target === el.memoryDetail) closeMemoryDetail();
});
el.endDecisionModal.addEventListener('click', (event) => {
  if (event.target === el.endDecisionModal) closeDecisionModals();
});
el.discardConfirmModal.addEventListener('click', (event) => {
  if (event.target === el.discardConfirmModal) closeDecisionModals();
});
el.memoryPreviewModal.addEventListener('click', (event) => {
  if (event.target === el.memoryPreviewModal) closeMemoryPreviewModal();
});
el.modelTrigger.addEventListener('click', (event) => {
  event.stopPropagation();
  toggleModelMenu();
});
el.modelMenu.addEventListener('click', (event) => {
  const option = event.target.closest('.model-option');
  if (!option) return;
  setSelectedModel(option.dataset.modelId);
  closeModelMenu();
});
document.addEventListener('click', (event) => {
  if (event.target.closest('#modelMenu, #modelTrigger')) return;
  closeModelMenu();
});
el.heroPane.addEventListener('contextmenu', (e) => e.preventDefault());
el.heroPane.addEventListener('mousedown', handlePointerStart);
window.addEventListener('mousemove', handlePointerMove);
window.addEventListener('mouseup', handlePointerEnd);
el.heroPane.addEventListener('mousemove', handlePointerMove);
el.heroPane.addEventListener('wheel', handleWheelZoom, { passive: false });
el.heroPane.addEventListener('touchstart', handlePointerStart, { passive: false });
el.heroPane.addEventListener('touchmove', handlePointerMove, { passive: false });
el.heroPane.addEventListener('touchend', handlePointerEnd);
el.heroPane.addEventListener('touchcancel', handlePointerEnd);
window.addEventListener('resize', updateRendererSize);

loadSavedMemories();
renderMemories();
showRoute('garden');
init();
bindControls();
toggleControlPanel(false);

async function analyzeUploadedImage({ imageName }) {
  const parsedImage = parseDataUrl(state.selectedImageUrl);
  if (!parsedImage) {
    return {
      statusText: 'REQUEST_ERROR [OPENING_00]',
      openingLine: 'REQUEST_ERROR [OPENING_00]',
      translation: '请求失败 [OPENING_00]'
    };
  }

  try {
    const result = await postJson('/api/opening', {
      imageName,
      imageBase64: parsedImage.base64,
      mimeType: parsedImage.mimeType
    });
    return {
      statusText: result.statusText,
      openingLine: normalizeFrontText(result.openingLine || ''),
      translation: shortenText(result.translation || '', 24)
    };
  } catch {
    return {
      statusText: 'REQUEST_ERROR [OPENING_01]',
      openingLine: 'REQUEST_ERROR [OPENING_01]',
      translation: '请求失败 [OPENING_01]'
    };
  }
}

async function sendChatMessage({ message }) {
  try {
    const result = await postJson('/api/chat', {
      message,
      imageName: state.imageName,
      history: state.messages
    });
    return {
      reply: String(result.reply || '').trim(),
      translation: shortenText(result.translation || '', 30)
    };
  } catch {
    return {
      reply: 'REQUEST_ERROR [CHAT_01]',
      translation: '请求失败 [CHAT_01]'
    };
  }
}

function setWaitingSubtitle() {
  const frames = ['.', '..', '...'];
  el.subtitleMain.textContent = frames[state.subtitleLoadingDots % frames.length];
  el.subtitleTranslation.textContent = '正在生成...';
  state.subtitleLoadingDots += 1;
}

async function startConversation() {
  state.conversationActive = true;
  state.chatClosed = false;
  state.translated = false;
  updateActionBar();
  showRoute('garden');
  el.uploadCard.classList.add('hidden');
  el.chatPanel.classList.add('hidden');
  el.chatPanel.classList.remove('visible', 'entering');
  el.subtitleCard.classList.remove('flipped');
  el.aiStatus.querySelector('span:last-child').textContent = 'Analyzing...';
  el.subtitleMain.textContent = '...';
  el.subtitleTranslation.textContent = '正在生成...';
  let revealed = false;

  await withWaitingAnimation(
    () => analyzeUploadedImage({ imageName: state.imageName }),
    {
      revealDelayMs: MIN_CARD_REVEAL_DELAY_MS,
      onReveal: () => {
        if (!state.conversationActive || state.chatClosed || state.route !== 'garden') return;
        revealed = true;
        revealChatPanel(true);
      },
      onResult: (result) => {
        state.messages = [
          { role: 'gemini', text: result.openingLine, translation: result.translation || '' }
        ];
        el.aiStatus.querySelector('span:last-child').textContent = result.statusText;
        el.subtitleMain.textContent = result.openingLine;
        el.subtitleTranslation.textContent = result.translation || '点击翻转查看中文';
        if (!revealed && !state.chatClosed && state.conversationActive && state.route === 'garden') {
          revealChatPanel(true);
        }
      },
      onError: () => {
        const fallback = {
          statusText: 'REQUEST_ERROR [OPENING_02]',
          openingLine: 'REQUEST_ERROR [OPENING_02]',
          translation: '请求失败 [OPENING_02]'
        };
        el.aiStatus.querySelector('span:last-child').textContent = fallback.statusText;
        el.subtitleMain.textContent = fallback.openingLine;
        el.subtitleTranslation.textContent = fallback.translation;
        if (!revealed && !state.chatClosed && state.conversationActive && state.route === 'garden') {
          revealChatPanel(true);
        }
      }
    }
  );
}

updateActionBar();
loadDefaultCover();
el.replaceImageBtn.onclick = () => openUploadCard();
setSelectedModel(state.selectedModelId);
closeModelMenu();
renderMemoryTimer();
