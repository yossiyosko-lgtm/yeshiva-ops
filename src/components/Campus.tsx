export default function Campus() {
  return (
    <svg
      className="campus"
      viewBox="0 0 420 168"
      fill="none"
      aria-hidden="true"
    >
      <defs>
        <linearGradient id="stone" x2="0" y2="1">
          <stop stopColor="#fff6df" />
          <stop offset="1" stopColor="#cbbaff" />
        </linearGradient>
        <linearGradient id="hill">
          <stop stopColor="#312364" />
          <stop offset="1" stopColor="#805ede" />
        </linearGradient>
      </defs>
      <circle cx="165" cy="85" r="77" fill="#fcb6c4" opacity=".13" />
      <circle cx="165" cy="85" r="56" fill="#ffd3a0" />
      <path
        d="M0 73Q65 52 155 110T375 106L420 168H0"
        fill="#a895fd"
        opacity=".6"
      />
      <path d="M0 111Q80 60 185 115T420 145V168H0" fill="url(#hill)" />
      {[30, 217, 260, 317].map((x, i) => (
        <g key={x} transform={"translate(" + x + " " + (96 + i * 9) + ")"}>
          <path d="M0 36V-31" stroke="#31235c" strokeWidth="3" />
          <path
            d="M0-66Q-34 10 0 9Q33 10 0-66"
            fill={i % 2 ? "#312862" : "#59c7b7"}
          />
        </g>
      ))}
      <path d="M54 144V88L104 68H189L226 87V146" fill="#9280d6" />
      <path d="M54 143V88H208V143" fill="url(#stone)" />
      <path d="M99 146V65L131 42L163 65V146" fill="url(#stone)" />
      <path
        d="M95 67L131 40L167 67"
        stroke="#60499c"
        strokeWidth="5"
        strokeLinejoin="round"
      />
      <path d="M117 145V107Q131 82 145 107V145" fill="#493880" />
      <circle cx="131" cy="72" r="8" fill="#9a81d3" />
      {[66, 83, 176, 193].map((x) => (
        <path
          key={x}
          transform={"translate(" + x + " 100)"}
          d="M-5 18V0Q0-10 5 0V18"
          fill="#765fb2"
        />
      ))}
      <path d="M0 118Q51 108 144 137T420 149V168H0" fill="#49418e" />
      <path d="M0 161Q85 138 175 128T385 168H0" fill="#29275f" />
      <path
        d="M131 136Q125 146 170 151T211 170H164Q173 163 133 155T131 136"
        fill="#8279d7"
      />
      {[55, 241, 282, 351].map((x, i) => (
        <path
          key={x}
          transform={"translate(" + x + " " + (21 + i * 9) + ")"}
          d="M0-6Q1-1 6 0Q1 1 0 6Q-1 1-6 0Q-1-1 0-6"
          fill="#fff2c4"
        />
      ))}
    </svg>
  );
}
