import { ZoroAvatar } from '../../vendor/zoro-avatar/react';
import type { MascotLook } from '../../vendor/zoro-avatar/look';
import type { MascotState } from '../../vendor/zoro-avatar/zoro';

/**
 * Exact Zoro look provided for ScanMenu Product AI.
 * Vendored from https://github.com/Hazenbox/Zoro-avatar (MIT License).
 */
const PRODUCT_AVATAR_LOOK: Partial<MascotLook> = {
  head: 'classic',
  addons: [],
  fur: true,
  furStyle: 'silky',
  furTune: {},
  color: '#8b6cff',
  facePlate: true,
  faceRing: true,
  faceTune: {},
};

interface ProductChatAvatarProps {
  size?: number;
  state?: MascotState;
  glow?: number;
  shadow?: boolean;
  followPointer?: boolean;
  label?: string;
  className?: string;
}

export function ProductChatAvatar({
  size = 40,
  state = 'idle',
  glow = 0.25,
  shadow = false,
  followPointer = true,
  label,
  className = '',
}: ProductChatAvatarProps) {
  return (
    <ZoroAvatar
      size={size}
      state={state}
      look={PRODUCT_AVATAR_LOOK}
      glow={glow}
      shadow={shadow}
      followPointer={followPointer}
      label={label}
      className={className}
    />
  );
}
