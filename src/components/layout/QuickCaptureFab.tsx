import { useEffect, useState } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { useAuth } from '../../contexts/AuthContext'
import Icon from '../icons/Icons'
import { subscribeModalState } from '../../utils/modalState'
import { hapticFeedback } from '../../utils/haptics'

/**
 * 「记一下」悬浮入口：固定在左下角，与右下角的 VinylPlayer 错开；
 * 模态框打开时与 VinylPlayer 同步隐藏，避免遮挡弹窗操作。
 * 管理页（/admin*）不走主 Layout，此处再兜底隐藏一次。
 */
export default function QuickCaptureFab() {
  const { isAuthenticated, isAdmin } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const [isModalOpen, setIsModalOpen] = useState(false)
  const [isMenuOpen, setIsMenuOpen] = useState(false)

  useEffect(() => subscribeModalState(setIsModalOpen), [])
  useEffect(() => { setIsMenuOpen(false) }, [location.pathname])

  if (!isAuthenticated || location.pathname.startsWith('/admin')) return null

  const goStickyNote = () => {
    setIsMenuOpen(false)
    hapticFeedback('light')
    if (location.pathname === '/') {
      document.getElementById('sticky-notes-section')?.scrollIntoView({ behavior: 'smooth', block: 'center' })
      window.dispatchEvent(new CustomEvent('bbkk:open-sticky-note'))
    } else {
      navigate('/', { state: { openStickyNote: true } })
    }
  }

  const goAdmin = (path: string) => {
    setIsMenuOpen(false)
    hapticFeedback('light')
    navigate(path)
  }

  return (
    <div
      className={`fixed left-3 md:left-8 bottom-[calc(1.25rem+env(safe-area-inset-bottom))] md:bottom-8 z-50 select-none transition-all duration-300 ${
        isModalOpen ? 'opacity-0 pointer-events-none' : 'opacity-100 pointer-events-auto'
      }`}
    >
      <div className="relative flex flex-col items-start gap-2">
        {isMenuOpen && (
          <div className="absolute bottom-[calc(3.5rem+0.5rem)] left-0 flex flex-col gap-2 animate-fade-in" role="menu" aria-label="记一下">
            <button
              type="button"
              role="menuitem"
              onClick={goStickyNote}
              className="flex items-center gap-2 rounded-full bg-white/95 backdrop-blur px-4 py-2.5 text-sm font-bold text-slate-700 shadow-lg border border-stone-200/70 active:scale-95 transition-transform"
            >
              <Icon name="push_pin" size={18} className="text-rose-400" />
              碎碎念
            </button>
            {isAdmin && (
              <>
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => goAdmin('/admin/timeline')}
                  className="flex items-center gap-2 rounded-full bg-white/95 backdrop-blur px-4 py-2.5 text-sm font-bold text-slate-700 shadow-lg border border-stone-200/70 active:scale-95 transition-transform"
                >
                  <Icon name="schedule" size={18} className="text-rose-400" />
                  时光事件
                </button>
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => goAdmin('/admin/albums')}
                  className="flex items-center gap-2 rounded-full bg-white/95 backdrop-blur px-4 py-2.5 text-sm font-bold text-slate-700 shadow-lg border border-stone-200/70 active:scale-95 transition-transform"
                >
                  <Icon name="photo_library" size={18} className="text-rose-400" />
                  新相册
                </button>
              </>
            )}
          </div>
        )}
        <button
          type="button"
          onClick={() => { hapticFeedback('light'); setIsMenuOpen(open => !open) }}
          aria-expanded={isMenuOpen}
          aria-label={isMenuOpen ? '收起记一下菜单' : '记一下'}
          className="btn-press w-14 h-14 rounded-full bg-gradient-to-br from-rose-400 to-pink-500 text-white shadow-xl shadow-rose-300/40 flex items-center justify-center"
        >
          <Icon name="add" size={28} className={`transition-transform duration-300 ${isMenuOpen ? 'rotate-45' : ''}`} />
        </button>
        <span className="text-[12px] font-bold text-slate-500 pointer-events-none" aria-hidden="true">
          记一下
        </span>
      </div>
    </div>
  )
}
