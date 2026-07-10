import platformIcons from '../../lib/platformIcons'
import type { Platform } from '../../types'

type PlatformIconProps = {
  platform: Platform
  size?: number
}

function PlatformIcon({ platform, size = 20 }: PlatformIconProps) {
  return (
    <img
      className="platform-icon"
      src={platformIcons[platform]}
      alt={platform}
      title={platform}
      width={size}
      height={size}
    />
  )
}

export default PlatformIcon
