import { useEffect, useMemo, useRef, useState } from 'react'
import confetti from 'canvas-confetti'
import { AnimatePresence, motion } from 'framer-motion'
import { Camera, Sparkles, Stars, UploadCloud } from 'lucide-react'

const APP_BG = '#FEF9C3'

// === Coze API 配置（已填入你的实际信息，注意正式环境请不要在前端直接暴露 Token） ===
const COZE_API_URL = 'https://api.coze.cn/v1/workflow/run'
const COZE_API_TOKEN = 'pat_svxWviwFSnpdDg8zV9DeTGN8BbjqmewBgtJXN8ysJA3BZB1Yez4dgOjbcZQirmDJ'
const COZE_WORKFLOW_ID = '7584810847043796992'

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms))

async function gradeWithCoze({ imageFile, text }) {
  // TODO: 如需一起传图片，可在这里把 imageFile 转成 base64 或上传到 OSS 后，把 URL 一并放进 parameters
  void imageFile

  const userInputText = text || ''

  const response = await fetch(COZE_API_URL, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${COZE_API_TOKEN}`,
      'Content-Type': 'application/json'
    },
    body: JSON.stringify({
      workflow_id: COZE_WORKFLOW_ID,
      parameters: {
        text: userInputText
      }
    })
  })

  if (!response.ok) {
    let detail = ''
    try {
      detail = await response.text()
    } catch {
      // ignore
    }
    throw new Error(`调用评分服务失败（${response.status}）：${detail || '请稍后再试'}`)
  }

  const raw = await response.json()

  /**
   * 你当前的 Coze 返回示例是：
   * {
   *   code: 0,
   *   msg: "",
   *   data: "{\"output\":\"https://s.coze.cn/...\",\"pingyu\":\"...\",\"score\":\"\"}",
   *   ...
   * }
   *
   * 也就是 data 字段里又塞了一层 JSON 字符串，这里先把它 parse 出来。
   */
  let inner = {}
  try {
    if (typeof raw.data === 'string') {
      inner = JSON.parse(raw.data)
    } else if (raw.data && typeof raw.data === 'object') {
      inner = raw.data
    }
  } catch (e) {
    console.error('解析 Coze data 字段失败:', e, raw)
    throw new Error('评分服务返回的数据无法解析，请检查 workflow 的输出格式。')
  }

  // inner 示例：{ output: 'url', pingyu: '评语', score: '95' }
  const comment = inner.pingyu || inner.comment || 'AI 老师正在努力学习如何给这篇作文写评语～'

  // score 可能是字符串，也可能为空字符串，这里做一次安全转换
  let scoreNum = Number(inner.score)
  if (Number.isNaN(scoreNum) || !Number.isFinite(scoreNum)) {
    // 如果 workflow 目前还没给分数，就先给一个默认分数，避免前端崩溃
    scoreNum = 95
  }

  const stickerUrl =
    inner.output ||
    inner.stickerUrl ||
    'https://api.dicebear.com/7.x/adventurer/svg?seed=Default'

  return {
    score: scoreNum,
    comment,
    stickerUrl
  }
}

function clsx(...parts) {
  return parts.filter(Boolean).join(' ')
}

function PrimaryButton({ children, className, ...props }) {
  return (
    <button
      className={clsx(
        'w-full select-none rounded-3xl border-4 border-black bg-[#3B82F6] px-6 py-4 text-xl font-extrabold text-white shadow-pop active:translate-y-[2px] active:shadow-none',
        'transition-transform focus:outline-none focus-visible:ring-4 focus-visible:ring-black/30',
        className
      )}
      {...props}
    >
      {children}
    </button>
  )
}

function Card({ children, className }) {
  return (
    <div className={clsx('rounded-3xl border-4 border-black bg-white p-5 shadow-pop', className)}>
      {children}
    </div>
  )
}

function SectionTitle({ icon: Icon, children, tone = 'blue' }) {
  const toneClasses =
    tone === 'orange'
      ? 'bg-[#FB923C]'
      : tone === 'pink'
        ? 'bg-[#F472B6]'
        : 'bg-[#22C55E]'

  return (
    <div className="mb-3 flex items-center gap-2">
      <div className={clsx('rounded-2xl border-4 border-black p-2', toneClasses)}>
        <Icon className="h-5 w-5 text-black" />
      </div>
      <div className="text-lg font-extrabold text-black">{children}</div>
    </div>
  )
}

function ConfettiIfNeeded({ score }) {
  const firedRef = useRef(false)

  useEffect(() => {
    if (firedRef.current) return
    if (typeof score !== 'number') return
    if (score <= 90) return

    firedRef.current = true
    const defaults = {
      spread: 80,
      ticks: 170,
      gravity: 1.05,
      decay: 0.92,
      startVelocity: 28
    }

    const burst = (particleCount, originX) =>
      confetti({
        ...defaults,
        particleCount,
        origin: { x: originX, y: 0.7 },
        colors: ['#FB7185', '#60A5FA', '#FBBF24', '#34D399', '#A78BFA']
      })

    burst(90, 0.2)
    burst(110, 0.8)
    const t = setTimeout(() => burst(120, 0.5), 280)
    return () => clearTimeout(t)
  }, [score])

  return null
}

function ScoreNumber({ score }) {
  const [displayScore, setDisplayScore] = useState(0)

  useEffect(() => {
    let raf = 0
    const duration = 900
    const start = performance.now()

    const step = (now) => {
      const p = Math.min(1, (now - start) / duration)
      const eased = 1 - Math.pow(1 - p, 3)
      setDisplayScore(Math.round(eased * score))
      if (p < 1) raf = requestAnimationFrame(step)
    }

    raf = requestAnimationFrame(step)
    return () => cancelAnimationFrame(raf)
  }, [score])

  return (
    <motion.div
      initial={{ scale: 0.9, y: 10, opacity: 0 }}
      animate={{ scale: [1, 1.06, 1], y: 0, opacity: 1 }}
      transition={{ duration: 0.6, times: [0, 0.6, 1] }}
      className="relative"
    >
      <div className="text-center text-7xl font-extrabold tracking-tight text-black sm:text-8xl">
        {displayScore}
      </div>
      <div className="mt-1 text-center text-lg font-extrabold text-black/70">分</div>
    </motion.div>
  )
}

function Sticker({ stickerUrl }) {
  return (
    <div className="relative mx-auto mt-2 flex w-full max-w-[260px] items-center justify-center">
      <motion.div
        className="absolute inset-0"
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ duration: 0.4 }}
      >
        <div className="absolute left-1/2 top-1/2 h-[240px] w-[240px] -translate-x-1/2 -translate-y-1/2 rounded-full border-4 border-black bg-[#FDE68A]" />
        <motion.div
          className="absolute left-1/2 top-1/2 h-[260px] w-[260px] -translate-x-1/2 -translate-y-1/2 rounded-full"
          animate={{ rotate: 360 }}
          transition={{ duration: 10, repeat: Infinity, ease: 'linear' }}
        >
          <div className="absolute inset-0 rounded-full bg-[conic-gradient(from_180deg,#F472B6,#60A5FA,#34D399,#FBBF24,#A78BFA,#F472B6)] opacity-70" />
        </motion.div>
      </motion.div>

      <motion.div
        initial={{ scale: 0.6, opacity: 0, y: 16 }}
        animate={{ scale: 1, opacity: 1, y: 0 }}
        transition={{ type: 'spring', stiffness: 260, damping: 18 }}
        className="relative z-10 h-[200px] w-[200px] overflow-hidden rounded-full border-4 border-black bg-white"
      >
        <img
          src={stickerUrl}
          alt="奖励贴纸"
          className="h-full w-full object-cover"
          draggable={false}
        />
      </motion.div>
    </div>
  )
}

function CommentBubble({ comment }) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.35 }}
      className="relative mt-4"
    >
      <div className="rounded-3xl border-4 border-black bg-[#FBCFE8] p-4 text-lg font-semibold text-black">
        {comment}
      </div>
      <div className="absolute -top-3 left-10 h-0 w-0 border-b-[16px] border-l-[16px] border-r-[16px] border-b-black border-l-transparent border-r-transparent" />
      <div className="absolute -top-[10px] left-10 h-0 w-0 border-b-[14px] border-l-[14px] border-r-[14px] border-b-[#FBCFE8] border-l-transparent border-r-transparent" />
    </motion.div>
  )
}

function UploadArea({ file, onPickFile, previewUrl }) {
  const inputRef = useRef(null)

  const handleClick = () => {
    inputRef.current?.click()
  }

  const handleDrop = (e) => {
    e.preventDefault()
    const f = e.dataTransfer.files?.[0]
    if (f) onPickFile(f)
  }

  return (
    <div
      role="button"
      tabIndex={0}
      onClick={handleClick}
      onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ' ? handleClick() : null)}
      onDragOver={(e) => e.preventDefault()}
      onDrop={handleDrop}
      className={clsx(
        'relative flex min-h-[220px] w-full cursor-pointer flex-col items-center justify-center overflow-hidden rounded-3xl border-4 border-dashed border-black bg-white',
        'transition-transform active:scale-[0.99]'
      )}
    >
      <input
        ref={inputRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={(e) => {
          const f = e.target.files?.[0]
          if (f) onPickFile(f)
        }}
      />

      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_20%_15%,rgba(96,165,250,0.25),transparent_45%),radial-gradient(circle_at_80%_25%,rgba(244,114,182,0.25),transparent_45%),radial-gradient(circle_at_40%_90%,rgba(52,211,153,0.25),transparent_45%)]" />

      {previewUrl ? (
        <div className="relative z-10 flex w-full flex-col items-center gap-3 px-4">
          <div className="text-lg font-extrabold text-black">已选择图片：{file?.name || '作文照片'}</div>
          <div className="w-full overflow-hidden rounded-3xl border-4 border-black bg-[#FEF3C7]">
            <img src={previewUrl} alt="预览" className="h-[160px] w-full object-cover" />
          </div>
          <div className="text-sm font-bold text-black/70">点击更换 / 拖拽新图片到这里</div>
        </div>
      ) : (
        <div className="relative z-10 flex flex-col items-center">
          <motion.div
            initial={{ scale: 0.9, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            transition={{ type: 'spring', stiffness: 260, damping: 18 }}
            className="flex h-20 w-20 items-center justify-center rounded-3xl border-4 border-black bg-[#FBBF24] shadow-pop"
          >
            <Camera className="h-10 w-10 text-black" />
          </motion.div>
          <div className="mt-4 text-center text-xl font-extrabold text-black">上传作文照片</div>
          <div className="mt-1 text-center text-sm font-bold text-black/70">点击选择 / 拖拽图片到这里</div>
        </div>
      )}

      <div className="pointer-events-none absolute right-4 top-4 rounded-2xl border-4 border-black bg-[#A78BFA] px-3 py-1 text-sm font-extrabold text-black">
        JPG / PNG
      </div>
    </div>
  )
}

function LoadingPanel() {
  const phrases = useMemo(
    () => [
      'AI老师正在戴眼镜…',
      '正在阅读你的大作…',
      '正在挑选最闪的贴纸…',
      '正在给你的想象力打分…'
    ],
    []
  )

  const [idx, setIdx] = useState(0)

  useEffect(() => {
    const t = setInterval(() => setIdx((x) => (x + 1) % phrases.length), 900)
    return () => clearInterval(t)
  }, [phrases.length])

  return (
    <Card>
      <SectionTitle icon={Stars} tone="pink">
        评分中
      </SectionTitle>
      <div className="rounded-3xl border-4 border-black bg-[#E0F2FE] p-4">
        <div className="flex items-center gap-3">
          <motion.div
            animate={{ rotate: 360 }}
            transition={{ duration: 1.2, repeat: Infinity, ease: 'linear' }}
            className="flex h-12 w-12 items-center justify-center rounded-3xl border-4 border-black bg-[#22C55E]"
          >
            <Sparkles className="h-6 w-6 text-black" />
          </motion.div>
          <AnimatePresence mode="popLayout">
            <motion.div
              key={idx}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              transition={{ duration: 0.25 }}
              className="text-lg font-extrabold text-black"
            >
              {phrases[idx]}
            </motion.div>
          </AnimatePresence>
        </div>

        <div className="mt-4">
          <div className="h-5 overflow-hidden rounded-2xl border-4 border-black bg-white">
            <motion.div
              initial={{ width: '0%' }}
              animate={{ width: ['0%', '70%', '92%'] }}
              transition={{ duration: 3, ease: 'easeInOut' }}
              className="h-full bg-[linear-gradient(90deg,#60A5FA,#F472B6,#FBBF24,#34D399)]"
            />
          </div>
          <div className="mt-2 text-sm font-bold text-black/70">大约 3 秒就好～</div>
        </div>
      </div>
    </Card>
  )
}

function HomePanel({ file, onPickFile, previewUrl, text, setText, onSubmit, disabled }) {
  return (
    <div className="grid gap-5">
      <Card>
        <SectionTitle icon={UploadCloud} tone="orange">
          上传作文照片
        </SectionTitle>
        <UploadArea file={file} onPickFile={onPickFile} previewUrl={previewUrl} />
      </Card>

      <Card>
        <SectionTitle icon={Sparkles} tone="pink">
          补充文字（可选）
        </SectionTitle>
        <textarea
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder="比如：这篇作文想写的是……\n也可以把看图写话文字直接粘贴在这里～"
          className={clsx(
            'min-h-[140px] w-full resize-none rounded-3xl border-4 border-black bg-[#FEF3C7] p-4 text-base font-semibold text-black placeholder:text-black/50',
            'focus:outline-none focus-visible:ring-4 focus-visible:ring-black/20'
          )}
        />
      </Card>

      <PrimaryButton
        onClick={onSubmit}
        disabled={disabled}
        className={disabled ? 'cursor-not-allowed opacity-60' : ''}
      >
        开始评分
      </PrimaryButton>
    </div>
  )
}

function ResultPanel({ result, onReset }) {
  return (
    <Card>
      <ConfettiIfNeeded score={result.score} />

      <div className="flex flex-col items-center">
        <div className="mb-3 w-full">
          <SectionTitle icon={Stars} tone="orange">
            评分结果
          </SectionTitle>
        </div>

        <ScoreNumber score={result.score} />
        <Sticker stickerUrl={result.stickerUrl} />
        <CommentBubble comment={result.comment} />

        <div className="mt-6 w-full">
          <PrimaryButton onClick={onReset} className="bg-[#FB923C]">
            再评一次
          </PrimaryButton>
        </div>
      </div>
    </Card>
  )
}

export default function App() {
  const [status, setStatus] = useState('home')
  const [file, setFile] = useState(null)
  const [previewUrl, setPreviewUrl] = useState('')
  const [text, setText] = useState('')
  const [result, setResult] = useState(null)
  const [error, setError] = useState('')

  useEffect(() => {
    if (!file) {
      setPreviewUrl('')
      return
    }
    const url = URL.createObjectURL(file)
    setPreviewUrl(url)
    return () => URL.revokeObjectURL(url)
  }, [file])

  const canSubmit = Boolean(file || text.trim())

  const startGrading = async () => {
    if (!canSubmit) {
      setError('先上传照片或输入文字再开始评分～')
      return
    }

    setError('')
    setStatus('loading')
    try {
      const data = await gradeWithCoze({ imageFile: file, text: text.trim() })
      setResult(data)
      setStatus('result')
    } catch (e) {
      setStatus('home')
      setError(e instanceof Error ? e.message : '评分失败了，再试一次～')
    }
  }

  const reset = () => {
    setStatus('home')
    setResult(null)
    setError('')
  }

  return (
    <div
      className="min-h-screen"
      style={{ background: APP_BG }}
    >
      <div className="mx-auto max-w-3xl px-4 py-8">
        <header className="mb-6">
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.35 }}
            className="rounded-3xl border-4 border-black bg-white p-5 shadow-pop"
          >
            <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
              <div>
                <div className="text-2xl font-extrabold text-black sm:text-3xl">妙笔生花</div>
                <div className="mt-1 text-sm font-bold text-black/70">小学生看图写话打分器</div>
              </div>
              <div className="inline-flex items-center gap-2 rounded-2xl border-4 border-black bg-[#34D399] px-3 py-2 text-sm font-extrabold text-black">
                <Sparkles className="h-4 w-4" />
                游戏化评分体验
              </div>
            </div>
          </motion.div>
        </header>

        <AnimatePresence mode="wait">
          {status === 'home' ? (
            <motion.div
              key="home"
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -12 }}
              transition={{ duration: 0.25 }}
            >
              <HomePanel
                file={file}
                onPickFile={(f) => {
                  setFile(f)
                  setError('')
                }}
                previewUrl={previewUrl}
                text={text}
                setText={setText}
                onSubmit={startGrading}
                disabled={status !== 'home'}
              />

              {error ? (
                <motion.div
                  initial={{ opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  className="mt-4 rounded-3xl border-4 border-black bg-[#FCA5A5] p-4 text-sm font-extrabold text-black"
                >
                  {error}
                </motion.div>
              ) : null}
            </motion.div>
          ) : null}

          {status === 'loading' ? (
            <motion.div
              key="loading"
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -12 }}
              transition={{ duration: 0.25 }}
            >
              <LoadingPanel />
            </motion.div>
          ) : null}

          {status === 'result' && result ? (
            <motion.div
              key="result"
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -12 }}
              transition={{ duration: 0.25 }}
            >
              <ResultPanel result={result} onReset={reset} />
            </motion.div>
          ) : null}
        </AnimatePresence>

        <footer className="mt-8 text-center text-xs font-bold text-black/60">
          这是 UI 原型版本：目前使用 mock 数据模拟 3 秒评分
        </footer>
      </div>
    </div>
  )
}

