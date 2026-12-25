/** Decorative workplace illustration for the company overview. */
export function SafetyScene() {
  return (
    <svg
      className="safety-scene"
      viewBox="0 0 510 222"
      preserveAspectRatio="xMaxYMax meet"
      aria-hidden="true"
    >
      <circle cx="374" cy="123" r="94" fill="#ffe8ac" />
      <g stroke="#d4fef4" strokeWidth="1.2" fill="none" opacity=".36">
        <circle cx="374" cy="123" r="108" />
        <circle cx="374" cy="123" r="126" />
        <circle cx="374" cy="123" r="147" />
      </g>
      <path
        fill="#64d8bf"
        d="M80 222 214 101 291 147 368 115 431 146 510 93V222Z"
      />
      <path
        fill="#15948e"
        d="M35 222 156 155 282 182 360 148 422 171 510 116V222Z"
      />
      <path fill="#0e5f66" d="M0 222Q145 145 299 185T510 137V222Z" />
      <g transform="translate(281 43)">
        <path
          d="M0 31 68 3 136 31V79Q136 135 68 163 0 135 0 79Z"
          fill="#053849"
          stroke="#c1fae7"
          strokeWidth="5"
          strokeLinejoin="round"
        />
        <path
          d="M11 39 68 15 125 39V79Q125 125 68 151 11 125 11 79Z"
          fill="#087a77"
        />
        <path d="M68 15 125 39V79Q125 125 68 151Z" fill="#096268" />
        <path
          d="M24 84H47L61 53 77 108 88 84H112"
          stroke="#b8ffdc"
          strokeWidth="9"
          fill="none"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </g>
      <g stroke="#b8ffdc" fill="none" strokeWidth="3" strokeLinecap="round">
        <path d="M195 58l11 5 12-10m-58 32 9 4 9-7m52-51 7 3 9-7" />
      </g>
      <path fill="#0b414e" d="M0 222Q121 170 241 204T510 178V222Z" />
    </svg>
  );
}
