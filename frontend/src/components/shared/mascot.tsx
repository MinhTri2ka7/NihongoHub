import Image from 'next/image';

export function Mascot({ className, size = 280, alt = '', preload = false }: {
  className?: string; size?: number; alt?: string; preload?: boolean;
}) {
  return <Image className={`mascot${className ? ` ${className}` : ''}`} src="/images/mascot-dog.png" alt={alt} width={size} height={Math.round(size * 15 / 16)} sizes={`${size}px`} preload={preload} />;
}
