// Fine sound-wave ribbons behind the freely floating preset illustration.
export function Artwork({ id, playing = false }: { id: string, playing?: boolean }) {
  return <div className={'artwork' + (playing ? ' moving' : '')} aria-hidden="true">
    <svg className="ribbon" viewBox="0 0 650 360" preserveAspectRatio="none" fill="none">
      <defs>
        <linearGradient id="stroke">
          <stop stopColor="white" stopOpacity="0" />
          <stop offset=".31" stopColor="white" stopOpacity=".76" />
          <stop offset=".94" stopColor="white" stopOpacity=".9" />
        </linearGradient>
      </defs>
      <g stroke="url(#stroke)" strokeWidth="1">
        {Array.from({ length: 17 }, (_, i) => <path key={i}
          d={`M0 ${210 + i * 9} C 152 ${410 - i * 11}, 205 ${14 + i * 13}, 360 ${159 + i * 6} S 546 ${58 + i * 22}, 680 ${88 + i * 3}`} />)}
      </g>
    </svg>
    <div className="sparkles">{[1, 2, 3, 4, 5].map(n =>
      <svg key={n} viewBox="0 0 32 32" fill="currentColor"><path d="M15 2Q16-1 17 2C19 12 20 13 30 15Q33 16 30 17C20 19 19 20 17 30Q16 33 15 30C13 20 12 19 2 17Q-1 16 2 15C12 13 13 12 15 2"/></svg>
    )}</div>
    <div className="illustration">
      <img key={id} className={id} src={'/art/' + id + '.webp'} alt="" draggable="false" />
    </div>
  </div>
}
