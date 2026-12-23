import { useEffect, useState } from 'react'
import { copyAt } from './HazriControls'

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>
}

const DISMISS_KEY = 'hz_install_dismissed_at'

function isStandaloneMode() {
  return (
    window.matchMedia('(display-mode: standalone)').matches ||
    (window.navigator as Navigator & { standalone?: boolean }).standalone === true
  )
}

function isIOSDevice() {
  return /iPad|iPhone|iPod/.test(window.navigator.userAgent) && !('MSStream' in window)
}

export function usePwaInstall() {
  const [deferred, setDeferred] = useState<BeforeInstallPromptEvent | null>(null)
  const [installed, setInstalled] = useState(() => isStandaloneMode())
  const [iosGuide, setIosGuide] = useState(false)

  useEffect(() => {
    const onPrompt = (e: Event) => {
      e.preventDefault()
      setDeferred(e as BeforeInstallPromptEvent)
    }
    const onInstalled = () => {
      setInstalled(true)
      setDeferred(null)
    }
    window.addEventListener('beforeinstallprompt', onPrompt)
    window.addEventListener('appinstalled', onInstalled)
    return () => {
      window.removeEventListener('beforeinstallprompt', onPrompt)
      window.removeEventListener('appinstalled', onInstalled)
    }
  }, [])

  const triggerInstall = async () => {
    if (deferred) {
      await deferred.prompt()
      const choice = await deferred.userChoice
      if (choice.outcome === 'accepted') setInstalled(true)
      setDeferred(null)
      return true
    }
    if (isIOSDevice()) {
      setIosGuide(true)
      return false
    }
    return false
  }

  return {
    installed,
    canPrompt: Boolean(deferred),
    isIOS: isIOSDevice(),
    iosGuide,
    closeIosGuide: () => setIosGuide(false),
    triggerInstall,
  }
}

export function InstallAppBanner({
  en,
  canPrompt,
  installed,
  isIOS,
  iosGuide,
  onInstall,
  onCloseIos,
}: {
  en: boolean
  canPrompt: boolean
  installed: boolean
  isIOS: boolean
  iosGuide: boolean
  onInstall: () => void
  onCloseIos: () => void
}) {
  const [dismissed, setDismissed] = useState(() => {
    const at = Number(localStorage.getItem(DISMISS_KEY) ?? 0)
    return at > 0 && Date.now() - at < 7 * 24 * 60 * 60 * 1000
  })

  if (installed || dismissed || (!canPrompt && !isIOS)) return null

  const dismiss = () => {
    localStorage.setItem(DISMISS_KEY, String(Date.now()))
    setDismissed(true)
  }

  return (
    <div className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#f4b779] bg-navy px-4 py-3 text-white shadow-card">
      <div className="flex min-w-0 items-center gap-3">
        <img src="/icon.svg" alt="" className="size-11 shrink-0 rounded-xl shadow-sm" />
        <div className="min-w-0">
          <div className="truncate text-sm font-extrabold">
            {copyAt(en, ['फ़ोन में HazriBook ऐप इंस्टॉल करें', 'Install HazriBook on your phone'])}
          </div>
          <div className="text-xs text-[#dce9fa]">
            {iosGuide
              ? copyAt(en, ['नीचे Share बटन → "Add to Home Screen" चुनें।', 'Tap Share → "Add to Home Screen".'])
              : copyAt(en, ['बिना Play Store के सीधा होम स्क्रीन पर खोलें।', 'Fast full-screen app right on your home screen.'])}
          </div>
        </div>
      </div>
      <div className="flex shrink-0 items-center gap-2">
        {!iosGuide && (
          <button
            type="button"
            onClick={onInstall}
            className="min-h-10 rounded-xl bg-safety px-4 text-xs font-extrabold text-[#1e1206] hover:bg-[#ffaa52]"
          >
            {copyAt(en, ['इंस्टॉल करें', 'Install App'])}
          </button>
        )}
        <button
          type="button"
          onClick={iosGuide ? onCloseIos : dismiss}
          aria-label={copyAt(en, ['बंद करें', 'Dismiss'])}
          className="grid size-9 place-items-center rounded-lg bg-white/10 text-sm font-bold text-white hover:bg-white/20"
        >
          ✕
        </button>
      </div>
    </div>
  )
}
