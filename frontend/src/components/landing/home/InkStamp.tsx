/* Sello de tinta («Del norte con amor»): SVG en línea, un solo elemento accesible.
   Textura con feTurbulence + feDisplacementMap (borde irregular) y máscara de desgaste; sin imágenes ni librerías. */
export function InkStamp({ lines }: { lines: string[] }) {
  const n = Math.max(...lines.map(t => t.length));
  const size = Math.min(32, 190 / (n * 0.6));
  const ys = [58, 58 + size * 1.12];
  const top = lines.length > 1 ? 60 - size * 0.62 : 60;
  return (
    <span className="pt-stamp" role="img" aria-label={lines.join(' ')}>
      <svg viewBox="0 0 240 124" aria-hidden="true" focusable="false">
        <defs>
          <filter id="pt-ink" x="-8%" y="-8%" width="116%" height="116%" colorInterpolationFilters="sRGB">
            <feTurbulence type="fractalNoise" baseFrequency="0.035" numOctaves="2" seed="4" result="warp" />
            <feDisplacementMap in="SourceGraphic" in2="warp" scale="2.6" xChannelSelector="R" yChannelSelector="G" result="rough" />
            <feTurbulence type="fractalNoise" baseFrequency="0.8" numOctaves="2" seed="11" result="grain" />
            <feColorMatrix in="grain" type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  -9 0 0 0 6.9" result="speck" />
            <feTurbulence type="fractalNoise" baseFrequency="0.018 0.03" numOctaves="2" seed="23" result="blot" />
            <feColorMatrix in="blot" type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 -7 0 0 5.9" result="wear" />
            <feComposite in="rough" in2="speck" operator="in" result="a" />
            <feComposite in="a" in2="wear" operator="in" />
          </filter>
        </defs>
        <g filter="url(#pt-ink)" fill="currentColor" stroke="currentColor">
          <rect x="6" y="6" width="228" height="112" rx="8" fill="none" strokeWidth="3" />
          <g stroke="none" fontFamily="'Courier Prime','Courier New',Courier,monospace" fontWeight="700" textAnchor="middle">
            {lines.map((t, i) => (
              <text key={t} x="120" y={top + size * 0.8 + i * size * 1.22} fontSize={size} textLength={t.length * size * 0.6} lengthAdjust="spacing">{t}</text>
            ))}
          </g>
        </g>
      </svg>
    </span>
  );
}
