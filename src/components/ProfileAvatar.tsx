import { useState } from 'react'

export function ProfileAvatar({ email, image, large = false }: { email: string; image?: string | null; large?: boolean }) {
  const [failedImage, setFailedImage] = useState<string | null>(null)
  return <span className={`profile-avatar${large ? ' profile-avatar-large' : ''}`} aria-hidden="true">
    {image && image !== failedImage ? <img src={image} alt="" referrerPolicy="no-referrer" onError={() => setFailedImage(image)}/> : (email.trim().charAt(0).toLocaleUpperCase() || '?')}
  </span>
}
