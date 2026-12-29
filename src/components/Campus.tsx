export default function Campus() {
  return (
    <svg aria-hidden="true" className="campus" viewBox="0 0 480 210">
      <defs>
        <linearGradient id="skyGlow" x2="1" y2="1">
          <stop stopColor="#ffdc99" />
          <stop offset="1" stopColor="#ff9068" />
        </linearGradient>
        <linearGradient id="stone">
          <stop stopColor="#ffedc4" />
          <stop offset="1" stopColor="#f5b585" />
        </linearGradient>
        <linearGradient id="glass">
          <stop stopColor="#adf8de" />
          <stop offset=".6" stopColor="#43bcb7" />
          <stop offset="1" stopColor="#266b81" />
        </linearGradient>
      </defs>
      <circle cx="139" cy="99" r="91" fill="#ffdd9c" opacity=".08" />
      <circle cx="139" cy="99" r="73" fill="#ffdd9c" opacity=".12" />
      <circle cx="139" cy="99" r="57" fill="url(#skyGlow)" />
      <path fill="#398893" d="M0 70Q56 54 172 126Q283 34 467 156V210H0Z" />
      <path fill="#196675" d="M0 136Q75 88 230 139T480 116V210H0Z" />
      <g stroke="#cef6e5" strokeWidth="2" fill="none" strokeLinecap="round">
        {[0, 1, 2].map((i) => (
          <path
            key={i}
            transform={
              "translate(" +
              (223 + i * 27) +
              " " +
              (40 + Math.abs(i - 1) * 10) +
              ")"
            }
            d="M0 0q6 -1 10 5q3 -7 10 -7"
          />
        ))}
      </g>
      <g transform="translate(11,6)">
        {[0, 1].map((i) => (
          <g key={i} transform={i ? "translate(366,0) scale(-1,1)" : ""}>
            <path d="M26 172V106L62 79H117L156 107V171Z" fill="url(#stone)" />
            <path
              fill="#bb715e"
              d="M26 106L62 79H117L156 107H114L86 87L59 108Z"
            />
            <path fill="#d58e71" d="M114 107H156V172H114Z" />
            {[45, 69, 93, 121].map((x) => (
              <path
                key={x}
                transform={"translate(" + x + ",119)"}
                fill="#255361"
                d="M0 28V7a7 7 0 0 1 14 0V28Z"
              />
            ))}
          </g>
        ))}
        <path fill="url(#stone)" d="M125 181V117L183 101L241 117V181Z" />
        <path
          fill="#b66e59"
          d="M125 116L183 100L241 116V123L183 109L125 123Z"
        />
        <path
          d="M146 108V96A37 37 0 0 1 220 96V108L183 99Z"
          fill="url(#glass)"
        />
        <path
          fill="none"
          stroke="#206279"
          strokeWidth="2"
          d="M183 59V99M183 59Q164 66 164 104M183 59Q202 66 202 104M147 87Q183 77 219 87M152 75Q183 67 214 75"
        />
        {[138, 171, 214].map((x, i) => (
          <path
            key={x}
            transform={
              "translate(" +
              x +
              "," +
              (i === 1 ? 129 : 136) +
              ") scale(" +
              (i === 1 ? 1.6 : 1) +
              ")"
            }
            fill="#124452"
            d="M0 34V8a8 8 0 0 1 16 0V34Z"
          />
        ))}
      </g>
      <path
        fill="#123e4b"
        d="M0 167Q90 150 190 190Q311 171 345 157T480 175V210H0Z"
      />
      <path fill="#70cdb0" d="M182 187Q164 201 89 210H227L203 187Z" />
      {[18, 48, 126, 268, 348, 379].map((x, i) => (
        <g
          key={x}
          transform={
            "translate(" +
            x +
            "," +
            (176 - (i % 2) * 7) +
            ") scale(" +
            (i % 2 ? 0.72 : 1) +
            ")"
          }
        >
          <path
            fill={i % 2 ? "#60cca0" : "#239784"}
            d="M0 0Q-31 -2 0 -91Q31 -2 0 0"
          />
          <path stroke="#165461" strokeWidth="3" d="M0 9V-55" />
        </g>
      ))}
    </svg>
  );
}
