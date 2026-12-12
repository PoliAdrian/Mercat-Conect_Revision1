import { useState } from 'react'
import { avatarForEmail } from '../lib/avatars'

export type UserAvatarSize = 'sm' | 'md' | 'lg' | 'xl'

const SIZE_CLASSES: Record<UserAvatarSize, string> = {
  sm: 'h-8 w-8 text-xs',
  md: 'h-10 w-10 text-sm',
  lg: 'h-14 w-14 text-base',
  xl: 'h-[72px] w-[72px] text-xl',
}

function initialsOf(name?: string | null, email?: string | null): string {
  const raw = (name || email || '?').trim()
  if (!raw) return '?'
  const parts = raw.split(/\s+/).filter(Boolean)
  if (parts.length >= 2) return `${parts[0][0]}${parts[1][0]}`.toUpperCase()
  return raw.slice(0, 2).toUpperCase()
}

export function UserAvatar({
  email,
  name,
  size = 'md',
  className = '',
}: {
  email?: string | null
  name?: string | null
  size?: UserAvatarSize
  className?: string
}) {
  const [imgFailed, setImgFailed] = useState(false)
  const avatar = avatarForEmail(email)
  const sizeCls = SIZE_CLASSES[size]
  const label = name || email || ''

  if (avatar && !imgFailed) {
    return (
      <img
        src={avatar.src}
        alt={label}
        width={size === 'xl' ? 72 : size === 'lg' ? 56 : size === 'md' ? 40 : 32}
        height={size === 'xl' ? 72 : size === 'lg' ? 56 : size === 'md' ? 40 : 32}
        loading="lazy"
        decoding="async"
        onError={() => setImgFailed(true)}
        className={`shrink-0 rounded-full object-cover ring-2 ring-line ${sizeCls} ${className}`}
      />
    )
  }

  return (
    <span
      role="img"
      aria-label={label}
      className={`inline-flex shrink-0 items-center justify-center rounded-full bg-brand-soft font-display font-extrabold tracking-tight text-brand-dark ring-2 ring-line ${sizeCls} ${className}`}
    >
      {initialsOf(name, email)}
    </span>
  )
}
